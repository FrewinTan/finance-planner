import { Fragment, useState } from 'react';
import { BASE, salesTotals } from '../lib/portfolio.js';
import BrokerSelect from './BrokerSelect.jsx';
import RowToggle, { useFold } from './RowToggle.jsx';
import SwipeRow from './SwipeRow.jsx';
import SalesList from './SalesList.jsx';

// What you hold, one row per stock. Sales of stocks you've sold out of are
// summed up under the table.
export default function HoldingsTable({ rows, sales, quotes, onEdit, onSell, onRemove, onUndo, format }) {
  const { fmt, inCurrency, signed, percent, tone } = format;
  const [open, setOpen] = useState(() => new Set()); // symbols, and 'sold-out'
  const fold = useFold();
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const soldOut = sales.filter((x) => !rows.some((r) => r.h.symbol === x.symbol));
  const soldOutStocks = new Set(soldOut.map((x) => x.symbol)).size;
  const soldOutGain = salesTotals(soldOut, quotes).gain;
  const list = (which, showSymbol) => <SalesList sales={which} quotes={quotes} onUndo={onUndo} format={format} showSymbol={showSymbol} />;

  return (
    <>
      {rows.length > 0 && (
        <div className="table-wrap txn-wrap">
          <table className="txn holdings-table even-cols">
            <thead>
              <tr>
                <th>Holding</th>
                <th>Brokerage</th>
                <th>Currency</th>
                <th className="num">Buy price</th>
                <th className="num">Qty</th>
                <th className="num">Price now</th>
                <th className="num">Value ({BASE})</th>
                <th className="num">Unrealised P&L ({BASE})</th>
                <th className="num">Realised P&L ({BASE})</th>
                <th className="action" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ h, s, slot }) => {
                const sold = sales.filter((x) => x.symbol === h.symbol);
                const gain = salesTotals(sold, quotes).gain;
                const salesOpen = open.has(h.symbol);
                const number = (key, label) => (
                  <input className="cell-input num-input" type="number" min="0" step="any" value={h[key]} onChange={(e) => onEdit(h.id, { [key]: e.target.value })} aria-label={`${label} of ${h.symbol}`} />
                );
                return (
                  <Fragment key={h.id}>
                    <SwipeRow className={`fold ${fold.isOpen(h.id) ? 'open' : ''}`} onDelete={() => onRemove(h)} deleteLabel="Remove">
                      <td>
                        <RowToggle open={fold.isOpen(h.id)} onClick={() => fold.toggle(h.id)} label={h.symbol} />
                        <span className="desc-cell">
                          <span className={`avatar s${slot}`} aria-hidden="true">{h.symbol.replace(/[^A-Z0-9]/g, '').slice(0, 3)}</span>
                          <span className="holding-name">
                            <b>{h.symbol}</b>
                            <span className="muted">{h.name}</span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Brokerage">
                        <BrokerSelect value={h.brokerage} onChange={(brokerage) => onEdit(h.id, { brokerage })} aria-label={`Brokerage for ${h.symbol}`} />
                      </td>
                      <td data-label="Currency">{s.currency}</td>
                      <td className="num" data-label="Buy price">{number('buyPrice', 'Buy price')}</td>
                      <td className="num" data-label="Qty">{number('qty', 'Quantity')}</td>
                      <td className="num" data-label="Price now">
                        {s.price == null ? (
                          <span className="muted">—</span>
                        ) : (
                          <>
                            {inCurrency(s.price, s.currency)}
                            {s.dayPct != null && <span className={`sub ${tone(s.dayPct)}`}>{percent(s.dayPct)} today</span>}
                          </>
                        )}
                      </td>
                      <td className="num" data-label={`Value (${BASE})`}>
                        <b>{s.valueBase == null ? '—' : fmt(s.valueBase)}</b>
                      </td>
                      <td className="num" data-label="Unrealised P&L">
                        {s.gainBase == null ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className={tone(s.gainBase)}>
                            {signed(s.gainBase, fmt)}
                            <span className="sub">{percent(s.gainPct ?? 0)}</span>
                          </span>
                        )}
                      </td>
                      <td className="num" data-label="Realised P&L">
                        {!sold.length ? (
                          <span className="muted">—</span>
                        ) : (
                          <button className="sales-toggle" onClick={() => toggle(h.symbol)} aria-expanded={salesOpen} title="Show the sales">
                            <span className={tone(gain)}>{signed(gain, fmt)}</span>
                            <span className="sub muted">{sold.length} {sold.length === 1 ? 'sale' : 'sales'} {salesOpen ? '▴' : '▾'}</span>
                          </button>
                        )}
                      </td>
                      <td className="action">
                        <span className="plan-actions">
                          <button className="row-button" onClick={() => onSell(h)} aria-label={`Sell ${h.symbol}`} title="Record a sale">Sell</button>
                          <button className="icon" onClick={() => onRemove(h)} aria-label={`Remove ${h.symbol}`} title="Remove, for mistakes">×<span className="phone-only">Remove</span></button>
                        </span>
                      </td>
                    </SwipeRow>
                    {salesOpen && sold.length > 0 && (
                      <tr className={`sales-row ${fold.isOpen(h.id) ? 'open' : ''}`}>
                        <td colSpan={10}>{list(sold)}</td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {soldOut.length > 0 && (
        <div className="sold-out">
          <button className="sales-toggle" onClick={() => toggle('sold-out')} aria-expanded={open.has('sold-out')}>
            <span className="muted">Realised P&L from {soldOutStocks} {soldOutStocks === 1 ? 'stock' : 'stocks'} you no longer hold</span>{' '}
            <b className={tone(soldOutGain)}>{signed(soldOutGain, fmt)}</b> <span className="muted">{open.has('sold-out') ? '▴' : '▾'}</span>
          </button>
          {open.has('sold-out') && list(soldOut, true)}
        </div>
      )}
    </>
  );
}
