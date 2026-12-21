import { useState } from 'react';
import { totalIncome, spendingByCategory, monthLabel, shiftMonth } from '../lib/store.js';
import Select from './Select.jsx';

const PERIODS = [
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
  { value: 'year', label: 'This year' },
];

const short = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short' });
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

// A "nice" step (1, 2, 2.5 or 5 × 10ⁿ) giving about `count` ticks up to max.
function niceStep(max, count = 2) {
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw);
}

export default function Cashflow({ state, fmt, month, setMonth }) {
  const [period, setPeriod] = useState('6');
  const [hover, setHover] = useState(null);

  const months =
    period === 'year'
      ? Array.from({ length: 12 }, (_, i) => `${month.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`)
      : Array.from({ length: +period }, (_, i) => shiftMonth(month, i + 1 - +period));
  const data = months.map((m) => ({
    m,
    income: Math.max(0, totalIncome(state, m)),
    expense: Math.max(0, Object.values(spendingByCategory(state.transactions, m, state.customIncome)).reduce((a, b) => a + b, 0)),
  }));
  const net = data.reduce((s, d) => s + d.income - d.expense, 0);

  // Income grows up from zero, expenses down; both share one scale.
  const maxIn = Math.max(...data.map((d) => d.income));
  const maxOut = Math.max(...data.map((d) => d.expense));
  const step = niceStep(Math.max(maxIn, maxOut, 1));
  const top = Math.max(step, Math.ceil(maxIn / step) * step);
  const bottom = Math.max(step, Math.ceil(maxOut / step) * step);
  const span = top + bottom;
  const pct = (v) => `${(v / span) * 100}%`;
  const ticks = [];
  for (let v = top; v >= -bottom; v -= step) ticks.push(v);

  const shown = hover && data.find((d) => d.m === hover);

  return (
    <section className="card cashflow">
      <div className="cf-head">
        <h2>Cashflow</h2>
        <Select value={period} onChange={setPeriod} options={PERIODS} aria-label="Cashflow period" />
      </div>
      <div className="cf-sub">
        <div>
          <span className="muted">Net cashflow</span>
          <div className={`cf-total ${net < 0 ? 'bad' : ''}`}>
            {net < 0 ? '−' : ''}
            {fmt(Math.abs(net))}
          </div>
        </div>
        <ul className="cf-legend">
          <li><span className="swatch cf-in" />Income</li>
          <li><span className="swatch cf-out" />Expense</li>
        </ul>
      </div>

      <div className="cf-chart" onMouseLeave={() => setHover(null)}>
        <div className="cf-axis" aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} style={{ top: pct(top - v) }}>{v === 0 ? '0' : compact.format(v)}</span>
          ))}
        </div>
        <div className="cf-plot">
          {ticks.map((v) => (
            <div key={v} className={`cf-grid ${v === 0 ? 'zero' : ''}`} style={{ top: pct(top - v) }} />
          ))}
          {data.map((d) => (
            <button
              key={d.m}
              className={`cf-col ${hover === d.m ? 'hover' : ''} ${d.m === month ? 'current' : ''}`}
              onMouseEnter={() => setHover(d.m)}
              onFocus={() => setHover(d.m)}
              onBlur={() => setHover(null)}
              onClick={() => setMonth(d.m)}
              aria-label={`${monthLabel(d.m)}: income ${fmt(d.income)}, expenses ${fmt(d.expense)}`}
            >
              <span className="cf-bar cf-in" style={{ bottom: pct(bottom), height: pct(d.income) }} />
              <span className="cf-bar cf-out" style={{ top: pct(top), height: pct(d.expense) }} />
              {shown === d && (
                <span className="cf-tip" style={{ top: pct(top - d.income) }}>
                  <strong>{monthLabel(d.m)}</strong>
                  <span><i className="swatch cf-in" />Income <b>{fmt(d.income)}</b></span>
                  <span><i className="swatch cf-out" />Expense <b>{fmt(d.expense)}</b></span>
                  <span className="cf-tip-net">Net <b className={d.income - d.expense < 0 ? 'bad' : 'good'}>{fmt(d.income - d.expense)}</b></span>
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="cf-labels">
        {data.map((d) => (
          <span key={d.m} className={d.m === month ? 'current' : ''}>{short(d.m)}</span>
        ))}
      </div>

      <details className="cf-table">
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr><th>Month</th><th className="num">Income</th><th className="num">Expense</th><th className="num">Net</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.m}>
                <td>{monthLabel(d.m)}</td>
                <td className="num">{fmt(d.income)}</td>
                <td className="num">{fmt(d.expense)}</td>
                <td className="num">{fmt(d.income - d.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
