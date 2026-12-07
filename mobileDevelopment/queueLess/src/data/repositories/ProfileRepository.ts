import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import type { Favourite, ProfilePrefs } from '../../models/types';
import { lazySupabaseTables, SHARED_SCREEN_TABLES, type CloudTables } from '../../utils/cloudTables';

export interface IProfileRepository {
  getProfile(): Promise<{ name: string; email: string }>;
  setProfile(name: string, email: string): Promise<void>;
  getPrefs(): Promise<ProfilePrefs>;
  setPref(key: keyof ProfilePrefs, value: boolean): Promise<void>;
  listFavourites(): Promise<Favourite[]>;
  addFavourite(f: Favourite): Promise<void>;
  removeFavourite(id: string): Promise<void>;
  syncPending(): Promise<number>;
  deleteAllMine(): Promise<boolean>;
  clearSession(): Promise<void>;
}

const DEFAULT_PREFS: ProfilePrefs = { alerts: true, bestTime: true, reminders: false };
const KEY = (k: string) => `profile.${k}`; // stored in the shared preferences table

export class ProfileRepository implements IProfileRepository {
  private syncing = false; // true while a sync runs, so two syncs never run at the same time
  constructor(private db: Db, private cloud: CloudTables = lazySupabaseTables) {}

  private async get(key: string): Promise<string | null> {
    const r = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', [KEY(key)]);
    return r?.value ?? null;
  }

  async getProfile() {
    try {
      // There is no sign-in screen in this phase, so the profile is local and has defaults.
      return { name: (await this.get('name')) ?? 'Salma', email: (await this.get('email')) ??
'salma@example.com' };
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  /** Saves the name and email shown on the Profile screen (kept in the shared preferences table). */
  async setProfile(name: string, email: string) {
    try {
      await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)', [KEY('name'), name]);
      await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)', [KEY('email'), email]);
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async getPrefs(): Promise<ProfilePrefs> {
    try {
      const p = { ...DEFAULT_PREFS };
      for (const k of Object.keys(p) as (keyof ProfilePrefs)[]) {
        const v = await this.get(k);
        if (v !== null) p[k] = v === '1';
      }
      return p;
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async setPref(key: keyof ProfilePrefs, value: boolean) {
    try { await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)', [KEY(key), value ? '1' : '0']); }
    catch (e) { throw new AppError('DATABASE', e); }
  }

  /** First launch only: two sample favourites, because no screen adds favourites yet (addFavourite is ready for one). */
  private async seedIfNeeded() {
    if (await this.get('favouritesSeeded')) return;
    const now = Date.now();
    await this.db.runAsync('INSERT OR IGNORE INTO favourites (id, name, category, added_at, synced) VALUES (?,?,?,?,1)', ['seed-nbe', 'NBE — Zamalek', 'Bank', now]);
    await this.db.runAsync('INSERT OR IGNORE INTO favourites (id, name, category, added_at, synced) VALUES (?,?,?,?,1)', ['seed-dokki', 'Dokki Civil Registry', 'Government', now]);
    await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)',
[KEY('favouritesSeeded'), '1']);
  }

  async listFavourites() {
    try {
      await this.seedIfNeeded();
      this.syncPending().catch(() => {}); // a good moment to send the favourites that are still waiting
      return await this.db.getAllAsync<Favourite>('SELECT id, name, category FROM favourites ORDER BY added_at, name');
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async addFavourite(f: Favourite) {
    try { await this.db.runAsync('INSERT OR IGNORE INTO favourites (id, name, category, added_at, synced) VALUES (?,?,?,?,0)', [f.id, f.name, f.category, Date.now()]); }
    catch (e) { throw new AppError('DATABASE', e); }
    this.syncPending().catch(() => {}); // not awaited: the user never waits for the internet
  }

  async removeFavourite(id: string) {
    try { await this.db.runAsync('DELETE FROM favourites WHERE id = ?', [id]); }
    catch (e) { throw new AppError('DATABASE', e); }
    this.cloud.remove('favourites', id).catch(() => {}); // best effort: offline, the backup copy stays until it is removed again
  }

  /** Lab 6, Part 6: send every favourite that waits (synced = 0), then mark it synced = 1. The two sample favourites are marked synced = 1 from the start. */
  async syncPending(): Promise<number> {
    if (this.syncing) return 0;
    this.syncing = true;
    try {
      const rows = await this.db.getAllAsync<{ id: string; name: string; category: string; added_at: number }>(
        "SELECT id, name, category, added_at FROM favourites WHERE synced = 0 AND id NOT LIKE 'seed-%' ORDER BY added_at LIMIT 50");
      if (rows.length === 0) return 0;
      await this.cloud.upload('favourites', rows);
      for (const r of rows) await this.db.runAsync('UPDATE favourites SET synced = 1 WHERE id = ?', [r.id]);
      return rows.length;
    } catch {
      return 0;
    } finally {
      this.syncing = false;
    }
  }

    /** Privacy: deletes all favourites from the phone, and your cloud copies of favourites, planned visits, alerts, settings, searches and comparisons. Returns false if the cloud copy could not be deleted (offline). */
    async deleteAllMine(): Promise<boolean> {
      try { await this.db.runAsync('DELETE FROM favourites'); }
      catch (e) { throw new AppError('DATABASE', e); }
      // the cloud copies of favourites AND of what the other screens saved (planned visits, alerts, settings, searches, comparisons)
      const results = await Promise.allSettled(['favourites' as const, ...SHARED_SCREEN_TABLES].map((t) => this.cloud.removeAll(t)));
      return results.every((r) => r.status === 'fulfilled');
    }

    /** Log out: forgets the local profile settings and favourites. Visit history is kept. */
    async clearSession() {
      try {
        await this.db.runAsync("DELETE FROM preferences WHERE key LIKE 'profile.%'");
        await this.db.runAsync('DELETE FROM favourites');
      } catch (e) { throw new AppError('DATABASE', e); }
    }
}
