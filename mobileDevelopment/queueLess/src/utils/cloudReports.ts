// Pure helpers for the Supabase table `queue_reports` (no React Native imports, so they run in unit tests).
import type { StoredReport } from './liveReports';

/** One row of the cloud table, exactly as Supabase returns it. */
export type CloudReportRow = { id: string; branch_id: string; queue: number; wait_min: number; created_at: string };

/** What the repository needs from the cloud. It is passed in, so tests can use a fake one. */
export interface CloudReports {
  upload(reports: StoredReport[]): Promise<void>; // upsert on id: sending the same report twice never makes a duplicate
  fetch(branchId: string, limit: number): Promise<StoredReport[]>;
}

/** Phone report -> row for Supabase (the time becomes an ISO date string). */
export const toRow = (r: StoredReport): CloudReportRow => ({
  id: r.id,
  branch_id: r.branchId,
  queue: r.queue,
  wait_min: r.waitMin,
  created_at: new Date(r.createdAt).toISOString(),
});

/** Row from Supabase -> phone report. Returns null for a broken row, so one bad row never breaks the list. */
export function fromRow(row: unknown): StoredReport | null {
  const r = row as Partial<CloudReportRow> | null;
  if (!r || typeof r.id !== 'string' || typeof r.branch_id !== 'string') return null;
  if (typeof r.queue !== 'number' || typeof r.wait_min !== 'number' || typeof r.created_at !== 'string') return null;
  const createdAt = Date.parse(r.created_at);
  if (Number.isNaN(createdAt)) return null;
  return { id: r.id, branchId: r.branch_id, queue: r.queue, waitMin: r.wait_min, createdAt };
}

/** Local and cloud reports together: no duplicates (same id), newest first, at most `limit`. */
export function mergeStored(local: StoredReport[], cloud: StoredReport[], limit: number): StoredReport[] {
  const byId = new Map<string, StoredReport>();
  for (const r of [...cloud, ...local]) byId.set(r.id, r); // local goes last, so it wins when both have the same id
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
}
