import { useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault } from '../services/locationService';
import { toAppError } from '../errors/AppError';
import type { Branch } from '../models/types';
export function useBranchComparisonViewModel() {
 const { branches: repo, savedComparisons } = useRepos();
 const [savedCount, setSavedCount] = useState(0);
 const [saveMessage, setSaveMessage] = useState<string | null>(null);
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
 useEffect(() => { savedComparisons.list().then(l => setSavedCount(l.length)).catch(() => {}); }, [savedComparisons]);
 return useMemo(() => {
 const byWait = [...all].sort((a, b) => a.waitMin - b.waitMin);
 const sorted = sortByWait ? byWait : [...all].sort((a, b) => a.distanceKm - b.distanceKm);
 const pick = byWait[0] ?? null;
 const savedMin = byWait.length > 1 ? byWait[1].waitMin - byWait[0].waitMin : 0;
 // Saves "our pick" against the next-best branch, so the user can come back to this comparison later.
 const saveComparison = async () => {
 if (!pick || byWait.length < 2) { setSaveMessage('Wait until two branches are shown.'); return; }
 try {
 const added = await savedComparisons.add({ bestId: pick.id, bestName: pick.name, otherId: byWait[1].id, otherName: byWait[1].name, savedMin });
 if (added) setSavedCount(c => c + 1);
 setSaveMessage(added ? 'Comparison saved.' : 'You already saved this comparison.');
 } catch (e) { setSaveMessage(toAppError(e).userMessage); }
 };
 return { sorted, pick, savedMin, sortByWait, toggleSort: () => setSortByWait(s => !s), loading, error, saveComparison, savedCount, saveMessage };
 }, [all, sortByWait, loading, error, savedComparisons, savedCount, saveMessage]);
}
