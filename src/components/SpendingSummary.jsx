import { categorySlot } from '../lib/categorize.js';
import { spendingByCategory, monthLabel } from '../lib/store.js';
import { budgetCategories } from '../lib/menus.js';
import Select from './Select.jsx';


export default function SpendingSummary({ state, fmt, month, setMonth }) {
  const byCategory = spendingByCategory(state.transactions, month, state.customIncome);
  // Each category keeps a fixed colour (see categorySlot).
  const custom = state.customCategories || [];
  const slot = (c) => categorySlot(c, custom);
  const parts = budgetCategories(state, month).map((c) => ({ name: c, amount: Math.max(0, byCategory[c] || 0) }));
  const total = parts.reduce((s, p) => s + p.amount, 0);
  const share = (a) => (total ? `${Math.round((a / total) * 100)}%` : '0%');

  const months = [...new Set([month, ...state.transactions.map((t) => t.date.slice(0, 7))])].sort().reverse();

  return (
    <section className="card summary-card">
      <div className="summary-head">
        <div>
          <h2>Spending summary</h2>
          <p className="muted">Counted expenses by category</p>
        </div>
        <Select
          value={month}
          onChange={setMonth}
          aria-label="Summary month"
          options={months.map((m) => ({ value: m, label: monthLabel(m) }))}
        />
      </div>

      <div className="summary-total">{fmt(total)}</div>

      <div
        className="segbar"
        role="img"
        aria-label={
          total
            ? `Spending in ${monthLabel(month)}: ` + parts.filter((p) => p.amount).map((p) => `${p.name} ${fmt(p.amount)} (${share(p.amount)})`).join(', ')
            : `No counted spending in ${monthLabel(month)}`
        }
      >
        {total > 0 &&
          parts
            .filter((p) => p.amount > 0)
            .map((p) => (
              <div key={p.name} className={`seg s${slot(p.name)}`} style={{ flexGrow: p.amount }} tabIndex={0}>
                <span className="tooltip">
                  {p.name} · {fmt(p.amount)} · {share(p.amount)}
                </span>
              </div>
            ))}
      </div>

      <ul className="legend">
        {parts.map((p) => (
          <li key={p.name}>
            <span className={`swatch s${slot(p.name)}`} aria-hidden="true" />
            <span className="legend-name">{p.name}</span>
            <span className="legend-value">{fmt(p.amount)}</span>
          </li>
        ))}
      </ul>
      {total === 0 && <p className="muted hint">No counted expenses in {monthLabel(month)} yet.</p>}
    </section>
  );
}
