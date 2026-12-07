/* Supabase (cloud database, Lab 6): shared queue reports.
   The phone keeps saving everything in SQLite first (synced = 0). When the phone is online, the waiting reports are sent here
   with upsert, and the reports of other people for the same branch are read back ("Live from others").
   Each phone signs in anonymously, so Row Level Security knows who owns each report (no login screen needed).
   If Supabase is not configured or there is no internet, every call fails quietly and the app keeps working offline. */
import 'react-native-url-polyfill/auto'; // React Native does not have the full URL class that supabase-js uses (Lab 6, 5B)
import 'expo-sqlite/localStorage/install'; // gives supabase-js a place to keep the session between app launches
import { AppState } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppError, toAppError } from '../errors/AppError';
import { fromRow, toRow, type CloudReports } from '../utils/cloudReports';
import { uploadOptions, type CloudTableName } from '../utils/cloudTables';
import type { StoredReport } from '../utils/liveReports';

const TIMEOUT_MS = 5000;
const TABLE = 'queue_reports';
// Expo only exposes variables that start with EXPO_PUBLIC_ (they are written in .env).
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''; // the publishable key is meant to be public; RLS protects the data

export const isCloudConfigured = (): boolean => !!URL && !!KEY;

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!isCloudConfigured()) throw new AppError('API_KEY_MISSING', undefined, 'Cloud sync is not configured.');
  if (!client) {
    client = createClient(URL, KEY, {
      auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });
    const auth = client.auth;
    // Refresh the session only while the app is on the screen (as in the lab).
    AppState.addEventListener('change', (state) => (state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh()));
  }
  return client;
}

/** Makes sure this phone has a Supabase user (anonymous sign-in). The session is saved, so this happens once per install. */
let signingIn: Promise<void> | null = null;
async function ensureSession(): Promise<void> {
  const supabase = getClient();
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  signingIn ??= supabase.auth
    .signInAnonymously()
    .then(({ error }) => {
      if (error) {
        if (__DEV__) console.warn('Supabase said:', error.message); // e.g. "Anonymous sign-ins are disabled"
        throw new AppError('NETWORK', error);
      }
    })
    .finally(() => {
      signingIn = null;
    });
  await signingIn;
}

export async function uploadReports(reports: StoredReport[]): Promise<void> {
  if (reports.length === 0) return;
  // upsert on id + ignoreDuplicates: if the answer got lost and the phone sends the same report again, nothing is duplicated
  await run((signal) => getClient().from(TABLE).upsert(reports.map(toRow), { onConflict: 'id', ignoreDuplicates: true }).abortSignal(signal));
}

export async function fetchReports(branchId: string, limit: number): Promise<StoredReport[]> {
  const data = await run<unknown[]>((signal) =>
    getClient()
      .from(TABLE)
      .select('id, branch_id, queue, wait_min, created_at')
      .eq('branch_id', branchId)
      .order('created_at', { ascending: false })
      .limit(limit)
      .abortSignal(signal),
  );
  return (data ?? []).map((row) => fromRow(row as Parameters<typeof fromRow>[0])).filter((r): r is StoredReport => r !== null);
}

/* Private tables (Visit History and Favourites). Each row belongs to the signed-in user (RLS), so nobody else can read it. */
async function run<T>(work: (signal: AbortSignal) => PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>): Promise<T | null> {
  // Two tries at most: if Supabase says the saved login token ("JWT") has expired, refresh it once and try again.
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController(); // lets me cancel the request if it takes too long
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      await ensureSession();
      const { data, error } = await work(ctrl.signal);
      if (error) {
        const expired = error.code === 'PGRST303' || /jwt expired/i.test(error.message);
        if (expired && attempt === 0) {
          const { error: refreshError } = await getClient().auth.refreshSession();
          if (!refreshError) continue; // new token saved: try the same request once more
        }
        if (__DEV__) console.warn('Supabase said:', error.code, error.message);
        throw new AppError('NETWORK', error);
      }
      return data;
    } catch (e) {
      throw toAppError(e, 'NETWORK');
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AppError('NETWORK');
}

/** Sends rows with upsert, so sending the same row twice never creates a duplicate (uploadOptions says how each table is matched). */
export async function uploadRows(table: CloudTableName, rows: object[]): Promise<void> {
  if (rows.length === 0) return;
  await run((signal) => getClient().from(table).upsert(rows, uploadOptions(table)).abortSignal(signal));
}

/** Everything the signed-in user saved in this table (used to get the data back after a reinstall). */
export async function fetchRows(table: CloudTableName): Promise<Record<string, unknown>[]> {
  const data = await run<Record<string, unknown>[]>((signal) => getClient().from(table).select('*').limit(200).abortSignal(signal));
  return data ?? [];
}

export async function deleteRow(table: CloudTableName, id: string): Promise<void> {
  await run((signal) => getClient().from(table).delete().eq('id', id).abortSignal(signal));
}

/** Deletes all the rows of the signed-in user in this table. Row Level Security keeps other people's rows safe. */
export async function deleteAll(table: CloudTableName): Promise<void> {
  await run((signal) => getClient().from(table).delete().not('id', 'is', null).abortSignal(signal)); // delete() needs a filter; this one matches every row the user may see
}

/** The object the repository uses. */
export const supabaseReports: CloudReports = { upload: uploadReports, fetch: fetchReports };
