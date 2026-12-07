/* Plain helpers for the private tables that are backed up in Supabase (visit_log and favourites).
   No React Native code here, so the tests can run it in Node. */
export type CloudTableName = 'visit_log' | 'favourites';

/** What a repository needs from the cloud. Tests pass a fake one; the app uses Supabase. */
export interface CloudTables {
  upload(table: CloudTableName, rows: object[]): Promise<void>;
  fetchAll(table: CloudTableName): Promise<Record<string, unknown>[]>;
  remove(table: CloudTableName, id: string): Promise<void>;
}

/** The Supabase file is loaded only when it is first used, so the repositories stay easy to test. */
export const lazySupabaseTables: CloudTables = {
  upload: async (t, rows) => (await import('../services/supabaseService')).uploadRows(t, rows),
  fetchAll: async (t) => (await import('../services/supabaseService')).fetchRows(t),
  remove: async (t, id) => (await import('../services/supabaseService')).deleteRow(t, id),
};

const CATEGORIES = ['Bank', 'Clinic', 'Government'];
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A visit row from the cloud, in the order of the INSERT in VisitLogRepository.restore(). Returns null if the row is broken. */
export function visitRowToLocal(r: Record<string, unknown> | null): unknown[] | null {
  if (!r || !text(r.id) || !text(r.branch_id) || !text(r.branch) || !text(r.service) || !text(r.address)) return null;
  if (!text(r.category) || !CATEGORIES.includes(r.category)) return null;
  if (!text(r.date_iso) || !text(r.arrived_at) || !text(r.served_at)) return null;
  if (!num(r.actual_wait) || !num(r.predicted_wait) || !num(r.typical_wait) || !num(r.created_at)) return null;
  return [r.id, r.branch_id, r.branch, r.category, r.service, r.address, r.date_iso, r.arrived_at, r.served_at,
    r.actual_wait, r.predicted_wait, r.typical_wait, r.created_at];
}
