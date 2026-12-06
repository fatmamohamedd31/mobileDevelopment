import { BRANCH_NAMES, TIME_SLOTS, PlannedVisit } from '../models/types'; 
  
export type VisitInput = { branch: string; dateISO: string; time: string }; 
export type ValidationResult = { valid: boolean; errors: Partial<Record<keyof VisitInput | 'form', string>> }; 
  
const MAX_UPCOMING = 5; 
const MAX_DAYS_AHEAD = 30; 
  
/** '2:00 PM' -> minutes since midnight (or null if malformed). */ 
export function timeToMinutes(t: string): number | null { 
  const m = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(t); 
  if (!m) return null; 
  let h = Number(m[1]) % 12; 
  if (m[3] === 'PM') h += 12; 
  return h * 60 + Number(m[2]); 
} 
  
export function validateVisitInput( 
  input: VisitInput, existing: PlannedVisit[], now: Date = new Date(), 
): ValidationResult { 
  const errors: ValidationResult['errors'] = {}; 
  
  if (!input.branch || !(BRANCH_NAMES as readonly string[]).includes(input.branch)) { 
    errors.branch = 'Please choose a branch from the list.'; 
  } 
  
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.dateISO) ? new Date(`${input.dateISO}T00:00:00`) : null; 
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); 
  if (!date || Number.isNaN(date.getTime())) { 
    errors.dateISO = 'Please select a valid date.'; 
  } else if (date < today) { 
    errors.dateISO = 'You cannot plan a visit in the past.'; 
  } else if ((date.getTime() - today.getTime()) / 86_400_000 > MAX_DAYS_AHEAD) { 
    errors.dateISO = `Visits can be planned up to ${MAX_DAYS_AHEAD} days ahead.`; 
  } 
  
  const minutes = timeToMinutes(input.time); 
  if (!(TIME_SLOTS as readonly string[]).includes(input.time) || minutes === null) { 
    errors.time = 'Please choose an available time slot.'; 
  } else if (date && !errors.dateISO && date.getTime() === today.getTime() 
      && minutes <= now.getHours() * 60 + now.getMinutes()) { 
    errors.time = 'That time has already passed today.'; 
  } 
  
  if (!errors.branch && !errors.dateISO && !errors.time) { 
    if (existing.some(v => v.branch === input.branch && v.dateISO === input.dateISO && v.time === input.time)) { 
      errors.form = 'You already planned this visit.'; 
    } else if (existing.length >= MAX_UPCOMING) { 
      errors.form = `You can keep up to ${MAX_UPCOMING} planned visits. Remove one first.`; 
    } 
  } 
  return { valid: Object.keys(errors).length === 0, errors }; 
} 
  
/** Search text: trims, collapses whitespace, strips control/markup chars, caps length. */ 
export function sanitizeQuery(raw: string): string { 
  return raw.replace(/[<>{}\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60); 
} 