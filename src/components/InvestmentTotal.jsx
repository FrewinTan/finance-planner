import { portfolioTotals, lifetimeTotals } from '../lib/portfolio.js';

const signed = (n, fmt) => `${n < 0 ? '−' : '+'}${fmt(Math.abs(n))}`;
const percent = (p) => `${p < 0 ? '−' : '+'}${Math.abs(p * 100).toFixed(2)}%`;
const tone = (n) => (n > 0 ? 'good' : n < 0 ? 'bad' : '');

// Dashboard card: what all your holdings are worth now, in SGD. Its figure is
// the largest in the Savings and investments section, which it leads.
export default function InvestmentTotal({ state, loading, fmt, goTo }) {
  const { holdings, quotes, sales = [] } = state;
  const life = lifetimeTotals(holdings, sales, quotes);
  const t = portfolioTotals(holdings, quotes);
  const missing = t.held - t.priced;

  return (
    <section className="card invest-total">
      <div className="invest-head">
        <span className="label">Investment total</span>
        <button onClick={() => goTo('Investments')}>{t.held || sales.length ? 'View holdings' : 'Add a holding'}</button>
      </div>
      <div className="invest-body">
      <div className="invest-main">
        <span className="value">{t.priced || !t.held ? fmt(t.value) : '—'}</span>
        <span className="note">
          {!t.held
            ? 'No holdings yet'
            : loading
              ? 'Updating prices…'
              : missing
                ? `${missing} of ${t.held} holdings without a price, not included`
                : `${t.held} ${t.held === 1 ? 'holding' : 'holdings'}`}
        </span>
      </div>
      {(t.priced > 0 || sales.length > 0) && (
        <dl>
          <div><dt>Invested</dt><dd>{fmt(t.cost)}</dd></div>
          <div><dt>Lifetime gain</dt><dd className={tone(life.gain)}>{signed(life.gain, fmt)} <small>{percent(life.gainPct)}</small></dd></div>
          <div><dt>Today</dt><dd className={tone(t.day)}>{signed(t.day, fmt)} <small>{percent(t.dayPct)}</small></dd></div>
        </dl>
      )}
      </div>
    </section>
  );
}
