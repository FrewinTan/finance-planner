import {
  projectedIncome,
  totalIncome,
  spendingByCategory,
  monthLabel,
  paybackInfo,
  yourShare,
  budgetFor,
  planningIncome,
  currentMonth,
} from '../lib/store.js';
import Select from './Select.jsx';
import { budgetCategories, useMenu } from '../lib/menus.js';
import Cashflow from './Cashflow.jsx';
import SpendingPie from './SpendingPie.jsx';
import SavingsGoals from './SavingsGoals.jsx';
import Tile from './Tile.jsx';
import usePrices from '../lib/usePrices.js';
import DashboardGrid from './DashboardGrid.jsx';
import InvestmentTotal from './InvestmentTotal.jsx';
import PortfolioValue from './PortfolioValue.jsx';
import RiskScore from './RiskScore.jsx';
import AllocationPerformance from './AllocationPerformance.jsx';
import Accounts from './Accounts.jsx';
import IncomeTrend from './IncomeTrend.jsx';
import { SlidersIcon, IncomeIcon, ExpenseIcon, SavingsIcon, BudgetIcon, CategoryIcon } from './Icons.jsx';
import { categorySlot } from '../lib/categorize.js';

const shortDate = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export default function Dashboard({
  state,
  update,
  fmt,
  month,
  setMonth,
  goTo,
}) {
  // Current prices, for the investment total and an investments goal.
  const { loading } = usePrices(state.holdings, state.quotes, update);
  const income = totalIncome(state, month);
  const projected = projectedIncome(state, month);
  const spent = spendingByCategory(state.transactions, month, state.customIncome);
  const totalSpent = Object.values(spent).reduce((a, b) => a + b, 0);
  const categories = budgetCategories(state, month);
  const expenseMenu = useMenu('expense');
  const { budgets } = budgetFor(state, month);
  const totalBudget = categories.reduce(
    (s, c) => s + (Number(budgets[c]) || 0),
    0,
  );
  // Savings as planned on the Budget tab: income minus everything budgeted.
  const savings = planningIncome(state, month).amount - totalBudget;
  const left = income - totalSpent;

  const cats = [...new Set([...categories, ...Object.keys(spent)])]
    .map((c) => ({
      c,
      spent: Math.max(0, spent[c] || 0),
      budget: Number(budgets[c]) || 0,
    }))
    .filter((r) => r.spent > 0 || r.budget > 0)
    .sort((a, b) => b.spent - a.spent);
  const scale = Math.max(1, ...cats.map((r) => Math.max(r.spent, r.budget)));

  // Biggest expenses by your share, after friends' paybacks.
  const { paid } = paybackInfo(state.transactions);
  const biggest = state.transactions
    .filter((t) => !t.ignored && t.type === 'debit' && t.date.startsWith(month))
    .map((t) => ({ ...t, share: yourShare(t, paid) }))
    .filter((t) => t.share > 0)
    .sort((a, b) => b.share - a.share)
    .slice(0, 5);

  const daysInMonth = new Date(
    +month.slice(0, 4),
    +month.slice(5),
    0,
  ).getDate();
  const isCurrent = month === currentMonth();
  const dayOfMonth = isCurrent ? new Date().getDate() : daysInMonth;

  // Every card on the dashboard: you can hide, re-add and reorder them.
  const widgets = [
    {
      id: 'income',
      section: 'month',
      title: 'Income',
      size: 'tile',
      render: () => (
        <Tile
          label='Income'
          icon={<IncomeIcon />}
          value={fmt(income)}
          note={
            projected !== null
              ? `Projected ${fmt(projected)}`
              : 'From your statements'
          }
        />
      ),
    },
    {
      id: 'expense',
      section: 'month',
      title: 'Expense',
      size: 'tile',
      render: () => (
        <Tile
          label='Expense'
          icon={<ExpenseIcon />}
          value={fmt(totalSpent)}
          note={
            totalSpent > 0
              ? `${fmt(totalSpent / dayOfMonth)} a day on average`
              : 'No counted spending yet'
          }
        />
      ),
    },
    {
      id: 'savings',
      section: 'month',
      title: 'Planned savings',
      size: 'tile',
      render: () => (
        <Tile
          label='Planned savings'
          icon={<SavingsIcon />}
          value={`${savings < 0 ? '⚠ −' : ''}${fmt(Math.abs(savings))}`}
          tone={savings < 0 ? 'bad' : 'good'}
          note={
            <>
              {month < currentMonth() ? 'Actually saved' : 'Saved so far'}{' '}
              <b className={left < 0 ? 'bad' : 'good'}>
                {left < 0 ? '−' : ''}
                {fmt(Math.abs(left))}
              </b>
            </>
          }
        />
      ),
    },
    {
      id: 'budget-used',
      section: 'month',
      title: 'Budget used',
      size: 'tile',
      render: () => (
        <Tile
          label='Budget used'
          icon={<BudgetIcon />}
          value={
            totalBudget
              ? `${Math.round((totalSpent / totalBudget) * 100)}%`
              : '—'
          }
          tone={totalBudget && totalSpent > totalBudget ? 'bad' : ''}
          note={
            totalBudget
              ? `${fmt(totalSpent)} of ${fmt(totalBudget)}`
              : 'No budget set'
          }
        />
      ),
    },
    {
      id: 'investment-total',
      section: 'wealth',
      title: 'Investment total',
      size: 'full',
      render: () => (
        <InvestmentTotal
          state={state}
          loading={loading}
          fmt={fmt}
          goTo={goTo}
        />
      ),
    },
    {
      id: 'portfolio-value',
      section: 'wealth',
      title: 'Portfolio value',
      size: 'two-thirds',
      render: () => <PortfolioValue state={state} update={update} fmt={fmt} />,
    },
    {
      id: 'risk-score',
      section: 'wealth',
      title: 'Risk score',
      size: 'third',
      render: () => <RiskScore state={state} />,
    },
    {
      id: 'allocation',
      section: 'wealth',
      title: 'Allocation performance',
      size: 'half',
      render: () => <AllocationPerformance state={state} update={update} fmt={fmt} />,
    },
    {
      id: 'accounts',
      section: 'wealth',
      title: 'Accounts',
      size: 'half',
      render: () => <Accounts state={state} update={update} fmt={fmt} goTo={goTo} />,
    },
    {
      id: 'cashflow',
      section: 'wealth',
      title: 'Cashflow',
      size: 'full',
      render: () => (
        <Cashflow state={state} update={update} fmt={fmt} month={month} setMonth={setMonth} />
      ),
    },
    {
      id: 'goals',
      section: 'wealth',
      title: 'Savings goals',
      size: 'full',
      render: () => (
        <SavingsGoals state={state} update={update} goTo={goTo} />
      ),
    },
    {
      id: 'spending-breakdown',
      section: 'month',
      title: 'Spending breakdown',
      size: 'half',
      render: () => (
        <SpendingPie
          spent={spent}
          categories={categories}
          custom={state.customCategories || []}
          fmt={fmt}
          month={month}
        />
      ),
    },
    {
      id: 'spending-vs-budget',
      section: 'month',
      title: 'Spending vs budget',
      size: 'half',
      render: () => (
        <section className='card'>
          <div className='card-head bars-head'>
            <h3>Spending vs budget</h3>
            <Select
              value={null}
              className='export'
              options={[]}
              edit={[expenseMenu.section]}
              editOnly
              aria-label='Choose which expense categories to show'
              trigger={
                <>
                  <SlidersIcon />
                  Edit
                </>
              }
            />
          </div>
          {cats.length === 0 ? (
            <p className='empty'>Nothing counted this month.</p>
          ) : (
            <ul className='bars' aria-label='Spending by category'>
              {cats.map(({ c, spent: s, budget: b }) => {
                const over = b > 0 && s > b;
                return (
                  <li key={c}>
                    <div className='bar-head'>
                      <span>{c}</span>
                      <span className={over ? 'bad' : 'muted'}>
                        {fmt(s)}
                        {b > 0 && ` of ${fmt(b)}`}
                      </span>
                    </div>
                    <div className='track'>
                      <div
                        className={`fill ${over ? 'over' : ''}`}
                        style={{ width: `${(s / scale) * 100}%` }}
                      />
                      {b > 0 && (
                        <div
                          className='marker'
                          style={{ left: `${(b / scale) * 100}%` }}
                          title={`Budget ${fmt(b)}`}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {cats.some((r) => r.budget) && (
            <p className='muted hint'>
              The thin line on each bar marks its budget.
            </p>
          )}
        </section>
      ),
    },
    {
      id: 'income-trend',
      section: 'month',
      title: 'Income over time',
      size: 'half',
      render: () => <IncomeTrend state={state} update={update} fmt={fmt} month={month} />,
    },
    {
      id: 'biggest',
      section: 'month',
      title: 'Biggest expenses',
      size: 'half',
      render: () => (
        <section className='card'>
          <h3>Biggest expenses</h3>
          {biggest.length === 0 ? (
            <p className='empty'>None this month.</p>
          ) : (
            <>
            <table className='wide-only'>
              <tbody>
                {biggest.map((t) => (
                  <tr key={t.id}>
                    <td className='nowrap muted'>{t.date.slice(5)}</td>
                    <td>{t.description}</td>
                    <td className='muted'>{t.category}</td>
                    <td className='num'>{fmt(t.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Phones: category first, with its icon, under a header row. */}
            <table className='biggest-table'>
              <tbody>
                {biggest.map((t) => (
                  <tr key={t.id}>
                    <td className='biggest-icon'>
                      <span className={`cat-icon cat-chip s${categorySlot(t.category, state.customCategories)}`} role='img' aria-label={t.category} title={t.category}>
                        <CategoryIcon category={t.category} size={15} />
                      </span>
                    </td>
                    <td className='biggest-main'>
                      <span className='biggest-name'>{t.description}</span>
                      <span className='biggest-date'>{shortDate(t.date)}</span>
                    </td>
                    <td className='num'>{fmt(t.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </section>
      ),
    },
  ];

  // Today's month first, then the long view. Viewing another month names it.
  const sections = [
    { id: 'month', title: isCurrent ? 'This month' : monthLabel(month) },
    { id: 'wealth', title: 'Savings and investments' },
  ];

  return <DashboardGrid widgets={widgets} sections={sections} state={state} update={update} />;
}
