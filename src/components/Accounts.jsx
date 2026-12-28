import { useState } from 'react';
import { holdingStats } from '../lib/portfolio.js';
import { PlusIcon, WalletIcon } from './Icons.jsx';

const isCard = (name) => /credit card/i.test(name);
const todayKey = () => new Date().toISOString().slice(0, 10);
const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// A balance you type in: shows the amount, or "Add balance", and turns into a
// field when clicked. Enter or leaving the field saves; Escape cancels.
function BalanceField({ value, onSave, fmt, owed }) {
  const [draft, setDraft] = useState(null);
  if (draft !== null) {
    const done = (save) => {
      if (save) onSave(draft.trim() === '' ? null : Math.abs(Number(draft.replace(/[,\s]/g, ''))) || 0);
      setDraft(null);
    };
    return (
      <input
        className="acct-input"
        inputMode="decimal"
        autoFocus
        value={draft}
        aria-label={owed ? 'Amount owed' : 'Balance'}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done(true);
          if (e.key === 'Escape') done(false);
        }}
      />
    );
  }
  return (
    <button className="acct-amount" onClick={() => setDraft(value == null ? '' : String(value))} aria-label={value == null ? 'Add balance' : `Change ${owed ? 'amount owed' : 'balance'}`}>
      {value == null ? <span className="muted">Add balance</span> : `${owed && value ? '−' : ''}${fmt(value)}`}
    </button>
  );
}

const COLOURS = ['wash', 'periwinkle', 'sky', 'mint', 'apricot', 'butter'];
const STACK = 5; // cards shown in the stack at once
// "•••• 3456" from an account number in the name, or nothing.
const masked = (name) => {
  const digits = name.replace(/\D/g, '');
  return digits.length >= 3 ? `•••• ${digits.slice(-4)}` : '';
};

// Your accounts as a stack of cards: the chosen one in front, the others
// peeking out on the left. Click one at the back to bring it forward.
function CardStack({ cards, front, setFront, fmt, setBalance }) {
  if (!cards.length) return null;
  const chosen = cards.find((c) => c.name === front) || cards[0];
  const rest = cards.filter((c) => c !== chosen);
  const shown = [...rest.slice(0, STACK - 1).reverse(), chosen]; // back to front
  return (
    <div className="acct-cards" style={{ '--n': shown.length }}>
      {cards.map((c) => {
        const at = shown.indexOf(c);
        if (at === -1) return null;
        const isFront = c === chosen;
        const style = { '--i': at, zIndex: at + 1 };
        const kind = c.type === 'invest' ? 'Investments' : c.owed ? 'Credit card' : 'Bank account';
        if (!isFront)
          return (
            <button key={c.name} className={`acct-card back c-${c.colour}`} style={style} onClick={() => setFront(c.name)} aria-label={`Show ${c.name}`}>
              <span className="acct-card-initial" aria-hidden="true">{c.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 1).toUpperCase() || '•'}</span>
              <span className="acct-card-peek">
                {masked(c.name) ? (
                  <>
                    <span className="acct-dots">•••• </span>
                    {masked(c.name).slice(5)}
                  </>
                ) : (
                  kind
                )}
              </span>
            </button>
          );
        return (
          <div key={c.name} className={`acct-card front c-${c.colour}`} style={style}>
            <div className="acct-card-top">
              <b>{c.name}</b>
              <span>{kind}</span>
            </div>
            <div className="acct-card-balance">
              <small>{c.owed ? 'Owed' : 'Balance'}</small>
              {c.type === 'invest' ? (
                <span className="acct-card-value">{fmt(c.amount)}</span>
              ) : (
                <BalanceField value={c.amount} owed={c.owed} fmt={fmt} onSave={(v) => setBalance(c.name, v)} />
              )}
            </div>
            <div className="acct-card-foot">
              <span>{masked(c.name)}</span>
              {c.type === 'invest' ? <span className="acct-card-chip">Live</span> : c.on && <span className="acct-card-chip">{shortDate(c.on)}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Your net worth, account by account: bank accounts (from your statements, or
// added here) with the balances you type in, and your investments by brokerage
// at today's prices. Each group folds open.
export default function Accounts({ state, update, fmt, goTo }) {
  const balances = state.settings?.accountBalances || {};
  const extra = state.settings?.extraAccounts || [];
  const [adding, setAdding] = useState(null);
  const [front, setFront] = useState(null);

  const setBalance = (name, amount) =>
    update((s) => {
      const next = { ...(s.settings?.accountBalances || {}) };
      if (amount == null) delete next[name];
      else next[name] = { amount, on: todayKey() };
      return { settings: { ...s.settings, accountBalances: next } };
    });
  const addAccount = (name) => {
    const n = name.trim();
    setAdding(null);
    if (!n || names.includes(n)) return;
    update((s) => ({ settings: { ...s.settings, extraAccounts: [...(s.settings?.extraAccounts || []), n] } }));
  };

  const fromStatements = [...new Set(state.transactions.map((t) => t.account).filter(Boolean))];
  const names = [...new Set([...fromStatements, ...extra])].sort((a, b) => isCard(a) - isCard(b) || a.localeCompare(b));
  const bank = names.map((name) => {
    const b = balances[name];
    return { name, amount: b?.amount ?? null, on: b?.on, owed: isCard(name) };
  });
  const bankTotal = bank.reduce((s, a) => s + (a.amount == null ? 0 : a.owed ? -a.amount : a.amount), 0);
  const missing = bank.filter((a) => a.amount == null).length;

  const brokers = {};
  let unpriced = 0;
  for (const h of state.holdings) {
    if (!Number(h.qty)) continue;
    const v = holdingStats(h, state.quotes).valueBase;
    if (v == null) {
      unpriced++;
      continue;
    }
    const name = h.brokerage || 'Other holdings';
    brokers[name] = (brokers[name] || 0) + v;
  }
  const invest = Object.entries(brokers).sort((a, b) => b[1] - a[1]);
  const investTotal = invest.reduce((s, [, v]) => s + v, 0);
  const net = bankTotal + investTotal;
  const cards = [...bank.map((a) => ({ ...a, type: 'bank' })), ...invest.map(([name, amount]) => ({ name, amount, type: 'invest' }))].map((c, i) => ({
    ...c,
    colour: COLOURS[i % COLOURS.length],
  }));
  const signed = (n) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;

  return (
    <section className="card accounts">
      <div className="card-head">
        <h3>Accounts</h3>
        <button onClick={() => setAdding('')}>
          <PlusIcon size={15} />
          Add account
        </button>
      </div>

      <CardStack cards={cards} front={front} setFront={setFront} fmt={fmt} setBalance={setBalance} />

      <div className="acct-net">
        <span className="acct-net-label">
          <WalletIcon size={18} />
          Net worth
        </span>
        <b>{signed(net)}</b>
      </div>
      {(missing > 0 || unpriced > 0) && (
        <p className="muted acct-caveat">
          {[missing && `${missing} ${missing === 1 ? 'account has' : 'accounts have'} no balance yet`, unpriced && `${unpriced} ${unpriced === 1 ? 'holding has' : 'holdings have'} no price`]
            .filter(Boolean)
            .join(' · ')}
          , not counted.
        </p>
      )}

      <details className="acct-group" open>
        <summary>
          <span className="acct-caret" aria-hidden="true" />
          <span>Bank accounts</span>
          <b>{bank.length > missing ? signed(bankTotal) : '—'}</b>
        </summary>
        <ul>
          {bank.map((a) => (
            <li key={a.name}>
              <span className="acct-name" onClick={() => setFront(a.name)}>
                {a.name}
                {a.on && <small>Updated {shortDate(a.on)}</small>}
              </span>
              <BalanceField value={a.amount} owed={a.owed} fmt={fmt} onSave={(v) => setBalance(a.name, v)} />
            </li>
          ))}
          {adding !== null && (
            <li>
              <input
                className="acct-input acct-new"
                autoFocus
                placeholder="Account name"
                value={adding}
                onChange={(e) => setAdding(e.target.value)}
                onBlur={() => addAccount(adding)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addAccount(adding);
                  if (e.key === 'Escape') setAdding(null);
                }}
              />
            </li>
          )}
          {bank.length === 0 && adding === null && <li className="muted">No accounts yet. Upload a statement or add one.</li>}
        </ul>
      </details>

      <details className="acct-group" open>
        <summary>
          <span className="acct-caret" aria-hidden="true" />
          <span>Investments</span>
          <b>{fmt(investTotal)}</b>
        </summary>
        <ul>
          {invest.map(([name, v]) => (
            <li key={name}>
              <span className="acct-name" onClick={() => setFront(name)}>{name}</span>
              <span className="acct-amount static">{fmt(v)}</span>
            </li>
          ))}
          {invest.length === 0 && (
            <li className="muted">
              No holdings yet.{' '}
              <button className="link" onClick={() => goTo('Investments')}>
                Add a holding
              </button>
            </li>
          )}
        </ul>
      </details>
    </section>
  );
}
