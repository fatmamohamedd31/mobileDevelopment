import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useRepos } from '../context/AppProvider';
import { waitLevel, peopleAhead } from '../utils/queueAnalytics';
import { notifyNow } from '../services/notificationService';
import type { Branch } from '../models/types';
const POLL_MS = 30_000;
/** Polls the queue every 30 s while the app is foreground; pauses in background. */
export function useLiveQueueViewModel(branchId: string | null, alertBelowMin = 10) {
 const { branches: repo, notifications } = useRepos();
 const [branch, setBranch] = useState<Branch | null>(null);
 const [wait, setWait] = useState(0);
 const [updatedAt, setUpdatedAt] = useState<number | null>(null);
 const [error, setError] = useState<string | null>(null);
 const alerted = useRef(false);
 const tick = useCallback(async () => {
 try {
 const b = branchId ? await repo.getById(branchId) : null;
 if (!b) { setError('Branch not found.'); return; }
 const hour = Math.min(7, Math.max(0, new Date().getHours() - 9));
 const base = repo.slotsFor(b.id, (new Date().getDay() + 6) % 7)[hour].wait;
 const jitter = Math.round((Math.random() - 0.5) * 4); // simulated live movement
 const next = Math.max(2, base + jitter);
 setBranch(b); setWait(next); setUpdatedAt(Date.now()); setError(null);
 const prefs = await notifications.getPreferences();
 if (prefs.queueAlerts && next <= alertBelowMin && !alerted.current) {
 alerted.current = true; // one alert per drop
 await notifications.add({ title: 'Queue is getting shorter', description: `${b.name} now has about ${next}
min wait.`, category: 'quiet' });
 await notifyNow('Queue is getting shorter', `${b.name}: about ${next} min wait`);
 } else if (next > alertBelowMin + 5) alerted.current = false;
 } catch { setError('Could not refresh the queue. Retrying…'); }
 }, [branchId, repo, notifications, alertBelowMin]);
 useEffect(() => {
 tick();
 let id: ReturnType<typeof setInterval> | null = setInterval(tick, POLL_MS);
 const sub = AppState.addEventListener('change', s => {
 if (s === 'active' && !id) { tick(); id = setInterval(tick, POLL_MS); }
 else if (s !== 'active' && id) { clearInterval(id); id = null; }
 });
 return () => { if (id) clearInterval(id); sub.remove(); };
 }, [tick]);
 return { branch, wait, level: waitLevel(wait), people: peopleAhead(wait), updatedAt, error, refresh: tick };
}
