import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterBranches, SearchCriteria } from '../src/utils/searchFilter';
import { haversineKm } from '../src/utils/geo';
import type { Branch } from '../src/models/types';
const mk = (id: string, name: string, category: Branch['category'], distanceKm: number, waitMin: number): Branch
=> ({
 id, name, category, distanceKm, waitMin, address: 'Cairo', rating: 4.5, openNow: true,
 hours: '8:30 am – 3 pm', location: { latitude: 30, longitude: 31 }, source: 'seed',
});
const DATA = [
 mk('1', 'NBE — Zamalek', 'Bank', 0.8, 12), mk('2', 'Dokki Civil Registry', 'Government', 2.1, 41),
 mk('3', 'Cairo Clinic', 'Clinic', 3.4, 18), mk('4', 'CIB — Mohandessin', 'Bank', 2.4, 24),
];
const base: SearchCriteria = { query: '', category: 'All', maxDistanceKm: 5, maxWaitMin: 30, sort:
'Recommended' };
test('UT3 – search filtering, sorting and distance maths', () => {
 assert.deepEqual(filterBranches(DATA, { ...base, category: 'Banks' }).map(b => b.id), ['1', '4']); // Banks chip
 assert.deepEqual(filterBranches(DATA, { ...base, maxWaitMin: 60 }).map(b => b.id), ['1', '2', '3', '4']);
 assert.deepEqual(filterBranches(DATA, { ...base, query: 'clinic' }).map(b => b.id), ['3']);
 assert.deepEqual(filterBranches(DATA, { ...base, sort: 'Shortest wait' }).map(b => b.id), ['1', '3', '4']);
 assert.deepEqual(filterBranches(DATA, { ...base, sort: 'Nearest', maxWaitMin: 60 }).map(b => b.id), ['1', '2',
'4', '3']);
 assert.equal(filterBranches(DATA, { ...base, query: 'zzz' }).length, 0); // empty-state case
 const before = DATA.map(b => b.id).join();
 filterBranches(DATA, { ...base, sort: 'Nearest' });
 assert.equal(DATA.map(b => b.id).join(), before, 'input array must not be mutated');
 // Zamalek -> Dokki is roughly 2.7 km (checked by running haversineKm)
 const d = haversineKm({ latitude: 30.0626, longitude: 31.2197 }, { latitude: 30.0386, longitude: 31.2123 });
 assert.ok(d > 2.5 && d < 3.0, `got ${d}`);
});
