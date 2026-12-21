import { useState } from 'react';
import FillMenu from './FillMenu.jsx';
import IncomePlan from './IncomePlan.jsx';
import { IncomeIcon, TrendIcon, BudgetIcon, SavingsIcon } from './Icons.jsx';
import { CATEGORIES } from '../lib/categorize.js';
import {
  planningIncome,
  projectedIncome,
  totalIncome,
  spendingByCategory,
  expenseCategories,
  budgetFor,
  monthLabel,
  shiftMonth,
} from '../lib/store.js';

export default function Budget({ state, update, fmt, month }) {
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  const categories = expenseCategories(state);
  const hidden = state.hiddenCategories || [];
  const { budgets, from } = budgetFor(state, month);
  const prev = shiftMonth(month, -1);
  const prevBudget = budgetFor(state, prev);
  const prevTotal = Object.values(prevBudget.budgets).reduce((s, v) => s + (Number(v) || 0), 0);
  const spent = spendingByCategory(state.transactions, month);
  const lastMonthSpent = spendingByCategory(state.transactions, prev);
  const plan = planningIncome(state, month);
  const income = plan.amount;
  const actual = totalIncome(state, month);
  const projected = projectedIncome(state, month);
  // Saves the month's projected income by source; an empty one forgets it.
  const setSources = (sources) =>
    update((s) => {
      const next = { ...s.settings.incomeSourcesByMonth, [month]: sources };
      if (!Object.keys(sources).length) delete next[month];
      return { settings: { ...s.settings, incomeSourcesByMonth: next } };
    });
  const totalBudget = categories.reduce((s, c) => s + (Number(budgets[c]) || 0), 0);
  // Whatever income isn't budgeted goes to savings, worked out automatically.
  const unallocated = income - totalBudget;

  // Every change is saved as this month's own budget, starting from what it showed.
  const setMonthBudget = (fn) =>
    update((s) => ({
      budgetsByMonth: { ...(s.budgetsByMonth || {}), [month]: fn({ ...budgetFor(s, month).budgets }) },
    }));
  const setBudget = (cat, value) =>
    setMonthBudget((b) => {
      if (value === '') delete b[cat];
      else b[cat] = Math.max(0, Number(value));
      return b;
    });
  const fillFromSpending = () =>
    setMonthBudget((b) => {
      for (const c of categories) if (lastMonthSpent[c] > 0) b[c] = Math.ceil(lastMonthSpent[c]);
      return b;
    });
  const copyLastBudget = () => setMonthBudget(() => ({ ...prevBudget.budgets }));
  const useDefaults = () => setMonthBudget((b) => ({ ...b, ...state.budgets }));

  const cancelAdding = () => {
    setAdding(false);
    setNewCategory('');
    setError('');
  };
  // Runs on Enter or when you click away: an empty name cancels, anything else is added.
  const commitCategory = () => {
    const name = newCategory.trim().replace(/\s+/g, ' ');
    if (!name) return cancelAdding();
    const same = (c) => c.toLowerCase() === name.toLowerCase();
    if (categories.some(same) || CATEGORIES.filter((c) => !categories.includes(c)).some((c) => same(c) && !hidden.includes(c))) {
      setError(`There's already a category called ${name}.`);
      return;
    }
    // A built-in category you deleted comes back; anything else is a new one.
    const builtIn = hidden.find(same);
    update((s) =>
      builtIn
        ? { hiddenCategories: (s.hiddenCategories || []).filter((c) => c !== builtIn) }
        : { customCategories: [...(s.customCategories || []), name] },
    );
    cancelAdding();
  };

  // Removing a category moves its transactions to Others and forgets its budgets and rules.
  // Any category can go: its transactions move to Others (or, when deleting
  // Others, to your first remaining category). Built-in ones are only hidden.
  const removeCategory = (name) => {
    const rest = categories.filter((c) => c !== name);
    if (!rest.length) return window.alert('You need at least one expense category.');
    const target = rest.includes('Others') ? 'Others' : rest[0];
    const used = state.transactions.filter((t) => t.category === name).length;
    if (used && !window.confirm(`${used} transaction${used === 1 ? '' : 's'} in ${name} will move to ${target}. Remove ${name}?`)) return;
    const drop = (b) => {
      const { [name]: _, ...rest } = b || {};
      return rest;
    };
    update((s) => ({
      customCategories: (s.customCategories || []).filter((c) => c !== name),
      hiddenCategories: CATEGORIES.includes(name) ? [...new Set([...(s.hiddenCategories || []), name])] : s.hiddenCategories || [],
      transactions: s.transactions.map((t) => (t.category === name ? { ...t, category: target } : t)),
      rules: Object.fromEntries(Object.entries(s.rules).filter(([, c]) => c !== name)),
      budgets: drop(s.budgets),
      budgetsByMonth: Object.fromEntries(Object.entries(s.budgetsByMonth || {}).map(([m, b]) => [m, drop(b)])),
    }));
  };

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile">
          <span className="label">
            <span className="tile-icon"><TrendIcon /></span>
            Projected income
            {plan.source === 'projected' && <span className="in-use">Used for budget</span>}
          </span>
          <span className="value">{projected === null ? '—' : fmt(projected)}</span>
          <span className="note">
            {plan.source === 'actual'
              ? 'Month ended · actual income used'
              : projected === null
                ? 'Not set yet · enter it in the table below'
                : `Used until ${monthLabel(month).split(' ')[0]} ends`}
          </span>
        </div>
        <div className="tile">
          <span className="label">
            <span className="tile-icon"><IncomeIcon /></span>
            Actual income
            {plan.source !== 'projected' && <span className="in-use">Used for budget</span>}
          </span>
          <span className="value">{fmt(actual)}</span>
          <span className="note">
            {plan.source === 'actual'
              ? projected === null
                ? 'From your statements'
                : actual >= projected
                  ? `${fmt(actual - projected)} more than projected`
                  : `${fmt(projected - actual)} less than projected`
              : 'Received so far'}
          </span>
        </div>
        <div className="tile">
          <span className="label"><span className="tile-icon"><BudgetIcon /></span>Total budgeted</span>
          <span className="value">{fmt(totalBudget)}</span>
        </div>
        <div className="tile">
          <span className="label"><span className="tile-icon"><SavingsIcon /></span>{unallocated >= 0 ? 'Savings' : 'Over-allocated'}</span>
          <span className={`value ${unallocated < 0 ? 'bad' : unallocated > 0 ? 'good' : ''}`}>
            {unallocated < 0 && '⚠ '}
            {fmt(Math.abs(unallocated))}
          </span>
        </div>
      </section>

      <IncomePlan state={state} fmt={fmt} month={month} ended={plan.source === 'actual'} onChange={setSources} />

      <section className="card">
        <div className="toolbar">
          <div>
            <h2>Budget for {monthLabel(month)}</h2>
            <p className="muted budget-source">
              {from ? 'Set for this month.' : 'Using your default budget until you change it.'}
            </p>
          </div>
          <span className="spacer" />
          <FillMenu
            label="Fill budget"
            title="Fill this month's budget"
            options={[
              { value: 'budget', label: `${monthLabel(prev)}'s budget${prevTotal ? '' : ' (none set)'}` },
              { value: 'spending', label: `What you spent in ${monthLabel(prev)}` },
              { value: 'default', label: 'Default budget' },
            ]}
            onChange={(v) => (v === 'default' ? useDefaults() : v === 'budget' ? prevTotal && copyLastBudget() : fillFromSpending())}
          />
        </div>
        <div className="table-wrap txn-wrap">
          <table className="txn budget-table">
            <thead>
              <tr>
                <th>Category</th>
                <th className="num">Budget</th>
                <th className="num">Spent</th>
                <th className="num">Remaining</th>
                <th className="action" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => {
                const b = budgets[c];
                const s = spent[c] || 0;
                const left = (Number(b) || 0) - s;
                return (
                  <tr key={c}>
                    <td>{c}</td>
                    <td className="num">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        className="money"
                        placeholder="—"
                        value={b ?? ''}
                        onChange={(e) => setBudget(c, e.target.value)}
                        aria-label={`${c} budget`}
                      />
                    </td>
                    <td className="num" data-label="Spent">{s ? fmt(s) : '—'}</td>
                    <td data-label="Remaining" className={`num ${b == null ? '' : left < 0 ? 'bad' : left > 0 ? 'good' : ''}`}>
                      {b == null ? '—' : left < 0 ? `⚠ ${fmt(-left)} over` : fmt(left)}
                    </td>
                    <td className="action">
                      <button className="icon" onClick={() => removeCategory(c)} aria-label={`Remove ${c}`} title="Remove category">
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
              <tr className="add-category-row">
                <td colSpan={5}>
                  {adding ? (
                    <>
                      <input
                        autoFocus
                        className="add-category-input"
                        value={newCategory}
                        onChange={(e) => {
                          setNewCategory(e.target.value);
                          setError('');
                        }}
                        onBlur={commitCategory}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitCategory();
                          if (e.key === 'Escape') cancelAdding();
                        }}
                        placeholder="Name, e.g. Gifts"
                        aria-label="New category name"
                        maxLength={30}
                      />
                      {error && <span className="bad add-category-error">{error}</span>}
                    </>
                  ) : (
                    <button className="add-row-link" onClick={() => setAdding(true)}>+ Add category</button>
                  )}
                </td>
              </tr>
              <tr className="savings-row">
                <td>
                  Savings <span className="auto-tag" title="Income minus everything budgeted above">Auto</span>
                </td>
                <td className="num">
                  <span className={`savings-amount ${unallocated < 0 ? 'bad' : unallocated > 0 ? 'good' : ''}`}>
                    {unallocated < 0 ? `−${fmt(-unallocated)}` : fmt(unallocated)}
                  </span>
                </td>
                <td className="num muted" colSpan={2}>
                  {unallocated < 0 ? 'Budgeted more than your income' : 'Income left after your budget'}
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted hint">
          Each month keeps its own budget. A month you haven't changed uses the default budget.
        </p>
      </section>
    </div>
  );
}
