import type { Coordinates } from '../models/types';
const R = 6371; // Earth radius, km
const rad = (d: number) => (d * Math.PI) / 180;
/** Great-circle distance between two coordinates (haversine formula). */
export function haversineKm(a: Coordinates, b: Coordinates): number {
 const dLat = rad(b.latitude - a.latitude);
 const dLon = rad(b.longitude - a.longitude);
 const h = Math.sin(dLat / 2) ** 2 +
 Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
 return 2 * R * Math.asin(Math.sqrt(h));
}
export const formatKm = (km: number) => `${km.toFixed(1)} km`;
export const walkingMinutes = (km: number) => Math.max(1, Math.round((km / 5) * 60)); // 5 km/h