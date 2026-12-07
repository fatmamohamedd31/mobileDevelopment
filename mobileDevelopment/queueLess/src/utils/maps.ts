// Pure helpers for the map card (no React Native imports, so they run in unit tests).
export type LatLng = { latitude: number; longitude: number };

/** Branch names from Google can come back in Arabic; the app is English-only, so such places are hidden. */
export const hasArabic = (text: string): boolean => /[؀-ۿݐ-ݿ]/.test(text);

/** 850 -> "850 m", 1100 -> "1.1 km". Used for both the straight-line and the walking-route distance. */
export const formatDistance = (meters: number): string =>
  meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;

/** Google Maps universal link: opens the Google Maps app (or the website) with walking directions. */
export const directionsUrl = (to: LatLng): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${to.latitude},${to.longitude}&travelmode=walking`;

/** The map region that fits both points with some margin (never closer than a few streets). */
export function regionFor(branch: LatLng, user: LatLng | null) {
  const points = user ? [branch, user] : [branch];
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const span = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
  const delta = Math.max(span * 2.4, 0.006);
  return {
    latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
    longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
    latitudeDelta: delta,
    longitudeDelta: delta,
  };
}
