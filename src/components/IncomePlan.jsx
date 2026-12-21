import FillMenu from './FillMenu.jsx';
import Select from './Select.jsx';
import { SlidersIcon } from './Icons.jsx';
import SwipeRow from './SwipeRow.jsx';
import AddCategoryRow from './AddCategoryRow.jsx';
import { confirmDelete, useMenu } from '../lib/menus.js';
import { incomeSources, monthLabel, projectedIncome, shiftMonth, statementIncome } from '../lib/store.js';

const FALLBACK = 'Miscellaneous'; // where income without a source goes, so it can't be deleted

// The month's projected income by source, next to what has actually come in.
export default function IncomePlan({ state, fmt, month, ended, update, onChange }) {
  const sources = incomeSources(state, month);
  const total = projectedIncome(state, month);
  const received = statementIncome(state.transactions, month, state.customIncome);
  const totalReceived = Object.values(received).reduce((a, b) => a + b, 0);

  // Hidden sources still show in a month that has money in them, so the rows add up.
  const menu = useMenu('income');
  const shown = menu.shown([...Object.keys(sources), ...Object.keys(received).filter((c) => received[c])]);

  const prev = shiftMonth(month, -1);
  const prevSources = incomeSources(state, prev);
  const prevReceived = Object.fromEntries(
    Object.entries(statementIncome(state.transactions, prev, state.customIncome)).filter(([, v]) => v > 0).map(([c, v]) => [c, Math.round(v * 100) / 100]),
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
  // row: a source's row, which on phones says it in words instead of with a heading.
  const difference = (projected, got, row) => {
    const label = row ? undefined : differenceLabel;
    if (projected == null)
      return <td className="num" data-label={label}><span className={row && 'wide-only'}>—</span>{row && <span className="phone-only muted">Not projected</span>}</td>;
    const left = Math.round((projected - got) * 100) / 100;
    if (left < 0) return <td className="num good" data-label={label}>{fmt(-left)} extra</td>;
    if (ended && left) return <td className="num bad" data-label={label}>⚠ {fmt(left)} short</td>;
    return (
      <td className="num" data-label={label}>
        <span className={row && 'wide-only'}>{fmt(left)}</span>
        {row && <span className="phone-only">{left ? `${fmt(left)} to come` : 'All received'}</span>}
      </td>
    );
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
        <Select value={null} className="export" options={[]} edit={[menu.section]} editOnly aria-label="Choose which income sources to show" trigger={<><SlidersIcon />Edit</>} />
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
            {shown.map((c) => {
              const projected = sources[c];
              const got = received[c] || 0;
              return (
                <SwipeRow key={c} bare={!projected && !got} fixed={c === FALLBACK}>
                  <td>{c}</td>
                  <td className="num">
                    <input
                      type="number"
                      min="0"
                      step="10"
                      className="money"
                      placeholder="—"
                      value={projected ?? ''}
                      onChange={(e) => setSource(c, e.target.value)}
                      aria-label={`${c} projected income`}
                    />
                  </td>
                  <td className="num">
                    <span className="wide-only">{got ? fmt(got) : '—'}</span>
                    <span className="phone-only"><b>{fmt(got)}</b> {projected ? `of ${fmt(projected)}` : 'received'}</span>
                  </td>
                  {difference(projected, got, true)}
                  <td className="action">
                    {c !== FALLBACK && (
                      <button className="icon" onClick={() => confirmDelete(state, update, 'income', c)} aria-label={`Remove ${c}`} title="Remove source">Delete</button>
                    )}
                  </td>
                  <td className="budget-bar" aria-hidden="true">
                    <span className="track"><span className="fill" style={{ width: `${projected ? Math.max(0, Math.min(100, (got / projected) * 100)) : got > 0 ? 100 : 0}%` }} /></span>
                  </td>
                </SwipeRow>
              );
            })}
            <AddCategoryRow state={state} update={update} list="income" label="+ Add source" placeholder="Name, e.g. Rental" />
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
      <p className="muted hint phone-only">Swipe a source left to delete it.</p>
    </section>
  );
}
