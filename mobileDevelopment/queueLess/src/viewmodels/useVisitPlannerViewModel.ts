import { useCallback, useEffect, useState } from 'react'; 
import { useRepos } from '../context/AppProvider'; 
import { validateVisitInput, ValidationResult, timeToMinutes } from '../utils/validation'; 
import { scheduleVisitReminder, cancelReminder } from '../services/notificationService'; 
import { AppError, toAppError } from '../errors/AppError'; 
import { BRANCH_NAMES } from '../models/types'; 
import type { PlannedVisit } from '../models/types'; 
  
const isoLocal = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

export function useVisitPlannerViewModel() { 
  const { visits: repo, notifications, branches } = useRepos(); 
  const [branch, setBranch] = useState<string>(BRANCH_NAMES[0]); 
  const [dateISO, setDateISO] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 1); return isoLocal(d); }); 
  const [time, setTime] = useState('10:00 AM'); 
  const [visits, setVisits] = useState<PlannedVisit[]>([]); 
  const [errors, setErrors] = useState<ValidationResult['errors']>({}); 
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null); 
  const [saving, setSaving] = useState(false); 
  
  // Estimated wait for the chosen branch / date / slot (modelled data, see queueAnalytics.ts) 
  const estimateMin = (() => { 
    const d = new Date(`${dateISO}T00:00:00`); 
    if (Number.isNaN(d.getTime())) return null; 
    return branches.slotsFor(`branch:${branch}`, (d.getDay() + 6) % 7).find(s => s.time === time)?.wait ?? null; 
  })(); 
  
  const reload = useCallback(async () => { 
    try { setVisits(await repo.list()); } catch (e) { setMessage({ kind: 'error', text: 
toAppError(e).userMessage }); } 
  }, [repo]); 
  useEffect(() => { reload(); }, [reload]); 
  
  /** Form submit: validate -> schedule reminder (device) -> persist (SQLite) -> notify. */ 
  const save = async () => { 
    if (saving) return; // block double taps 
    const check = validateVisitInput({ branch, dateISO, time }, visits); 
    setErrors(check.errors); 
    if (!check.valid) { setMessage({ kind: 'error', text: Object.values(check.errors)[0]! }); return; } 
  
    setSaving(true); 
    let notificationId: string | null = null; 
    try { 
      const at = new Date(`${dateISO}T00:00:00`); const m = timeToMinutes(time)!; 
      at.setMinutes(m); 
      const prefs = await notifications.getPreferences(); 
      let reminderWarning = ''; 
      if (prefs.visitReminders) { 
        try { notificationId = await scheduleVisitReminder('Upcoming visit', `${branch} at ${time}. Check the queue before you leave.`, at); } 
        catch (e) { reminderWarning = ' (Reminder could not be set: ' + toAppError(e).userMessage + ')'; } 
      } 
      const d = new Date(`${dateISO}T00:00:00`); 
      const v: PlannedVisit = { 
        id: `${Date.now()}`, branchId: `branch:${branch}`, branch, dateISO, time, notificationId, 
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), 
      }; 
      try { await repo.add(v); } 
      catch (e) { await cancelReminder(notificationId); throw e; } // roll back the reminder 
      await notifications.add({ title: 'Visit planned', description: `${branch} · ${v.label} · ${time}`, category: 
'reminder' }); 
      await reload(); 
      setMessage({ kind: 'success', text: 'Your visit has been added to your plans.' + reminderWarning }); 
    } catch (e) { 
      const err = toAppError(e, 'DATABASE'); 
      setMessage({ kind: 'error', text: err instanceof AppError && err.code === 'VALIDATION' ? err.message : 
err.userMessage }); 
    } finally { setSaving(false); } 
  }; 
  
  const remove = async (id: string) => { 
    try { const gone = await repo.remove(id); if (gone) await cancelReminder(gone.notificationId); await 
reload(); } 
    catch (e) { setMessage({ kind: 'error', text: toAppError(e).userMessage }); } 
  }; 
  
  return { branch, setBranch, dateISO, setDateISO, time, setTime, visits, errors, message, saving, save, remove, 
estimateMin }; 
}

