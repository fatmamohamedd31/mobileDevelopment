import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { ensureNotificationPermission } from '../services/notificationService';
import { toAppError } from '../errors/AppError';
import { computeVisitStats } from '../utils/visitStats';
import type { Favourite, ProfilePrefs, Visit } from '../models/types';

const DEFAULTS: ProfilePrefs = { alerts: true, bestTime: true, reminders: false };

export function useProfileViewModel(onLoggedOut?: () => void) {
  const { profile: repo, visitLog } = useRepos();
  const [who, setWho] = useState({ name: '', email: '' });
  const [prefs, setPrefs] = useState<ProfilePrefs>(DEFAULTS);
  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [w, p, f, v] = await Promise.all([repo.getProfile(), repo.getPrefs(), repo.listFavourites(), visitLog.list()]);
      setWho(w); setPrefs(p); setFavourites(f); setVisits(v); setError(null);
    } catch (e) { setError(toAppError(e).userMessage); }
    finally { setLoading(false); }
  }, [repo, visitLog]);
  useEffect(() => { load(); }, [load]);

    const stats = useMemo(() => computeVisitStats(visits), [visits]);

    /** All three switches are notifications, so turning one ON asks the OS for permission first. */
    const togglePref = useCallback(async (key: keyof ProfilePrefs) => {
      const value = !prefs[key];
      setPrefs(p => ({ ...p, [key]: value })); // optimistic
      try {
        if (value) await ensureNotificationPermission();
        await repo.setPref(key, value);
        setError(null);
      } catch (e) {
        setPrefs(p => ({ ...p, [key]: !value }));




          setError(toAppError(e, 'NOTIFICATION').userMessage);
      }
    }, [prefs, repo]);

    const removeFavourite = useCallback(async (id: string) => {
      const before = favourites;
      setFavourites(list => list.filter(f => f.id !== id)); // optimistic
      try { await repo.removeFavourite(id); }
      catch (e) { setFavourites(before); setError(toAppError(e).userMessage); }
    }, [favourites, repo]);

    /** No sign-in screen exists yet: logging out clears the local profile data and leaves the screen. */
    const logOut = useCallback(async () => {
      try {
        await repo.clearSession();
        setPrefs(DEFAULTS); setFavourites([]);
        onLoggedOut?.();
      } catch (e) { setError(toAppError(e).userMessage); }
    }, [repo, onLoggedOut]);

    return { who, prefs, favourites, stats, error, loading, togglePref, removeFavourite, logOut, refresh: load };
}
