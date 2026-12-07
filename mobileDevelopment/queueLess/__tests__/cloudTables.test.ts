import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visitRowToLocal, type CloudTables } from '../src/utils/cloudTables';
import { validateProfile } from '../src/utils/profileValidation';
import { VisitLogRepository } from '../src/data/repositories/VisitLogRepository';
import { ProfileRepository } from '../src/data/repositories/ProfileRepository';

const later = () => new Promise((resolve) => setTimeout(resolve, 0)); // lets the background sync finish
const cloudRow = (id: string) => ({
  id, user_id: 'u1', branch_id: 'b1', branch: 'NBE', category: 'Bank', service: 'Counter', address: 'Zamalek', date_iso: '2026-12-01',
  arrived_at: '10:00 AM', served_at: '10:10 AM', actual_wait: 10, predicted_wait: 12, typical_wait: 30, sample: 0, created_at: 1000,
});

test('E4 – a good visit row from the cloud becomes a local row; a broken one is skipped', () => {
  assert.equal(visitRowToLocal(cloudRow('v1'))?.length, 13);
  assert.equal(visitRowToLocal(null), null);
  assert.equal(visitRowToLocal({ ...cloudRow('v2'), category: 'Shop' }), null); // the local CHECK would reject it
  assert.equal(visitRowToLocal({ ...cloudRow('v3'), actual_wait: 'ten' }), null);
});

// A tiny fake database for visit_log: it only remembers what the repository writes and reads.
function fakeVisitDb() {
  const rows: any[] = [];
  return {
    rows,
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT OR IGNORE')) { if (!rows.some((r) => r.id === p[0])) rows.push({ id: p[0], sample: 0, synced: 1 }); }
      else if (sql.startsWith('INSERT')) rows.push({ id: p[0], sample: sql.includes(',1,?)') ? 1 : 0, synced: 0 });
      else if (sql.startsWith('UPDATE')) rows.find((r) => r.id === p[0]).synced = 1;
      else if (sql.startsWith('DELETE')) { for (let i = rows.length - 1; i >= 0; i--) if (rows[i].sample === 0) rows.splice(i, 1); }
    },
    getFirstAsync: async (sql: string) => ({ n: sql.includes('sample = 0') ? rows.filter((r) => r.sample === 0).length : rows.length }),
    getAllAsync: async (sql: string) => (sql.includes('synced = 0') ? rows.filter((r) => r.sample === 0 && r.synced === 0) : rows),
  } as any;
}
const visit = { id: 'v1', branchId: 'b1', branch: 'NBE', category: 'Bank', service: 'Counter', address: 'Zamalek', date: '2026-12-01',
  arrivedAt: '10:00 AM', servedAt: '10:10 AM', actualWait: 10, predictedWait: 12, typicalWait: 30 } as any;

test('E4 – offline: a visit waits with synced = 0, then is sent once when the phone is online again', async () => {
  let online = false;
  const uploaded: any[] = [];
  const cloud: CloudTables = {
    upload: async (_t, rs) => { if (!online) throw new Error('offline'); uploaded.push(...rs); },
    fetchAll: async () => [], remove: async () => {}, removeAll: async () => {},
  };
  const db = fakeVisitDb();
  const repo = new VisitLogRepository(db, cloud);
  await repo.add(visit); // must not throw
  await later();
  assert.equal(db.rows[0].synced, 0);
  online = true;
  assert.equal(await repo.syncPending(), 1);
  assert.equal(db.rows[0].synced, 1);
  assert.equal(await repo.syncPending(), 0); // nothing waits any more: no second upload
  assert.equal(uploaded.length, 1);
});

test('E4 – sample visits are never sent to Supabase', async () => {
  const uploaded: any[] = [];
  const cloud: CloudTables = { upload: async (_t, rs) => { uploaded.push(...rs); }, fetchAll: async () => [], remove: async () => {}, removeAll: async () => {} };
  const db = fakeVisitDb();
  db.rows.push({ id: 's2', sample: 1, synced: 0 });
  assert.equal(await new VisitLogRepository(db, cloud).syncPending(), 0);
  assert.equal(uploaded.length, 0);
});

test('E4 – new phone: with no real visits, History gets the user\'s visits back from Supabase', async () => {
  const cloud: CloudTables = { upload: async () => {}, fetchAll: async () => [cloudRow('v9'), { id: 'broken' }], remove: async () => {}, removeAll: async () => {} };
  const db = fakeVisitDb();
  db.rows.push({ id: 's2', sample: 1, synced: 1 }); // the sample data is already there, so no seeding
  await new VisitLogRepository(db, cloud).list();
  assert.deepEqual(db.rows.map((r: any) => r.id), ['s2', 'v9']);
});

test('E4 – a favourite is sent once; removing it also removes the backup copy', async () => {
  const sent: any[] = []; const removed: string[] = [];
  const cloud: CloudTables = { upload: async (_t, rs) => { sent.push(...rs); }, fetchAll: async () => [], remove: async (_t, id) => { removed.push(id); }, removeAll: async () => {} };
  const rows: any[] = [];
  const db = {
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT OR IGNORE INTO favourites')) rows.push({ id: p[0], name: p[1], category: p[2], added_at: p[3], synced: 0 });
      else if (sql.startsWith('UPDATE')) rows.find((r) => r.id === p[0]).synced = 1;
      else if (sql.startsWith('DELETE')) rows.splice(rows.findIndex((r) => r.id === p[0]), 1);
    },
    getAllAsync: async () => rows.filter((r) => r.synced === 0),
  } as any;
  const repo = new ProfileRepository(db, cloud);
  await repo.addFavourite({ id: 'f1', name: 'CIB', category: 'Bank' } as any);
  await later();
  assert.equal(sent.length, 1);
  assert.equal(rows[0].synced, 1);
  await repo.removeFavourite('f1');
  await later();
  assert.deepEqual(removed, ['f1']);
});

test('E5 – Edit profile: a good name and email are accepted and trimmed; bad ones give a message', () => {
  assert.deepEqual(validateProfile('  Salma   Ahmed ', ' salma@example.com '), { ok: true, name: 'Salma Ahmed', email: 'salma@example.com' });
  assert.equal(validateProfile('', 'a@b.com').ok, false);
  assert.equal(validateProfile('x'.repeat(41), 'a@b.com').ok, false);
  assert.equal(validateProfile('Salma', 'not-an-email').ok, false);
  assert.equal(validateProfile('Salma', 'a b@c.com').ok, false);
});

test('E5 – Delete my data: my real visits are removed from the phone and the cloud, the sample visits stay', async () => {
  const cleared: string[] = [];
  const cloud: CloudTables = { upload: async () => {}, fetchAll: async () => [], remove: async () => {}, removeAll: async (t) => { cleared.push(t); } };
  const db = fakeVisitDb();
  db.rows.push({ id: 's2', sample: 1, synced: 1 }, { id: 'v1', sample: 0, synced: 1 });
  assert.equal(await new VisitLogRepository(db, cloud).deleteAllMine(), true);
  assert.deepEqual(db.rows.map((r: any) => r.id), ['s2']);
  assert.deepEqual(cleared, ['visit_log']);
});

test('E5 – Delete my data offline: the phone copy is deleted and the user is told the cloud copy was not reached', async () => {
  const cloud: CloudTables = { upload: async () => {}, fetchAll: async () => [], remove: async () => {}, removeAll: async () => { throw new Error('offline'); } };
  const db = fakeVisitDb();
  db.rows.push({ id: 'v1', sample: 0, synced: 1 });
  assert.equal(await new VisitLogRepository(db, cloud).deleteAllMine(), false);
  assert.equal(db.rows.length, 0);
});

// ---- Part 2: the tables of the other screens (planned visits, alerts, settings, recent searches, saved comparisons) ----
import { uploadOptions, pushRows } from '../src/utils/cloudTables';
import { cleanSearch, continuesSearch } from '../src/utils/searchHistory';
import { VisitRepository } from '../src/data/repositories/VisitRepository';
import { NotificationRepository } from '../src/data/repositories/NotificationRepository';
import { RecentSearchRepository } from '../src/data/repositories/RecentSearchRepository';
import { SavedComparisonRepository } from '../src/data/repositories/SavedComparisonRepository';

function recordingCloud(online = true) {
  const sent: { table: string; rows: any[] }[] = [];
  const removed: string[] = [];
  const cloud: CloudTables = {
    upload: async (table, rows) => { if (!online) throw new Error('offline'); sent.push({ table, rows }); },
    fetchAll: async () => [],
    remove: async (table, id) => { removed.push(`${table}:${id}`); },
    removeAll: async (table) => { if (!online) throw new Error('offline'); removed.push(`${table}:*`); },
  };
  return { cloud, sent, removed };
}

test('E5 – each table is matched the right way when it is sent', () => {
  assert.deepEqual(uploadOptions('visit_log'), { onConflict: 'id', ignoreDuplicates: true });
  assert.deepEqual(uploadOptions('planned_visits'), { onConflict: 'user_id,id', ignoreDuplicates: true });
  assert.deepEqual(uploadOptions('user_preferences'), { onConflict: 'user_id,id', ignoreDuplicates: false }); // a changed setting must overwrite
  assert.equal(uploadOptions('notifications').ignoreDuplicates, false); // "read" must overwrite
});

test('E5 – pushRows does not mark rows as sent when the upload fails', async () => {
  const { cloud } = recordingCloud(false);
  let marked = 0;
  await assert.rejects(pushRows(cloud, 'recent_searches', [{ id: 'a' }], (r) => r, async () => { marked++; }));
  assert.equal(marked, 0);
});

test('E5 – search text: too short or too long is ignored; "nas" then "nasr" is one search', () => {
  assert.equal(cleanSearch('  ab '), null);
  assert.equal(cleanSearch('x'.repeat(61)), null);
  assert.equal(cleanSearch('  nasr   city '), 'nasr city');
  assert.equal(continuesSearch('nas', 'Nasr city'), true);
  assert.equal(continuesSearch('bank', 'clinic'), false);
});

test('E5 – recent searches: saved, de-duplicated, sent once, and a search made offline is sent later', async () => {
  const rows: any[] = [];
  const db: any = {
    getAllAsync: async (sql: string) => (sql.includes('synced = 0') ? rows.filter((r) => r.synced === 0) : [...rows].sort((a, b) => b.searched_at - a.searched_at)),
    getFirstAsync: async (sql: string, p: any[] = []) => {
      if (sql.includes('LOWER(query)')) return rows.find((r) => r.query.toLowerCase() === String(p[0]).toLowerCase()) ?? null;
      return [...rows].sort((a, b) => b.searched_at - a.searched_at)[0] ?? null;
    },
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT')) rows.push({ id: p[0], query: p[1], searched_at: p[2], synced: 0 });
      else if (sql.startsWith('UPDATE recent_searches SET synced = 1')) { const r = rows.find((x) => x.id === p[0]); if (r) r.synced = 1; }
      else if (sql.startsWith('UPDATE recent_searches SET searched_at')) { const r = rows.find((x) => x.id === p[1]); r.searched_at = p[0]; r.synced = 0; }
      else if (sql.startsWith('UPDATE recent_searches SET query')) { const r = rows.find((x) => x.id === p[2]); r.query = p[0]; r.searched_at = p[1]; r.synced = 0; }
      else if (sql === 'DELETE FROM recent_searches') rows.length = 0;
    },
  };
  const net = recordingCloud(false);
  const repo = new RecentSearchRepository(db, net.cloud);
  await repo.add('ab'); // too short
  assert.equal(rows.length, 0);
  await repo.add('nasr city bank');
  await later();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].synced, 0); // offline: waits
  await repo.add('nasr city bank'); // the same search again: still one row
  assert.equal(rows.length, 1);
  const online = recordingCloud(true);
  const repo2 = new RecentSearchRepository(db, online.cloud);
  assert.equal(await repo2.syncPending(), 1);
  assert.equal(await repo2.syncPending(), 0); // nothing is sent twice
  assert.equal(online.sent[0].table, 'recent_searches');
  assert.deepEqual(Object.keys(online.sent[0].rows[0]).sort(), ['id', 'query', 'searched_at']); // no user_id: Supabase fills it in
  await repo2.clear();
  assert.equal(rows.length, 0);
  await later();
  assert.ok(online.removed.includes('recent_searches:*'));
});

test('E5 – saved comparisons: the same pair is saved only once and is sent to the cloud', async () => {
  const rows: any[] = [];
  const db: any = {
    getAllAsync: async (sql: string) => (sql.includes('synced = 0') ? rows.filter((r) => r.synced === 0) : rows),
    getFirstAsync: async (_s: string, p: any[]) => rows.find((r) => r.best_id === p[0] && r.other_id === p[1]) ?? null,
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT')) rows.push({ id: p[0], best_id: p[1], best_name: p[2], other_id: p[3], other_name: p[4], saved_min: p[5], saved_at: p[6], synced: 0 });
      else rows.find((r) => r.id === p[0]).synced = 1;
    },
  };
  const net = recordingCloud(true);
  const repo = new SavedComparisonRepository(db, net.cloud);
  const pair = { bestId: 'a', bestName: 'NBE', otherId: 'b', otherName: 'CIB', savedMin: 7 };
  assert.equal(await repo.add(pair), true);
  assert.equal(await repo.add(pair), false);
  await later();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].synced, 1);
  assert.equal(net.sent[0].table, 'saved_comparisons');
});

test('E5 – planned visits: sent when planned, deleted from the cloud when removed', async () => {
  const rows: any[] = [];
  const db: any = {
    getAllAsync: async (sql: string) => (sql.includes('synced = 0') ? rows.filter((r) => r.synced === 0) : rows),
    getFirstAsync: async (_s: string, p: any[]) => rows.find((r) => r.id === p[0]) ?? null,
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT')) rows.push({ id: p[0], branch_id: p[1], branch: p[2], date_iso: p[3], label: p[4], time: p[5], notification_id: p[6], created_at: p[7], synced: 0 });
      else if (sql.startsWith('UPDATE')) rows.find((r) => r.id === p[0]).synced = 1;
      else if (sql.startsWith('DELETE')) rows.splice(rows.findIndex((r) => r.id === p[0]), 1);
    },
  };
  const net = recordingCloud(true);
  const repo = new VisitRepository(db, net.cloud);
  await repo.add({ id: 'p1', branchId: 'b1', branch: 'NBE', dateISO: '2026-12-10', label: 'Thu', time: '10:00 AM', notificationId: null });
  await later();
  assert.equal(net.sent[0].table, 'planned_visits');
  assert.equal(net.sent[0].rows[0].branch, 'NBE');
  assert.equal(rows[0].synced, 1);
  await repo.remove('p1');
  assert.deepEqual(net.removed, ['planned_visits:p1']);
});

test('E5 – alerts and settings: sample alerts are never sent, profile settings are never sent, a changed setting is sent again', async () => {
  const notes: any[] = [
    { id: '1', title: 'sample', description: 'd', category: 'quiet', created_at: 1, unread: 1, synced: 0 },
    { id: '1733', title: 'Real', description: 'd', category: 'queue', created_at: 2, unread: 1, synced: 0 },
  ];
  const prefs: any[] = [
    { key: 'queueAlerts', value: '0', synced: 0 },
    { key: 'profile.name', value: 'Salma', synced: 0 },
  ];
  const db: any = {
    getAllAsync: async (sql: string, p: any[] = []) => {
      if (sql.includes('FROM notifications')) return notes.filter((r) => r.synced === 0 && !p.includes(r.id));
      return prefs.filter((r) => r.synced === 0 && p.includes(r.key));
    },
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('UPDATE notifications SET synced = 1')) notes.find((r) => r.id === p[0]).synced = 1;
      else if (sql.startsWith('UPDATE preferences SET synced = 1')) prefs.find((r) => r.key === p[0]).synced = 1;
    },
  };
  const net = recordingCloud(true);
  const repo = new NotificationRepository(db, net.cloud);
  assert.equal(await repo.syncPending(), 2);
  const tables = net.sent.map((s) => s.table).sort();
  assert.deepEqual(tables, ['notifications', 'user_preferences']);
  assert.deepEqual(net.sent.find((s) => s.table === 'notifications')!.rows.map((r) => r.id), ['1733']); // not the sample "1"
  assert.deepEqual(net.sent.find((s) => s.table === 'user_preferences')!.rows, [{ id: 'queueAlerts', value: '0' }]); // not profile.name
});
