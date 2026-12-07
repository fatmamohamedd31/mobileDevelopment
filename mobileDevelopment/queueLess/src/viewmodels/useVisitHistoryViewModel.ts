/* ViewModel for the Visit History screen (MVVM): loads the visit log from SQLite and handles the filter and the selected visit. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { toAppError } from '../errors/AppError';
import { filterVisits, VisitFilter } from '../utils/visitStats';
import type { Visit } from '../models/types';

export function useVisitHistoryViewModel() {
  const { visitLog } = useRepos(); // the repository that reads and writes the visit_log table

  // useState: values the screen shows. When one changes, the screen is drawn again.
  const [all, setAll] = useState<Visit[]>([]);
  const [filter, setFilter] = useState<VisitFilter>('All');
  const [selected, setSelected] = useState<Visit | null>(null); // the visit shown in the detail sheet
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAll(await visitLog.list());
      setError(null);
    } catch (e) {
      setError(toAppError(e).userMessage); // a friendly message instead of a crash
    } finally {
      setLoading(false);
    }
  }, [visitLog]);
  // Runs once when the screen opens and loads the visits.
  useEffect(() => {
    load();
  }, [load]);

  // useMemo: the filtered list is only calculated again when "all" or "filter" changes.
  const visits = useMemo(() => filterVisits(all, filter), [all, filter]);
  const close = useCallback(() => setSelected(null), []);

  return {
    visits,
    total: all.length,
    filter,
    setFilter,
    selected,
    open: setSelected,
    close,
    error,
    loading,
    refresh: load,
  };
}
