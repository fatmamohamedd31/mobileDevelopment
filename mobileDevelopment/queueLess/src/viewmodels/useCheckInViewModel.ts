/* ViewModel for the Check In screen (MVVM).
   The screen only draws. This file holds the state and the logic: GPS, the 200 m rule, SQLite, videos and the map. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault, getCurrentCoordinates } from '../services/locationService';
import { scheduleIn, cancelReminder } from '../services/notificationService';
import { AppError, toAppError } from '../errors/AppError';
import { openVideo, searchWaitingVideos } from '../services/youtubeService';
import { WAITING_VIDEO_QUERY, type WaitingVideo } from '../utils/youtube';
import { directionsUrl, hasArabic } from '../utils/maps';
import {
  MAX_CHECKIN_DISTANCE_M,
  ReportValidation,
  buildVisit,
  distanceMeters,
  elapsedSeconds,
  isInRange,
  validateQueueReport,
} from '../utils/checkIn';
import { mergeReports, modelledReports } from '../utils/liveReports';
import { averageWait } from '../utils/queueAnalytics';
import type { ActiveCheckIn, Branch, NearbyBranch, QueueReport } from '../models/types';

export type Phase = 'idle' | 'waiting' | 'done'; // the three steps of a check-in
export type Videos = { status: 'idle' | 'loading' | 'ready' | 'error'; items: WaitingVideo[]; error: string | null };
const NO_VIDEOS: Videos = { status: 'idle', items: [], error: null };
const REMINDER_AFTER_S = 10 * 60; // "Check-in reminders" preference: nudge after 10 minutes of waiting
const MAX_LISTED = 6; // how many branches to show in the list

export function useCheckInViewModel() {
  // useRepos gives me the repositories (they talk to SQLite and the Google APIs), so this file never touches the database directly.
  const { branches: branchRepo, checkIns, visitLog, profile } = useRepos();

  // useState = values the screen shows. When one changes, React draws the screen again.
  const [places, setPlaces] = useState<Branch[]>([]);
  const [origin, setOrigin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationKnown, setLocationKnown] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [branchId, setBranchId] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [active, setActive] = useState<ActiveCheckIn | null>(null);
  const [finalSeconds, setFinalSeconds] = useState(0);
  const [queue, setQueue] = useState(5);
  const [waitEst, setWaitEst] = useState(15);
  const [share, setShare] = useState(true);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<ReportValidation['errors']>({});
  const [reports, setReports] = useState<QueueReport[]>([]);
  const [busy, setBusy] = useState(false);
  const [videos, setVideos] = useState<Videos>(NO_VIDEOS);
  const [videoAttempt, setVideoAttempt] = useState(0); // goes up by 1 on "Try again" to reload the videos
  const [walk, setWalk] = useState<{ minutes: number; meters: number } | null>(null); // walking time AND route length from Google Routes

  /** GPS (device feature) -> nearby branches (Google Places) -> distance in metres; resumes a running check-in. */
  // useCallback keeps the same function between redraws, so the useEffect below does not run again for nothing.
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const running = await checkIns.getActive(); // is there a check-in already running (saved in SQLite)?
      const loc = await getCoordinatesOrDefault();
      setOrigin(loc.coords);
      setLocationKnown(!loc.usedFallback);
      const res = await branchRepo.getNearby(loc.coords);
      // English names only, nearest first, and only the first few
      let list = res.branches
        .filter((b) => !hasArabic(b.name))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, MAX_LISTED);
      if (running && !list.some((b) => b.id === running.branchId)) {
        const b = await branchRepo.getById(running.branchId);
        if (b) list = [b, ...list];
      }
      setPlaces(list);
      const msgs: string[] = [];
      if (loc.usedFallback) msgs.push((loc.error?.userMessage ?? 'Location unavailable.') + ' Check-in is disabled until your location is known.');
      if (res.warning) msgs.push(res.warning);
      setNotice(msgs.length ? msgs.join(' ') : null);
      if (running) {
        setActive(running);
        setBranchId(running.branchId);
        setPhase('waiting');
      } else {
        setBranchId(list[0]?.id ?? '');
      }
    } catch (e) {
      setNotice(toAppError(e).userMessage);
    } finally {
      setLoading(false); // runs in both cases, so the spinner always stops
    }
  }, [branchRepo, checkIns]);
  // useEffect with [load]: runs once when the screen opens and loads the data.
  useEffect(() => {
    load();
  }, [load]);

  // Live reports of the selected branch: the ones saved in SQLite plus modelled ones.
  const refreshReports = useCallback(
    async (id: string) => {
      if (!id) {
        setReports([]);
        return;
      }
      try {
        const stored = await checkIns.reportsFor(id);
        setReports(mergeReports(stored, modelledReports(id, new Date()), Date.now()));
      } catch {
        setReports(modelledReports(id, new Date())); // if SQLite fails, still show the modelled reports
      }
    },
    [checkIns],
  );
  // Runs again every time the user picks another branch ([branchId] changed).
  useEffect(() => {
    refreshReports(branchId);
  }, [branchId, refreshReports]);

  // Lab 6, Part 6: when the phone goes online (or the screen opens online), send the reports that waited while offline.
  // NetInfo tells us about the connection; the effect cleanup removes the listener, so it never listens twice.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        checkIns
          .syncPending()
          .then(async (sent) => {
            if (sent > 0) await refreshReports(branchId); // show the reports that were just sent
          })
          .catch(() => {});
      }
    });
    return unsubscribe;
  }, [checkIns, refreshReports, branchId]);

  // useMemo remembers a calculated value and only recalculates it when the list [places, origin] changes.
  const branches: NearbyBranch[] = useMemo(
    () =>
      places.map((b) => ({
        id: b.id,
        name: b.name,
        category: b.category,
        distance: origin ? distanceMeters(origin, b.location) : 0,
      })),
    [places, origin],
  );
  const branch = useMemo(() => branches.find((b) => b.id === branchId) ?? null, [branches, branchId]);
  const inRange = locationKnown && !!branch && isInRange(branch.distance); // the 200 m rule

  /* Favourites: the ids of the branches saved in "Favourite branches" (Profile screen). Saved in SQLite and backed up to Supabase. */
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    profile
      .listFavourites()
      .then((list) => setSavedIds(new Set(list.map((f) => f.id))))
      .catch(() => {}); // the heart just stays empty if this fails
  }, [profile]);
  const isFavourite = !!branch && savedIds.has(branch.id);
  /** Heart button: saves the selected branch as a favourite, or removes it if it is already saved. */
  const toggleFavourite = useCallback(async () => {
    if (!branch) return;
    const saved = savedIds.has(branch.id);
    try {
      if (saved) await profile.removeFavourite(branch.id);
      else await profile.addFavourite({ id: branch.id, name: branch.name, category: branch.category });
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (saved) next.delete(branch.id);
        else next.add(branch.id);
        return next;
      });
    } catch (e) {
      setNotice(toAppError(e).userMessage);
    }
  }, [branch, savedIds, profile]);

  /** Check in: re-read the GPS (FR6), verify the distance, store the check-in, optional reminder. */
  const checkIn = useCallback(async () => {
    const target = places.find((p) => p.id === branchId);
    if (busy || phase !== 'idle' || !target) return; // ignore double taps
    setBusy(true);
    try {
      const here = await getCurrentCoordinates(); // fresh GPS reading, not the old one
      const meters = distanceMeters(here, target.location);
      if (!isInRange(meters)) {
        throw new AppError('VALIDATION', undefined, `You are ${meters} m from ${target.name}. You must be within ${MAX_CHECKIN_DISTANCE_M} m to check in.`);
      }
      const now = new Date();
      const slots = branchRepo.slotsFor(target.id, (now.getDay() + 6) % 7);
      const run: ActiveCheckIn = {
        id: `c${now.getTime()}`,
        branchId: target.id,
        branch: target.name,
        category: target.category,
        address: target.address,
        startedAt: now.getTime(),
        predictedWait: slots[Math.min(7, Math.max(0, now.getHours() - 9))].wait,
        typicalWait: averageWait(slots),
        reminderId: null,
      };
      await checkIns.start(run); // saved in SQLite, so it survives closing the app
      let warning: string | null = null;
      if ((await profile.getPrefs()).reminders) {
        try {
          run.reminderId = await scheduleIn('Still waiting?', `Update the queue at ${target.name} to help others.`, REMINDER_AFTER_S);
          if (run.reminderId) await checkIns.setReminder(run.id, run.reminderId);
        } catch (e) {
          warning = toAppError(e).userMessage;
        }
      }
      setActive(run);
      setSent(false);
      setErrors({});
      setPhase('waiting');
      setNotice(warning);
    } catch (e) {
      const err = toAppError(e, 'LOCATION_UNAVAILABLE');
      setNotice(err.code === 'VALIDATION' ? err.message : err.userMessage);
    } finally {
      setBusy(false);
    }
  }, [busy, phase, places, branchId, branchRepo, checkIns, profile]);

  /** Validates the report form, then stores it (shared reports appear under "Live from others"). */
  const submitReport = useCallback(async () => {
    if (!active || sent) return;
    const check = validateQueueReport({ queue, waitEst });
    setErrors(check.errors);
    if (!check.valid) return;
    try {
      await checkIns.addReport({ branchId: active.branchId, queue, waitMin: waitEst, shared: share });
      setSent(true);
      await refreshReports(active.branchId);
    } catch (e) {
      setNotice(toAppError(e).userMessage);
    }
  }, [active, sent, queue, waitEst, share, checkIns, refreshReports]);

  /** "I've been served": the check-in becomes a Visit in the history. */
  const finish = useCallback(async () => {
    if (!active || busy) return;
    setBusy(true);
    try {
      const servedAt = Date.now();
      await visitLog.add(buildVisit({ ...active, servedAt })); // new row in visit_log
      await checkIns.complete(active.id, servedAt);
      await cancelReminder(active.reminderId);
      setFinalSeconds(elapsedSeconds(active.startedAt, servedAt));
      setPhase('done');
    } catch (e) {
      setNotice(toAppError(e).userMessage);
    } finally {
      setBusy(false);
    }
  }, [active, busy, visitLog, checkIns]);

  const reset = useCallback(() => {
    setPhase('idle');
    setActive(null);
    setSent(false);
    setErrors({});
    setNotice(null);
  }, []);
  // The queue length stays between 0 and 200.
  const changeQueue = useCallback((d: number) => setQueue((q) => Math.max(0, Math.min(200, q + d))), []);
  const pickWait = useCallback((label: string) => setWaitEst(parseInt(label, 10)), []);

  /* Map card: Google Routes API gives the walking time from the user to the selected branch. */
  const target = useMemo(() => places.find((p) => p.id === branchId)?.location ?? null, [places, branchId]);
  const user = locationKnown ? origin : null;
  useEffect(() => {
    setWalk(null);
    if (!target || !user) return;
    let alive = true; // becomes false if the user picks another branch before the answer comes back
    branchRepo
      .walking(user, target)
      .then((r) => alive && setWalk(r))
      .catch(() => {});
    return () => {
      alive = false; // cleanup: ignore the old answer
    };
  }, [target, user, branchRepo]);
  const openMaps = useCallback(async () => {
    if (!target) return;
    try {
      await Linking.openURL(directionsUrl(target)); // opens Google Maps with walking directions
    } catch {
      setNotice('Could not open Google Maps.');
    }
  }, [target]);

  /* Google YouTube Data API v3: short videos to watch while waiting (loaded once per check-in). */
  const videoCategory = branch?.category ?? null;
  useEffect(() => {
    if (phase !== 'waiting' || !videoCategory) {
      setVideos(NO_VIDEOS);
      return;
    }
    let alive = true;
    setVideos({ status: 'loading', items: [], error: null });
    searchWaitingVideos(WAITING_VIDEO_QUERY[videoCategory])
      .then((items) => alive && setVideos({ status: 'ready', items, error: null }))
      .catch((e) => alive && setVideos({ status: 'error', items: [], error: toAppError(e).userMessage }));
    return () => {
      alive = false;
    };
  }, [phase, videoCategory, videoAttempt]);
  const retryVideos = useCallback(() => setVideoAttempt((n) => n + 1), []);
  const playVideo = useCallback(async (id: string) => {
    try {
      await openVideo(id);
    } catch (e) {
      setNotice(toAppError(e).userMessage);
    }
  }, []);

  // Everything the screen is allowed to use.
  return {
    branches,
    branch,
    branchId,
    selectBranch: setBranchId,
    inRange,
    isFavourite,
    toggleFavourite,
    locationKnown,
    loading,
    notice,
    busy,
    phase,
    startedAt: active?.startedAt ?? null,
    finalSeconds,
    queue,
    changeQueue,
    waitEst,
    pickWait,
    share,
    setShare,
    sent,
    errors,
    reports,
    checkIn,
    submitReport,
    finish,
    reset,
    refresh: load,
    videos,
    retryVideos,
    playVideo,
    target,
    user,
    walkMinutes: walk?.minutes ?? null,
    walkMeters: walk?.meters ?? null,
    openMaps,
  };
}
