import { test } from 'node:test'; 
import assert from 'node:assert/strict'; 
import { findBestSlot, waitLevel, averageWait, buildSlots, peopleAhead } from '../src/utils/queueAnalytics'; 
import type { Slot } from '../src/models/types'; 
  
const SLOTS: Slot[] = [ 
 { time: '9:00 AM', wait: 8, level: 'Low' }, { time: '10:00 AM', wait: 12, level: 'Low' }, 
  { time: '11:00 AM', wait: 25, level: 'Medium' }, { time: '12:00 PM', wait: 38, level: 'High' }, 
  { time: '1:00 PM', wait: 45, level: 'High' }, { time: '2:00 PM', wait: 20, level: 'Medium' }, 
  { time: '3:00 PM', wait: 14, level: 'Low' }, { time: '4:00 PM', wait: 10, level: 'Low' }, 
]; 
  
test('UT2 – best-time analytics pick the quietest slot and classify waits', () => { 
  assert.equal(findBestSlot(SLOTS)?.time, '9:00 AM'); 
  assert.equal(findBestSlot([]), null); 
  // tie -> earliest slot wins 
  assert.equal(findBestSlot([{ time: 'a', wait: 5, level: 'Low' }, { time: 'b', wait: 5, level: 'Low' }])?.time, 
'a'); 
  assert.deepEqual([waitLevel(14), waitLevel(15), waitLevel(29), waitLevel(30)], ['Low', 'Medium', 'Medium', 
'High']); 
  assert.equal(averageWait(SLOTS), 22); 
  assert.equal(averageWait([]), 0); 
  assert.equal(peopleAhead(12), 4); 
  // modelled data is deterministic and weekend is quieter than a weekday 
  assert.deepEqual(buildSlots(42, 1), buildSlots(42, 1)); 
  assert.ok(averageWait(buildSlots(42, 6)) < averageWait(buildSlots(42, 1))); 
}); 