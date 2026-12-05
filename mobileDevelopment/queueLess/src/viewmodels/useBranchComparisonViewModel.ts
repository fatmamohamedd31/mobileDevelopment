import { useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault } from '../services/locationService';
import { toAppError } from '../errors/AppError';
import type { Branch } from '../models/types';
export function useBranchComparisonViewModel() {
 const { branches: repo } = useRepos();
 const [all, setAll] = useState<Branch[]>([]);
 const [sortByWait, setSortByWait] = useState(true);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 useEffect(() => {
 let alive = true;
 (async () => {
 try {
 const { coords } = await getCoordinatesOrDefault();
 const res = await repo.getNearby(coords, 'Bank');
 if (alive) { setAll(res.branches.slice(0, 5)); setError(res.warning ?? null); }
 } catch (e) { if (alive) setError(toAppError(e).userMessage); }
 finally { if (alive) setLoading(false); }
 })();
 return () => { alive = false; };
 }, [repo]);
 return useMemo(() => {
 const byWait = [...all].sort((a, b) => a.waitMin - b.waitMin);
 const sorted = sortByWait ? byWait : [...all].sort((a, b) => a.distanceKm - b.distanceKm);
 const pick = byWait[0] ?? null;
 const savedMin = byWait.length > 1 ? byWait[1].waitMin - byWait[0].waitMin : 0;
 return { sorted, pick, savedMin, sortByWait, toggleSort: () => setSortByWait(s => !s), loading, error };
 }, [all, sortByWait, loading, error]);
}
