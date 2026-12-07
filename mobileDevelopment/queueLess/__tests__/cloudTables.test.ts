import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visitRowToLocal, type CloudTables } from '../src/utils/cloudTables';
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
    fetchAll: async () => [], remove: async () => {},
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
  const cloud: CloudTables = { upload: async (_t, rs) => { uploaded.push(...rs); }, fetchAll: async () => [], remove: async () => {} };
  const db = fakeVisitDb();
  db.rows.push({ id: 's2', sample: 1, synced: 0 });
  assert.equal(await new VisitLogRepository(db, cloud).syncPending(), 0);
  assert.equal(uploaded.length, 0);
});

test('E4 – new phone: with no real visits, History gets the user\'s visits back from Supabase', async () => {
  const cloud: CloudTables = { upload: async () => {}, fetchAll: async () => [cloudRow('v9'), { id: 'broken' }], remove: async () => {} };
  const db = fakeVisitDb();
  db.rows.push({ id: 's2', sample: 1, synced: 1 }); // the sample data is already there, so no seeding
  await new VisitLogRepository(db, cloud).list();
  assert.deepEqual(db.rows.map((r: any) => r.id), ['s2', 'v9']);
});

test('E4 – a favourite is sent once; removing it also removes the backup copy', async () => {
  const sent: any[] = []; const removed: string[] = [];
  const cloud: CloudTables = { upload: async (_t, rs) => { sent.push(...rs); }, fetchAll: async () => [], remove: async (_t, id) => { removed.push(id); } };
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
