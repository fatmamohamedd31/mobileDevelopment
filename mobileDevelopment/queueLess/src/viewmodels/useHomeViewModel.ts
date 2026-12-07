import { useCallback, useEffect, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault } from '../services/locationService.ts';
import { toAppError } from '../errors/AppError';
import type { Branch } from '../models/types';
export function useHomeViewModel() {
 const { branches: repo, notifications } = useRepos();
 const [nearby, setNearby] = useState<Branch[]>([]);
 const [unread, setUnread] = useState(0);
 const [loading, setLoading] = useState(true);
 const [notice, setNotice] = useState<string | null>(null);
 const load = useCallback(async () => {
 setLoading(true); setNotice(null);
 try {
 const { coords, usedFallback, error } = await getCoordinatesOrDefault();
 const res = await repo.getNearby(coords, 'All');
 setNearby([...res.branches].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 2));
 setNotice(res.warning ?? (usedFallback ? error?.userMessage ?? null : null));
 setUnread((await notifications.list()).filter(n => n.unread).length);
 } catch (e) { setNotice(toAppError(e).userMessage); }
 finally { setLoading(false); }
 }, [repo, notifications]);
 useEffect(() => { load(); }, [load]);
 return { nearby, unread, loading, notice, refresh: load };
}