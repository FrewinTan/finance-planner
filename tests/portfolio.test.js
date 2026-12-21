import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdingStats, portfolioTotals, fxSymbol, rateToBase } from '../src/lib/portfolio.js';
import { followsInvestments, guessIcon } from '../src/lib/goals.js';

const quotes = {
  'ABC.SI': { price: 12, previousClose: 10, currency: 'SGD' },
  XYZ: { price: 50, previousClose: 50, currency: 'USD' },
  'USDSGD=X': { price: 1.3, currency: 'SGD' },
  LON: { price: 250, previousClose: 200, currency: 'GBp' },
};

test('an SGD holding: value, gain and day change', () => {
  const s = holdingStats({ symbol: 'ABC.SI', qty: 100, buyPrice: 8, currency: 'SGD' }, quotes);
  assert.equal(s.value, 1200);
  assert.equal(s.cost, 800);
  assert.equal(s.gain, 400);
  assert.equal(s.gainPct, 0.5);
  assert.equal(s.dayBase, 200);
  assert.equal(s.valueBase, 1200);
});

test('a USD holding converts to SGD at the current rate', () => {
  const s = holdingStats({ symbol: 'XYZ', qty: 2, buyPrice: 40, currency: 'USD' }, quotes);
  assert.equal(s.gain, 20);
  assert.ok(Math.abs(s.valueBase - 130) < 1e-9);
  assert.ok(Math.abs(s.gainBase - 26) < 1e-9);
  assert.equal(fxSymbol('USD'), 'USDSGD=X');
});

test('pence quotes are read as pounds; an unknown rate leaves SGD figures empty', () => {
  const s = holdingStats({ symbol: 'LON', qty: 10, buyPrice: 200, currency: 'GBp' }, quotes);
  assert.equal(s.price, 2.5);
  assert.equal(s.currency, 'GBP');
  assert.equal(s.gain, 5);
  assert.equal(rateToBase('GBp', quotes), null);
  assert.equal(s.valueBase, null);
});

test('portfolio totals skip holdings without a price yet', () => {
  const t = portfolioTotals(
    [
      { symbol: 'ABC.SI', qty: 100, buyPrice: 8, currency: 'SGD' },
      { symbol: 'XYZ', qty: 2, buyPrice: 40, currency: 'USD' },
      { symbol: 'NEW', qty: 1, buyPrice: 5, currency: 'SGD' },
    ],
    quotes,
  );
  assert.equal(t.priced, 2);
  assert.ok(Math.abs(t.value - 1330) < 1e-9);
  assert.ok(Math.abs(t.gain - 426) < 1e-9);
});

test('goal icons are guessed from the name', () => {
  assert.equal(guessIcon('Emergency fund'), 'shield');
  assert.equal(guessIcon('Japan trip'), 'plane');
  assert.equal(guessIcon('New laptop'), 'savings');
});

import { parseStrategy, parsePlan, planStats } from '../src/lib/portfolio.js';

test('buy plans are read from strategy text', () => {
  assert.deepEqual(parseStrategy('Buy 100 Shares@$2.50'), { qty: 100, target: 2.5 });
  assert.deepEqual(parseStrategy('Buy 15@$9'), { qty: 15, target: 9 });
  assert.deepEqual(parseStrategy('Buy 20 Shares@80'), { qty: 20, target: 80 });
  assert.deepEqual(parseStrategy('Buy 1,000 @ US$1,200.5'), { qty: 1000, target: 1200.5 });
  assert.deepEqual(parseStrategy(''), { qty: '', target: '' });
});

test('a pasted plan: commas or tabs, strategy text or qty and price columns, header skipped', () => {
  const rows = parsePlan('Type, Brokerage, Symbol, Strategy, Note\nIncome, BrokerA, abc.si, Buy 100 Shares@$5, Sample note\nGrowth\tBrokerB\tXYZ\t20\t$40\n\nGrowth, BrokerB, NOPLAN');
  assert.deepEqual(rows, [
    { type: 'Income', brokerage: 'BrokerA', symbol: 'ABC.SI', qty: 100, target: 5, note: 'Sample note' },
    { type: 'Growth', brokerage: 'BrokerB', symbol: 'XYZ', qty: 20, target: 40, note: '' },
    { type: 'Growth', brokerage: 'BrokerB', symbol: 'NOPLAN', qty: '', target: '', note: '' },
  ]);
});

test('plan figures: distance to target, cost in SGD and how much you already hold', () => {
  const p = { symbol: 'XYZ', qty: 10, target: 40, currency: 'USD' };
  const s = planStats(p, quotes, [{ symbol: 'XYZ', qty: 4 }, { symbol: 'ABC.SI', qty: 9 }]);
  assert.equal(s.gap, 0.25); // price 50 is 25% above the 40 target
  assert.equal(s.atTarget, false);
  assert.ok(Math.abs(s.costBase - 520) < 1e-9);
  assert.equal(s.owned, 4);
  assert.equal(s.left, 6);
  assert.equal(planStats({ symbol: 'ABC.SI', qty: 1, target: 12 }, quotes).atTarget, true);
});

test('a sell is on target at or above its price', () => {
  const s = planStats({ symbol: 'XYZ', side: 'sell', qty: 2, target: 45 }, quotes, [{ symbol: 'XYZ', qty: 4 }]);
  assert.equal(s.sell, true);
  assert.equal(s.atTarget, true); // price 50 ≥ 45
  assert.equal(s.owned, 4);
  assert.equal(s.left, 0);
  assert.equal(planStats({ symbol: 'XYZ', side: 'sell', qty: 2, target: 60 }, quotes).atTarget, false);
});

import { normaliseBroker } from '../src/lib/portfolio.js';
import { normaliseBrokers } from '../src/lib/store.js';

test('brokerage names match the dropdown list', () => {
  assert.equal(normaliseBroker('ibkr'), 'IBKR');
  assert.equal(normaliseBroker(' moomoo '), 'Moomoo');
  assert.equal(normaliseBroker('BrokerX'), 'BrokerX'); // kept as typed
  const s = normaliseBrokers({ plan: [{ brokerage: 'Ibkr' }, { brokerage: '' }], holdings: [{ brokerage: 'MOOMOO' }] });
  assert.deepEqual(s.plan.map((p) => p.brokerage), ['IBKR', '']);
  assert.equal(s.holdings[0].brokerage, 'Moomoo');
});

test('goals named after investments follow the holdings', () => {
  for (const name of ['Investments', 'my investment', 'Investing', 'Portfolio 2030']) assert.ok(followsInvestments(name), name);
  for (const name of ['Japan trip', 'Investigate laptops', '']) assert.ok(!followsInvestments(name), name);
});

import { buyHolding, lifetimeTotals, mergeHoldings, salesTotals, saleStats, sellHolding, undoSale } from '../src/lib/portfolio.js';

const owning = () => ({
  holdings: [{ id: 'h1', symbol: 'XYZ', name: 'Sample', currency: 'USD', qty: 10, buyPrice: 40, brokerage: 'IBKR' }],
  sales: [],
  quotes,
});
const after = (state, qty, price = 50) => ({ ...state, ...sellHolding(state, 'h1', { qty, price, date: '2026-01-02' }) });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('selling part of a holding keeps the rest and records what the sale made', () => {
  const s = after(owning(), 4);
  assert.equal(s.holdings[0].qty, 6);
  assert.equal(saleStats(s.sales[0], {}).gainPct, 0.25);
  near(salesTotals(s.sales, {}).gain, 52); // 4 × 10 USD at the rate kept with the sale
});

test('a sold-out holding leaves your holdings, and buying again brings it back', () => {
  const s = after(owning(), 10);
  assert.equal(s.holdings[0].qty, 0);
  assert.equal(portfolioTotals(s.holdings, quotes).held, 0);
  const again = buyHolding(s.holdings, { id: 'h2', symbol: 'XYZ', brokerage: 'IBKR', qty: 5, buyPrice: 45 });
  assert.deepEqual(again.map((h) => [h.id, h.qty, h.buyPrice]), [['h1', 5, 45]]);
});

test('buying more averages the price, and names a second brokerage', () => {
  const [h, ...rest] = buyHolding(owning().holdings, { symbol: 'XYZ', brokerage: 'Moomoo', qty: 10, buyPrice: 60 });
  assert.deepEqual([h.qty, h.buyPrice, h.brokerage, rest.length], [20, 50, 'IBKR, Moomoo', 0]);
});

test('undoing a sale puts the shares back at what they cost', () => {
  const s = after(owning(), 10);
  assert.deepEqual({ ...s, ...undoSale(s, s.sales[0].id) }, owning());
  const rebought = { ...s, holdings: buyHolding(s.holdings, { symbol: 'XYZ', brokerage: 'IBKR', qty: 10, buyPrice: 60 }) };
  const back = undoSale(rebought, s.sales[0].id).holdings[0];
  assert.deepEqual([back.qty, back.buyPrice], [20, 50]);
});

test('lifetime totals add what you hold to what you sold', () => {
  const s = after(owning(), 4, 60);
  const t = lifetimeTotals(s.holdings, s.sales, quotes);
  near(t.value, (6 * 50 + 4 * 60) * 1.3);
  near(t.gain, (6 * 10 + 4 * 20) * 1.3);
  near(t.gainPct, 140 / 400);
});

test("you can't sell more than you hold", () => {
  assert.deepEqual(sellHolding(owning(), 'h1', { qty: 11, price: 50, date: '2026-01-02' }), {});
});

test('repeated holdings from earlier versions become one, worth the same', () => {
  const lots = [
    { id: '1', symbol: 'XYZ', currency: 'USD', brokerage: 'IBKR', qty: 10, buyPrice: 40 },
    { id: '2', symbol: 'ABC.SI', currency: 'SGD', brokerage: '', qty: '7', buyPrice: '8' },
    { id: '3', symbol: 'XYZ', currency: 'USD', brokerage: 'IBKR', qty: '30', buyPrice: '60' },
  ];
  const merged = mergeHoldings(lots);
  assert.deepEqual(merged[0], { ...lots[0], qty: 40, buyPrice: 55 });
  assert.equal(merged[1], lots[1]);
  near(portfolioTotals(merged, quotes).gain, portfolioTotals(lots, quotes).gain);
  assert.deepEqual(mergeHoldings(merged), merged);
});

test('sales whose holding was deleted get a hidden, sold-out one', () => {
  const s = after(owning(), 10);
  assert.deepEqual(mergeHoldings([], [...s.sales, ...s.sales]).map((h) => [h.id, h.qty]), [['h1', 0]]);
});
