/* Google API: YouTube Data API v3 (search.list).
   While the user waits at a branch, Check-in shows a few short, safe-search videos chosen by branch category.
   Tapping one opens YouTube (inter-app communication). Uses its own key if EXPO_PUBLIC_YOUTUBE_API_KEY is set,
   otherwise the team's Google key (the YouTube Data API v3 must be enabled for it in Google Cloud). */
import { Linking } from 'react-native';
import { ENV } from '../config/env';
import { AppError, toAppError } from '../errors/AppError';
import { buildSearchUrl, parseSearchResults, watchUrl, type WaitingVideo } from '../utils/youtube';

const TIMEOUT_MS = 10000;
const CACHE_TTL_MS = 30 * 60 * 1000; // search.list costs 100 of the 10,000 daily quota units, so remember answers
const cache = new Map<string, { at: number; videos: WaitingVideo[] }>(); // remembers answers while the app is open

// Uses my own YouTube key if it is set, otherwise the team's Google key from .env
export const getYouTubeKey = (): string => process.env.EXPO_PUBLIC_YOUTUBE_API_KEY || ENV.GOOGLE_MAPS_API_KEY;

// Asks YouTube for a few short videos. Every problem is turned into an AppError the screen can show nicely.
export async function searchWaitingVideos(query: string, fetchImpl: typeof fetch = fetch): Promise<WaitingVideo[]> {
  const key = getYouTubeKey();
  if (!key) throw new AppError('API_KEY_MISSING');

  const hit = cache.get(query);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.videos;

  const ctrl = new AbortController(); // lets me cancel the request if it takes too long
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(buildSearchUrl(query, key), { signal: ctrl.signal });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const reason = body?.error?.errors?.[0]?.reason ?? '';
      if (__DEV__) console.warn('YouTube API said:', res.status, body?.error?.message ?? ''); // dev only: shows the real reason in the console
      if (res.status === 429 || reason === 'quotaExceeded' || reason === 'rateLimitExceeded') throw new AppError('QUOTA', body);
      if (res.status === 400 || res.status === 401 || res.status === 403) throw new AppError('API_KEY_MISSING', body);
      throw new AppError('NETWORK', `HTTP ${res.status}`, body);
    }
    const videos = parseSearchResults(body);
    cache.set(query, { at: Date.now(), videos });
    return videos;
  } catch (e) {
    throw toAppError(e);
  } finally {
    clearTimeout(timer); // always stop the timer, success or error
  }
}

// Opens the video in the YouTube app (or the browser) - one app talking to another app.
export async function openVideo(id: string): Promise<void> {
  try {
    await Linking.openURL(watchUrl(id));
  } catch (e) {
    throw new AppError('UNKNOWN', e, 'Could not open YouTube.');
  }
}
