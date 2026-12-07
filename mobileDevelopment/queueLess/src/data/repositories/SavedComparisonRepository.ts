import type { Db } from '../migrations/database';
import { AppError } from '../../errors/AppError';
import { lazySupabaseTables, pushRows, type CloudTables } from '../../utils/cloudTables';

export type SavedComparison = { id: string; bestId: string; bestName: string; otherId: string; otherName: string; savedMin: number; savedAt: number };

export interface ISavedComparisonRepository {
  list(): Promise<SavedComparison[]>;
  add(c: Omit<SavedComparison, 'id' | 'savedAt'>): Promise<boolean>;
  syncPending(): Promise<number>;
}

type Row = { id: string; best_id: string; best_name: string; other_id: string; other_name: string; saved_min: number; saved_at: number };
const map = (r: Row): SavedComparison => ({ id: r.id, bestId: r.best_id, bestName: r.best_name, otherId: r.other_id, otherName: r.other_name, savedMin: r.saved_min, savedAt: r.saved_at });

/** Saved branch comparisons (Hana's Comparison screen): kept on the phone first (SQLite), then backed up to Supabase when there is internet. */
export class SavedComparisonRepository implements ISavedComparisonRepository {
  private syncing = false;
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {}

  async list() {
    try {
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM saved_comparisons ORDER BY saved_at DESC LIMIT 50');
      this.syncPending().catch(() => {}); // good moment to send comparisons that were saved offline
      return rows.map(map);
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  /** Saves one comparison. Returns false if the same two branches were already saved (so the same pair is not stored twice). */
  async add(c: Omit<SavedComparison, 'id' | 'savedAt'>) {
    try {
      const old = await this.db.getFirstAsync<{ id: string }>('SELECT id FROM saved_comparisons WHERE best_id = ? AND other_id = ?', [c.bestId, c.otherId]);
      if (old) return false;
      const now = Date.now();
      await this.db.runAsync(
        'INSERT INTO saved_comparisons (id, best_id, best_name, other_id, other_name, saved_min, saved_at, synced) VALUES (?,?,?,?,?,?,?,0)',
        [`c-${now}`, c.bestId, c.bestName, c.otherId, c.otherName, c.savedMin, now]);
      this.syncPending().catch(() => {}); // not awaited: the user never waits for the internet
      return true;
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async syncPending(): Promise<number> {
    if (this.syncing) return 0;
    this.syncing = true;
    try {
      const rows = await this.db.getAllAsync<Row>('SELECT * FROM saved_comparisons WHERE synced = 0 ORDER BY saved_at LIMIT 50');
      return await pushRows(this.cloud, 'saved_comparisons', rows,
        (r) => ({ id: r.id, best_id: r.best_id, best_name: r.best_name, other_id: r.other_id, other_name: r.other_name, saved_min: r.saved_min, saved_at: r.saved_at }),
        async (sent) => { for (const r of sent) await this.db.runAsync('UPDATE saved_comparisons SET synced = 1 WHERE id = ?', [r.id]); });
    } catch (e) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('Sync of saved_comparisons failed:', e); // visible while developing; the user never sees it
      return 0;
    } finally {
      this.syncing = false;
    }
  }
}
