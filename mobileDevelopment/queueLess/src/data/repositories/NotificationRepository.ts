import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError'; 
import type { AppNotification, Preferences } from '../../models/types'; 
  
export interface INotificationRepository { 
  list(): Promise<AppNotification[]>; 
  add(n: Omit<AppNotification, 'id' | 'createdAt' | 'unread'>): Promise<void>; 
  markAllRead(): Promise<void>; 
  markRead(id: string): Promise<void>; 
  getPreferences(): Promise<Preferences>; 
  setPreference(key: keyof Preferences, value: boolean): Promise<void>; 
} 
  
const DEFAULT_PREFS: Preferences = { queueAlerts: true, quietBranchAlerts: true, visitReminders: true }; 
type Row = { id: string; title: string; description: string; category: AppNotification['category']; created_at: 
number; unread: number }; 
export class NotificationRepository implements INotificationRepository { 
  constructor(private db: Db) {} 
  
  /** Seeds the sample alerts from the design on first launch only. */ 
  async seedIfEmpty() { 
    const c = await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM notifications'); 
    if ((c?.n ?? 0) > 0) return; 
    const now = Date.now(); 
    const rows: [string, string, string, string, number, number][] = [ 
      ['1', 'Queue is getting shorter', 'Nasr City Branch now has an estimated 10-minute wait.', 'quiet', now - 5 
* 60e3, 1], 
      ['2', 'Queue status changed', 'New Cairo Branch is busier than it was earlier.', 'queue', now - 25 * 60e3, 
1], 
      ['3', 'Upcoming visit', 'Remember to check the queue before leaving for your visit.', 'reminder', now - 24 * 
3600e3, 0], 
      ['4', 'A quieter time is available', 'Maadi Branch may be less busy later this afternoon.', 'quiet', now - 
26 * 3600e3, 0], 
    ]; 
    for (const r of rows) await this.db.runAsync('INSERT INTO notifications VALUES (?,?,?,?,?,?)', r); 
  } 
  
  async list() { 
    try { 
      await this.seedIfEmpty(); 
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM notifications ORDER BY created_at DESC'); 
      return rows.map(r => ({ id: r.id, title: r.title, description: r.description, category: r.category, 
createdAt: r.created_at, unread: r.unread === 1 })); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async add(n: Omit<AppNotification, 'id' | 'createdAt' | 'unread'>) { 
    try { 
      await this.db.runAsync('INSERT INTO notifications VALUES (?,?,?,?,?,1)', 
        [`${Date.now()}`, n.title, n.description, n.category, Date.now()]); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async markAllRead() { 
    try { await this.db.runAsync('UPDATE notifications SET unread = 0'); } 
    catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async markRead(id: string) { 
    try { await this.db.runAsync('UPDATE notifications SET unread = 0 WHERE id = ?', [id]); } 
    catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async getPreferences(): Promise<Preferences> { 
    try { 
      const rows = await this.db.getAllAsync<{ key: string; value: string }>('SELECT * FROM preferences'); 
      const p = { ...DEFAULT_PREFS }; 
      for (const r of rows) if (r.key in p) (p as any)[r.key] = r.value === '1'; 
      return p;
        } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async setPreference(key: keyof Preferences, value: boolean) { 
    try { await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)', [key, value ? 
'1' : '0']); } 
    catch (e) { throw new AppError('DATABASE', e); } 
  } 
} 