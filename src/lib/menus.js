import { createContext, useContext } from 'react';
import { CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './categorize.js';
import { BROKERAGES } from './portfolio.js';
import { expenseCategories, spendingByCategory } from './store.js';

// The lists you can shorten with "Edit list". What you hide is saved in
// settings.hiddenOptions: { brokers: [names], income: [names], expense: [names] }.
const LISTS = {
  brokers: () => BROKERAGES,
  income: (state) => [...new Set([...INCOME_CATEGORIES.slice(0, -1), ...(state.customIncome || []), INCOME_CATEGORIES.at(-1)])], // Miscellaneous last
  expense: (state) => [...new Set([...EXPENSE_CATEGORIES, ...(state.customCategories || [])])],
};

const saved = (state, list) => state.settings?.hiddenOptions?.[list] || [];

// Built-in categories deleted on the Budget tab (hiddenCategories) count as
// hidden too, so ticking one brings it back.
export const hiddenOptions = (state, list) => [
  ...new Set([...saved(state, list), ...(state.hiddenCategories || []).filter((n) => LISTS[list](state).includes(n))]),
];

// The names to offer. Names in use stay, even when hidden, so nothing you've
// saved disappears or drops out of a total.
export function shownOptions(state, list, inUse = []) {
  const hidden = hiddenOptions(state, list);
  const names = LISTS[list](state).filter((n) => !hidden.includes(n) || inUse.includes(n));
  return list === 'brokers' ? [...names, ...inUse.filter((n) => n && !names.includes(n))] : names;
}

// The expense categories in a month's budget: a hidden one only when you spent
// on it. Otherwise its budget is kept but not counted.
export function budgetCategories(state, month) {
  const spent = spendingByCategory(state.transactions, month, state.customIncome);
  return shownOptions(state, 'expense', Object.keys(spent).filter((c) => spent[c]));
}

// A state patch that hides a name, or shows it again.
export function toggleOption(state, list, name) {
  const wasHidden = hiddenOptions(state, list).includes(name);
  const next = wasHidden ? saved(state, list).filter((n) => n !== name) : [...saved(state, list), name];
  return {
    settings: { ...state.settings, hiddenOptions: { ...state.settings?.hiddenOptions, [list]: next } },
    ...(wasHidden && { hiddenCategories: (state.hiddenCategories || []).filter((n) => n !== name) }),
  };
}

// Where a deleted category's transactions go: Miscellaneous for income; Others
// for expenses, or your first remaining category. Undefined when there's none.
function fallbackFor(state, list, name) {
  if (list === 'income') return 'Miscellaneous';
  const rest = expenseCategories(state).filter((c) => c !== name);
  return rest.includes('Others') ? 'Others' : rest[0];
}

const without = (name) => (amounts) => {
  const { [name]: _, ...rest } = amounts || {};
  return rest;
};

// A state patch that deletes an expense category or income source: its
// transactions move, and its budgets, projections and rules are forgotten. A
// built-in one can still be ticked back on under Edit.
export function deleteCategory(state, list, name) {
  const target = fallbackFor(state, list, name);
  const drop = without(name);
  const months = Object.entries(state.settings?.incomeSourcesByMonth || {}).map(([m, a]) => [m, drop(a)]);
  return {
    settings: {
      ...state.settings,
      hiddenOptions: { ...state.settings?.hiddenOptions, [list]: saved(state, list).filter((n) => n !== name) },
      ...(list === 'income' && { incomeSourcesByMonth: Object.fromEntries(months.filter(([, a]) => Object.keys(a).length)) }),
    },
    customCategories: (state.customCategories || []).filter((c) => c !== name),
    customIncome: (state.customIncome || []).filter((c) => c !== name),
    hiddenCategories: [...new Set([...(state.hiddenCategories || []), ...(CATEGORIES.includes(name) ? [name] : [])])],
    transactions: state.transactions.map((t) => (t.category === name ? { ...t, category: target } : t)),
    rules: Object.fromEntries(Object.entries(state.rules || {}).filter(([, c]) => c !== name)),
    budgets: drop(state.budgets),
    budgetsByMonth: Object.fromEntries(Object.entries(state.budgetsByMonth || {}).map(([m, b]) => [m, drop(b)])),
  };
}

// Deletes it, after asking when that moves transactions or loses projections.
export function confirmDelete(state, update, list, name) {
  const target = fallbackFor(state, list, name);
  if (!target) return window.alert('You need at least one expense category.');
  const used = state.transactions.filter((t) => t.category === name).length;
  const months = Object.values(state.settings?.incomeSourcesByMonth || {}).filter((m) => Number(m[name])).length;
  const effects = [
    used && `${used} transaction${used === 1 ? '' : 's'} in ${name} will move to ${target}.`,
    months && `Its projected income in ${months} month${months === 1 ? '' : 's'} will be removed.`,
  ].filter(Boolean);
  if (effects.length && !window.confirm(`${effects.join(' ')} Delete ${name}?`)) return;
  update((s) => deleteCategory(s, list, name));
}

export const MenuContext = createContext(null); // { state, update }

// For a dropdown: shown(inUse) gives its names, section is its part of Select's
// edit prop (edit={[section, …]}).
export function useMenu(list, title = 'Show in this list') {
  const { state, update } = useContext(MenuContext);
  return {
    shown: (inUse) => shownOptions(state, list, inUse),
    section: {
      title,
      names: LISTS[list](state),
      hidden: hiddenOptions(state, list),
      // Only names you added can go for good; built-in ones are just unticked.
      own: (list === 'income' ? state.customIncome : list === 'expense' ? state.customCategories : null) || [],
      onDelete: (name) => confirmDelete(state, update, list, name),
      onToggle: (name) => update((s) => toggleOption(s, list, name)),
    },
  };
}
