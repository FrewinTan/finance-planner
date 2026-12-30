import { useEffect, useMemo, useState } from 'react';
import { holdingStats, portfolioTotals, lifetimeTotals, buyHolding, sellHolding, undoSale, BASE } from '../lib/portfolio.js';
import usePrices from '../lib/usePrices.js';
import Tile from './Tile.jsx';
import Donut from './Donut.jsx';
import InvestmentPlan from './InvestmentPlan.jsx';
import BrokerSelect from './BrokerSelect.jsx';
import HoldingsTable from './HoldingsTable.jsx';
import PortfolioValue from './PortfolioValue.jsx';
import RiskScore from './RiskScore.jsx';
import AllocationPerformance from './AllocationPerformance.jsx';
import Accounts from './Accounts.jsx';
import IncomeTrend from './IncomeTrend.jsx';
import DashboardGrid from './DashboardGrid.jsx';
import { ChartIcon, CoinsIcon, TrendIcon, WalletIcon, ClockIcon, RefreshIcon, PlusIcon } from './Icons.jsx';

const formatters = new Map();
const inCurrency = (n, currency) => {
  if (!formatters.has(currency)) {
    try {
      formatters.set(currency, new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 4 }));
    } catch {
      formatters.set(currency, { format: (x) => `${currency} ${x.toFixed(2)}` });
    }
  }
  return formatters.get(currency).format(n);
};
const percent = (p) => `${p >= 0 ? '+' : '−'}${Math.abs(p * 100).toFixed(2)}%`;
const signed = (n, fmt) => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}`;
const tone = (n) => (n == null || n === 0 ? '' : n > 0 ? 'good' : 'bad');
const ago = (t) => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

// Your investments: you enter what you hold and what you paid; current prices
// come from Yahoo Finance (only the ticker symbols are sent).
export default function Investments({ state, update, fmt, month, goTo }) {
  const holdings = state.holdings || [];
  const plan = state.plan || [];
  const sales = state.sales || [];
  const quotes = state.quotes || {};
  const { loading, problems, load, refresh } = usePrices([...holdings, ...plan], quotes, update);
  const [checking, setChecking] = useState(false); // a holding being added
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ symbol: '', qty: '', buyPrice: '', brokerage: '' });
  const [addError, setAddError] = useState('');
  const [selling, setSelling] = useState(null); // { id, qty, price, date, error }
  const [, tick] = useState(0);

  // For the plan: fetch these symbols and return what was found, by symbol.
  const loadQuotes = async (wanted) => (await load(wanted)).found;

  // Keeps "updated … ago" current.
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const cancel = () => {
    setAdding(false);
    setDraft({ symbol: '', qty: '', buyPrice: '', brokerage: '' });
    setAddError('');
  };
  // "Bought" on a planned buy opens the form filled in, to check and add.
  const startAdd = (prefill) => {
    setSelling(null);
    setDraft({ symbol: prefill.symbol, qty: String(prefill.qty), buyPrice: String(prefill.buyPrice), brokerage: prefill.brokerage });
    setAddError('');
    setAdding(true);
    setTimeout(() => document.querySelector('.holding-add')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
  };
  const add = async (e) => {
    e.preventDefault();
    const symbol = draft.symbol.trim().toUpperCase();
    const qty = Number(draft.qty);
    const buyPrice = Number(draft.buyPrice);
    if (!symbol) return setAddError('Enter a ticker symbol.');
    if (!(qty > 0)) return setAddError('Enter how many units you hold.');
    if (!(buyPrice >= 0) || draft.buyPrice === '') return setAddError('Enter the price you paid per unit.');
    setChecking(true);
    setAddError('');
    const { found, failed } = await load([symbol]);
    setChecking(false);
    const q = found[symbol];
    if (!q) return setAddError(failed[0]);
    update((s) => ({
      holdings: buyHolding(s.holdings, { id: `holding|${Date.now()}`, symbol, name: q.name, currency: q.currency, qty, buyPrice, brokerage: draft.brokerage.trim() }),
    }));
    cancel();
  };

  const edit = (id, patch) => update((s) => ({ holdings: s.holdings.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
  const remove = (h) => {
    if (!window.confirm(`Remove ${h.symbol} without recording a sale? If you sold it, use Sell instead. Earlier sales are kept.`)) return;
    // One with sales stays at zero, hidden, so those can still be undone.
    const hasSales = sales.some((x) => x.symbol === h.symbol);
    update((s) => ({ holdings: hasSales ? s.holdings.map((x) => (x.id === h.id ? { ...x, qty: 0 } : x)) : s.holdings.filter((x) => x.id !== h.id) }));
  };

  // Sell opens a form filled in with everything you hold at today's price.
  const startSell = (h) => {
    cancel();
    setSelling({ id: h.id, qty: String(h.qty), price: String(quotes[h.symbol]?.price ?? ''), date: today(), error: '' });
    setTimeout(() => document.querySelector('.holding-sell')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0);
  };
  // Sold, from a sell in the plan: the sale form for that holding (the one at
  // the plan's brokerage if there are several), filled in from the plan.
  const startSellFromPlan = ({ symbol, qty, price, brokerage }) => {
    const held = holdings.filter((h) => h.symbol === symbol && Number(h.qty) > 0);
    const h = held.find((x) => brokerage && x.brokerage === brokerage) || held[0];
    if (!h) return;
    startSell(h);
    setSelling((x) => ({
      ...x,
      qty: String(Math.min(Number(qty) || Number(h.qty), Number(h.qty))),
      ...(price !== '' && price != null && { price: String(price) }),
    }));
  };
  const sellingHolding = selling && holdings.find((h) => h.id === selling.id);
  const setSell = (key) => (e) => setSelling({ ...selling, [key]: e.target.value, error: '' });
  const sell = (e) => {
    e.preventDefault();
    const fail = (error) => setSelling({ ...selling, error });
    const qty = Number(selling.qty);
    const price = Number(selling.price);
    if (!(qty > 0)) return fail('Enter how many you sold.');
    if (qty > Number(sellingHolding.qty)) return fail(`You only hold ${sellingHolding.qty}.`);
    if (selling.price === '' || !(price >= 0)) return fail('Enter the price you sold at.');
    if (!selling.date || selling.date > today()) return fail('Enter the date you sold, today or earlier.');
    update((s) => sellHolding(s, selling.id, { qty, price, date: selling.date }));
    setSelling(null);
  };
  const undo = (sale) =>
    window.confirm(`Undo this sale and put ${sale.qty} ${sale.symbol} back in your holdings?`) && update((s) => undoSale(s, sale.id));

  // A sold-out holding is kept, hidden, at a saved zero (not one being typed).
  const rows = useMemo(() => holdings.filter((h) => h.qty !== 0).map((h, i) => ({ h, s: holdingStats(h, quotes), slot: (i % 11) + 1 })), [holdings, quotes]);
  const totals = portfolioTotals(holdings, quotes);
  const life = lifetimeTotals(holdings, sales, quotes);
  const updated = Math.max(0, ...holdings.map((h) => quotes[h.symbol]?.fetchedAt ?? 0));
  const priced = rows.filter((r) => r.s.valueBase != null);
  const gains = [...priced].sort((a, b) => (b.s.gainPct ?? 0) - (a.s.gainPct ?? 0));
  const maxPct = Math.max(0.0001, ...gains.map((r) => Math.abs(r.s.gainPct ?? 0)));

  // Every card on this tab: like the dashboard, you can hide, re-add, resize
  // and reorder them (saved in settings.investmentsLayout).
  const widgets = [
    {
      id: 'lifetime-value',
      section: 'overview',
      title: 'Lifetime portfolio value',
      size: 'tile',
      render: () => (
        <Tile label="Lifetime portfolio value" icon={<WalletIcon />} value={fmt(life.value)} note={life.received ? `What you hold + ${fmt(life.received)} from sales` : 'What you hold + what you sell'} />
      ),
    },
    {
      id: 'value-tile',
      section: 'overview',
      title: 'Portfolio value',
      size: 'tile',
      hidden: true, // the Portfolio value chart shows the same figure
      render: () => (
        <Tile label="Portfolio value" icon={<ChartIcon />} value={fmt(totals.value)} note={updated ? `Prices updated ${ago(updated)}` : 'Add a holding to start'} />
      ),
    },
    {
      id: 'invested',
      section: 'overview',
      title: 'Invested',
      size: 'tile',
      render: () => (
        <Tile label="Invested" icon={<CoinsIcon />} value={fmt(totals.cost)} note={`${totals.held} ${totals.held === 1 ? 'holding' : 'holdings'}`} />
      ),
    },
    {
      id: 'lifetime-gain',
      section: 'overview',
      title: 'Lifetime gain',
      size: 'tile',
      render: () => (
        <Tile
                  label="Lifetime gain"
                  icon={<TrendIcon />}
                  value={signed(life.gain, fmt)}
                  tone={tone(life.gain)}
                  note={sales.length ? `${signed(totals.gain, fmt)} unrealised, ${signed(life.realised, fmt)} realised` : totals.cost ? `${percent(life.gainPct)} on what you paid` : '—'}
                />
      ),
    },
    {
      id: 'today',
      section: 'overview',
      title: 'Today',
      size: 'tile',
      render: () => (
        <Tile
                  label="Today"
                  icon={<ClockIcon />}
                  value={signed(totals.day, fmt)}
                  tone={tone(totals.day)}
                  note={totals.value ? `${percent(totals.dayPct)} since the last close` : '—'}
                />
      ),
    },
    {
      id: 'portfolio-value',
      section: 'overview',
      title: 'Portfolio value',
      size: 'two-thirds',
      render: () => <PortfolioValue state={state} update={update} fmt={fmt} />,
    },
    {
      id: 'risk-score',
      section: 'overview',
      title: 'Risk score',
      size: 'third',
      render: () => <RiskScore state={state} />,
    },
    {
      id: 'holdings',
      section: 'holdings',
      title: 'Holdings',
      size: 'full',
      render: () => (
        <section className="card">
          <div className="card-head holdings-head">
            <div>
              <h3>Holdings</h3>
              <p className="muted">Prices from Yahoo Finance, converted to {BASE} at today's rate.</p>
            </div>
            <div className="txn-actions">
              <button className="with-icon" onClick={refresh} disabled={loading || !(holdings.length || plan.length)}>
                <RefreshIcon className={loading ? 'spin' : ''} />
                {loading ? 'Updating…' : 'Refresh prices'}
              </button>
              {!adding && (
                <button className="primary with-icon" onClick={() => { setSelling(null); setAdding(true); }}>
                  <PlusIcon /> Add holding
                </button>
              )}
            </div>
          </div>

          {problems.length > 0 && <p className="saved-note warn">⚠ Couldn't update: {problems.join(' · ')}</p>}

          {adding && (
            <form className="goal-add holding-add" onSubmit={add} onKeyDown={(e) => e.key === 'Escape' && cancel()}>
              <input
                autoFocus
                placeholder="Symbol, e.g. ES3.SI"
                value={draft.symbol}
                onChange={(e) => setDraft({ ...draft, symbol: e.target.value })}
                aria-label="Ticker symbol"
              />
              <input type="number" min="0" step="any" placeholder="Quantity" value={draft.qty} onChange={(e) => setDraft({ ...draft, qty: e.target.value })} aria-label="Quantity" />
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Buy price per unit"
                value={draft.buyPrice}
                onChange={(e) => setDraft({ ...draft, buyPrice: e.target.value })}
                aria-label="Buy price per unit"
              />
              <BrokerSelect value={draft.brokerage} onChange={(brokerage) => setDraft({ ...draft, brokerage })} placeholder="Brokerage (optional)" className="" aria-label="Brokerage" />
              <button className="primary" type="submit" disabled={checking}>{checking ? 'Checking…' : 'Add'}</button>
              <button type="button" onClick={cancel}>Cancel</button>
              {addError ? (
                <span className="bad goal-error">{addError}</span>
              ) : (
                <span className="muted goal-error">
                  Use Yahoo Finance symbols: ES3.SI (listed on SGX), AAPL, VOO, BTC-USD. Enter the buy price in the stock's own currency.
                </span>
              )}
            </form>
          )}

          {sellingHolding && (
            <form className="goal-add holding-add holding-sell" onSubmit={sell} onKeyDown={(e) => e.key === 'Escape' && setSelling(null)}>
              <b className="sell-title">Sell {sellingHolding.symbol}</b>
              <label>
                Qty (of {sellingHolding.qty})
                <input autoFocus type="number" min="0" step="any" value={selling.qty} onChange={setSell('qty')} />
              </label>
              <label>
                Sell price ({sellingHolding.currency || BASE})
                <input type="number" min="0" step="any" value={selling.price} onChange={setSell('price')} />
              </label>
              <label>
                Date
                <input type="date" max={today()} value={selling.date} onChange={setSell('date')} />
              </label>
              <button className="primary" type="submit">Record sale</button>
              <button type="button" onClick={() => setSelling(null)}>Cancel</button>
              {selling.error ? (
                <span className="bad goal-error">{selling.error}</span>
              ) : (
                <span className="muted goal-error">What you made is kept as realised P&L. If you sell it all, the stock leaves your holdings.</span>
              )}
            </form>
          )}

          {rows.length === 0 && !adding && (
            <p className="empty">{sales.length ? 'Nothing held right now.' : 'No holdings yet. Add one with its quantity and the price you paid.'}</p>
          )}
          <HoldingsTable rows={rows} sales={sales} quotes={quotes} onEdit={edit} onSell={startSell} onRemove={remove} onUndo={undo} format={{ fmt, inCurrency, signed, percent, tone }} />
        </section>
      ),
    },
    {
      id: 'plan',
      section: 'holdings',
      title: 'Investment plan',
      size: 'full',
      render: () => <InvestmentPlan state={state} update={update} fmt={fmt} onBought={startAdd} onSold={startSellFromPlan} loadQuotes={loadQuotes} />,
    },
    {
      id: 'allocation-donut',
      section: 'breakdown',
      title: 'Allocation',
      size: 'half',
      render: () => (
        <section className="card">
          <h3>Allocation</h3>
          {priced.length ? (
            <Donut segments={priced.map(({ h, s, slot }) => ({ name: h.symbol, amount: s.valueBase, slot }))} fmt={fmt} label="Portfolio allocation" />
          ) : (
            <p className="empty">Add a holding to see how your money is split.</p>
          )}
        </section>
      ),
    },
    {
      id: 'pnl',
      section: 'breakdown',
      title: 'Unrealised P&L by holding',
      size: 'half',
      render: () => (
        <section className="card">
          <h3>Unrealised P&L by holding</h3>
          {!priced.length && <p className="empty">Add a holding to see what it's made.</p>}
          <ul className="bars">
            {gains.map(({ h, s }) => (
              <li key={h.id}>
                <div className="bar-head">
                  <span>{h.symbol}</span>
                  <span className={tone(s.gainBase)}>
                    {signed(s.gainBase, fmt)} · {percent(s.gainPct ?? 0)}
                  </span>
                </div>
                <div className="track">
                  <div className={`fill ${(s.gainPct ?? 0) < 0 ? 'over' : ''}`} style={{ width: `${(Math.abs(s.gainPct ?? 0) / maxPct) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ),
    },
    {
      id: 'allocation',
      section: 'breakdown',
      title: 'Allocation performance',
      size: 'half',
      render: () => <AllocationPerformance state={state} update={update} fmt={fmt} />,
    },
    {
      id: 'accounts',
      section: 'breakdown',
      title: 'Accounts',
      size: 'half',
      render: () => <Accounts state={state} update={update} fmt={fmt} goTo={goTo} />,
    },
    {
      id: 'income-trend',
      section: 'breakdown',
      title: 'Income over time',
      size: 'full',
      render: () => <IncomeTrend state={state} update={update} fmt={fmt} month={month} />,
    },
  ];
  const sections = [
    { id: 'overview', title: 'Overview' },
    { id: 'holdings', title: 'Holdings and plan' },
    { id: 'breakdown', title: 'Breakdown' },
  ];

  return <DashboardGrid widgets={widgets} sections={sections} state={state} update={update} layoutKey="investmentsLayout" where="Investments tab" />;
}
