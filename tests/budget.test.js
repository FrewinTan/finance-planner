import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetFor, spendingByCategory } from '../src/lib/store.js';
import { categorize, migrateCategory, merchantKey } from '../src/lib/categorize.js';

test('a month uses its own budget, else the default budget', () => {
  const state = { budgets: { Food: 100 }, budgetsByMonth: { '2026-09': { Food: 200 } } };
  assert.deepEqual(budgetFor(state, '2026-09'), { budgets: { Food: 200 }, from: '2026-09' });
  assert.deepEqual(budgetFor(state, '2026-10'), { budgets: { Food: 100 }, from: null });
});

test('your own categories survive reloads, rules and spending totals', () => {
  assert.equal(migrateCategory('Gifts', 'debit', ['Gifts']), 'Gifts');
  assert.equal(migrateCategory('Gifts', 'debit', []), 'Others');
  assert.equal(categorize('FLOWER SHOP', 'debit', { [merchantKey('FLOWER SHOP')]: 'Gifts' }, ['Gifts']), 'Gifts');
  const tx = [{ id: 'a', date: '2026-11-03', description: 'FLOWER SHOP', type: 'debit', category: 'Gifts', amount: 25, ignored: false }];
  assert.deepEqual(spendingByCategory(tx, '2026-11'), { Gifts: 25 });
});

test('ActiveSG is Gym and repayments start unticked', async () => {
  const { isNotCounted } = await import('../src/lib/categorize.js');
  assert.equal(categorize('ACTIVESG SWIMMING COMPLEX', 'debit'), 'Gym');
  assert.equal(categorize('ActiveSG Gym Bukit Gombak', 'debit'), 'Gym');
  assert.equal(isNotCounted('Repayment Mari Credit Card'), true);
  assert.equal(isNotCounted('CARD REPAYMT 1234'), true);
  assert.equal(isNotCounted('CCREPAYMENT'), true);
});

test('deleted built-in categories drop out, and the fallback follows', async () => {
  const { expenseCategories, fallbackExpense, budgetFor, DEFAULT_BUDGET } = await import('../src/lib/store.js');
  const state = { hiddenCategories: ['Travel'], customCategories: ['Gifts'], budgets: { ...DEFAULT_BUDGET, Gifts: 10 } };
  assert.equal(expenseCategories(state).includes('Travel'), false);
  assert.equal(expenseCategories(state).includes('Gifts'), true);
  assert.equal(fallbackExpense(state), 'Others');
  assert.equal(fallbackExpense({ hiddenCategories: ['Others'] }), 'Food');
  assert.equal(budgetFor(state, '2026-12').from, null); // no budget of its own: the default
});

test('budget income: projection until the month ends, actual income after', async () => {
  const { planningIncome, currentMonth, shiftMonth } = await import('../src/lib/store.js');
  const now = currentMonth();
  const past = shiftMonth(now, -1);
  const tx = [past, now].map((m, i) => ({ id: `t${i}`, date: `${m}-02`, description: 'TUITION', type: 'credit', category: 'Tuition', amount: 500, ignored: false }));
  const state = { transactions: tx, settings: { incomeSourcesByMonth: { [past]: { Tuition: 900 }, [now]: { Tuition: 1000, Allowance: 200 } } } };
  assert.deepEqual(planningIncome(state, past), { amount: 500, source: 'actual' });
  assert.deepEqual(planningIncome(state, now), { amount: 1200, source: 'projected' });
  assert.deepEqual(planningIncome({ ...state, settings: {} }, now), { amount: 500, source: 'so-far' });
});

test('allowance is an income category', async () => {
  const { categorize, INCOME_CATEGORIES } = await import('../src/lib/categorize.js');
  assert.ok(INCOME_CATEGORIES.includes('Allowance'));
  assert.equal(categorize('Monthly allowance', 'credit', {}, []), 'Allowance');
});

test('projected income: the sum of its sources; old single totals move to Miscellaneous', async () => {
  const { prepareState, projectedIncome, incomeSources, EMPTY } = await import('../src/lib/store.js');
  const old = prepareState({
    ...EMPTY,
    settings: {
      incomeByMonth: { '2027-01': '1200', '2027-02': '1200.50', '2027-03': '500', '2027-04': '0', '2027-05': '' },
      incomeSourcesByMonth: { '2027-02': { Tuition: 800 }, '2027-03': { Tuition: 700 } },
    },
  });
  assert.deepEqual(incomeSources(old, '2027-01'), { Miscellaneous: 1200 });
  assert.deepEqual(incomeSources(old, '2027-02'), { Tuition: 800, Miscellaneous: 400.5 });
  assert.equal(projectedIncome(old, '2027-02'), 1200.5);
  assert.deepEqual(incomeSources(old, '2027-03'), { Tuition: 700 });
  assert.equal(projectedIncome(old, '2027-04'), 0); // expecting nothing isn't the same as not set
  assert.equal(projectedIncome(old, '2027-05'), null);
  assert.equal(old.settings.incomeByMonth, undefined);
  assert.deepEqual(prepareState(old).settings, old.settings); // only happens once
});
