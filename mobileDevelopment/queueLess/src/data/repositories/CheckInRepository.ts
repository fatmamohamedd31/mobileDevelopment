import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import type { ActiveCheckIn } from '../../models/types';
import type { StoredReport } from '../../utils/liveReports';
import { mergeStored, type CloudReports } from '../../utils/cloudReports';

// The Supabase file is loaded only when it is first used. This keeps the repository easy to test (tests pass a fake cloud).
const supabaseCloud: CloudReports = {
  upload: async (reports) => (await import('../../services/supabaseService')).supabaseReports.upload(reports),
  fetch: async (branchId, limit) => (await import('../../services/supabaseService')).supabaseReports.fetch(branchId, limit),
};

export interface ICheckInRepository {
  getActive(): Promise<ActiveCheckIn | null>;
  start(c: ActiveCheckIn): Promise<void>;
  setReminder(id: string, reminderId: string | null): Promise<void>;
  complete(id: string, servedAt: number): Promise<void>;
  addReport(r: { branchId: string; queue: number; waitMin: number; shared: boolean }): Promise<void>;
  reportsFor(branchId: string, limit?: number): Promise<StoredReport[]>;
  syncPending(): Promise<number>;
}

type Row = {
   id: string; branch_id: string; branch: string; category: ActiveCheckIn['category']; address: string;
   started_at: number; predicted_wait: number; typical_wait: number; reminder_id: string | null;
};

export class CheckInRepository implements ICheckInRepository {
  // The cloud is optional and can be replaced in tests; by default it is Supabase.
  private syncing = false; // true while a sync runs, so two syncs never run at the same time
  constructor(private db: Db, private cloud: CloudReports = supabaseCloud) {}

  /** The check-in that is still running (survives closing the app), or null. */
  async getActive() {
    try {
      const r = await this.db.getFirstAsync<Row>("SELECT * FROM checkins WHERE status = 'waiting' ORDER BY started_at DESC LIMIT 1");
      return r ? {
        id: r.id, branchId: r.branch_id, branch: r.branch, category: r.category, address: r.address,
        startedAt: r.started_at, predictedWait: r.predicted_wait, typicalWait: r.typical_wait, reminderId: r.reminder_id,
      } : null;
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async start(c: ActiveCheckIn) {
    try {
      if (await this.getActive()) throw new AppError('VALIDATION', undefined, 'You already have a check-in in progress.');
      await this.db.runAsync(
        "INSERT INTO checkins (id, branch_id, branch, category, address, started_at, predicted_wait, typical_wait, reminder_id, status) VALUES (?,?,?,?,?,?,?,?,?, 'waiting')",
        [c.id, c.branchId, c.branch, c.category, c.address, c.startedAt, c.predictedWait, c.typicalWait, c.reminderId]);
    } catch (e) { throw e instanceof AppError ? e : new AppError('DATABASE', e); }
  }

  async setReminder(id: string, reminderId: string | null) {
    try { await this.db.runAsync('UPDATE checkins SET reminder_id = ? WHERE id = ?', [reminderId, id]); }
    catch (e) { throw new AppError('DATABASE', e); }
  }

  async complete(id: string, servedAt: number) {
    try { await this.db.runAsync("UPDATE checkins SET status = 'done', served_at = ? WHERE id = ?", [servedAt, id]); }
    catch (e) { throw new AppError('DATABASE', e); }



  }

  /** Saves the report on the phone (SQLite, synced = 0). If the user shares it, it is sent to Supabase when possible. */
  async addReport(r: { branchId: string; queue: number; waitMin: number; shared: boolean }) {
    const createdAt = Date.now();
    const id = `r${createdAt}-${Math.random().toString(36).slice(2, 8)}`; // the id is made on the phone (Lab 6): two phones never use the same id
    try {
      await this.db.runAsync('INSERT INTO queue_reports (id, branch_id, queue, wait_min, shared, created_at, synced) VALUES (?,?,?,?,?,?,0)',
        [id, r.branchId, r.queue, r.waitMin, r.shared ? 1 : 0, createdAt]);
    } catch (e) { throw new AppError('DATABASE', e); }
    // Not awaited on purpose: the user never waits for the internet. If it fails, the report stays synced = 0 and is sent later.
    if (r.shared) this.syncPending().catch(() => {});
  }

  /** Lab 6, Part 6: send every shared report that waits (synced = 0), then mark it synced = 1. Returns how many were sent. */
  async syncPending(): Promise<number> {
    if (this.syncing) return 0;
    this.syncing = true;
    try {
      const rows = await this.db.getAllAsync<{ id: string; branch_id: string; queue: number; wait_min: number; created_at: number }>(
        'SELECT id, branch_id, queue, wait_min, created_at FROM queue_reports WHERE shared = 1 AND synced = 0 ORDER BY created_at LIMIT 50');
      if (rows.length === 0) return 0;
      const waiting: StoredReport[] = rows.map(r => ({ id: r.id, branchId: r.branch_id, queue: r.queue, waitMin: r.wait_min, createdAt: r.created_at }));
      await this.cloud.upload(waiting); // if this throws (offline), nothing is marked and the reports wait for the next try
      for (const r of waiting) await this.db.runAsync('UPDATE queue_reports SET synced = 1 WHERE id = ?', [r.id]);
      return waiting.length;
    } catch {
      return 0; // offline or a cloud problem: the reports stay synced = 0 and are sent the next time
    } finally {
      this.syncing = false;
    }
  }

  /** Shared reports for a branch, newest first: this phone's own (SQLite) plus other people's (Supabase). */
  async reportsFor(branchId: string, limit = 5) {
    this.syncPending().catch(() => {}); // a good moment to retry the reports that are still waiting
    let local: StoredReport[];
    try {
      const rows = await this.db.getAllAsync<{ id: string; branch_id: string; queue: number; wait_min: number; created_at: number }>(
        'SELECT id, branch_id, queue, wait_min, created_at FROM queue_reports WHERE branch_id = ? AND shared = 1 ORDER BY created_at DESC LIMIT ?',
        [branchId, limit]);
      local = rows.map(r => ({ id: r.id, branchId: r.branch_id, queue: r.queue, waitMin: r.wait_min, createdAt: r.created_at }));
    } catch (e) { throw new AppError('DATABASE', e); }
    const cloud = await this.cloud.fetch(branchId, limit).catch(() => [] as StoredReport[]); // offline: local reports only
    return mergeStored(local, cloud, limit);
  }
}
