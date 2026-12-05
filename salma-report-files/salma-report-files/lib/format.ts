const pad = (n: number) => String(n).padStart(2, '0');

/** Parses "YYYY-MM-DD" as a LOCAL date (new Date(iso) would be UTC and can shift the weekday). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const todayISO = (now: Date = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const weekdayOf = (iso: string) => parseISODate(iso).getDay();

export const fmtDate = (iso: string) =>
  parseISODate(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtDuration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};

export const mmss = (seconds: number) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

/** Stopwatch text: 09:05 under an hour, 1:02:09 after that. */
export function elapsed(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : mmss(s);
}

/** "just now", "5 min ago", "2 h ago", "3 d ago". */
export function timeAgo(createdAt: number, now: number = Date.now()): string {
  const min = Math.max(0, Math.round((now - createdAt) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  return `${Math.round(min / 1440)} d ago`;
}
