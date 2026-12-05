import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CHECKIN_DISTANCE_M, distanceMeters, isInRange, validateQueueReport, elapsedSeconds, waitMinutes,
  toISODateLocal, formatClock, buildVisit,
} from '../src/utils/checkIn';
import { computeVisitStats, filterVisits, formatPredictionError, predictionError, timeSaved, weekdayOf } from '../src/utils/visitStats';
import { agoLabel, mergeReports, modelledReports } from '../src/utils/liveReports';
import type { Visit } from '../src/models/types';

const mk = (id: string, date: string, category: Visit['category'], actual: number, predicted: number, typical: number): Visit => ({
  id, branchId: id, branch: id, category, service: 's', address: 'a', date, arrivedAt: '9:00 AM', servedAt: '9:10 AM',
  actualWait: actual, predictedWait: predicted, typicalWait: typical,
});
// Sat 5 Dec 2026, Tue 1 Dec 2026, Tue 8 Dec 2026
const VISITS = [mk('a', '2026-12-05', 'Bank', 12, 14, 30), mk('b', '2026-12-01', 'Clinic', 42, 38, 48), mk('c', '2026-12-08', 'Bank', 22, 25, 20)];

test('UT1 – check-in range, report validation and visit statistics', () => {
  // FR6: the 200 m rule, using real coordinates (0.00135 degrees of latitude is about 150 m)
  const zamalek = { latitude: 30.0626, longitude: 31.2197 };
  const near = distanceMeters(zamalek, { latitude: 30.06395, longitude: 31.2197 });
  assert.ok(near >= 148 && near <= 152, `expected ~150 m, got ${near}`);
  assert.equal(isInRange(near), true);
  assert.equal(isInRange(MAX_CHECKIN_DISTANCE_M), true);
  assert.equal(isInRange(MAX_CHECKIN_DISTANCE_M + 1), false);
  assert.equal(isInRange(distanceMeters(zamalek, { latitude: 30.0653, longitude: 31.2197 })), false); // ~300 m

    // queue-report form validation
    assert.equal(validateQueueReport({ queue: 5, waitEst: 15 }).valid, true);
    assert.match(validateQueueReport({ queue: -1, waitEst: 15 }).errors.queue!, /whole number/);
    assert.match(validateQueueReport({ queue: 2.5, waitEst: 15 }).errors.queue!, /whole number/);
    assert.match(validateQueueReport({ queue: 201, waitEst: 15 }).errors.queue!, /0 to 200/);
    assert.match(validateQueueReport({ queue: 5, waitEst: 12 }).errors.waitEst!, /options/);
    assert.equal(Object.keys(validateQueueReport({ queue: -1, waitEst: 12 }).errors).length, 2);

  // timer maths and local date/clock formatting
  assert.deepEqual([elapsedSeconds(1000, 1999), elapsedSeconds(1000, 3500), elapsedSeconds(5000, 1000)], [0, 2, 0]);
  assert.deepEqual([0, 29, 89, 90, 600].map(waitMinutes), [1, 1, 1, 2, 10]);
  assert.equal(toISODateLocal(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  assert.deepEqual([new Date(2026, 0, 1, 0, 0), new Date(2026, 0, 1, 12, 30), new Date(2026, 0, 1, 13, 5)].map(formatClock),
     ['12:00 AM', '12:30 PM', '1:05 PM']);

  // a finished check-in becomes a Visit
  const start = new Date(2026, 11, 5, 9, 5).getTime();
  const v = buildVisit({ branchId: 'b1', branch: 'NBE', category: 'Bank', address: 'x', startedAt: start,
    servedAt: start + 12 * 60_000 + 20_000, predictedWait: 14, typicalWait: 30 });
  assert.deepEqual([v.date, v.arrivedAt, v.servedAt, v.actualWait, v.service], ['2026-12-05', '9:05 AM', '9:17 AM', 12, 'Counter service']);

    // Profile statistics (and the empty-history case that used to give NaN)



  assert.equal(weekdayOf('2026-12-05'), 6);
  assert.deepEqual(computeVisitStats(VISITS), { visits: 3, avg: 25, saved: 24, days: [0, 0, 32, 0, 0, 0, 12] });
  assert.deepEqual(computeVisitStats([]), { visits: 0, avg: 0, saved: 0, days: [0, 0, 0, 0, 0, 0, 0] });
  assert.equal(filterVisits(VISITS, 'All').length, 3);
  assert.deepEqual(filterVisits(VISITS, 'Bank').map(x => x.id), ['a', 'c']);
  assert.equal(filterVisits(VISITS, 'Government').length, 0);
  assert.deepEqual([timeSaved(VISITS[0]), timeSaved(VISITS[2])], [18, 0]);       // never negative
  assert.deepEqual([0, 4, -2].map(formatPredictionError), ['Exact', '+4 min', '-2 min']);
  assert.equal(predictionError(VISITS[1]), 4);

  // "Live from others": labels, deterministic modelled reports, own reports first
  assert.deepEqual([0, 59, 60, 150].map(agoLabel), ['Just now', '59 min ago', '1 h ago', '3 h ago']);
  const at = new Date(2026, 11, 5, 10, 0);
  assert.deepEqual(modelledReports('b1', at), modelledReports('b1', at));
  assert.equal(modelledReports('b1', at).length, 3);
  const merged = mergeReports([{ id: 'r1', branchId: 'b1', queue: 4, waitMin: 10, createdAt: at.getTime() - 120_000 }],
    modelledReports('b1', at), at.getTime());
  assert.equal(merged[0].id, 'r1');
  assert.equal(merged[0].ago, '2 min ago');
  assert.equal(merged.length, 4);
});
