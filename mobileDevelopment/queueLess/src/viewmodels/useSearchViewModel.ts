import { useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault } from '../services/locationService';
import { filterBranches } from '../utils/searchFilter';
import { sanitizeQuery } from '../utils/validation';
import { toAppError } from '../errors/AppError';
import type { Branch, SortOrder } from '../models/types';
export function useSearchViewModel(rawQuery: string, category: string) {
 const { branches: repo } = useRepos();
 const [all, setAll] = useState<Branch[]>([]);
 const [loading, setLoading] = useState(true);
 const [warning, setWarning] = useState<string | null>(null);
 const [distanceLimit, setDistanceLimit] = useState(5);
 const [waitLimit, setWaitLimit] = useState(30);
 const [sortOrder, setSortOrder] = useState<SortOrder>('Recommended');
 const [debounced, setDebounced] = useState(rawQuery);
 useEffect(() => { const t = setTimeout(() => setDebounced(sanitizeQuery(rawQuery)), 250); return () =>
clearTimeout(t); }, [rawQuery]);
 useEffect(() => {
 let alive = true;
 (async () => {
 setLoading(true);
 try {
 const { coords } = await getCoordinatesOrDefault();
 const res = await repo.getNearby(coords, 'All');
 if (alive) { setAll(res.branches); setWarning(res.warning ?? null); }
 } catch (e) { if (alive) setWarning(toAppError(e).userMessage); }
 finally { if (alive) setLoading(false); }
 })();
 return () => { alive = false; };
 }, [repo]);
 const results = useMemo(() => filterBranches(all, {
 query: debounced, category: category as any, maxDistanceKm: distanceLimit, maxWaitMin: waitLimit, sort:
sortOrder,
 }), [all, debounced, category, distanceLimit, waitLimit, sortOrder]);
 const activeFilters = (distanceLimit !== 5 ? 1 : 0) + (waitLimit !== 30 ? 1 : 0) + (category !== 'All' ? 1 : 0);
 return { results, loading, warning, distanceLimit, setDistanceLimit, waitLimit, setWaitLimit, sortOrder,
setSortOrder, activeFilters };
}
