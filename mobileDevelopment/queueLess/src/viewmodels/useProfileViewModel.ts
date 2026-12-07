/* ViewModel for the Profile screen (MVVM): stats from the visit log, notification switches, favourites and log out. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { ensureNotificationPermission } from '../services/notificationService';
import { toAppError } from '../errors/AppError';
import { computeVisitStats } from '../utils/visitStats';
import { validateProfile } from '../utils/profileValidation';
import { updateAuthProfile } from '../services/supabaseService';
import { useAuth } from '../context/AuthProvider';
import type { Favourite, ProfilePrefs, Visit } from '../models/types';

const DEFAULTS: ProfilePrefs = { alerts: true, bestTime: true, reminders: false };

export function useProfileViewModel(onLoggedOut?: () => void) {
  const { profile: repo, visitLog } = useRepos();
  const { session, logout: clearAuth } = useAuth();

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
      const [stored, p, f, v] = await Promise.all([repo.getProfile(), repo.getPrefs(), repo.listFavourites(), visitLog.list()]);
      const accountName = typeof session?.user.user_metadata?.full_name === 'string' ? session.user.user_metadata.full_name.trim() : '';
      const email = session?.user.email ?? stored.email;
      setWho({ name: accountName || email.split('@')[0] || 'QueueLess user', email });
      setPrefs(p);
      setFavourites(f);
      setVisits(v);
      setError(null);
    } catch (e) {
      setError(toAppError(e).userMessage);
    } finally {
      setLoading(false);
    }
  }, [repo, visitLog, session]);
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

  /** Edit profile: checks the text, saves it and updates the screen. Returns an error message, or null when it worked. */
  const saveProfile = useCallback(
    async (name: string, email: string): Promise<string | null> => {
      const check = validateProfile(name, email);
      if (!check.ok) return check.error;
      try {
        await updateAuthProfile(check.name, check.email);
        await repo.setProfile(check.name, check.email);
        setWho({ name: check.name, email: check.email });
        return null;
      } catch (e) {
        return toAppError(e).userMessage;
      }
    },
    [repo],
  );

  /** Privacy & data: deletes my visits and favourites from the phone and from Supabase. Returns a message to show. */
  const deleteMyData = useCallback(async (): Promise<string> => {
    try {
      const [visitsGone, favouritesGone] = await Promise.all([visitLog.deleteAllMine(), repo.deleteAllMine()]);
      await load();
      return visitsGone && favouritesGone
        ? 'Your visits and favourites were deleted from this phone, and your cloud copies of everything were removed.'
        : 'Deleted from this phone. The cloud copy could not be reached; it will be removed when you try again online.';
    } catch (e) {
      return toAppError(e).userMessage;
    }
  }, [repo, visitLog, load]);

  /** Log out of Supabase and clear this device's profile preferences. */
  const logOut = useCallback(async () => {
    try {
      await clearAuth();
      await repo.clearSession();
      setPrefs(DEFAULTS);
      setFavourites([]);
      onLoggedOut?.();
    } catch (e) {
      setError(toAppError(e).userMessage);
    }
  }, [repo, onLoggedOut, clearAuth]);

  return { who, prefs, favourites, stats, error, loading, togglePref, removeFavourite, saveProfile, deleteMyData, logOut, refresh: load };
}






