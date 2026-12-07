import * as Location from 'expo-location';
import { ENV } from '../config/env';
import { DEMO_PLACES, DEMO_STAND_AT_NEAREST_BRANCH, type DemoPlace } from '../config/demo';
import { getDemoPlace } from './demoMode';
import { searchNearby } from './googlePlacesService';
import { haversineKm } from '../utils/geo';
import { AppError } from '../errors/AppError';
import type { Coordinates } from '../models/types';
/* Demo mode: where the user "stands". It is looked up once per place (the answer is kept), so every screen sees the same place. */
const demoSpots: Partial<Record<DemoPlace, Promise<Coordinates>>> = {};
async function nearestRealBranch(base: Coordinates): Promise<Coordinates> {
 const lists = await Promise.all((['Bank', 'Clinic', 'Government'] as const).map((c) => searchNearby(base, c, 3000).catch(() => [])));
 // English names only, because Check in lists only those (same rule as the Check in screen)
 const all = lists.flat().filter((p) => !/[\u0600-\u06FF]/.test(p.name));
 if (all.length === 0) throw new AppError('NETWORK'); // nothing found (offline?): do not keep this answer, try again next time
 return all.reduce((best, p) => (haversineKm(base, p.location) < haversineKm(base, best.location) ? p : best)).location;
}
function demoCoordinates(place: 'home' | 'bue'): Promise<Coordinates> {
 const base = DEMO_PLACES[place];
 if (!DEMO_STAND_AT_NEAREST_BRANCH) return Promise.resolve(base);
 demoSpots[place] ??= nearestRealBranch(base).catch(() => { delete demoSpots[place]; return base; });
 return demoSpots[place]!;
}
/** Device GPS (hardware feature). Throws AppError with a user-friendly code. */
export async function getCurrentCoordinates(timeoutMs = 7000): Promise<Coordinates> {
 const demo = getDemoPlace(); // chosen with the Demo location buttons on the Profile screen
 if (demo !== 'off') return demoCoordinates(demo); // demo mode: a fixed place instead of the real GPS, see src/config/demo.ts
 const { status } = await Location.requestForegroundPermissionsAsync();
 if (status !== 'granted') throw new AppError('PERMISSION_DENIED');
 if (!(await Location.hasServicesEnabledAsync())) throw new AppError('LOCATION_UNAVAILABLE');
 try {
 const pos = await Promise.race([
 Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
 new Promise<never>((_, rej) => setTimeout(() => rej(new AppError('TIMEOUT')), timeoutMs)),
 ]);
 return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
 } catch (e) {
 const last = await Location.getLastKnownPositionAsync();
 if (last) return { latitude: last.coords.latitude, longitude: last.coords.longitude };
 throw e instanceof AppError ? e : new AppError('LOCATION_UNAVAILABLE', e);
 }
}
/** Never throws: falls back to the default (Zamalek) so screens always render. */
export async function getCoordinatesOrDefault(): Promise<{ coords: Coordinates; usedFallback: boolean; error?:
AppError }> {
 try { return { coords: await getCurrentCoordinates(), usedFallback: false }; }
 catch (e) { return { coords: ENV.DEFAULT_LOCATION, usedFallback: true, error: e as AppError }; }
}
