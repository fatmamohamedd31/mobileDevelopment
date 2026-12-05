import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { toAppError } from '../errors/AppError';
import { filterVisits, VisitFilter } from '../utils/visitStats';
import type { Visit } from '../models/types';

export function useVisitHistoryViewModel() {
  const { visitLog } = useRepos();
  const [all, setAll] = useState<Visit[]>([]);
  const [filter, setFilter] = useState<VisitFilter>('All');
  const [selected, setSelected] = useState<Visit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
      setLoading(true);
      try { setAll(await visitLog.list()); setError(null); }
      catch (e) { setError(toAppError(e).userMessage); }
      finally { setLoading(false); }
    }, [visitLog]);
    useEffect(() => { load(); }, [load]);

    const visits = useMemo(() => filterVisits(all, filter), [all, filter]);
    return {
       visits, total: all.length, filter, setFilter, selected,
       open: setSelected, close: () => setSelected(null), error, loading, refresh: load,
    };
}
