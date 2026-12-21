import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareState, spendingByCategory, totalIncome } from '../src/lib/store.js';
import { deleteCategory, budgetCategories, hiddenOptions, shownOptions, toggleOption } from '../src/lib/menus.js';

test('hiding an option takes it off its list only, and showing it brings it back in place', () => {
  const start = { settings: { defaultBudgetSet: true } };
  const all = shownOptions(start, 'brokers');
  const hidden = { ...start, ...toggleOption(start, 'brokers', 'Saxo') };
  assert.deepEqual(shownOptions(hidden, 'brokers'), all.filter((b) => b !== 'Saxo'));
  assert.deepEqual(hiddenOptions(hidden, 'income'), []);
  assert.equal(hidden.settings.defaultBudgetSet, true);
  const back = { ...hidden, ...toggleOption(hidden, 'brokers', 'Saxo') };
  assert.deepEqual(shownOptions(back, 'brokers'), all);
});

test('a hidden name in use stays on offer, as does an imported brokerage', () => {
  const state = { settings: { hiddenOptions: { brokers: ['Saxo'], income: ['Freelance', 'Interest'] } } };
  assert.ok(shownOptions(state, 'brokers', ['Saxo']).includes('Saxo'));
  assert.equal(shownOptions(state, 'brokers', ['My Broker']).at(-1), 'My Broker');
  assert.ok(!shownOptions(state, 'brokers', [undefined, '']).some((n) => !n));
  const income = shownOptions(state, 'income', ['Interest', 'Food']);
  assert.ok(income.includes('Interest') && !income.includes('Freelance') && !income.includes('Food'));
});

test('expense categories: hidden ones show only in months with spending', () => {
  const start = {
    customCategories: ['Pets'],
    hiddenCategories: ['Gym'],
    settings: {},
    transactions: [{ id: 'a', date: '2026-11-02', description: 'X', type: 'debit', category: 'Travel', amount: 5, ignored: false }],
  };
  let s = { ...start, ...toggleOption(start, 'expense', 'Travel') };
  s = { ...s, ...toggleOption(s, 'expense', 'Pets') };
  assert.ok(budgetCategories(s, '2026-11').includes('Travel'));
  assert.ok(!budgetCategories(s, '2026-12').some((c) => ['Travel', 'Pets', 'Gym'].includes(c)));
  assert.deepEqual(s.transactions, start.transactions);
  // Ticking a deleted built-in category, or a hidden one of your own, brings it back.
  s = { ...s, ...toggleOption(s, 'expense', 'Gym') };
  s = { ...s, ...toggleOption(s, 'expense', 'Pets') };
  assert.deepEqual(s.hiddenCategories, []);
  assert.deepEqual(hiddenOptions(s, 'expense'), ['Travel']);
  assert.ok(budgetCategories(s, '2026-12').includes('Gym') && budgetCategories(s, '2026-12').includes('Pets'));
});

test('your own income source counts as income, not spending, and survives reloads', () => {
  const s = prepareState({
    customIncome: ['Rental'],
    hiddenCategories: ['Interest'],
    rules: { 'FLAT TENANT': 'Rental' },
    settings: { defaultBudgetSet: true },
    transactions: [
      { id: 'a', date: '2026-12-02', description: 'FLAT TENANT', type: 'credit', category: 'Rental', amount: 900, ignored: false },
      { id: 'b', date: '2026-12-03', description: 'BANK INTEREST', type: 'credit', category: 'Miscellaneous', amount: 2, ignored: false },
    ],
  });
  assert.equal(s.transactions[0].category, 'Rental');
  assert.equal(s.rules['FLAT TENANT'], 'Rental');
  assert.equal(s.transactions[1].category, 'Miscellaneous'); // Interest was deleted, so it stays put
  assert.equal(totalIncome(s, '2026-12'), 902);
  assert.deepEqual(spendingByCategory(s.transactions, '2026-12', s.customIncome), {});
  const names = shownOptions(s, 'income');
  assert.ok(names.includes('Rental') && !names.includes('Interest'));
  assert.equal(names.at(-1), 'Miscellaneous');
  const back = { ...s, ...toggleOption(s, 'income', 'Interest') };
  assert.ok(shownOptions(back, 'income').includes('Interest'));
});

test('deleting a category of your own removes every trace and keeps its transactions', () => {
  const s = {
    customCategories: ['Pets'],
    customIncome: ['Hello'],
    budgets: { Food: 1, Pets: 5 },
    budgetsByMonth: { '2026-12': { Pets: 9, Food: 2 } },
    rules: { VET: 'Pets', X: 'Hello' },
    settings: { hiddenOptions: { income: ['Hello'], brokers: ['Saxo'] }, incomeSourcesByMonth: { '2026-11': { Hello: 5 }, '2026-12': { Hello: 5, Salary: 9 } } },
    transactions: [
      { id: 'a', category: 'Pets', type: 'debit', amount: 3 },
      { id: 'b', category: 'Hello', type: 'credit', amount: 4 },
    ],
  };
  const gone = { ...s, ...deleteCategory(s, 'income', 'Hello') };
  assert.deepEqual(gone.settings, { hiddenOptions: { income: [], brokers: ['Saxo'] }, incomeSourcesByMonth: { '2026-12': { Salary: 9 } } });
  assert.deepEqual(gone.transactions.map((t) => t.category), ['Pets', 'Miscellaneous']);
  const both = { ...gone, ...deleteCategory(gone, 'expense', 'Pets') };
  assert.deepEqual(both.transactions.map((t) => t.category), ['Others', 'Miscellaneous']);
  assert.ok(!JSON.stringify(both).match(/Pets|Hello/));
  // A built-in one is remembered as deleted, so it can come back.
  assert.deepEqual(deleteCategory(both, 'expense', 'Gym').hiddenCategories, ['Gym']);
});
