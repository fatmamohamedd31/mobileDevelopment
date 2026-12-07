import * as Location from 'expo-location';
import { ENV } from '../config/env';
import { AppError } from '../errors/AppError';
import type { Coordinates } from '../models/types';
/** Device GPS (hardware feature). Throws AppError with a user-friendly code. */
export async function getCurrentCoordinates(timeoutMs = 7000): Promise<Coordinates> {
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
