// Price history for your holdings, and what it says about your portfolio:
// its value over time and how much that value swings.
import { useEffect, useState } from 'react';
import { normalise, portfolioTotals, rateToBase } from './portfolio.js';

export const RANGES = [
  { value: '1mo', label: '1M' },
  { value: '3mo', label: '3M' },
  { value: '6mo', label: '6M' },
  { value: '1y', label: '1Y' },
  { value: '5y', label: '5Y' },
];

// Fetched histories stay for the session, so switching ranges back is instant.
const cache = new Map(); // `${symbol}|${range}` → Promise<{ currency, points }>
const HOUR = 60 * 60 * 1000;

export function fetchHistory(symbol, range) {
  const key = `${symbol}|${range}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.promise;
  const promise = fetch(`/api/history?symbol=${encodeURIComponent(symbol)}&range=${range}`)
    .then(async (res) => {
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Price service error (${res.status})`);
      return res.json();
    })
    .catch((e) => {
      cache.delete(key); // try again next time
      throw e;
    });
  cache.set(key, { promise, at: Date.now() });
  return promise;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// What the shares you hold now were worth each day, in SGD at today's
// exchange rates: [{ day, value }]. It starts on the first day every holding
// has a price; a day an exchange was closed carries its last price. The last
// point is today's value from the live quotes.
export function portfolioSeries(holdings, quotes, histories) {
  const held = holdings.filter((h) => Number(h.qty) > 0 && histories[h.symbol]?.points?.length);
  if (!held.length) return [];
  const lines = held.map((h) => {
    const { currency, points } = histories[h.symbol];
    const [, cur] = normalise(0, currency || h.currency);
    const scale = currency === 'GBp' ? 0.01 : 1;
    const rate = rateToBase(cur, quotes) ?? 1;
    return { qty: Number(h.qty), factor: scale * rate, prices: new Map(points), first: points[0][0] };
  });
  const start = lines.reduce((a, l) => (l.first > a ? l.first : a), '');
  const days = [...new Set(lines.flatMap((l) => [...l.prices.keys()]))].filter((d) => d >= start).sort();
  const last = lines.map(() => null);
  const series = days.map((day) => ({
    day,
    value: lines.reduce((sum, l, i) => {
      if (l.prices.has(day)) last[i] = l.prices.get(day);
      return sum + l.qty * (last[i] ?? 0) * l.factor;
    }, 0),
  }));
  const live = portfolioTotals(holdings, quotes);
  if (series.length && live.held && live.priced === live.held) {
    const now = today();
    if (series.at(-1).day === now) series.at(-1).value = live.value;
    else series.push({ day: now, value: live.value });
  }
  return series;
}

// The histories of the holdings you hold, for one range.
export function usePriceHistory(holdings, range) {
  const symbols = [...new Set(holdings.filter((h) => Number(h.qty) > 0).map((h) => h.symbol))].sort();
  const key = `${range}|${symbols.join()}`;
  const [state, setState] = useState({ key: null, histories: {}, failed: [] });
  useEffect(() => {
    if (!symbols.length) return;
    let alive = true;
    Promise.all(
      symbols.map((s) =>
        fetchHistory(s, range).then(
          (h) => [s, h],
          () => [s, null],
        ),
      ),
    ).then((pairs) => {
      if (!alive) return;
      setState({
        key,
        histories: Object.fromEntries(pairs.filter(([, h]) => h)),
        failed: pairs.filter(([, h]) => !h).map(([s]) => s),
      });
    });
    return () => {
      alive = false;
    };
  }, [key]);
  const ready = state.key === key;
  return { loading: symbols.length > 0 && !ready, histories: ready ? state.histories : {}, failed: ready ? state.failed : [], none: !symbols.length };
}

// How much a series swings: the yearly volatility of its daily changes
// (0.18 = it typically moves about 18% in a year), or null with too few days.
export function volatility(series) {
  if (series.length < 20) return null;
  const changes = [];
  for (let i = 1; i < series.length; i++) {
    if (series[i - 1].value > 0) changes.push(Math.log(series[i].value / series[i - 1].value));
  }
  const mean = changes.reduce((a, b) => a + b, 0) / changes.length;
  const variance = changes.reduce((a, b) => a + (b - mean) ** 2, 0) / (changes.length - 1);
  return Math.sqrt(variance * 252);
}

// A 0–100 risk score from a year of daily values: 0 never moves, 100 swings
// 40% a year or more (a single volatile stock). Also how the last three months
// compare with the nine before them.
export function riskScore(series) {
  const vol = volatility(series);
  if (vol == null) return null;
  const score = Math.round(Math.min(1, vol / 0.4) * 100);
  const cut = Math.max(0, series.length - 63);
  const recent = cut >= 20 ? volatility(series.slice(cut)) : null;
  const earlier = cut >= 20 ? volatility(series.slice(0, cut + 1)) : null;
  return {
    score,
    vol,
    level: score < 35 ? 'Low' : score < 65 ? 'Moderate' : 'High',
    change: recent != null && earlier ? (recent - earlier) / earlier : null, // −0.1 = 10% steadier lately
  };
}
