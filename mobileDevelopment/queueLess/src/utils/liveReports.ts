import { buildSlots, peopleAhead, seedFromId } from './queueAnalytics';
import type { QueueReport } from '../models/types';

export const agoLabel = (minutes: number) =>
  minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`;

export type StoredReport = { id: string; branchId: string; queue: number; waitMin: number; createdAt: number };

/**
  * "Live from others": real reports come from Supabase. When there are fewer than five (or the phone is offline),
  * the list is filled with reports modelled from the branch's time-of-day profile (same result for a given branch and time).
  */
export function modelledReports(branchId: string, now: Date): QueueReport[] {
   const hour = Math.min(7, Math.max(0, now.getHours() - 9));
   const base = buildSlots(seedFromId(branchId), (now.getDay() + 6) % 7)[hour].wait;
   return [[3, 1], [11, -2], [24, 3]].map(([agoMin, delta], i) => {
     const minutes = Math.max(2, base + delta);
     return { id: `m${i}-${branchId}`, branchId, queue: peopleAhead(minutes), minutes, ago: agoLabel(agoMin) };
   });
}

/** The user's own stored reports first (newest first), then the modelled ones; at most `max` rows. */
export function mergeReports(stored: StoredReport[], modelled: QueueReport[], now: number, max = 5): QueueReport[] {
  const own = [...stored].sort((a, b) => b.createdAt - a.createdAt).map(r => ({
    id: r.id, branchId: r.branchId, queue: r.queue, minutes: r.waitMin,
    ago: agoLabel(Math.max(0, Math.round((now - r.createdAt) / 60000))),
  }));
  return [...own, ...modelled].slice(0, max);
}
