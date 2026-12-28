import { useCallback, useEffect, useRef, useState } from 'react';
import { mergeHoldings, normaliseBroker } from './portfolio.js';
import { announceSignedOut } from './session.js';
import { changedKeys, combine } from './sync.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, migrateCategory, categorize, isNotCounted } from './categorize.js';

const KEY = 'finance-planner-v1'; // this browser's copy
const PENDING_KEY = 'finance-planner-v1-pending'; // parts not yet saved to the server
const SAVE_DELAY_MS = 400;
const RETRY_MS = 5000;

// The budget a month starts with until you set its own.
export const DEFAULT_BUDGET = { Food: 400, Transport: 100, Shopping: 100, Travel: 0, Gym: 0, Others: 100 };

export const EMPTY = {
  transactions: [],
  rules: {},
  budgets: { ...DEFAULT_BUDGET }, // the default budget: used by any month without its own
  hiddenCategories: [], // built-in expense and income categories you've deleted
  budgetsByMonth: {}, // month → { category: amount }
  customCategories: [], // expense categories you've added
  customIncome: [], // income sources you've added
  batches: [], // uploads: { id, name, createdAt, savedAt, files: [{ name, account, month, count }] }
  income: [],
  ownAccounts: [], // your account numbers, read from uploaded statements
  goals: [], // savings goals: { id, name, icon, target, saved }
  holdings: [], // investments: { id, symbol, name, currency, qty, buyPrice }
  sales: [], // sold: { id, holdingId, symbol, name, currency, brokerage, qty, buyPrice, sellPrice, date, rate }
  plan: [], // planned buys: { id, type, brokerage, symbol, name, currency, qty, target, note }
  quotes: {}, // last fetched prices and exchange rates, by Yahoo symbol
  settings: {},
};

// Brings data saved by earlier versions onto the current category list.
function migrate(state) {
  const custom = state.customCategories || [];
  const allCustom = [...custom, ...(state.customIncome || [])];
  const budgets = {};
  for (const [c, v] of Object.entries(state.budgets)) {
    const n = migrateCategory(c, 'debit', custom);
    if (EXPENSE_CATEGORIES.includes(n) || custom.includes(n)) budgets[n] = (budgets[n] || 0) + (Number(v) || 0);
  }
  // Your default budget replaces the old starting budget once (custom categories keep theirs).
  const settings = { ...(state.settings || {}) };
  if (!settings.defaultBudgetSet) {
    for (const k of Object.keys(budgets)) if (k in DEFAULT_BUDGET) delete budgets[k];
    Object.assign(budgets, DEFAULT_BUDGET);
    settings.defaultBudgetSet = true;
  }
  // Projected income used to be one total a month. Whatever part of it no source
  // covers goes to Miscellaneous.
  if (settings.incomeByMonth) {
    const byMonth = { ...settings.incomeSourcesByMonth };
    for (const [month, total] of Object.entries(settings.incomeByMonth)) {
      const sources = byMonth[month] || {};
      const rest = round2((Number(total) || 0) - Object.values(sources).reduce((a, b) => a + (Number(b) || 0), 0));
      if (total === '' || (rest <= 0 && Object.keys(sources).length)) continue;
      byMonth[month] = { ...sources, Miscellaneous: round2((Number(sources.Miscellaneous) || 0) + rest) };
    }
    settings.incomeSourcesByMonth = byMonth;
    delete settings.incomeByMonth;
  }
  const hidden = state.hiddenCategories || [];

  // Transactions from before uploads were grouped become one saved batch.
  let batches = state.batches || [];
  const loose = state.transactions.filter((t) => !t.batchId);
  if (loose.length) {
    const files = [...new Set(loose.map((t) => t.source).filter((f) => f && f !== 'Added by hand'))].map((name) => {
      const mine = loose.filter((t) => t.source === name);
      return { name, account: mine[0]?.account || '', month: mine.map((t) => t.date.slice(0, 7)).sort().at(-1), count: mine.length };
    });
    batches = [...batches, { id: 'batch|earlier', name: 'Earlier uploads', createdAt: null, savedAt: null, saved: true, files }];
  }
  return {
    ...state,
    settings,
    batches,
    budgets,
    rules: Object.fromEntries(Object.entries(state.rules).map(([k, c]) => [k, migrateCategory(c, undefined, allCustom)])),
    transactions: state.transactions.map((t) => {
      let category = migrateCategory(t.category, t.type, t.type === 'debit' ? custom : allCustom);
      // Rows still in the catch-all category get another go with the current
      // keywords (e.g. ActiveSG → Gym), unless you chose the category yourself.
      if (!t.manualCategory && category === (t.type === 'credit' ? 'Miscellaneous' : 'Others')) {
        const better = categorize(t.description, t.type, state.rules, custom);
        if (!hidden.includes(better)) category = better;
      }
      // Repayments and other transfers start unticked, unless you've ticked them yourself.
      const ignored = t.ignored || (!t.countEdited && !t.paybackFor && isNotCounted(t.description));
      return { ...t, category, ignored, account: t.account || '', batchId: t.batchId || 'batch|earlier' };
    }),
  };
}

// Brokerage names match the dropdown (e.g. "Ibkr" → "IBKR").
export function normaliseBrokers(state) {
  const fix = (xs) => (xs || []).map((x) => (x.brokerage ? { ...x, brokerage: normaliseBroker(x.brokerage) } : x));
  return { ...state, plan: fix(state.plan), holdings: fix(state.holdings) };
}

// Turns saved data (from any version of the app) into the current state shape.
export function prepareState(saved) {
  if (!saved) return { ...EMPTY };
  const state = normaliseBrokers(migrate({ ...EMPTY, ...saved, settings: { ...saved.settings } }));
  return { ...state, holdings: mergeHoldings(state.holdings, state.sales) };
}

export function loadState() {
  try {
    return prepareState(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return prepareState(null);
  }
}

const readPending = () => {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY)) || [];
  } catch {
    return [];
  }
};

// Forgets this browser's copy of your data (used when signing out).
export function clearBrowserCopy() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(PENDING_KEY);
}

// The session ended: the sign-in page takes over, and changes not saved yet
// wait in this browser until you're back.
const checkSession = (res) => {
  if (res.status === 401) announceSignedOut();
};

// Your data is saved in SQLite, through the server (/api/state, see server/). This browser keeps a copy too, so the app
// opens instantly and nothing is lost while the server is down: parts that
// couldn't be saved are remembered and sent once it's back.
// sync.status: 'loading' | 'saving' | 'saved' | 'offline'
export function usePersistentState() {
  const [state, setState] = useState(loadState);
  const [sync, setSync] = useState({ status: 'loading', savedAt: null });
  const latest = useRef(state);
  latest.current = state;
  const ready = useRef(false); // true once we know what the server has
  const saved = useRef(null); // the parts the server holds, by reference
  const startLocal = useRef(state); // this browser's data before the server answered
  const alive = useRef(true); // false once signed out: this copy must not save any more
  const busy = useRef(false);
  const timer = useRef(null);
  const savedAt = useRef(null);

  const pendingNow = () => {
    if (ready.current) return changedKeys(saved.current, latest.current);
    return [...new Set([...readPending(), ...changedKeys(startLocal.current, latest.current)])];
  };

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!ready.current || !alive.current) return;
    if (busy.current) {
      timer.current = setTimeout(flush, 300);
      return;
    }
    const s = latest.current;
    const keys = changedKeys(saved.current, s);
    if (!keys.length) return setSync({ status: 'saved', savedAt: savedAt.current });
    busy.current = true;
    setSync((x) => ({ ...x, status: 'saving' }));
    try {
      const res = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changes: Object.fromEntries(keys.map((k) => [k, s[k]])) }),
      });
      checkSession(res);
      if (!res.ok) throw new Error(`Save failed (${res.status})`);
      const body = await res.json();
      for (const k of keys) saved.current[k] = s[k];
      savedAt.current = body.savedAt;
      busy.current = false;
      const left = pendingNow();
      localStorage.setItem(PENDING_KEY, JSON.stringify(left));
      if (left.length) flush();
      else setSync({ status: 'saved', savedAt: body.savedAt });
    } catch {
      busy.current = false;
      if (!alive.current) return;
      setSync((x) => ({ ...x, status: 'offline' }));
      timer.current = setTimeout(flush, RETRY_MS);
    }
  }, []);

  // Fetches what the server has and combines it with this browser's data.
  const pull = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      checkSession(res);
      if (!res.ok) throw new Error(`Load failed (${res.status})`);
      const body = await res.json();
      if (!alive.current) return;
      if (ready.current && body.savedAt && body.savedAt === savedAt.current) return;
      const pendingKeys = pendingNow();
      const { state: next, saved: held } = combine({ server: body.state, local: latest.current, pendingKeys, prepare: prepareState });
      saved.current = held;
      savedAt.current = body.savedAt;
      ready.current = true;
      if (next !== latest.current) {
        latest.current = next;
        setState(next);
      }
      flush();
    } catch {
      if (!alive.current) return;
      setSync((x) => ({ ...x, status: 'offline' }));
      if (!ready.current) timer.current = setTimeout(pull, RETRY_MS);
    }
  }, [flush]);

  useEffect(() => {
    alive.current = true;
    pull();
    // Another tab may have saved since: pick that up when you come back to this
    // one (unless this tab has changes of its own still to save).
    const onVisible = () => {
      if (document.visibilityState === 'hidden') flush();
      else if (ready.current && !busy.current && !changedKeys(saved.current, latest.current).length) pull();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive.current = false;
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(timer.current);
    };
  }, [pull, flush]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(PENDING_KEY, JSON.stringify(pendingNow()));
    } catch {
      /* the browser copy is only a fallback */
    }
    if (!ready.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [state, flush]);

  return [state, setState, sync];
}

// The upload still waiting to be saved (at most one), if any.
export const draftBatch = (state) => (state.batches || []).find((b) => !b.saved) || null;

// A default name for an upload: its statement months and accounts.
export function batchName(files, transactions) {
  const months = [...new Set(files.map((f) => f.month).filter(Boolean))].sort();
  const accounts = [...new Set(files.map((f) => f.account).filter(Boolean))];
  const span = !months.length
    ? ''
    : months.length === 1
      ? monthLabel(months[0])
      : `${monthLabel(months[0])} – ${monthLabel(months.at(-1))}`;
  const name = [span, accounts.join(', ')].filter(Boolean).join(' · ');
  return name || `${transactions.length} transactions added by hand`;
}

// Built-in expense categories plus the ones you've added.
export const expenseCategories = (state) => [
  ...EXPENSE_CATEGORIES.filter((c) => !(state.hiddenCategories || []).includes(c)),
  ...(state.customCategories || []),
];

// Where expenses go when their category isn't available: Others, or if you've
// deleted that, your first expense category.
export const fallbackExpense = (state) => {
  const cats = expenseCategories(state);
  return cats.includes('Others') ? 'Others' : cats[0] || 'Others';
};

// The budget for a month: its own if you've set one, else the default budget.
// `from` is the month when it's the month's own, null for the default.
export function budgetFor(state, month) {
  const own = (state.budgetsByMonth || {})[month];
  return own ? { budgets: own, from: month } : { budgets: state.budgets || {}, from: null };
}
// Paybacks: money friends send back for bills you paid. A payback is an
// incoming transaction linked (paybackFor) to one or more expenses that still
// exist. Its money goes to those bills oldest first, each up to what's still
// owed on it; whatever is left over (excess) counts as income.
export const paybackLinks = (t) => (t.paybackFor ? [].concat(t.paybackFor) : []);

const round2 = (n) => Math.round(n * 100) / 100;

export function paybackInfo(transactions) {
  const bills = new Map(transactions.filter((t) => t.type === 'debit').map((t) => [t.id, t]));
  const linkedBills = (t) => paybackLinks(t).map((id) => bills.get(id)).filter(Boolean);
  const isPayback = (t) => t.type === 'credit' && linkedBills(t).length > 0;
  const paid = {}; // bill id → amount paid back
  const excess = {}; // payback id → amount left over after its bills
  const paybacks = transactions
    .filter((t) => isPayback(t) && !t.ignored)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const t of paybacks) {
    let left = t.amount;
    for (const bill of linkedBills(t).sort((a, b) => a.date.localeCompare(b.date))) {
      const take = Math.min(left, Math.max(0, bill.amount - (paid[bill.id] || 0)));
      if (take > 0) paid[bill.id] = round2((paid[bill.id] || 0) + take);
      left = round2(left - take);
    }
    if (left > 0) excess[t.id] = left;
  }
  return { isPayback, linkedBills, paid, excess, bills };
}

// customIncome: income sources you've added, wherever it's taken below.
const isIncome = (category, customIncome) => INCOME_CATEGORIES.includes(category) || (customIncome || []).includes(category);

// The income category a payback's leftover is counted under.
export const excessCategory = (t, customIncome) => (isIncome(t.category, customIncome) ? t.category : 'Miscellaneous');

// What an expense really cost you once paybacks are taken off (never below zero).
export const yourShare = (t, paid) => Math.max(0, t.amount - (paid[t.id] || 0));

// Net spending per expense category: counted expenses minus counted refunds.
// Paybacks reduce the bill they belong to, in that bill's month.
export function spendingByCategory(transactions, month, customIncome) {
  const { isPayback, paid } = paybackInfo(transactions);
  const out = {};
  for (const t of transactions) {
    if (t.ignored || isPayback(t) || isIncome(t.category, customIncome) || (month && !t.date.startsWith(month))) continue;
    out[t.category] = (out[t.category] || 0) + (t.type === 'credit' ? -t.amount : yourShare(t, paid));
  }
  return out;
}

// Actual income for a month: counted income found in your statements.
export const totalIncome = (state, month) =>
  Object.values(statementIncome(state.transactions, month, state.customIncome)).reduce((a, b) => a + b, 0);

// The income you've projected for a month on the Budget tab, by source, or null
// if none.
export const incomeSources = (state, month) => state.settings?.incomeSourcesByMonth?.[month] || {};
export function projectedIncome(state, month) {
  const amounts = Object.values(incomeSources(state, month));
  return amounts.length ? round2(amounts.reduce((a, b) => a + (Number(b) || 0), 0)) : null;
}

export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// Income to plan a month's budget against. Until the month ends it's your
// projection (or what's come in so far, if you haven't entered one); after
// that it's the actual income from your statements.
export function planningIncome(state, month) {
  const actual = totalIncome(state, month);
  if (month < currentMonth()) return { amount: actual, source: 'actual' };
  const projected = projectedIncome(state, month);
  return projected === null ? { amount: actual, source: 'so-far' } : { amount: projected, source: 'projected' };
}

// Net spending for one month across expense categories.
export const monthSpending = (transactions, month, customIncome) =>
  Object.values(spendingByCategory(transactions, month, customIncome)).reduce((a, b) => a + b, 0);

// Counted income found in statements, one entry per transaction:
// [{ date, category, amount }] (a refund of income has a negative amount).
export function incomeEntries(transactions, customIncome) {
  const out = [];
  const { isPayback, excess } = paybackInfo(transactions);
  for (const t of transactions) {
    if (t.ignored) continue;
    if (isPayback(t)) {
      // Only what a payback had left over after its bills is income.
      if (excess[t.id]) out.push({ date: t.date, category: excessCategory(t, customIncome), amount: excess[t.id] });
      continue;
    }
    if (!isIncome(t.category, customIncome)) continue;
    out.push({ date: t.date, category: t.category, amount: t.type === 'credit' ? t.amount : -t.amount });
  }
  return out;
}

// Counted income found in statements (e.g. tuition fees), per income category.
export function statementIncome(transactions, month, customIncome) {
  const out = {};
  for (const e of incomeEntries(transactions, customIncome)) {
    if (month && !e.date.startsWith(month)) continue;
    out[e.category] = (out[e.category] || 0) + e.amount;
  }
  return out;
}

export const monthLabel = (m) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export const shiftMonth = (m, delta) => {
  const d = new Date(`${m}-01T00:00:00`);
  d.setMonth(d.getMonth() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
