import type { Coordinates } from '../models/types';

/* DEMO SWITCH (for testing at home and for the presentation at the university).
   When DEMO_PLACE is 'home' or 'bue', the app does not read the real GPS. It uses a fixed place instead.
   The branches are still the REAL ones from the Google Places API around that place, and the 200 m check-in rule is NOT changed.
   Because the real branches can be more than 200 m away, "stand at the nearest branch" (below) puts the user at the nearest real branch,
   so Check in can be tested in both places. Nothing else is faked.
   For real use, set DEMO_PLACE to 'off' and the app goes back to the real GPS. */
export type DemoPlace = 'off' | 'home' | 'bue';

export const DEMO_PLACE: DemoPlace = 'bue'; // change this one word: 'home' | 'bue' | 'off'

// true: the user stands at the nearest real branch (Check in works). false: the user stands exactly at the place below.
export const DEMO_STAND_AT_NEAREST_BRANCH = true;

export const DEMO_PLACES: Record<Exclude<DemoPlace, 'off'>, Coordinates> = {
  home: { latitude: 30.06255, longitude: 31.409739 }, // Compound Taj Sultan, Nasr City
  bue: { latitude: 30.11778, longitude: 31.60639 }, // The British University in Egypt, El Shorouk
};
