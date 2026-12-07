import type { Db } from '../migrations/database';
import { AppError } from '../../errors/AppError';
import { lazySupabaseTables, pushRows, type CloudTables } from '../../utils/cloudTables';
import { cleanSearch, continuesSearch } from '../../utils/searchHistory';

export interface IRecentSearchRepository {
  list(limit?: number): Promise<{ id: string; query: string }[]>;
  add(raw: string): Promise<void>;
  clear(): Promise<void>;
  syncPending(): Promise<number>;
}

type Row = { id: string; query: string; searched_at: number };
const KEEP = 20; // the phone keeps the last 20 searches
const TYPING_WINDOW_MS = 30_000; // a longer text typed within 30 s replaces the earlier part of the same search

/** Recent searches of the Search screen: saved on the phone first (SQLite), then backed up to Supabase when there is internet. */
export class RecentSearchRepository implements IRecentSearchRepository {
  private syncing = false;
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {}

  async list(limit = 5) {
    try {
      const rows = await this.db.getAllAsync<Row>('SELECT id, query, searched_at FROM recent_searches ORDER BY searched_at DESC LIMIT ?', [limit]);
      this.syncPending().catch(() => {}); // good moment to send searches that were made offline
      return rows.map((r) => ({ id: r.id, query: r.query }));
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async add(raw: string) {
    const q = cleanSearch(raw);
    if (!q) return;
    try {
      const now = Date.now();
      const last = await this.db.getFirstAsync<Row>('SELECT id, query, searched_at FROM recent_searches ORDER BY searched_at DESC LIMIT 1');
      const same = await this.db.getFirstAsync<Row>('SELECT id, query, searched_at FROM recent_searches WHERE LOWER(query) = LOWER(?)', [q]);
      if (same) {
        await this.db.runAsync('UPDATE recent_searches SET searched_at = ?, synced = 0 WHERE id = ?', [now, same.id]); // same search again: move it to the top
      } else if (last && now - last.searched_at < TYPING_WINDOW_MS && continuesSearch(last.query, q)) {
        await this.db.runAsync('UPDATE recent_searches SET query = ?, searched_at = ?, synced = 0 WHERE id = ?', [q, now, last.id]); // still typing the same search
      } else {
        await this.db.runAsync('INSERT INTO recent_searches (id, query, searched_at, synced) VALUES (?,?,?,0)', [`s-${now}`, q, now]);
        await this.db.runAsync(
          'DELETE FROM recent_searches WHERE id NOT IN (SELECT id FROM recent_searches ORDER BY searched_at DESC LIMIT ?)', [KEEP]);
      }
      this.syncPending().catch(() => {}); // not awaited: the user never waits for the internet
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  /** "Clear": removes the searches from the phone and, if online, from Supabase (otherwise the cloud copy waits for the next clear). */
  async clear() {
    try { await this.db.runAsync('DELETE FROM recent_searches'); }
    catch (e) { throw new AppError('DATABASE', e); }
    this.cloud.removeAll('recent_searches').catch(() => {});
  }

  async syncPending(): Promise<number> {
    if (this.syncing) return 0;
    this.syncing = true;
    try {
      const rows = await this.db.getAllAsync<Row>('SELECT id, query, searched_at FROM recent_searches WHERE synced = 0 ORDER BY searched_at LIMIT 50');
      return await pushRows(this.cloud, 'recent_searches', rows,
        (r) => ({ id: r.id, query: r.query, searched_at: r.searched_at }),
        // a row that was used again during the upload keeps synced = 0 and is sent again next time
        async (sent) => { for (const r of sent) await this.db.runAsync('UPDATE recent_searches SET synced = 1 WHERE id = ? AND searched_at = ?', [r.id, r.searched_at]); });
    } catch (e) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('Sync of recent_searches failed:', e); // visible while developing; the user never sees it
      return 0;
    } finally {
      this.syncing = false;
    }
  }
}
