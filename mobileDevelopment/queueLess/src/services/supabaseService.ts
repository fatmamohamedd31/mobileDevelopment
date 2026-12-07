import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';
import { AppState } from 'react-native';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { AppError, toAppError } from '../errors/AppError';
import { fromRow, toRow, type CloudReports } from '../utils/cloudReports';
import { uploadOptions, type CloudTableName } from '../utils/cloudTables';
import type { StoredReport } from '../utils/liveReports';

const TIMEOUT_MS = 5000;
const TABLE = 'queue_reports';
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const isCloudConfigured = (): boolean => !!URL && !!KEY;
let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!isCloudConfigured()) throw new AppError('API_KEY_MISSING', undefined, 'Supabase is not configured. Add its URL and publishable key to .env.');
  if (!client) {
    client = createClient(URL, KEY, { auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } });
    const auth = client.auth;
    AppState.addEventListener('change', (state) => (state === 'active' ? auth.startAutoRefresh() : auth.stopAutoRefresh()));
  }
  return client;
}

export async function clearLegacyAnonymousSession(): Promise<void> {
  const session = await getAuthSession();
  if (session?.user.is_anonymous) await signOut();
}
export async function getAuthSession(): Promise<Session | null> {
  const { data, error } = await getClient().auth.getSession();
  if (error) throw toAppError(error, 'NETWORK');
  return data.session;
}
export function subscribeToAuth(callback: (session: Session | null) => void): () => void {
  const { data } = getClient().auth.onAuthStateChange((event, session) => { if (event !== 'INITIAL_SESSION') callback(session); });
  return () => data.subscription.unsubscribe();
}
export async function signUp(email: string, password: string, name: string) {
  const { data, error } = await getClient().auth.signUp({ email, password, options: { data: { full_name: name.trim() } } });
  if (error) throw error;
  return data;
}
export async function signIn(email: string, password: string) {
  const { data, error } = await getClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}
export async function updateAuthProfile(name: string, email: string) {
  const auth = getClient().auth;
  const { data: sessionData } = await auth.getSession();
  const updates: { data: { full_name: string }; email?: string } = { data: { full_name: name.trim() } };
  if (email.trim().toLowerCase() !== (sessionData.session?.user.email ?? '').toLowerCase()) updates.email = email.trim().toLowerCase();
  const { data, error } = await auth.updateUser(updates);
  if (error) throw toAppError(error, 'NETWORK');
  return data.user;
}
export async function signOut() {
  const { error } = await getClient().auth.signOut({ scope: 'local' });
  if (error) throw toAppError(error, 'NETWORK');
}

export async function uploadReports(reports: StoredReport[]): Promise<void> {
  if (reports.length === 0) return;
  await run((signal) => getClient().from(TABLE).upsert(reports.map(toRow), { onConflict: 'id', ignoreDuplicates: true }).abortSignal(signal));
}
export async function fetchReports(branchId: string, limit: number): Promise<StoredReport[]> {
  const data = await run<unknown[]>((signal) => getClient().from(TABLE).select('id, branch_id, queue, wait_min, created_at').eq('branch_id', branchId).order('created_at', { ascending: false }).limit(limit).abortSignal(signal));
  return (data ?? []).map((row) => fromRow(row as Parameters<typeof fromRow>[0])).filter((r): r is StoredReport => r !== null);
}
async function run<T>(work: (signal: AbortSignal) => PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const session = await getAuthSession();
      if (!session) throw new AppError('NETWORK', undefined, 'Sign in to sync your data with Supabase.');
      const { data, error } = await work(ctrl.signal);
      if (error) {
        const expired = error.code === 'PGRST303' || /jwt expired/i.test(error.message);
        if (expired && attempt === 0) {
          const { error: refreshError } = await getClient().auth.refreshSession();
          if (!refreshError) continue;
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
export async function uploadRows(table: CloudTableName, rows: object[]): Promise<void> {
  if (rows.length === 0) return;
  await run((signal) => getClient().from(table).upsert(rows, uploadOptions(table)).abortSignal(signal));
}
export async function fetchRows(table: CloudTableName): Promise<Record<string, unknown>[]> {
  const data = await run<Record<string, unknown>[]>((signal) => getClient().from(table).select('*').limit(200).abortSignal(signal));
  return data ?? [];
}
export async function deleteRow(table: CloudTableName, id: string): Promise<void> {
  await run((signal) => getClient().from(table).delete().eq('id', id).abortSignal(signal));
}
export async function deleteAll(table: CloudTableName): Promise<void> {
  await run((signal) => getClient().from(table).delete().not('id', 'is', null).abortSignal(signal));
}
export const supabaseReports: CloudReports = { upload: uploadReports, fetch: fetchReports };







