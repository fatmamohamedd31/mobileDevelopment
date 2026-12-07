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
import type { CloudTableName } from '../utils/cloudTables';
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
  const ctrl = new AbortController(); // lets me cancel the request if it takes too long
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    await ensureSession();
    // upsert on id + ignoreDuplicates: if the answer got lost and the phone sends the same report again, nothing is duplicated
    const { error } = await getClient()
      .from(TABLE)
      .upsert(reports.map(toRow), { onConflict: 'id', ignoreDuplicates: true })
      .abortSignal(ctrl.signal);
    if (error) {
      if (__DEV__) console.warn('Supabase said:', error.code, error.message);
      throw new AppError('NETWORK', error);
    }
  } catch (e) {
    throw toAppError(e, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchReports(branchId: string, limit: number): Promise<StoredReport[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    await ensureSession();
    const { data, error } = await getClient()
      .from(TABLE)
      .select('id, branch_id, queue, wait_min, created_at')
      .eq('branch_id', branchId)
      .order('created_at', { ascending: false })
      .limit(limit)
      .abortSignal(ctrl.signal);
    if (error) {
      if (__DEV__) console.warn('Supabase said:', error.code, error.message);
      throw new AppError('NETWORK', error);
    }
    return (data ?? []).map(fromRow).filter((r): r is StoredReport => r !== null);
  } catch (e) {
    throw toAppError(e, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

/* Private tables (Visit History and Favourites). Each row belongs to the signed-in user (RLS), so nobody else can read it. */
async function run<T>(work: (signal: AbortSignal) => PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    await ensureSession();
    const { data, error } = await work(ctrl.signal);
    if (error) {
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

/** Sends rows with upsert on id, so sending the same row twice never creates a duplicate. */
export async function uploadRows(table: CloudTableName, rows: object[]): Promise<void> {
  if (rows.length === 0) return;
  await run((signal) => getClient().from(table).upsert(rows, { onConflict: 'id', ignoreDuplicates: true }).abortSignal(signal));
}

/** Everything the signed-in user saved in this table (used to get the data back after a reinstall). */
export async function fetchRows(table: CloudTableName): Promise<Record<string, unknown>[]> {
  const data = await run<Record<string, unknown>[]>((signal) => getClient().from(table).select('*').limit(200).abortSignal(signal));
  return data ?? [];
}

export async function deleteRow(table: CloudTableName, id: string): Promise<void> {
  await run((signal) => getClient().from(table).delete().eq('id', id).abortSignal(signal));
}

/** The object the repository uses. */
export const supabaseReports: CloudReports = { upload: uploadReports, fetch: fetchReports };
