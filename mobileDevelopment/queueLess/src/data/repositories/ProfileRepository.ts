import type { Db } from '../migrations/database'; 
import { AppError } from '../../errors/AppError';
import type { Favourite, ProfilePrefs } from '../../models/types';

export interface IProfileRepository {
  getProfile(): Promise<{ name: string; email: string }>;
  getPrefs(): Promise<ProfilePrefs>;
  setPref(key: keyof ProfilePrefs, value: boolean): Promise<void>;
  listFavourites(): Promise<Favourite[]>;
  addFavourite(f: Favourite): Promise<void>;
  removeFavourite(id: string): Promise<void>;
  clearSession(): Promise<void>;
}

const DEFAULT_PREFS: ProfilePrefs = { alerts: true, bestTime: true, reminders: false };
const KEY = (k: string) => `profile.${k}`; // stored in the shared preferences table

export class ProfileRepository implements IProfileRepository {
  constructor(private db: Db) {}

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
    await this.db.runAsync('INSERT OR IGNORE INTO favourites VALUES (?,?,?,?)', ['seed-nbe', 'NBE — Zamalek', 'Bank', now]);
    await this.db.runAsync('INSERT OR IGNORE INTO favourites VALUES (?,?,?,?)', ['seed-dokki', 'Dokki Civil Registry', 'Government', now]);
    await this.db.runAsync('INSERT OR REPLACE INTO preferences (key, value) VALUES (?,?)',
[KEY('favouritesSeeded'), '1']);
  }

  async listFavourites() {
    try {
      await this.seedIfNeeded();





      return await this.db.getAllAsync<Favourite>('SELECT id, name, category FROM favourites ORDER BY added_at, name');
    } catch (e) { throw new AppError('DATABASE', e); }
  }

  async addFavourite(f: Favourite) {
    try { await this.db.runAsync('INSERT OR IGNORE INTO favourites VALUES (?,?,?,?)', [f.id, f.name, f.category, Date.now()]); }
    catch (e) { throw new AppError('DATABASE', e); }
  }

    async removeFavourite(id: string) {
      try { await this.db.runAsync('DELETE FROM favourites WHERE id = ?', [id]); }
      catch (e) { throw new AppError('DATABASE', e); }
    }

    /** Log out: forgets the local profile settings and favourites. Visit history is kept. */
    async clearSession() {
      try {
        await this.db.runAsync("DELETE FROM preferences WHERE key LIKE 'profile.%'");
        await this.db.runAsync('DELETE FROM favourites');
      } catch (e) { throw new AppError('DATABASE', e); }
    }
}
