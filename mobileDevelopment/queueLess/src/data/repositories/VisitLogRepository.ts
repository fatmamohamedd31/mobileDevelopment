import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import { toISODateLocal } from '../../utils/checkIn';
import type { Visit } from '../../models/types';
import { lazySupabaseTables, visitRowToLocal, type CloudTables } from '../../utils/cloudTables';

export interface IVisitLogRepository {
  list(): Promise<Visit[]>;
  add(v: Visit): Promise<void>;
  syncPending(): Promise<number>;
  deleteAllMine(): Promise<boolean>;
}

type Row = {
   id: string; branch_id: string; branch: string; category: Visit['category']; service: string; address: string;
   date_iso: string; arrived_at: string; served_at: string; actual_wait: number; predicted_wait: number; typical_wait: number;
};
const map = (r: Row): Visit => ({
   id: r.id, branchId: r.branch_id, branch: r.branch, category: r.category, service: r.service, address: r.address,
   date: r.date_iso, arrivedAt: r.arrived_at, servedAt: r.served_at,
   actualWait: r.actual_wait, predictedWait: r.predicted_wait, typicalWait: r.typical_wait,
});

// [days ago, branch, category, service, address, arrived, served, actual, predicted, typical]
const SAMPLE: [number, string, Visit['category'], string, string, string, string, number, number, number][] = [
   [2, 'NBE — Zamalek', 'Bank', 'Counter service', '26 July Street, Zamalek', '10:05 AM', '10:17 AM', 12, 14, 30],
   [5, 'Dokki Civil Registry', 'Government', 'Citizen services', 'Dokki, Giza', '9:30 AM', '10:12 AM', 42, 38, 48],
   [9, 'Nasr City Clinic', 'Clinic', 'General consultation', 'Nasr City, Cairo', '5:00 PM', '5:22 PM', 22, 25, 35],
   [13, 'Banque Misr — Dokki', 'Bank', 'Counter service', 'Tahrir Street, Dokki', '1:10 PM', '1:44 PM', 34, 30, 45],
   [20, 'CIB — Mohandessin', 'Bank', 'Counter service', 'Lebanon Square, Mohandessin', '9:15 AM', '9:25 AM', 10, 12, 28], ];

export class VisitLogRepository implements IVisitLogRepository {
  private syncing = false; // true while a sync runs, so two syncs never run at the same time
  private restored = false; // the backup is read from Supabase only once per app launch
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {}

  /** First launch only: sample past visits so History and Profile are not empty (flagged sample = 1). */
  async seedIfEmpty(now: Date = new Date()) {
    const c = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM visit_log');
    if ((c?.n ?? 0) > 0) return;
    for (const [ago, branch, category, service, address, arr, srv, actual, pred, typical] of SAMPLE) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago);
      await this.db.runAsync(
        'INSERT INTO visit_log (id, branch_id, branch, category, service, address, date_iso, arrived_at, served_at, actual_wait, predicted_wait, typical_wait, sample, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?)',
        [`s${ago}`, `sample:${branch}`, branch, category, service, address, toISODateLocal(d), arr, srv, actual, pred, typical, d.getTime()]);
    }
  }

  /** Newest first. */
  async list() {
    try {
      await this.seedIfEmpty();
      await this.restoreIfEmpty();
      this.syncPending().catch(() => {}); // a good moment to send the visits that are still waiting
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM visit_log ORDER BY date_iso DESC, created_at DESC');
      return rows.map(map);
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async add(v: Visit) {
    try {
      await this.db.runAsync(
        'INSERT INTO visit_log (id, branch_id, branch, category, service, address, date_iso, arrived_at, served_at, actual_wait, predicted_wait, typical_wait, sample, created_at, synced) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,0)',
        [v.id, v.branchId, v.branch, v.category, v.service, v.address, v.date, v.arrivedAt, v.servedAt, v.actualWait, v.predictedWait, v.typicalWait, Date.now()]);
    } catch (e) { throw new AppError('DATABASE', e); }
    // Not awaited on purpose: the user never waits for the internet. If it fails, the visit stays synced = 0 and is sent later.
    this.syncPending().catch(() => {});
  }

  /** Lab 6, Part 6: send every real visit that waits (synced = 0), then mark it synced = 1. Sample visits are never sent. */
  async syncPending(): Promise<number> {
    if (this.syncing) return 0;
    this.syncing = true;
    try {
      const rows = await this.db.getAllAsync<Row & { sample: number; created_at: number }>(
        'SELECT id, branch_id, branch, category, service, address, date_iso, arrived_at, served_at, actual_wait, predicted_wait, typical_wait, sample, created_at FROM visit_log WHERE sample = 0 AND synced = 0 ORDER BY created_at LIMIT 50');
      if (rows.length === 0) return 0;
      await this.cloud.upload('visit_log', rows); // if this throws (offline), nothing is marked and the visits wait for the next try
      for (const r of rows) await this.db.runAsync('UPDATE visit_log SET synced = 1 WHERE id = ?', [r.id]);
      return rows.length;
    } catch {
      return 0; // offline or a cloud problem: the visits stay synced = 0 and are sent the next time
    } finally {
      this.syncing = false;
    }
  }

  /** Privacy: deletes my real visits from the phone and from Supabase (the sample visits stay). Returns false if the cloud copy could not be deleted (offline). */
  async deleteAllMine(): Promise<boolean> {
    try { await this.db.runAsync('DELETE FROM visit_log WHERE sample = 0'); }
    catch (e) { throw new AppError('DATABASE', e); }
    try { await this.cloud.removeAll('visit_log'); return true; }
    catch { this.restored = true; return false; } // do not bring the visits back from the cloud in this session
  }

  /** New phone or reinstalled app: if there are no real visits on the phone, get the user's visits back from Supabase. */
  private async restoreIfEmpty() {
    if (this.restored) return;
    const c = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM visit_log WHERE sample = 0');
    if ((c?.n ?? 0) > 0) { this.restored = true; return; }
    try {
      const remote = await this.cloud.fetchAll('visit_log');
      for (const r of remote) {
        const values = visitRowToLocal(r);
        if (!values) continue; // a broken cloud row is skipped, it must not crash History
        await this.db.runAsync(
          'INSERT OR IGNORE INTO visit_log (id, branch_id, branch, category, service, address, date_iso, arrived_at, served_at, actual_wait, predicted_wait, typical_wait, created_at, sample, synced) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,1)',
          values as (string | number)[]);
      }
      this.restored = true; // only after it worked, so an offline start tries again next time
    } catch { /* offline: History shows what is on the phone */ }
  }
}
