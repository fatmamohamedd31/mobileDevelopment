import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import type { ActiveCheckIn } from '../../models/types';
import type { StoredReport } from '../../utils/liveReports';

export interface ICheckInRepository {
  getActive(): Promise<ActiveCheckIn | null>;
  start(c: ActiveCheckIn): Promise<void>;
  setReminder(id: string, reminderId: string | null): Promise<void>;
  complete(id: string, servedAt: number): Promise<void>;
  addReport(r: { branchId: string; queue: number; waitMin: number; shared: boolean }): Promise<void>;
  reportsFor(branchId: string, limit?: number): Promise<StoredReport[]>;
}

type Row = {
   id: string; branch_id: string; branch: string; category: ActiveCheckIn['category']; address: string;
   started_at: number; predicted_wait: number; typical_wait: number; reminder_id: string | null;
};

export class CheckInRepository implements ICheckInRepository {
  constructor(private db: Db) {}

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

  async addReport(r: { branchId: string; queue: number; waitMin: number; shared: boolean }) {
    try {
      await this.db.runAsync('INSERT INTO queue_reports (id, branch_id, queue, wait_min, shared, created_at) VALUES (?,?,?,?,?,?)',
        [`r${Date.now()}`, r.branchId, r.queue, r.waitMin, r.shared ? 1 : 0, Date.now()]);
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  /** Reports shared by this user for a branch (shared = 1 only), newest first. */
  async reportsFor(branchId: string, limit = 5) {
    try {
      const rows = await this.db.getAllAsync<{ id: string; branch_id: string; queue: number; wait_min: number; created_at: number }>(
        'SELECT id, branch_id, queue, wait_min, created_at FROM queue_reports WHERE branch_id = ? AND shared = 1 ORDER BY created_at DESC LIMIT ?',
        [branchId, limit]);
      return rows.map(r => ({ id: r.id, branchId: r.branch_id, queue: r.queue, waitMin: r.wait_min, createdAt: r.created_at }));
    } catch (e) { throw new AppError('DATABASE', e); }
  }
}
