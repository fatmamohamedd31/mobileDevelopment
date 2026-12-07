import type { Db } from '../migrations/database'; 
import { AppError, toAppError } from '../../errors/AppError';
import { searchNearby, walkingRoute, PlaceResult } from '../../services/googlePlacesService';
import { haversineKm } from '../../utils/geo';
import { buildSlots, seedFromId } from '../../utils/queueAnalytics';
import type { Branch, Category, Coordinates, Slot } from '../../models/types';
export interface IBranchRepository {
 getNearby(center: Coordinates, category?: Category | 'All'): Promise<{ branches: Branch[]; warning?: string }>;
 getById(id: string): Promise<Branch | null>;
 slotsFor(branchId: string, dayIndex: number): Slot[];
 walking(from: Coordinates, to: Coordinates): Promise<{ minutes: number; meters: number } | null>;
}
const CATEGORIES: Category[] = ['Bank', 'Clinic', 'Government'];
// Offline seed so the app still works with no network / no API key (matches the UI prototype).
const SEED: Branch[] = [
 { id: 'seed-nbe', name: 'NBE — Zamalek', category: 'Bank', address: '26 July Street, Zamalek, Cairo', location:
{ latitude: 30.0626, longitude: 31.2197 }, distanceKm: 0.8, waitMin: 12, rating: 4.8, openNow: true, hours: '8:30 am – 3:00 pm', source: 'seed' },
 { id: 'seed-misr', name: 'Banque Misr — Dokki', category: 'Bank', address: 'Tahrir Street, Dokki', location:
{ latitude: 30.0386, longitude: 31.2123 }, distanceKm: 1.6, waitMin: 19, rating: 4.4, openNow: true, hours: '8:30 am – 3:00 pm', source: 'seed' },
 { id: 'seed-cib', name: 'CIB — Mohandessin', category: 'Bank', address: 'Lebanon Square, Mohandessin', location:
{ latitude: 30.0561, longitude: 31.2007 }, distanceKm: 2.4, waitMin: 24, rating: 4.3, openNow: true, hours: '8:30 am – 3:00 pm', source: 'seed' },
 { id: 'seed-dokki', name: 'Dokki Civil Registry', category: 'Government', address: 'Dokki, Giza', location:
{ latitude: 30.0381, longitude: 31.2108 }, distanceKm: 2.1, waitMin: 41, rating: 3.9, openNow: true, hours: '8:00 am – 2:00 pm', source: 'seed' },
];
export class BranchRepository implements IBranchRepository {
 private memory = new Map<string, Branch>(SEED.map(b => [b.id, b]));
 // Same place + same category within 3 minutes: reuse the last Google answer, so switching tabs does not call Google every time (that caused HTTP 429).
 private fresh = new Map<string, { at: number; branches: Branch[] }>();
 constructor(private db: Db) {}
 /** Google first -> SQLite cache -> seed. Never throws for connectivity problems. */
 async getNearby(center: Coordinates, category: Category | 'All' = 'All') {
 const wanted = category === 'All' ? CATEGORIES : [category];
 const key = `${category}:${center.latitude.toFixed(3)}:${center.longitude.toFixed(3)}`;
 const hit = this.fresh.get(key);
 if (hit && Date.now() - hit.at < 3 * 60_000) return { branches: hit.branches };
 try {
 const batches = await Promise.all(wanted.map(async c => (await searchNearby(center, c)).map(p =>
this.toBranch(p, c, center))));
 const branches = batches.flat();
 if (!branches.length) return { branches: this.fallback(center, category), warning: 'No results from Google nearby. Showing sample branches.' };
 await this.saveCache(branches);
 branches.forEach(b => this.memory.set(b.id, b));
 this.fresh.set(key, { at: Date.now(), branches });
 return { branches };
 } catch (e) {
 const err = toAppError(e);
 const cached = await this.loadCache(category);
 if (cached.length) return { branches: cached, warning: err.userMessage };
 return { branches: this.fallback(center, category), warning: err.userMessage };
 }
 }
 async getById(id: string) {
 if (this.memory.has(id)) return this.memory.get(id)!;
 const row = await this.db.getFirstAsync<{ json: string }>('SELECT json FROM branch_cache WHERE id = ?', [id]);
 return row ? (JSON.parse(row.json) as Branch) : null;
 }
 slotsFor(branchId: string, dayIndex: number) { return buildSlots(seedFromId(branchId), dayIndex); }
 async walking(from: Coordinates, to: Coordinates) {
 try { return await walkingRoute(from, to); } catch { return null; }
 }
 // ---- helpers ----
 private toBranch(p: PlaceResult, category: Category, center: Coordinates): Branch {
 const distanceKm = haversineKm(center, p.location);
 const slots = buildSlots(seedFromId(p.id), (new Date().getDay() + 6) % 7);
 const hour = Math.min(7, Math.max(0, new Date().getHours() - 9));
 return {
 id: p.id, name: p.name, category, address: p.address, location: p.location,
 distanceKm: Math.round(distanceKm * 10) / 10, waitMin: slots[hour].wait,
 rating: p.rating, openNow: p.openNow ?? true, hours: p.weekdayText[0] ?? '8:30 am – 3:00 pm', source:
'google',
 };
 }
 private fallback(center: Coordinates, category: Category | 'All'): Branch[] {
 return SEED.filter(b => category === 'All' || b.category === category)
 .map(b => ({ ...b, distanceKm: Math.round(haversineKm(center, b.location) * 10) / 10 || b.distanceKm }));
 }
 private async saveCache(list: Branch[]) {
 try {
 await this.db.withTransactionAsync(async () => {
 for (const b of list) await this.db.runAsync('INSERT OR REPLACE INTO branch_cache VALUES (?,?,?)', [b.id,
JSON.stringify(b), Date.now()]);
 });
 } catch (e) { throw new AppError('DATABASE', e); }
 }
 private async loadCache(category: Category | 'All'): Promise<Branch[]> {
 try {
 const rows = await this.db.getAllAsync<{ json: string }>('SELECT json FROM branch_cache ORDER BY cached_at DESC LIMIT 40');
 return rows.map(r => ({ ...(JSON.parse(r.json) as Branch), source: 'cache' as const }))
 .filter(b => category === 'All' || b.category === category);
 } catch { return []; }
 }
}
