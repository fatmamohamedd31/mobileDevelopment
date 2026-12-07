import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromRow, mergeStored, toRow } from '../src/utils/cloudReports';
import { CheckInRepository } from '../src/data/repositories/CheckInRepository';
import type { StoredReport } from '../src/utils/liveReports';

const report = (id: string, createdAt: number): StoredReport => ({ id, branchId: 'b1', queue: 4, waitMin: 15, createdAt });
const later = () => new Promise((resolve) => setTimeout(resolve, 0)); // lets the background sync finish

test('E4 – a report goes to Supabase and comes back unchanged', () => {
  const r = report('r1', Date.UTC(2026, 11, 7, 14, 0, 0));
  const row = toRow(r);
  assert.equal(row.branch_id, 'b1');
  assert.equal(row.created_at, '2026-12-07T14:00:00.000Z');
  assert.deepEqual(fromRow(row), r);
});

test('E4 – a broken cloud row is skipped, it does not crash the list', () => {
  assert.equal(fromRow(null), null);
  assert.equal(fromRow({ id: 'x' }), null);
  assert.equal(fromRow({ id: 'x', branch_id: 'b', queue: 1, wait_min: 2, created_at: 'not a date' }), null);
});

test('E4 – local and cloud reports are merged without duplicates, newest first, limited', () => {
  const local = [report('a', 300), report('b', 100)];
  const cloud = [report('a', 300), report('c', 200), report('d', 50)];
  assert.deepEqual(mergeStored(local, cloud, 3).map((r) => r.id), ['a', 'c', 'b']);
});

// A tiny fake database: it only remembers what the repository writes and reads.
type Row = { id: string; branch_id: string; queue: number; wait_min: number; shared: number; created_at: number; synced: number };
function fakeDb() {
  const rows: Row[] = [];
  return {
    rows,
    runAsync: async (sql: string, p: any[]) => {
      if (sql.startsWith('INSERT')) rows.push({ id: p[0], branch_id: p[1], queue: p[2], wait_min: p[3], shared: p[4], created_at: p[5], synced: 0 });
      if (sql.startsWith('UPDATE')) rows.find((r) => r.id === p[0])!.synced = 1;
    },
    getAllAsync: async (sql: string, p: any[]) =>
      sql.includes('synced = 0') ? rows.filter((r) => r.shared === 1 && r.synced === 0) : rows.filter((r) => r.branch_id === p[0] && r.shared === 1),
  } as any;
}

test('E4 – a shared report is uploaded and then marked synced = 1; a private one stays on the phone', async () => {
  const uploaded: StoredReport[] = [];
  const cloud = { upload: async (rs: StoredReport[]) => { uploaded.push(...rs); }, fetch: async () => [] };
  const db = fakeDb();
  const repo = new CheckInRepository(db, cloud);
  await repo.addReport({ branchId: 'b1', queue: 3, waitMin: 10, shared: true });
  await repo.addReport({ branchId: 'b1', queue: 5, waitMin: 20, shared: false });
  await later();
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0].queue, 3);
  assert.deepEqual(db.rows.map((r: Row) => r.synced), [1, 0]);
});

test('E4 – offline: the report waits with synced = 0, then is sent once when the phone is online again', async () => {
  let online = false;
  const uploaded: StoredReport[] = [];
  const cloud = {
    upload: async (rs: StoredReport[]) => { if (!online) throw new Error('offline'); uploaded.push(...rs); },
    fetch: async () => { throw new Error('offline'); },
  };
  const db = fakeDb();
  const repo = new CheckInRepository(db, cloud);
  await repo.addReport({ branchId: 'b1', queue: 3, waitMin: 10, shared: true }); // must not throw
  await later();
  assert.equal(db.rows[0].synced, 0);
  assert.equal((await repo.reportsFor('b1', 5)).length, 1); // still shown from the phone

  online = true;
  assert.equal(await repo.syncPending(), 1);
  assert.equal(db.rows[0].synced, 1);
  assert.equal(await repo.syncPending(), 0); // nothing waits any more: no second upload
  assert.equal(uploaded.length, 1);
});

test('E4 – other people\'s reports from Supabase are shown next to mine', async () => {
  const theirs = report('cloud-1', Date.now() - 60000);
  const cloud = { upload: async () => {}, fetch: async () => [theirs] };
  const repo = new CheckInRepository(fakeDb(), cloud);
  await repo.addReport({ branchId: 'b1', queue: 3, waitMin: 10, shared: true });
  const ids = (await repo.reportsFor('b1', 5)).map((r) => r.id);
  assert.equal(ids.length, 2);
  assert.ok(ids.includes('cloud-1'));
});
