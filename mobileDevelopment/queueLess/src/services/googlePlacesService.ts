import { ENV } from '../config/env';
import { AppError, toAppError } from '../errors/AppError';
import type { Category, Coordinates } from '../models/types';
export type PlaceResult = {
 id: string; name: string; address: string; location: Coordinates;
 rating: number | null; openNow: boolean | null; weekdayText: string[];
};
const PLACES_URL = 'https://places.googleapis.com/v1/places:searchNearby';
const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';
const TYPES: Record<Category, string[]> = {
 Bank: ['bank'],
 Clinic: ['doctor', 'hospital'],
 Government: ['local_government_office'],
};
// ---- tiny TTL cache so repeated screen visits do not burn API quota ----
const cache = new Map<string, { at: number; value: unknown }>();
const fromCache = <T,>(k: string): T | null => {
 const hit = cache.get(k);
 return hit && Date.now() - hit.at < ENV.CACHE_TTL_MS ? (hit.value as T) : null;
};
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** fetch with timeout (AbortController), retry + exponential backoff on 429/5xx/network. */
async function request(url: string, init: RequestInit, attempt = 0): Promise<any> {
 if (!ENV.GOOGLE_MAPS_API_KEY) throw new AppError('API_KEY_MISSING');
 const ctrl = new AbortController();
 const timer = setTimeout(() => ctrl.abort(), ENV.REQUEST_TIMEOUT_MS);
 try {
 const res = await fetch(url, { ...init, signal: ctrl.signal });
 if (res.status === 429) throw new AppError('QUOTA');
 if (res.status === 403 || res.status === 401) throw new AppError('API_KEY_MISSING', await res.text());
 if (res.status >= 500) throw new AppError('NETWORK', `HTTP ${res.status}`);
 if (!res.ok) throw new AppError('BAD_RESPONSE', await res.text());
 try { return await res.json(); } catch (e) { throw new AppError('BAD_RESPONSE', e); }
 } catch (e) {
 const err = toAppError(e);
 const retryable = ['NETWORK', 'TIMEOUT', 'QUOTA'].includes(err.code);
 if (retryable && attempt < ENV.MAX_RETRIES) {
 await sleep(400 * 2 ** attempt);
 return request(url, init, attempt + 1);
 }
 throw err;
 } finally {
 clearTimeout(timer);
 }
}
/** Google Places API (New) – Nearby Search. Validates every field before returning. */
export async function searchNearby(center: Coordinates, category: Category, radiusM = 5000):
Promise<PlaceResult[]> {
 const key = `n:${center.latitude.toFixed(3)},${center.longitude.toFixed(3)}:${category}:${radiusM}`;
 const cached = fromCache<PlaceResult[]>(key);
 if (cached) return cached;
 const json = await request(PLACES_URL, {
 method: 'POST',
 headers: {
 'Content-Type': 'application/json',
 'X-Goog-Api-Key': ENV.GOOGLE_MAPS_API_KEY,
 'X-Goog-FieldMask':
'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.currentOpeningHours',
 },
 body: JSON.stringify({
 includedTypes: TYPES[category],
 maxResultCount: 10,
 rankPreference: 'DISTANCE',
 locationRestriction: { circle: { center, radius: radiusM } },
 }),
 });
 if (json == null || (json.places !== undefined && !Array.isArray(json.places))) throw new
AppError('BAD_RESPONSE');
 const places: PlaceResult[] = (json.places ?? [])
 .filter((p: any) => p?.id && p?.displayName?.text && typeof p?.location?.latitude === 'number')
 .map((p: any) => ({
 id: String(p.id),
 name: String(p.displayName.text),
 address: String(p.formattedAddress ?? ''),
 location: { latitude: p.location.latitude, longitude: p.location.longitude },
 rating: typeof p.rating === 'number' ? p.rating : null,
 openNow: typeof p.currentOpeningHours?.openNow === 'boolean' ? p.currentOpeningHours.openNow : null,
 weekdayText: Array.isArray(p.currentOpeningHours?.weekdayDescriptions) ?
p.currentOpeningHours.weekdayDescriptions : [],
 }));
 cache.set(key, { at: Date.now(), value: places });
 return places;
}
/** Google Routes API – walking time/distance from the user to a branch. */
export async function walkingRoute(from: Coordinates, to: Coordinates): Promise<{ minutes: number; meters:
number }> {
 const key =
`r:${from.latitude.toFixed(4)},${from.longitude.toFixed(4)}>${to.latitude.toFixed(4)},${to.longitude.toFixed(4)}`;
 const cached = fromCache<{ minutes: number; meters: number }>(key);
 if (cached) return cached;
 const json = await request(ROUTES_URL, {
 method: 'POST',
 headers: {
 'Content-Type': 'application/json',
 'X-Goog-Api-Key': ENV.GOOGLE_MAPS_API_KEY,
 'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
 },
 body: JSON.stringify({
 origin: { location: { latLng: from } },
 destination: { location: { latLng: to } },
 travelMode: 'WALK',
 }),
 });
 const r = json?.routes?.[0];
 const seconds = Number.parseInt(String(r?.duration ?? '').replace('s', ''), 10); // e.g. 612s
 if (!r || Number.isNaN(seconds) || typeof r.distanceMeters !== 'number') throw new AppError('BAD_RESPONSE');
 const value = { minutes: Math.max(1, Math.round(seconds / 60)), meters: r.distanceMeters };
 cache.set(key, { at: Date.now(), value });
 return value;
}
