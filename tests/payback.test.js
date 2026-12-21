import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spendingByCategory, statementIncome, paybackInfo, yourShare } from '../src/lib/store.js';

// Made-up example: a 120.00 dinner, two friends pay back 40.00 each.
const bill = { id: 'b', date: '2026-10-30', description: 'RESTAURANT', type: 'debit', category: 'Food', amount: 120, ignored: false };
const back = (id, amount, date = '2026-11-02', extra = {}) => ({
  id, date, description: 'PAYNOW FRIEND', type: 'credit', category: 'Miscellaneous', amount, ignored: false, paybackFor: 'b', ...extra,
});

test('paybacks lower the bill in its own month and are not income', () => {
  const tx = [bill, back('p1', 40), back('p2', 40)];
  assert.deepEqual(spendingByCategory(tx, '2026-10'), { Food: 40 });
  assert.deepEqual(spendingByCategory(tx, '2026-11'), {});
  assert.deepEqual(statementIncome(tx, '2026-11'), {});
});

test('an unticked payback does not count', () => {
  assert.deepEqual(spendingByCategory([bill, back('p1', 40, undefined, { ignored: true })], '2026-10'), { Food: 120 });
});

test('money left over after the bill counts as income in the payback month', () => {
  const tx = [bill, back('p1', 150)];
  const { paid, excess } = paybackInfo(tx);
  assert.equal(yourShare(bill, paid), 0);
  assert.equal(excess.p1, 30);
  assert.deepEqual(statementIncome(tx, '2026-11'), { Miscellaneous: 30 });
  assert.deepEqual(spendingByCategory(tx, '2026-10'), { Food: 0 });
});

test('one transfer can pay back several bills, oldest first', () => {
  const movie = { id: 'm', date: '2026-11-01', description: 'CINEMA', type: 'debit', category: 'Shopping', amount: 30, ignored: false };
  // Friend A already covered 100 of the dinner; this 60.00 covers the last 20 of it, then 30 of the movie, 10 left over.
  const tx = [bill, movie, back('p0', 100), back('p1', 60, '2026-11-03', { paybackFor: ['m', 'b'] })];
  const { paid, excess } = paybackInfo(tx);
  assert.deepEqual(paid, { b: 120, m: 30 });
  assert.equal(excess.p1, 10);
  assert.deepEqual(spendingByCategory(tx, '2026-10'), { Food: 0 });
  assert.deepEqual(spendingByCategory(tx, '2026-11'), { Shopping: 0 });
  assert.deepEqual(statementIncome(tx, '2026-11'), { Miscellaneous: 10 });
});

test('a payback whose bill is gone is ordinary income again', () => {
  const orphan = back('p1', 40, '2026-11-02', { paybackFor: 'missing' });
  assert.deepEqual(statementIncome([orphan], '2026-11'), { Miscellaneous: 40 });
  assert.equal(paybackInfo([orphan]).isPayback(orphan), false);
});
