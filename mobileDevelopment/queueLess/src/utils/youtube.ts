// Pure helpers for the YouTube Data API v3 (search.list). No React Native imports, so they run in unit tests.
import type { Category } from '../models/types';

export type WaitingVideo = { id: string; title: string; channel: string; thumbnail: string | null };

export const MAX_VIDEOS = 3;
const SEARCH_URL = 'https://www.googleapis.com/youtube/v3/search';

/** What to look up while the user waits, by branch category (short, calm, useful videos). */
export const WAITING_VIDEO_QUERY: Record<Category, string> = {
  Clinic: 'relaxing breathing exercise for anxiety',
  Bank: 'quick personal finance tips',
  Government: 'learn something new in five minutes',
};

/** YouTube returns titles with HTML entities such as &amp; and &#39;. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Turns the raw search.list response into the few fields the screen needs; skips malformed items. */
export function parseSearchResults(body: unknown): WaitingVideo[] {
  const items = (body as { items?: unknown })?.items;
  if (!Array.isArray(items)) return [];
  const videos: WaitingVideo[] = [];
  for (const item of items) {
    const id = item?.id?.videoId;
    const snippet = item?.snippet;
    if (typeof id !== 'string' || !id || !snippet || typeof snippet.title !== 'string') continue;
    const thumbs = snippet.thumbnails ?? {};
    videos.push({
      id,
      title: decodeEntities(snippet.title),
      channel: typeof snippet.channelTitle === 'string' ? decodeEntities(snippet.channelTitle) : '',
      thumbnail: thumbs.medium?.url ?? thumbs.default?.url ?? null,
    });
    if (videos.length === MAX_VIDEOS) break;
  }
  return videos;
}

export function buildSearchUrl(query: string, key: string): string {
  const params = [
    'part=snippet',
    'type=video',
    `maxResults=${MAX_VIDEOS}`,
    'videoEmbeddable=true',
    'videoDuration=short',
    'safeSearch=strict',
    `q=${encodeURIComponent(query)}`,
    `key=${encodeURIComponent(key)}`,
  ];
  return `${SEARCH_URL}?${params.join('&')}`;
}

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
