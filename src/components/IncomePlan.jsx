import FillMenu from './FillMenu.jsx';
import { INCOME_CATEGORIES } from '../lib/categorize.js';
import { incomeSources, monthLabel, projectedIncome, shiftMonth, statementIncome } from '../lib/store.js';

// The month's projected income by source, next to what has actually come in.
export default function IncomePlan({ state, fmt, month, ended, onChange }) {
  const sources = incomeSources(state, month);
  const total = projectedIncome(state, month);
  const received = statementIncome(state.transactions, month);
  const totalReceived = Object.values(received).reduce((a, b) => a + b, 0);

  const prev = shiftMonth(month, -1);
  const prevSources = incomeSources(state, prev);
  const prevReceived = Object.fromEntries(
    Object.entries(statementIncome(state.transactions, prev)).filter(([, v]) => v > 0).map(([c, v]) => [c, Math.round(v * 100) / 100]),
  );
  const none = (o) => (Object.keys(o).length ? '' : ' (none)');

  const setSource = (c, value) => {
    const next = { ...sources };
    if (value === '') delete next[c];
    else next[c] = Math.max(0, Number(value));
    onChange(next);
  };

  // Until the month ends, money not in yet is only expected; after that it's a shortfall.
  const differenceLabel = ended ? 'Difference' : 'Still to come';
  const difference = (projected, got) => {
    if (projected == null) return <td className="num" data-label={differenceLabel}>—</td>;
    const left = Math.round((projected - got) * 100) / 100;
    if (left < 0) return <td className="num good" data-label={differenceLabel}>{fmt(-left)} extra</td>;
    return <td data-label={differenceLabel} className={`num ${ended && left ? 'bad' : ''}`}>{ended && left ? `⚠ ${fmt(left)} short` : fmt(left)}</td>;
  };

  return (
    <section className="card">
      <div className="toolbar">
        <div>
          <h2>Projected income for {monthLabel(month)}</h2>
          <p className="muted budget-source">
            {ended ? 'This month has ended, so your budget uses the actual income.' : total === null ? 'Not set yet.' : 'Set for this month.'}
          </p>
        </div>
        <span className="spacer" />
        <FillMenu
          label="Fill income"
          title="Fill this month's projected income"
          options={[
            { value: 'plan', label: `${monthLabel(prev)}'s projection${none(prevSources)}` },
            { value: 'received', label: `What you received in ${monthLabel(prev)}${none(prevReceived)}` },
          ]}
          onChange={(v) => {
            const from = v === 'plan' ? prevSources : prevReceived;
            if (Object.keys(from).length) onChange({ ...sources, ...from });
          }}
        />
      </div>
      <div className="table-wrap txn-wrap">
        <table className="txn budget-table income-table">
          <thead>
            <tr>
              <th>Source</th>
              <th className="num">Projected</th>
              <th className="num">Received</th>
              <th className="num">{differenceLabel}</th>
              <th className="action" />
            </tr>
          </thead>
          <tbody>
            {INCOME_CATEGORIES.map((c) => (
              <tr key={c}>
                <td>{c}</td>
                <td className="num">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    className="money"
                    placeholder="—"
                    value={sources[c] ?? ''}
                    onChange={(e) => setSource(c, e.target.value)}
                    aria-label={`${c} projected income`}
                  />
                </td>
                <td className="num" data-label="Received">{received[c] ? fmt(received[c]) : '—'}</td>
                {difference(sources[c], received[c] || 0)}
                <td className="action" />
              </tr>
            ))}
            <tr className="savings-row">
              <td>Total <span className="auto-tag" title="Everything above added up">Auto</span></td>
              <td className="num"><span className="savings-amount">{total === null ? '—' : fmt(total)}</span></td>
              <td className="num" data-label="Received">{totalReceived ? fmt(totalReceived) : '—'}</td>
              {difference(total, totalReceived)}
              <td className="action" />
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
