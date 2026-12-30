import AddCategoryRow from './AddCategoryRow.jsx';
import FillMenu from './FillMenu.jsx';
import IncomePlan from './IncomePlan.jsx';
import SwipeRow from './SwipeRow.jsx';
import Select from './Select.jsx';
import { budgetCategories, confirmDelete, useMenu } from '../lib/menus.js';
import { SlidersIcon, IncomeIcon, TrendIcon, BudgetIcon, SavingsIcon } from './Icons.jsx';
import {
  planningIncome,
  projectedIncome,
  totalIncome,
  spendingByCategory,
  budgetFor,
  monthLabel,
  shiftMonth,
} from '../lib/store.js';

export default function Budget({ state, update, fmt, month }) {
  const categories = budgetCategories(state, month);
  const menu = useMenu('expense');
  const { budgets, from } = budgetFor(state, month);
  const prev = shiftMonth(month, -1);
  const prevBudget = budgetFor(state, prev);
  const prevTotal = Object.values(prevBudget.budgets).reduce((s, v) => s + (Number(v) || 0), 0);
  const spent = spendingByCategory(state.transactions, month, state.customIncome);
  const lastMonthSpent = spendingByCategory(state.transactions, prev, state.customIncome);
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

  return (
    <div className="stack">
      <section className="tiles">
        <div className={`tile ${plan.source === 'projected' ? 'used' : ''}`}>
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
        <div className={`tile ${plan.source !== 'projected' ? 'used' : ''}`}>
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

      <IncomePlan state={state} fmt={fmt} month={month} ended={plan.source === 'actual'} update={update} onChange={setSources} />

      <section className="card">
        <div className="toolbar">
          <div>
            <h2>Budget for {monthLabel(month)}</h2>
            <p className="muted budget-source">
              {from ? 'Set for this month.' : 'Using your default budget until you change it.'}
            </p>
          </div>
          <span className="spacer" />
          <Select value={null} className="export" options={[]} edit={[menu.section]} editOnly aria-label="Choose which expense categories to show" trigger={<><SlidersIcon />Edit</>} />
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
                const over = b != null && left < 0;
                return (
                  <SwipeRow key={c} bare={!b && !s}>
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
                    <td className="num">
                      <span className="wide-only">{s ? fmt(s) : '—'}</span>
                      <span className="phone-only"><b>{fmt(s)}</b> {b ? `of ${fmt(b)}` : 'spent'}</span>
                    </td>
                    <td className={`num ${b == null ? '' : left < 0 ? 'bad' : left > 0 ? 'good' : ''}`}>
                      {b == null ? <><span className="wide-only">—</span><span className="phone-only muted">No budget</span></> : left < 0 ? `⚠ ${fmt(-left)} over` : <>{fmt(left)}<span className="phone-only">&nbsp;left</span></>}
                    </td>
                    <td className="action">
                      <button className="icon" onClick={() => confirmDelete(state, update, 'expense', c)} aria-label={`Remove ${c}`} title="Remove category">Delete</button>
                    </td>
                    <td className="budget-bar" aria-hidden="true">
                      <span className="track"><span className={`fill ${over ? 'over' : ''}`} style={{ width: `${b ? Math.max(0, Math.min(100, (s / b) * 100)) : over ? 100 : 0}%` }} /></span>
                    </td>
                  </SwipeRow>
                );
              })}
              <AddCategoryRow state={state} update={update} list="expense" label="+ Add category" placeholder="Name, e.g. Gifts" />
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
          <span className="phone-only">Swipe a category left to delete it.</span>
        </p>
      </section>
    </div>
  );
}
