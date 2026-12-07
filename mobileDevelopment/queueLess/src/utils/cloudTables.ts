/* Plain helpers for the private tables that are backed up in Supabase (visit_log and favourites).
   No React Native code here, so the tests can run it in Node. */
export type CloudTableName =
  | 'visit_log' | 'favourites' // Salma
  | 'planned_visits' | 'notifications' | 'user_preferences' // Laila
  | 'recent_searches' // Fatma
  | 'saved_comparisons'; // Hana

/** The tables where one row is identified by the user AND the id (so two users can never block each other's ids). */
const PER_USER_ID: CloudTableName[] = ['planned_visits', 'notifications', 'user_preferences', 'recent_searches', 'saved_comparisons'];
/** The tables where a row can change after it was sent (alert read, setting changed, search used again). Sending it again must overwrite. */
const OVERWRITE: CloudTableName[] = ['notifications', 'user_preferences', 'recent_searches'];

/** How the upsert for a table must behave. Plain helper, so a test can check it without Supabase. */
export function uploadOptions(table: CloudTableName): { onConflict: string; ignoreDuplicates: boolean } {
  return { onConflict: PER_USER_ID.includes(table) ? 'user_id,id' : 'id', ignoreDuplicates: !OVERWRITE.includes(table) };
}

/** Sends the waiting rows, then marks them as sent. If the upload fails it throws and nothing is marked, so the rows are tried again later. */
export async function pushRows<T>(
  cloud: { upload(table: CloudTableName, rows: object[]): Promise<void> },
  table: CloudTableName,
  rows: T[],
  toCloud: (row: T) => object,
  markSent: (rows: T[]) => Promise<void>,
): Promise<number> {
  if (rows.length === 0) return 0;
  await cloud.upload(table, rows.map(toCloud));
  await markSent(rows);
  return rows.length;
}

/** Everything one user keeps in the tables of the other screens. Used by "Delete my data". */
export const SHARED_SCREEN_TABLES: CloudTableName[] = ['planned_visits', 'notifications', 'user_preferences', 'recent_searches', 'saved_comparisons'];

/** What a repository needs from the cloud. Tests pass a fake one; the app uses Supabase. */
export interface CloudTables {
  upload(table: CloudTableName, rows: object[]): Promise<void>;
  fetchAll(table: CloudTableName): Promise<Record<string, unknown>[]>;
  remove(table: CloudTableName, id: string): Promise<void>;
  removeAll(table: CloudTableName): Promise<void>; // only the signed-in user's own rows (Row Level Security)
}

/** The Supabase file is loaded only when it is first used, so the repositories stay easy to test. */
export const lazySupabaseTables: CloudTables = {
  upload: async (t, rows) => (await import('../services/supabaseService')).uploadRows(t, rows),
  fetchAll: async (t) => (await import('../services/supabaseService')).fetchRows(t),
  remove: async (t, id) => (await import('../services/supabaseService')).deleteRow(t, id),
  removeAll: async (t) => (await import('../services/supabaseService')).deleteAll(t),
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
