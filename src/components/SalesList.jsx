import { saleStats } from '../lib/portfolio.js';

const when = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

// Sales, newest first. Undo puts the shares back.
export default function SalesList({ sales, quotes, onUndo, format, showSymbol }) {
  const { fmt, inCurrency, signed, percent, tone } = format;
  return (
    <ul className="sales-list">
      {[...sales].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).map((sale) => {
        const s = saleStats(sale, quotes);
        return (
          <li key={sale.id}>
            <span className="muted">{when(sale.date)}</span>
            <span>
              {showSymbol && <b>{sale.symbol} </b>}
              Sold {sale.qty} at {inCurrency(s.sellPrice, s.currency)} <span className="muted">· bought at {inCurrency(s.buyPrice, s.currency)}</span>
            </span>
            <span className={`made ${tone(s.gainBase)}`}>
              {s.gainBase == null ? '—' : signed(s.gainBase, fmt)}
              {s.gainPct != null && ` · ${percent(s.gainPct)}`}
            </span>
            <button className="row-button" onClick={() => onUndo(sale)} aria-label={`Undo sale of ${sale.symbol}`} title="Put these shares back">Undo</button>
          </li>
        );
      })}
    </ul>
  );
}
