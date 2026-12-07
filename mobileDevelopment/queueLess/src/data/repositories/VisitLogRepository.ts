import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import { toISODateLocal } from '../../utils/checkIn';
import type { Visit } from '../../models/types';

export interface IVisitLogRepository {
  list(): Promise<Visit[]>;
  add(v: Visit): Promise<void>;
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
  constructor(private db: Db) {}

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
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM visit_log ORDER BY date_iso DESC, created_at DESC');
      return rows.map(map);
    } catch (e) { throw new AppError('DATABASE', e); }



  }

  async add(v: Visit) {
    try {
      await this.db.runAsync(
        'INSERT INTO visit_log (id, branch_id, branch, category, service, address, date_iso, arrived_at, served_at, actual_wait, predicted_wait, typical_wait, sample, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?)',
        [v.id, v.branchId, v.branch, v.category, v.service, v.address, v.date, v.arrivedAt, v.servedAt, v.actualWait, v.predictedWait, v.typicalWait, Date.now()]);
    } catch (e) { throw new AppError('DATABASE', e); }
  }
}
