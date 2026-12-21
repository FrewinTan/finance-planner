import { useEffect, useRef, useState } from 'react';
import { BASE, fetchQuote, fxSymbol } from './portfolio.js';

const STALE = 5 * 60 * 1000; // prices older than this are refreshed on opening

// Current prices for `items` (holdings or planned trades), saved in state.quotes.
// They refresh on their own when out of date, or with refresh().
export default function usePrices(items, quotes, update) {
  const [loading, setLoading] = useState(false);
  const [problems, setProblems] = useState([]);
  const symbols = [...new Set(items.map((x) => x.symbol))];

  // Fetches the given symbols, then the exchange rates their currencies need.
  // Returns what was found, by symbol, and what went wrong.
  const load = async (wanted) => {
    const found = {};
    const failed = [];
    const get = (list, label) =>
      Promise.all(
        list.map(async (symbol) => {
          try {
            found[symbol] = { ...(await fetchQuote(symbol)), key: symbol };
          } catch (e) {
            failed.push(`${label}${symbol}: ${e.message}`);
          }
        }),
      );
    await get(wanted, '');
    const currencies = [...Object.values(found), ...items].map((x) => x.currency).filter(Boolean);
    await get([...new Set(currencies.map(fxSymbol))].filter((s) => s !== fxSymbol(BASE)), 'Exchange rate ');
    update((s) => ({ quotes: { ...s.quotes, ...found } }));
    return { found, failed };
  };

  const refresh = async () => {
    if (!symbols.length) return;
    setLoading(true);
    setProblems((await load(symbols)).failed);
    setLoading(false);
  };

  // Once per set of symbols, so one that can't be found isn't asked for forever.
  const checked = useRef('');
  const key = symbols.join();
  useEffect(() => {
    if (!key || checked.current === key) return;
    checked.current = key;
    if (symbols.some((s) => Date.now() - (quotes[s]?.fetchedAt ?? 0) > STALE)) refresh();
  }, [key]);

  return { loading, problems, load, refresh };
}
