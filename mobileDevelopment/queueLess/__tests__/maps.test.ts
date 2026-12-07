import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directionsUrl, formatDistance, hasArabic, regionFor } from '../src/utils/maps';

test('E3 – Arabic place names are detected, English ones are kept', () => {
  assert.equal(hasArabic('عيادات الجامعة التخصصية'), true);
  assert.equal(hasArabic('Dr.Waleed Ibrahem - دكتور وليد'), true);
  assert.equal(hasArabic('Nyoum Medical Hub'), false);
});

test('E3 – directions link points at the branch and the map region fits both points', () => {
  const branch = { latitude: 30.05, longitude: 31.23 };
  assert.equal(directionsUrl(branch), 'https://www.google.com/maps/dir/?api=1&destination=30.05,31.23&travelmode=walking');
  const r = regionFor(branch, { latitude: 30.06, longitude: 31.25 });
  assert.ok(r.latitudeDelta >= 0.006 && r.longitudeDelta >= 0.006);
  assert.ok(Math.abs(r.latitude - 30.055) < 1e-9);
});

test('E3 – distances are shown in metres below 1 km and in km above', () => {
  assert.equal(formatDistance(850), '850 m');
  assert.equal(formatDistance(1124), '1.1 km');
  assert.equal(formatDistance(5900), '5.9 km');
});
