import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRepos } from '../context/AppProvider';
import { getCoordinatesOrDefault, getCurrentCoordinates } from '../services/locationService';
import { scheduleIn, cancelReminder } from '../services/notificationService';
import { AppError, toAppError } from '../errors/AppError';
import {
  MAX_CHECKIN_DISTANCE_M, ReportValidation, buildVisit, distanceMeters, elapsedSeconds, isInRange,
validateQueueReport,
} from '../utils/checkIn';
import { mergeReports, modelledReports } from '../utils/liveReports';
import { averageWait } from '../utils/queueAnalytics';
import type { ActiveCheckIn, Branch, NearbyBranch, QueueReport } from '../models/types';

export type Phase = 'idle' | 'waiting' | 'done';
const REMINDER_AFTER_S = 10 * 60; // "Check-in reminders" preference: nudge after 10 minutes of waiting
const MAX_LISTED = 6;

export function useCheckInViewModel() {
  const { branches: branchRepo, checkIns, visitLog, profile } = useRepos();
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

     /** GPS (device feature) -> nearby branches (Google Places) -> distance in metres; resumes a running check-in.
*/
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const running = await checkIns.getActive();
      const loc = await getCoordinatesOrDefault();
      setOrigin(loc.coords);
      setLocationKnown(!loc.usedFallback);
      const res = await branchRepo.getNearby(loc.coords);
      let list = [...res.branches].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, MAX_LISTED);
      if (running && !list.some(b => b.id === running.branchId)) {
        const b = await branchRepo.getById(running.branchId);
        if (b) list = [b, ...list];
      }
      setPlaces(list);
      const msgs: string[] = [];
      if (loc.usedFallback) msgs.push((loc.error?.userMessage ?? 'Location unavailable.') + ' Check-in is disabled until your location is known.');
      if (res.warning) msgs.push(res.warning);
      setNotice(msgs.length ? msgs.join(' ') : null);
      if (running) { setActive(running); setBranchId(running.branchId); setPhase('waiting'); }
      else setBranchId(list[0]?.id ?? '');
    } catch (e) { setNotice(toAppError(e).userMessage); }
    finally { setLoading(false); }
  }, [branchRepo, checkIns]);
  useEffect(() => { load(); }, [load]);

     const refreshReports = useCallback(async (id: string) => {
       if (!id) { setReports([]); return; }
       try {
         const stored = await checkIns.reportsFor(id);



      setReports(mergeReports(stored, modelledReports(id, new Date()), Date.now()));
    } catch { setReports(modelledReports(id, new Date())); }
  }, [checkIns]);
  useEffect(() => { refreshReports(branchId); }, [branchId, refreshReports]);

  const branches: NearbyBranch[] = useMemo(
     () => places.map(b => ({
       id: b.id, name: b.name, category: b.category,
       distance: origin ? distanceMeters(origin, b.location) : 0,
     })),
     [places, origin],
  );
  const branch = useMemo(() => branches.find(b => b.id === branchId) ?? null, [branches, branchId]);
  const inRange = locationKnown && !!branch && isInRange(branch.distance);

  /** Check in: re-read the GPS (FR6), verify the distance, store the check-in, optional reminder. */
  const checkIn = useCallback(async () => {
    const target = places.find(p => p.id === branchId);
    if (busy || phase !== 'idle' || !target) return;
    setBusy(true);
    try {
      const here = await getCurrentCoordinates();
      const meters = distanceMeters(here, target.location);
      if (!isInRange(meters)) {
         throw new AppError('VALIDATION', undefined, `You are ${meters} m from ${target.name}. You must be within ${MAX_CHECKIN_DISTANCE_M} m to check in.`);
      }
      const now = new Date();
      const slots = branchRepo.slotsFor(target.id, (now.getDay() + 6) % 7);
      const run: ActiveCheckIn = {
         id: `c${now.getTime()}`, branchId: target.id, branch: target.name, category: target.category, address: target.address,
         startedAt: now.getTime(), predictedWait: slots[Math.min(7, Math.max(0, now.getHours() - 9))].wait,
         typicalWait: averageWait(slots), reminderId: null,
      };
      await checkIns.start(run);
      let warning: string | null = null;
      if ((await profile.getPrefs()).reminders) {
         try {
           run.reminderId = await scheduleIn('Still waiting?', `Update the queue at ${target.name} to help others.`, REMINDER_AFTER_S);
           if (run.reminderId) await checkIns.setReminder(run.id, run.reminderId);
         } catch (e) { warning = toAppError(e).userMessage; }
      }
      setActive(run); setSent(false); setErrors({}); setPhase('waiting'); setNotice(warning);
    } catch (e) {
      const err = toAppError(e, 'LOCATION_UNAVAILABLE');
      setNotice(err.code === 'VALIDATION' ? err.message : err.userMessage);
    } finally { setBusy(false); }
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
    } catch (e) { setNotice(toAppError(e).userMessage); }
  }, [active, sent, queue, waitEst, share, checkIns, refreshReports]);

  /** "I've been served": the check-in becomes a Visit in the history. */
  const finish = useCallback(async () => {
    if (!active || busy) return;
    setBusy(true);
    try {
      const servedAt = Date.now();
      await visitLog.add(buildVisit({ ...active, servedAt }));
      await checkIns.complete(active.id, servedAt);
      await cancelReminder(active.reminderId);
      setFinalSeconds(elapsedSeconds(active.startedAt, servedAt));
      setPhase('done');
    } catch (e) { setNotice(toAppError(e).userMessage); }
    finally { setBusy(false); }
  }, [active, busy, visitLog, checkIns]);

  const reset = useCallback(() => { setPhase('idle'); setActive(null); setSent(false); setErrors({}); setNotice(null); }, []);
  const changeQueue = useCallback((d: number) => setQueue(q => Math.max(0, Math.min(200, q + d))), []);
  const pickWait = useCallback((label: string) => setWaitEst(parseInt(label, 10)), []);

  return {



         branches, branch, branchId, selectBranch: setBranchId, inRange, locationKnown, loading, notice, busy,
         phase, startedAt: active?.startedAt ?? null, finalSeconds,
         queue, changeQueue, waitEst, pickWait, share, setShare, sent, errors, reports,
         checkIn, submitReport, finish, reset, refresh: load,
    };
}
