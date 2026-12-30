import { useState } from 'react';
import { parsePlan, planStats, BASE } from '../lib/portfolio.js';
import RowToggle, { useFold } from './RowToggle.jsx';
import SwipeRow from './SwipeRow.jsx';
import BrokerSelect from './BrokerSelect.jsx';

const COLUMNS = 11;
const priceIn = (n, currency) => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
};
const pct = (x) => `${Math.abs(x * 100).toFixed(1)}%`;

// Buy (green) or Sell (red); click to switch.
function SideToggle({ side, onChange }) {
  const sell = side === 'sell';
  return (
    <button type="button" className={`side-pill ${sell ? 'sell' : 'buy'}`} onClick={() => onChange(sell ? 'buy' : 'sell')} title="Click to switch between buy and sell">
      {sell ? 'Sell' : 'Buy'}
    </button>
  );
}

// The last row of a group: "+ Add stock" opens inputs in the row. Enter (or
// clicking away with a symbol typed) adds it; Escape, or clicking away with
// nothing typed, cancels.
function AddStockRow({ type, onAdd, label = '+ Add stock' }) {
  const blank = { type: type ?? '', symbol: '', brokerage: '', side: 'buy', target: '', qty: '', note: '' };
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setError('');
  };
  const cancel = () => {
    setOpen(false);
    setF(blank);
    setError('');
  };
  const commit = async () => {
    if (busy) return;
    if (!f.symbol.trim()) return cancel();
    if (type == null && !f.type.trim()) return setError('Name the group, e.g. Growth stocks.');
    setBusy(true);
    const problem = await onAdd({ ...f, symbol: f.symbol.trim().toUpperCase(), type: f.type.trim(), qty: Number(f.qty) || '', target: Number(f.target) || '' });
    setBusy(false);
    if (problem) setError(problem);
    else cancel();
  };
  const keys = (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') cancel();
  };

  if (!open) {
    return (
      <tr className="add-row">
        <td colSpan={COLUMNS}>
          <button className="add-row-link" onClick={() => setOpen(true)}>{label}</button>
        </td>
      </tr>
    );
  }
  return (
    <>
      <tr
        className="add-row open"
        tabIndex={-1} // Safari doesn't focus buttons: this keeps focus in the row when you press one
        onKeyDown={keys}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) commit();
        }}
      >
        <td>
          {type == null && <input className="cell-input" placeholder="Group, e.g. Growth stocks" value={f.type} onChange={set('type')} aria-label="Group" autoFocus list="plan-types" />}
          <input className="cell-input" placeholder="Symbol, e.g. ES3.SI" value={f.symbol} onChange={set('symbol')} aria-label="Ticker symbol" autoFocus={type != null} />
        </td>
        <td><BrokerSelect value={f.brokerage} onChange={(brokerage) => setF({ ...f, brokerage })} placeholder="Brokerage" aria-label="Brokerage" /></td>
        <td><SideToggle side={f.side} onChange={(side) => setF({ ...f, side })} /></td>
        <td className="muted">—</td>
        <td className="num"><input className="cell-input num-input" type="number" min="0" step="any" placeholder="Price" value={f.target} onChange={set('target')} aria-label="Target price" /></td>
        <td className="num"><input className="cell-input num-input" type="number" min="0" step="any" placeholder="Qty" value={f.qty} onChange={set('qty')} aria-label="Quantity" /></td>
        <td className="num muted">—</td>
        <td className="num muted">{busy ? 'Checking…' : '—'}</td>
        <td />
        <td><input className="cell-input note-input" placeholder="Note" value={f.note} onChange={set('note')} aria-label="Note" /></td>
        <td className="action">
          <span className="plan-actions">
            <button className="row-button phone-only" onClick={commit} disabled={busy}>{busy ? 'Checking…' : 'Add'}</button>
            <button className="icon" onClick={cancel} aria-label="Cancel" title="Cancel">×</button>
          </span>
        </td>
      </tr>
      {error && (
        <tr className="add-row-error">
          <td colSpan={COLUMNS}><span className="bad">{error}</span></td>
        </tr>
      )}
    </>
  );
}

// Your plan: each stock you mean to buy or sell, where, at what price and how
// many, grouped by type. Live prices show how close each is to its target, and
// your holdings show how much of a buy you've done so far.
export default function InvestmentPlan({ state, update, fmt, onBought, onSold, loadQuotes }) {
  const plan = state.plan || [];
  const quotes = state.quotes || {};
  const holdings = state.holdings || [];
  const fold = useFold();
  const [importing, setImporting] = useState(false);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { text, bad }

  const setPlan = (fn) => update((s) => ({ plan: fn(s.plan || []) }));
  const edit = (id, patch) => setPlan((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const remove = (p) => window.confirm(`Remove ${p.symbol} from your plan?`) && setPlan((ps) => ps.filter((x) => x.id !== p.id));

  // Looks up each symbol's name and currency, and keeps its price.
  const withQuotes = async (rows) => {
    const found = await loadQuotes([...new Set(rows.map((r) => r.symbol))]);
    return rows.map((r, i) => {
      const q = found[r.symbol];
      return { ...r, id: `plan|${Date.now()}|${i}`, symbol: q?.symbol || r.symbol, name: q?.name || r.symbol, currency: q?.currency || '', unknown: !q };
    });
  };

  // Adds one stock from an add row; returns a problem to show, if any.
  const addStock = async (row) => {
    const [r] = await withQuotes([row]);
    if (r.unknown) return `No price found for ${row.symbol}. Check the Yahoo Finance symbol (e.g. ES3.SI, AAPL).`;
    setPlan((ps) => [...ps, r]);
    return null;
  };

  const importRows = async () => {
    const rows = parsePlan(paste);
    if (!rows.length) return setMessage({ text: 'No rows found. Use one line per stock: Type, Brokerage, Symbol, Strategy, Note.', bad: true });
    setBusy(true);
    const added = await withQuotes(rows);
    setBusy(false);
    setPlan((ps) => [...ps, ...added]);
    const unknown = added.filter((r) => r.unknown).map((r) => r.symbol);
    setMessage({ text: `Added ${added.length} to your plan.${unknown.length ? ` No price found for ${unknown.join(', ')}: check those symbols.` : ''}`, bad: unknown.length > 0 });
    setImporting(false);
    setPaste('');
  };

  const rows = plan.map((p) => ({ p, s: planStats(p, quotes, holdings) }));
  const types = [...new Set(plan.map((p) => p.type || 'Other'))];
  const buys = rows.filter(({ s }) => !s.sell);
  const toFund = buys.reduce((t, { s }) => t + (s.costBase ?? 0) * (1 - s.ownedPct), 0);
  const atTarget = rows.filter(({ s }) => s.atTarget && (s.sell || s.left > 0)).length;

  return (
    <section className="card">
      <div className="card-head plan-head">
        <div>
          <h3>Investment plan</h3>
          <p className="muted">
            {plan.length
              ? `${plan.length} ${plan.length === 1 ? 'stock' : 'stocks'} · ${fmt(toFund)} still to buy · ${atTarget} at target now`
              : 'What you mean to buy or sell, where, how many and at what price.'}
          </p>
        </div>
        {!importing && <button onClick={() => setImporting(true)}>Import</button>}
      </div>

      {message && <p className={`saved-note ${message.bad ? 'warn' : ''}`}>{message.bad ? '⚠ ' : '✓ '}{message.text}</p>}

      {importing && (
        <div className="goal-add plan-import">
          <textarea
            autoFocus
            rows={6}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setImporting(false)}
            placeholder={'One stock per line: Type, Brokerage, Symbol, Strategy, Note\nFunds, Moomoo, ES3.SI, Buy 100 Shares@$3, Monthly\nGrowth stocks, Ibkr, AAPL, Buy 10@$200'}
            aria-label="Plan rows to import"
          />
          <div className="plan-import-actions">
            <span className="muted">Commas or tabs (paste straight from a spreadsheet). Use Yahoo Finance symbols.</span>
            <button type="button" onClick={() => setImporting(false)}>Cancel</button>
            <button className="primary" onClick={importRows} disabled={busy || !paste.trim()}>{busy ? 'Importing…' : 'Import'}</button>
          </div>
        </div>
      )}

      <div className="table-wrap txn-wrap">
        <table className="txn plan-table even-cols">
          <thead>
            <tr>
              <th>Stock</th>
              <th>Brokerage</th>
              <th>Buy / Sell</th>
              <th>Currency</th>
              <th className="num">Buy price</th>
              <th className="num">Qty</th>
              <th className="num">Cost ({BASE})</th>
              <th className="num">Price now</th>
              <th>Bought</th>
              <th>Note</th>
              <th className="action" />
            </tr>
          </thead>
          {types.map((type) => {
            const group = rows.filter(({ p }) => (p.type || 'Other') === type);
            const groupCost = group.reduce((t, { s }) => t + (s.sell ? 0 : s.costBase ?? 0), 0);
            return (
              <tbody key={type}>
                <tr className="group-row">
                  <td colSpan={COLUMNS}>
                    <span>{type}</span>
                    <span className="muted">{fmt(groupCost)}</span>
                  </td>
                </tr>
                {group.map(({ p, s }) => (
                  <SwipeRow key={p.id} className={`fold ${fold.isOpen(p.id) ? 'open' : ''} ${!s.sell && s.left === 0 && p.qty ? 'done' : ''}`} onDelete={() => remove(p)} deleteLabel="Remove">
                    <td>
                      <RowToggle open={fold.isOpen(p.id)} onClick={() => fold.toggle(p.id)} label={p.symbol} />
                      <span className="holding-name">
                        <b>{p.symbol}</b>
                        <span className="muted">{p.unknown ? 'Symbol not found' : p.name}</span>
                        <span className="plan-brief">
                          <b className={s.sell ? 'bad' : 'good'}>{s.sell ? 'Sell' : 'Buy'}</b>
                          {p.qty ? ` ${+p.qty}` : ''}
                          {p.target ? ` at ${s.currency ? priceIn(+p.target, s.currency) : p.target}` : ''}
                        </span>
                      </span>
                    </td>
                    <td data-label="Brokerage">
                      <BrokerSelect value={p.brokerage} onChange={(brokerage) => edit(p.id, { brokerage })} aria-label={`Brokerage for ${p.symbol}`} />
                    </td>
                    <td data-label="Buy / Sell"><SideToggle side={p.side} onChange={(side) => edit(p.id, { side })} /></td>
                    <td data-label="Currency">{s.currency || <span className="muted">—</span>}</td>
                    <td className="num" data-label={s.sell ? 'Sell price' : 'Buy price'}>
                      <input className="cell-input num-input" type="number" min="0" step="any" value={p.target} placeholder="—" onChange={(e) => edit(p.id, { target: e.target.value })} aria-label={`Target price for ${p.symbol}`} />
                    </td>
                    <td className="num" data-label="Qty">
                      <input className="cell-input num-input" type="number" min="0" step="any" value={p.qty} placeholder="—" onChange={(e) => edit(p.id, { qty: e.target.value })} aria-label={`Quantity of ${p.symbol}`} />
                    </td>
                    <td className="num" data-label={`Cost (${BASE})`}>{s.cost && s.costBase != null ? fmt(s.costBase) : <span className="muted">—</span>}</td>
                    <td className="num" data-label="Price now">
                      {s.price == null ? (
                        <span className="muted">—</span>
                      ) : (
                        <>
                          {priceIn(s.price, s.currency)}
                          {s.gap != null &&
                            (s.atTarget ? (
                              <span className="sub target-hit">✓ {s.gap === 0 ? 'At target' : `${pct(s.gap)} ${s.gap < 0 ? 'below' : 'above'} target`}</span>
                            ) : (
                              <span className="sub muted">{pct(s.gap)} {s.gap < 0 ? 'below' : 'above'} target</span>
                            ))}
                        </>
                      )}
                    </td>
                    <td data-label={s.sell ? 'Held' : 'Bought'}>
                      {s.sell ? (
                        <span className="muted">{s.owned ? `Own ${+s.owned.toFixed(4)}` : 'None held'}</span>
                      ) : p.qty ? (
                        <span className="owned">
                          <span className="owned-track"><span className="owned-fill" style={{ width: `${s.ownedPct * 100}%` }} /></span>
                          <span className={s.left === 0 ? 'good' : 'muted'}>
                            {s.left === 0 ? '✓ ' : ''}
                            {+s.owned.toFixed(4)} / {+p.qty}
                          </span>
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td data-label="Note">
                      <input className="cell-input note-input" value={p.note || ''} placeholder="Add a note" onChange={(e) => edit(p.id, { note: e.target.value })} aria-label={`Note for ${p.symbol}`} />
                    </td>
                    <td className="action">
                      <span className="plan-actions">
                        {s.sell ? (
                          <button
                            className="row-button"
                            disabled={!s.owned}
                            title={s.owned ? 'Record this sale from your holdings' : "You don't hold any to sell"}
                            onClick={() => onSold({ symbol: p.symbol, qty: p.qty, price: s.price ?? p.target ?? '', brokerage: p.brokerage || '' })}
                          >
                            Sold
                          </button>
                        ) : (
                          s.left > 0 && (
                            <button className="row-button" title="Add this buy to your holdings" onClick={() => onBought({ symbol: p.symbol, qty: s.left, buyPrice: s.price ?? p.target ?? '', brokerage: p.brokerage || '' })}>
                              Bought
                            </button>
                          )
                        )}
                        <button className="icon" onClick={() => remove(p)} aria-label={`Remove ${p.symbol} from plan`} title="Remove">×<span className="phone-only">Remove</span></button>
                      </span>
                    </td>
                  </SwipeRow>
                ))}
                <AddStockRow type={type} onAdd={addStock} />
              </tbody>
            );
          })}
          <tbody>
            <AddStockRow type={null} onAdd={addStock} label={plan.length ? '+ Add group' : '+ Add stock'} />
          </tbody>
        </table>
      </div>
      <datalist id="plan-types">{[...new Set(plan.map((p) => p.type).filter(Boolean))].map((t) => <option key={t} value={t} />)}</datalist>
    </section>
  );
}
