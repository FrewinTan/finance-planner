import { useEffect, useMemo, useRef, useState } from 'react';
import { paybackInfo, paybackLinks } from '../lib/store.js';
import useSheet from '../lib/useSheet.js';

const DAY = 86400000;
const days = (a, b) => Math.round((new Date(`${a}T00:00:00`) - new Date(`${b}T00:00:00`)) / DAY);
const prettyDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const round2 = (n) => Math.round(n * 100) / 100;

// Choose which expenses an incoming transfer pays back (one or more). Likely
// bills come first: paid up to 30 days before the transfer and not yet fully
// paid back. The money goes to the chosen bills oldest first; anything left
// over counts as income.
export default function PaybackPicker({ payback, transactions, fmt, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(() => new Set(paybackLinks(payback)));
  const searchRef = useRef(null);
  // On phones a bottom sheet: drag its top down to dismiss (see useSheet.js).
  const { sheetRef, backdropRef, handle, close } = useSheet(onClose);

  useEffect(() => {
    searchRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);

  // What's still owed on each bill, leaving this transfer out.
  const paidByOthers = useMemo(
    () => paybackInfo(transactions.filter((t) => t.id !== payback.id)).paid,
    [transactions, payback.id],
  );
  const owed = (t) => round2(Math.max(0, t.amount - (paidByOthers[t.id] || 0)));

  const { suggested, others } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const bills = transactions.filter(
      (t) => t.type === 'debit' && t.id !== payback.id && (!q || `${t.description} ${t.category} ${t.account || ''}`.toLowerCase().includes(q)),
    );
    const likely = (t) => {
      const d = days(payback.date, t.date);
      return d >= -1 && d <= 30 && owed(t) > 0;
    };
    return {
      suggested: bills.filter(likely).sort((a, b) => Math.abs(days(payback.date, a.date)) - Math.abs(days(payback.date, b.date))).slice(0, 10),
      others: bills.filter((t) => !likely(t)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60),
    };
    // owed depends only on paidByOthers
  }, [query, transactions, payback, paidByOthers]);

  // Preview: how this transfer splits across the chosen bills.
  const byId = new Map(transactions.map((t) => [t.id, t]));
  const picked = [...chosen].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  let left = payback.amount;
  const share = {};
  for (const t of picked) {
    share[t.id] = Math.min(left, owed(t));
    left = round2(left - share[t.id]);
  }

  const toggle = (id) =>
    setChosen((c) => {
      const next = new Set(c);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const row = (t) => {
    const on = chosen.has(t.id);
    return (
      <li key={t.id}>
        <button className={`pick ${on ? 'current' : ''}`} onClick={() => toggle(t.id)} aria-pressed={on}>
          <span className={`pick-check ${on ? 'on' : ''}`} aria-hidden="true">{on ? '✓' : ''}</span>
          <span className="pick-main">
            <span className="pick-desc">{t.description || 'No description'}</span>
            <span className="muted">
              {prettyDate(t.date)} · {t.category}
              {paidByOthers[t.id] ? ` · ${fmt(paidByOthers[t.id])} already paid back` : ''}
              {on && share[t.id] > 0 ? ` · this covers ${fmt(share[t.id])}` : ''}
            </span>
          </span>
          <span className="pick-amount">{fmt(t.amount)}</span>
        </button>
      </li>
    );
  };

  return (
    <div className="modal-backdrop" ref={backdropRef} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby="payback-title">
        <div className="sheet-drag" {...handle}>
        <span className="sheet-grabber" aria-hidden="true" />
        <div className="modal-head">
          <div>
            <h2 id="payback-title">Which bills does this pay back?</h2>
            <p className="muted">
              {payback.description || 'Transfer'} · {prettyDate(payback.date)} · <b className="good">+{fmt(payback.amount)}</b>
            </p>
          </div>
          <button className="icon" onClick={() => close()} aria-label="Close">×</button>
        </div>
        </div>
        <label className="search">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input ref={searchRef} type="search" placeholder="Search your expenses" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="modal-list">
          {suggested.length > 0 && (
            <>
              <h3>Suggested</h3>
              <ul>{suggested.map(row)}</ul>
            </>
          )}
          {others.length > 0 && (
            <>
              <h3>{suggested.length ? 'Other expenses' : 'Your expenses'}</h3>
              <ul>{others.map(row)}</ul>
            </>
          )}
          {!suggested.length && !others.length && (
            <p className="modal-empty">{query.trim() ? `No expenses match “${query.trim()}”.` : 'No expenses to link to yet.'}</p>
          )}
        </div>
        <div className="modal-foot">
          <span className="muted">
            {picked.length === 0
              ? 'Pick one or more bills.'
              : <>
                  Covers <b>{fmt(round2(payback.amount - left))}</b> across {picked.length} {picked.length === 1 ? 'bill' : 'bills'}
                  {left > 0 && <> · <b className="good">{fmt(left)}</b> extra counted as income</>}
                </>}
          </span>
          <button onClick={() => close()}>Cancel</button>
          <button className="primary" disabled={!picked.length} onClick={() => onPick(picked.map((t) => t.id))}>
            Link {picked.length > 1 ? `${picked.length} bills` : 'bill'}
          </button>
        </div>
      </div>
    </div>
  );
}
