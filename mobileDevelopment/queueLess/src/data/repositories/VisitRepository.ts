import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError'; 
import type { PlannedVisit } from '../../models/types'; 
  
export interface IVisitRepository { 
  list(): Promise<PlannedVisit[]>; 
  add(v: PlannedVisit): Promise<void>; 
  remove(id: string): Promise<PlannedVisit | null>; 
} 
  
type Row = { id: string; branch_id: string; branch: string; date_iso: string; label: string; time: string; 
notification_id: string | null }; 
const map = (r: Row): PlannedVisit => ({ id: r.id, branchId: r.branch_id, branch: r.branch, dateISO: r.date_iso, 
label: r.label, time: r.time, notificationId: r.notification_id }); 
  
export class VisitRepository implements IVisitRepository { 
  constructor(private db: Db) {} 
  
  async list() { 
    try { 
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM visits ORDER BY date_iso, time'); 
      return rows.map(map); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async add(v: PlannedVisit) { 
    try { 
      await this.db.runAsync( 
        'INSERT INTO visits (id, branch_id, branch, date_iso, label, time, notification_id, created_at) VALUES (?,?,?,?,?,?,?,?)', 
        [v.id, v.branchId, v.branch, v.dateISO, v.label, v.time, v.notificationId, Date.now()]); 
    } catch (e) {
      if (/UNIQUE/i.test(String((e as Error).message))) throw new AppError('VALIDATION', e, 'You already planned this visit.');
      throw new AppError('DATABASE', e); 
    }
  } 
  
  async remove(id: string) { 
    try { 
      const row = await this.db.getFirstAsync<Row>('SELECT * FROM visits WHERE id = ?', [id]); 
      if (!row) return null; 
      await this.db.runAsync('DELETE FROM visits WHERE id = ?', [id]); 
      return map(row); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
} 