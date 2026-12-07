import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError'; 
import type { AppNotification, Preferences } from '../../models/types'; 
import { lazySupabaseTables, pushRows, type CloudTables } from '../../utils/cloudTables'; 
  
export interface INotificationRepository { 
  list(): Promise<AppNotification[]>; 
  add(n: Omit<AppNotification, 'id' | 'createdAt' | 'unread'>): Promise<void>; 
  markAllRead(): Promise<void>; 
  markRead(id: string): Promise<void>; 
  getPreferences(): Promise<Preferences>; 
  setPreference(key: keyof Preferences, value: boolean): Promise<void>; 
} 
  
const SEED_IDS = ['1', '2', '3', '4']; // the sample alerts from the design: they are not real, so they are never sent to the cloud 
const PREF_KEYS = ['queueAlerts', 'quietBranchAlerts', 'visitReminders']; // the profile.* keys (name, email) stay on the phone 
const DEFAULT_PREFS: Preferences = { queueAlerts: true, quietBranchAlerts: true, visitReminders: true }; 
type Row = { id: string; title: string; description: string; category: AppNotification['category']; created_at: 
number; unread: number }; 
export class NotificationRepository implements INotificationRepository { 
  private syncing = false; 
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {} 
  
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
    for (const r of rows) await this.db.runAsync( 
      'INSERT INTO notifications (id, title, description, category, created_at, unread, synced) VALUES (?,?,?,?,?,?,1)', r); 
  } 
  
  async list() { 
    try { 
      await this.seedIfEmpty(); 
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM notifications ORDER BY created_at DESC'); 
      this.syncPending().catch(() => {}); // good moment to send alerts and settings that changed offline 
      return rows.map(r => ({ id: r.id, title: r.title, description: r.description, category: r.category, 
createdAt: r.created_at, unread: r.unread === 1 })); 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async add(n: Omit<AppNotification, 'id' | 'createdAt' | 'unread'>) { 
    try { 
      await this.db.runAsync( 
        'INSERT INTO notifications (id, title, description, category, created_at, unread, synced) VALUES (?,?,?,?,?,1,0)', 
        [`${Date.now()}`, n.title, n.description, n.category, Date.now()]); 
      this.syncPending().catch(() => {}); // not awaited: the user never waits for the internet 
    } catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async markAllRead() { 
    try { 
      await this.db.runAsync('UPDATE notifications SET unread = 0, synced = 0 WHERE unread = 1'); 
      this.syncPending().catch(() => {}); 
    } 
    catch (e) { throw new AppError('DATABASE', e); } 
  } 
  
  async markRead(id: string) { 
    try { 
      await this.db.runAsync('UPDATE notifications SET unread = 0, synced = 0 WHERE id = ? AND unread = 1', [id]); 
      this.syncPending().catch(() => {}); 
    } 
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
    try { 
      await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value, synced) VALUES (?,?,0)', [key, value ? '1' : '0']); 
      this.syncPending().catch(() => {}); 
    } 
    catch (e) { throw new AppError('DATABASE', e); } 
  } 

  /** Sends the alerts and the three settings that are not in Supabase yet (synced = 0). Never throws, so the Alerts screen cannot break. */ 
  async syncPending(): Promise<number> { 
    if (this.syncing) return 0; 
    this.syncing = true; 
    try { 
      const notes = await this.db.getAllAsync<Row>( 
        `SELECT * FROM notifications WHERE synced = 0 AND id NOT IN (${SEED_IDS.map(() => '?').join(',')}) ORDER BY created_at LIMIT 50`, SEED_IDS); 
      const sentNotes = await pushRows(this.cloud, 'notifications', notes, 
        (r) => ({ id: r.id, title: r.title, description: r.description, category: r.category, created_at: r.created_at, unread: r.unread }), 
        // only rows that did not change while the upload was running are marked as sent 
        async (sent) => { for (const r of sent) await this.db.runAsync('UPDATE notifications SET synced = 1 WHERE id = ? AND unread = ?', [r.id, r.unread]); }); 
      const prefs = await this.db.getAllAsync<{ key: string; value: string }>( 
        `SELECT key, value FROM preferences WHERE synced = 0 AND key IN (${PREF_KEYS.map(() => '?').join(',')})`, PREF_KEYS); 
      const sentPrefs = await pushRows(this.cloud, 'user_preferences', prefs, 
        (r) => ({ id: r.key, value: r.value }), 
        async (sent) => { for (const r of sent) await this.db.runAsync('UPDATE preferences SET synced = 1 WHERE key = ? AND value = ?', [r.key, r.value]); }); 
      return sentNotes + sentPrefs; 
    } catch (e) { 
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('Sync of alerts/settings failed:', e); // visible while developing; the user never sees it 
      return 0; // offline: the rows keep synced = 0 and go out on the next try 
    } finally { 
      this.syncing = false; 
    } 
  } 
} 
