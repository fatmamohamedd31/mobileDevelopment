/* ViewModel for the Profile screen (MVVM): stats from the visit log, notification switches, favourites and log out. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { ensureNotificationPermission } from '../services/notificationService';
import { toAppError } from '../errors/AppError';
import { computeVisitStats } from '../utils/visitStats';
import type { Favourite, ProfilePrefs, Visit } from '../models/types';

const DEFAULTS: ProfilePrefs = { alerts: true, bestTime: true, reminders: false };

export function useProfileViewModel(onLoggedOut?: () => void) {
  const { profile: repo, visitLog } = useRepos();

  // useState: values the screen shows. When one changes, the screen is drawn again.
  const [who, setWho] = useState({ name: '', email: '' });
  const [prefs, setPrefs] = useState<ProfilePrefs>(DEFAULTS);
  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Promise.all runs the four database reads at the same time, so the screen loads faster.
      const [w, p, f, v] = await Promise.all([repo.getProfile(), repo.getPrefs(), repo.listFavourites(), visitLog.list()]);
      setWho(w);
      setPrefs(p);
      setFavourites(f);
      setVisits(v);
      setError(null);
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setLoading(false);
    }
  }, [repo, visitLog]);
  // Runs once when the screen opens.
  useEffect(() => {
    load();
  }, [load]);

  // useMemo: the stats are only calculated again when the visits change.
  const stats = useMemo(() => computeVisitStats(visits), [visits]);

  /** All three switches are notifications, so turning one ON asks the OS for permission first. */
  const togglePref = useCallback(
    async (key: keyof ProfilePrefs) => {
      const value = !prefs[key];
      setPrefs((p) => ({ ...p, [key]: value })); // optimistic: the switch moves immediately
      try {
        if (value) await ensureNotificationPermission();
        await repo.setPref(key, value);
        setError(null);
      } catch (e) {
        setPrefs((p) => ({ ...p, [key]: !value })); // saving failed, so move the switch back
        setError(toAppError(e, 'NOTIFICATION').userMessage);
      }
    },
    [prefs, repo],
  );

  const removeFavourite = useCallback(
    async (id: string) => {
      const before = favourites; // remember the old list in case saving fails
      setFavourites((list) => list.filter((f) => f.id !== id)); // optimistic
      try {
        await repo.removeFavourite(id);
      } catch (e) {
        setFavourites(before);
        setError(toAppError(e).userMessage);
      }
    },
    [favourites, repo],
  );

  /** No sign-in screen exists yet: logging out clears the local profile data and leaves the screen. */
  const logOut = useCallback(async () => {
    try {
      await repo.clearSession();
      setPrefs(DEFAULTS);
      setFavourites([]);
      onLoggedOut?.();
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  }, [repo, onLoggedOut]);

  return { who, prefs, favourites, stats, error, loading, togglePref, removeFavourite, logOut, refresh: load };
}
