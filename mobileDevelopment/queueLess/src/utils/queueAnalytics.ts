import type { Slot, WaitLevel } from '../models/types'; 
import { TIME_SLOTS } from '../models/types'; 
  
export const waitLevel = (min: number): WaitLevel => (min < 15 ? 'Low' : min < 30 ? 'Medium' : 'High'); 
  
/** Slot with the smallest wait; earliest slot wins ties. Returns null for no data. */ 
export function findBestSlot(slots: Slot[]): Slot | null { 
  if (!slots.length) return null; 
  return slots.reduce((best, s) => (s.wait < best.wait ? s : best)); 
} 
  
export const averageWait = (slots: Slot[]) => 
  slots.length ? Math.round(slots.reduce((a, s) => a + s.wait, 0) / slots.length) : 0; 
  
/** Rough number of people ahead, assuming ~3 minutes of service per person. */ 
export const peopleAhead = (waitMin: number, minutesPerPerson = 3) => 
  Math.max(0, Math.round(waitMin / minutesPerPerson)); 
  
// Typical bank-day profile (index = TIME_SLOTS index), peaks around lunch. 
const BASE = [8, 12, 25, 38, 45, 20, 14, 10]; 
const DAY_FACTOR = [1.0, 0.95, 1.0, 1.05, 0.8, 0.6, 0.5]; // Mon..Sun 
  
/** Deterministic wait estimate (no real queue API exists, so this is modelled). */ 
export function buildSlots(branchSeed: number, dayIndex: number): Slot[] { 
  const branchFactor = 0.85 + ((branchSeed * 37) % 30) / 100; // 0.85..1.14 
  return TIME_SLOTS.map((time, i) => { 
    const wait = Math.max(3, Math.round(BASE[i] * (DAY_FACTOR[dayIndex % 7] ?? 1) * branchFactor)); 
    return { time, wait, level: waitLevel(wait) }; 
  }); 
} 
  
export function seedFromId(id: string): number { 
  let h = 0; 
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; 
  return h % 1000; 
}