import { test } from 'node:test'; 
import assert from 'node:assert/strict'; 
import { validateVisitInput, sanitizeQuery } from '../src/utils/validation'; 
import type { PlannedVisit } from '../src/models/types'; 
  
// Fixed now: Tuesday 1 Dec 2026, 10:30 
const NOW = new Date(2026, 11, 1, 10, 30); 
const ok = { branch: 'Maadi Branch', dateISO: '2026-12-03', time: '2:00 PM' }; 
test('E1 – planner form validation accepts valid input and rejects bad input', () => { 
  assert.equal(validateVisitInput(ok, [], NOW).valid, true); 
  
  assert.match(validateVisitInput({ ...ok, branch: '' }, [], NOW).errors.branch!, /choose a branch/i); 
  assert.match(validateVisitInput({ ...ok, dateISO: '2026-11-30' }, [], NOW).errors.dateISO!, /past/i); 
  assert.match(validateVisitInput({ ...ok, dateISO: 'not-a-date' }, [], NOW).errors.dateISO!, /valid date/i); 
  assert.match(validateVisitInput({ ...ok, dateISO: '2027-03-01' }, [], NOW).errors.dateISO!, /30 days/); 
  // today at 9:00 AM is already past at 10:30 
  assert.match(validateVisitInput({ ...ok, dateISO: '2026-12-01', time: '9:00 AM' }, [], NOW).errors.time!, 
/passed/i); 
  
  const dup: PlannedVisit = { id: '1', branchId: 'b', branch: ok.branch, dateISO: ok.dateISO, label: '', time: 
ok.time, notificationId: null }; 
  assert.match(validateVisitInput(ok, [dup], NOW).errors.form!, /already planned/i); 
  
  assert.equal(sanitizeQuery(' Bank of <Egypt> '), 'Bank of Egypt'); 
  assert.equal(sanitizeQuery('x'.repeat(100)).length, 60); 
}); 