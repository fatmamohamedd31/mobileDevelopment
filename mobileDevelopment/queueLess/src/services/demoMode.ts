/* Demo location choice (Real GPS / Home / BUE), saved on the phone so it is still there after the app is closed.
   The default is DEMO_PLACE in src/config/demo.ts. The switch for it is on the Profile screen. */
import 'expo-sqlite/localStorage/install'; // gives the app a small key-value store (same one the Supabase session uses)
import { DEMO_PLACE, type DemoPlace } from '../config/demo';

const KEY = 'queueless.demoPlace';
const VALID: DemoPlace[] = ['off', 'home', 'bue'];

export function getDemoPlace(): DemoPlace {
  try {
    const saved = localStorage.getItem(KEY);
    return VALID.includes(saved as DemoPlace) ? (saved as DemoPlace) : DEMO_PLACE;
  } catch {
    return DEMO_PLACE; // storage not available: use the default
  }
}

export function setDemoPlace(place: DemoPlace): void {
  try { localStorage.setItem(KEY, place); } catch { /* not saved: the choice only lasts until the app closes */ }
}
