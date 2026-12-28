// Investment holdings: you enter the quantity and buy price; current prices
// and exchange rates come from Yahoo Finance quotes (see fetchQuote).

export const BASE = 'SGD';

// The brokerages you can pick. Another name (from an import) is kept as typed.
export const BROKERAGES = [
  'DBS Vickers',
  'Endowus',
  'FSMOne',
  'IBKR',
  'Longbridge',
  'Moomoo',
  'OCBC Securities',
  'POEMS',
  'Saxo',
  'Syfe',
  'Tiger Brokers',
  'UOB Kay Hian',
  'Webull',
];
export const normaliseBroker = (name) => {
  const s = String(name || '').trim();
  return BROKERAGES.find((b) => b.toLowerCase() === s.toLowerCase()) || s;
};

// Yahoo quotes some London prices in pence ("GBp").
export const normalise = (amount, currency) =>
  currency === 'GBp' ? [amount / 100, 'GBP'] : [amount, currency];

// The Yahoo symbol for converting a currency into the base currency.
export const fxSymbol = (currency) => `${normalise(0, currency)[1]}${BASE}=X`;

// The exchange rate into SGD, or null when it hasn't been fetched yet.
export function rateToBase(currency, quotes) {
  const [, cur] = normalise(0, currency);
  if (!cur || cur === BASE) return 1;
  return quotes[fxSymbol(cur)]?.price ?? null;
}

// Figures for one holding. Amounts in its own currency, plus SGD versions
// (converted at today's rate) for totals. price is null until it's fetched.
export function holdingStats(h, quotes) {
  const q = quotes[h.symbol];
  const qty = Number(h.qty) || 0;
  const buy = Number(h.buyPrice) || 0;
  const currency = h.currency || q?.currency || BASE;
  const [price] = q ? normalise(q.price, q.currency) : [null];
  const [prev] =
    q?.previousClose != null ? normalise(q.previousClose, q.currency) : [null];
  const [buyPrice] = normalise(buy, currency);
  const rate = rateToBase(currency, quotes);
  const cost = qty * buyPrice;
  const value = price == null ? null : qty * price;
  const gain = value == null ? null : value - cost;
  const day = price == null || prev == null ? null : qty * (price - prev);
  const toBase = (n) => (n == null || rate == null ? null : n * rate);
  return {
    price,
    currency: normalise(0, currency)[1],
    cost,
    value,
    gain,
    gainPct: gain == null || !cost ? null : gain / cost,
    dayPct: price == null || !prev ? null : (price - prev) / prev,
    costBase: toBase(cost),
    valueBase: toBase(value),
    gainBase: toBase(gain),
    dayBase: toBase(day),
  };
}

// Portfolio totals in SGD over the holdings whose price and rate are known.
// held: how many you still have shares of; priced: how many of those are counted.
export function portfolioTotals(holdings, quotes) {
  const t = { value: 0, cost: 0, gain: 0, day: 0, priced: 0, held: 0 };
  for (const h of holdings) {
    if (!Number(h.qty)) continue; // sold out
    t.held++;
    const s = holdingStats(h, quotes);
    if (s.valueBase == null) continue;
    t.priced++;
    t.value += s.valueBase;
    t.cost += s.costBase;
    t.gain += s.gainBase;
    t.day += s.dayBase ?? 0;
  }
  t.gainPct = t.cost ? t.gain / t.cost : 0;
  t.dayPct = t.value - t.day ? t.day / (t.value - t.day) : 0;
  return t;
}

// ---- Sales ----

const roundQty = (n) => Math.round(n * 1e8) / 1e8;

// There's one holding per stock. Buying more adds to it, at the average price
// paid; bought at another brokerage, it names both.
export function buyHolding(holdings, bought) {
  const row = holdings.find((h) => h.symbol === bought.symbol);
  if (!row) return [...holdings, bought];
  const had = Number(row.qty) || 0;
  const more = Number(bought.qty) || 0;
  if (!more) return holdings;
  const total = roundQty(had + more);
  const average = (had * (Number(row.buyPrice) || 0) + more * (Number(bought.buyPrice) || 0)) / total;
  const names = [...(had ? (row.brokerage || '').split(', ') : []), bought.brokerage].filter(Boolean);
  const merged = { ...row, qty: total, buyPrice: Math.round(average * 1e6) / 1e6, brokerage: [...new Set(names)].join(', ') };
  return holdings.map((h) => (h === row ? merged : h));
}

// Brings data saved by earlier versions to one holding per stock: adds up
// repeated ones, and gives sales of a deleted holding a hidden, sold-out one.
export function mergeHoldings(holdings, sales = []) {
  const merged = holdings.reduce(buyHolding, []);
  for (const { holdingId, symbol, name, currency, brokerage, buyPrice } of sales)
    if (!merged.some((h) => h.symbol === symbol)) merged.push({ id: holdingId, symbol, name, currency, brokerage, qty: 0, buyPrice });
  return merged;
}

// A sale takes shares off a holding. One that's sold out is kept at zero, hidden,
// so the sale can be undone. The exchange rate is kept with the sale,
// so what it made doesn't move afterwards. Returns the changed parts of the state.
export function sellHolding(state, id, { qty, price, date }) {
  const h = state.holdings.find((x) => x.id === id);
  if (!h || !(qty > 0) || qty > Number(h.qty)) return {};
  const sale = {
    id: `sale|${Date.now()}`,
    holdingId: h.id,
    symbol: h.symbol,
    name: h.name,
    currency: h.currency,
    brokerage: h.brokerage || '',
    qty,
    buyPrice: Number(h.buyPrice) || 0,
    sellPrice: price,
    date,
    rate: rateToBase(h.currency || BASE, state.quotes || {}),
  };
  return {
    sales: [...(state.sales || []), sale],
    holdings: state.holdings.map((x) => (x === h ? { ...x, qty: roundQty(Number(h.qty) - qty) } : x)),
  };
}

// Puts a sale's shares back at the price they were bought for.
export function undoSale(state, id) {
  const sale = (state.sales || []).find((x) => x.id === id);
  const row = sale && state.holdings.find((h) => h.symbol === sale.symbol);
  if (!row) return {};
  const [back] = buyHolding([row], { ...sale, id: row.id });
  return {
    sales: state.sales.filter((x) => x !== sale),
    holdings: state.holdings.map((h) => (h === row ? back : h)),
  };
}

export function saleStats(sale, quotes) {
  const [buyPrice, currency] = normalise(sale.buyPrice, sale.currency || BASE);
  const [sellPrice] = normalise(sale.sellPrice, sale.currency || BASE);
  const rate = sale.rate ?? rateToBase(currency, quotes);
  const gain = sale.qty * (sellPrice - buyPrice);
  return {
    currency,
    buyPrice,
    sellPrice,
    valueBase: rate == null ? null : sale.qty * sellPrice * rate,
    gainBase: rate == null ? null : gain * rate,
    gainPct: buyPrice ? (sellPrice - buyPrice) / buyPrice : null,
  };
}

// What these sales brought in, cost and made, in SGD.
export function salesTotals(sales = [], quotes = {}) {
  const t = { received: 0, cost: 0, gain: 0 };
  for (const sale of sales) {
    const { valueBase, gainBase } = saleStats(sale, quotes);
    if (valueBase == null) continue;
    t.received += valueBase;
    t.gain += gainBase;
    t.cost += valueBase - gainBase;
  }
  return t;
}

// Everything your investing has come to: what you hold now plus what you've sold.
export function lifetimeTotals(holdings, sales, quotes) {
  const now = portfolioTotals(holdings, quotes);
  const sold = salesTotals(sales, quotes);
  const cost = now.cost + sold.cost;
  const gain = now.gain + sold.gain;
  return { value: now.value + sold.received, received: sold.received, realised: sold.gain, gain, gainPct: cost ? gain / cost : 0 };
}

// One quote from Yahoo Finance, through the app's own server (/api/quote).
export async function fetchQuote(symbol) {
  let res;
  try {
    res = await fetch(
      `/api/quote?symbol=${encodeURIComponent(symbol)}`
    );
  } catch {
    throw new Error("Couldn't reach the price service");
  }
  if (res.status === 404) throw new Error(`No price found for ${symbol}`);
  if (!res.ok)
    throw new Error(
      res.status === 429
        ? 'Yahoo Finance is limiting requests. Try again later.'
        : `Price service error (${res.status})`
    );
  let meta;
  try {
    meta = (await res.json()).chart?.result?.[0]?.meta;
  } catch {
    throw new Error('Price service unavailable');
  }
  if (!meta || meta.regularMarketPrice == null)
    throw new Error(`No price found for ${symbol}`);
  return {
    symbol: meta.symbol,
    price: meta.regularMarketPrice,
    previousClose: meta.chartPreviousClose ?? meta.previousClose ?? null,
    currency: meta.currency,
    name: meta.longName || meta.shortName || meta.symbol,
    time: meta.regularMarketTime ? meta.regularMarketTime * 1000 : null,
    fetchedAt: Date.now(),
  };
}

// ---- Investment plan: what you mean to buy, how many, and at what price ----

// "Buy 100 Shares@$2.50", "Buy 15@$9", "20 @ 80" → { qty, target }.
export function parseStrategy(text) {
  const m = String(text || '').match(
    /(\d[\d,]*(?:\.\d+)?)\s*(?:shares?|units?)?\s*@\s*(?:US)?\$?\s*(\d[\d,]*(?:\.\d+)?)/i
  );
  if (!m) return { qty: '', target: '' };
  const n = (s) => Number(s.replace(/,/g, ''));
  return { qty: n(m[1]), target: n(m[2]) };
}

// Pasted rows (tab- or comma-separated): Type, Brokerage, Symbol, Strategy, Note.
// The strategy can be "Buy 100 Shares@$2.50" or two columns: quantity, price.
export function parsePlan(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = line
      .split(line.includes('\t') ? '\t' : ',')
      .map((c) => c.trim());
    if (/^type$/i.test(cells[0]) && /symbol/i.test(cells[2] || '')) continue; // a header row
    const [type = '', brokerage = '', symbol = '', ...rest] = cells;
    if (!symbol) continue;
    let qty = '';
    let target = '';
    let note = '';
    if (rest.length >= 2 && /^\d/.test(rest[0]) && /^\$?\d/.test(rest[1])) {
      qty = Number(rest[0].replace(/,/g, ''));
      target = Number(rest[1].replace(/[$,]/g, ''));
      note = rest.slice(2).join(', ');
    } else {
      ({ qty, target } = parseStrategy(rest[0]));
      note = rest.slice(1).join(', ');
    }
    rows.push({
      type,
      brokerage: normaliseBroker(brokerage),
      symbol: symbol.toUpperCase(),
      qty,
      target,
      note,
    });
  }
  return rows;
}

// Figures for one planned trade: the live price against your target, what it
// would cost (or raise), and how much you already hold. side is 'buy' (the
// default) or 'sell': a buy is on target at or below its price, a sell at or above.
export function planStats(p, quotes, holdings = []) {
  const q = quotes[p.symbol];
  const [price] = q ? normalise(q.price, q.currency) : [null];
  const qty = Number(p.qty) || 0;
  const target = Number(p.target) || 0;
  const currency = normalise(0, p.currency || q?.currency || BASE)[1];
  const rate = rateToBase(currency, quotes);
  const owned = holdings
    .filter((h) => h.symbol === p.symbol)
    .reduce((s, h) => s + (Number(h.qty) || 0), 0);
  const cost = qty * target;
  const sell = p.side === 'sell';
  return {
    sell,
    price,
    currency,
    cost,
    costBase: rate == null ? null : cost * rate,
    gap: price == null || !target ? null : (price - target) / target, // +0.05 = 5% above target
    atTarget:
      price != null && target > 0 && (sell ? price >= target : price <= target),
    owned,
    ownedPct: sell || !qty ? 0 : Math.min(1, owned / qty),
    left: sell ? 0 : Math.max(0, qty - owned),
  };
}
