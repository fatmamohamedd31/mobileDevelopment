import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError'; 
import type { PlannedVisit } from '../../models/types'; 
import { lazySupabaseTables, pushRows, type CloudTables } from '../../utils/cloudTables'; 
  
export interface IVisitRepository { 
  list(): Promise<PlannedVisit[]>; 
  add(v: PlannedVisit): Promise<void>; 
  remove(id: string): Promise<PlannedVisit | null>; 
} 
  
type Row = { id: string; branch_id: string; branch: string; date_iso: string; label: string; time: string; 
notification_id: string | null; created_at: number }; 
const map = (r: Row): PlannedVisit => ({ id: r.id, branchId: r.branch_id, branch: r.branch, dateISO: r.date_iso, 
label: r.label, time: r.time, notificationId: r.notification_id }); 
  
export class VisitRepository implements IVisitRepository { 
  private syncing = false; 
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {} 
  
  async list() { 
    try { 
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM visits ORDER BY date_iso, time'); 
      this.syncPending().catch(() => {}); // good moment to send visits that were planned offline 
      return rows.map(map); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async add(v: PlannedVisit) { 
    try { 
      await this.db.runAsync( 
        'INSERT INTO visits (id, branch_id, branch, date_iso, label, time, notification_id, created_at) VALUES (?,?,?,?,?,?,?,?)', 
        [v.id, v.branchId, v.branch, v.dateISO, v.label, v.time, v.notificationId, Date.now()]); 
      this.syncPending().catch(() => {}); // not awaited: the user never waits for the internet 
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
      this.cloud.remove('planned_visits', id).catch(() => {}); // best effort: offline, the cloud copy stays until the next try 
      return map(row); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 

  /** Sends the planned visits that are not in Supabase yet (synced = 0). Returns how many were sent. Never throws, so the Planner cannot break. */ 
  async syncPending(): Promise<number> { 
    if (this.syncing) return 0; 
    this.syncing = true; 
    try { 
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM visits WHERE synced = 0 ORDER BY created_at LIMIT 50'); 
      return await pushRows(this.cloud, 'planned_visits', rows, 
        (r) => ({ id: r.id, branch_id: r.branch_id, branch: r.branch, date_iso: r.date_iso, label: r.label, time: r.time, 
          notification_id: r.notification_id, created_at: r.created_at }), 
        async (sent) => { for (const r of sent) await this.db.runAsync('UPDATE visits SET synced = 1 WHERE id = ?', [r.id]); }); 
    } catch (e) { 
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('Sync of planned_visits failed:', e); // visible while developing; the user never sees it 
      return 0; // offline: the rows keep synced = 0 and go out on the next try 
    } finally { 
      this.syncing = false; 
    } 
  } 
} 
