import type { Visit } from '../models/types';

export type VisitFilter = 'All' | 'Clinic' | 'Bank' | 'Government';
export type VisitStats = { visits: number; avg: number; saved: number; days: number[] }; // days[0] = Sunday

/** Weekday (0 = Sunday) of a YYYY-MM-DD date, read in local time (new Date('2026-12-05') would be UTC). */
export function weekdayOf(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export const timeSaved = (v: Visit) => Math.max(0, v.typicalWait - v.actualWait);
export const predictionError = (v: Visit) => v.actualWait - v.predictedWait;
export const formatPredictionError = (diff: number) => (diff === 0 ? 'Exact' : `${diff > 0 ? '+' : ''}${diff} min`);

export const filterVisits = (visits: Visit[], filter: VisitFilter): Visit[] =>
  filter === 'All' ? visits : visits.filter(v => v.category === filter);

/** Numbers shown on the Profile screen. Safe for an empty history (the prototype divided by zero). */
export function computeVisitStats(visits: Visit[]): VisitStats {
  const perDay = new Array<number>(7).fill(0);
  const count = new Array<number>(7).fill(0);
  let total = 0;
  let saved = 0;
  for (const v of visits) {
     const d = weekdayOf(v.date);
     perDay[d] += v.actualWait;
     count[d] += 1;
     total += v.actualWait;
     saved += timeSaved(v);
  }
  return {
     visits: visits.length,
     avg: visits.length ? Math.round(total / visits.length) : 0,
     saved,
     days: perDay.map((t, i) => (count[i] ? Math.round(t / count[i]) : 0)),
  };
}
