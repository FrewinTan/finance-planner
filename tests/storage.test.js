import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_EVERY_MS, KEEP_BACKUPS } from '../server/db.js';
import { changedKeys, combine } from '../src/lib/sync.js';
import { databases } from './databases.js';

for (const [name, withDb] of databases) {
  test(`${name}: empty, then saves parts and reads them back`, () =>
    withDb(async (open) => {
      let db = await open();
      assert.equal(await db.read(), null);
      await db.write({ budgets: { Food: 100 }, transactions: [{ id: 't1', amount: 5 }] });
      await db.write({ budgets: { Food: 120 } });
      db = await open(); // opening again keeps everything
      const { state, savedAt } = await db.read();
      assert.deepEqual(state, { budgets: { Food: 120 }, transactions: [{ id: 't1', amount: 5 }] });
      assert.ok(savedAt);
      await db.write({ budgets: undefined }); // undefined removes a part
      assert.deepEqual(Object.keys((await db.read()).state), ['transactions']);
    }));

  test(`${name}: backs up before saving at most every few hours, keeps the newest`, () =>
    withDb(async (open) => {
      const db = await open();
      const t0 = new Date('2026-01-01T00:00:00Z');
      await db.write({ n: 0 }, t0); // nothing to back up yet
      assert.equal((await db.backups()).length, 0);
      await db.write({ n: 1 }, new Date(+t0 + 1000)); // first backup (of n: 0)
      await db.write({ n: 2 }, new Date(+t0 + 2000)); // too soon for another
      assert.equal((await db.backups()).length, 1);
      for (let i = 1; i <= KEEP_BACKUPS + 5; i++) await db.write({ n: 2 + i }, new Date(+t0 + i * BACKUP_EVERY_MS + 5000));
      assert.equal((await db.backups()).length, KEEP_BACKUPS);
    }));

  test(`${name}: restore puts a backup back and backs up the current state first`, () =>
    withDb(async (open) => {
      const db = await open();
      await db.write({ a: 1 });
      await db.backup();
      const [{ id }] = await db.backups();
      await db.write({ a: 2, b: 3 });
      assert.equal(await db.restore(id), true);
      assert.deepEqual((await db.read()).state, { a: 1 });
      assert.equal((await db.backups()).length, 2);
      assert.equal(await db.restore(9999), false);
      assert.equal(await db.restore(NaN), false);
    }));
}

test('sync: changed parts are found by reference', () => {
  const a = { x: [1] };
  const s = { a, b: 2 };
  assert.deepEqual(changedKeys(null, s), ['a', 'b']);
  assert.deepEqual(changedKeys({ a, b: 2 }, s), []);
  assert.deepEqual(changedKeys({ a: { x: [1] }, b: 2 }, s), ['a']);
});

test('sync: combining server and browser data', () => {
  const prepare = (s) => ({ ...s, ready: true });
  // First run: the server is empty, so this browser's data is used and all of it is sent.
  const local = { budgets: { Food: 1 }, goals: ['local'] };
  const first = combine({ server: null, local, prepare });
  assert.equal(first.state, local);
  assert.deepEqual(changedKeys(first.saved, first.state), ['budgets', 'goals']);
  // Later: the server wins, except parts this browser couldn't save yet.
  const server = { budgets: { Food: 2 }, goals: ['server'], ready: true };
  const later = combine({ server, local, pendingKeys: ['goals'], prepare });
  assert.deepEqual(later.state, { budgets: { Food: 2 }, goals: ['local'], ready: true });
  assert.deepEqual(changedKeys(later.saved, later.state).sort(), ['goals']);
});
