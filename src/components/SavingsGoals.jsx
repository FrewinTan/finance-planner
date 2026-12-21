import { useState } from 'react';
import { portfolioTotals } from '../lib/portfolio.js';
import { followsInvestments, guessIcon } from '../lib/goals.js';
import {
  SavingsIcon, ShieldIcon, PlaneIcon, CarIcon, HomeIcon, GiftIcon, CapIcon, HeartIcon, PlusIcon, ChevronDownIcon,
} from './Icons.jsx';

export const GOAL_ICONS = {
  savings: SavingsIcon,
  shield: ShieldIcon,
  plane: PlaneIcon,
  car: CarIcon,
  home: HomeIcon,
  gift: GiftIcon,
  cap: CapIcon,
  heart: HeartIcon,
};

const whole = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'SGD', maximumFractionDigits: 0 });
const money = (n) => whole.format(n);

// Savings goals: what you're saving for, how much is put aside, and how far along it is.
// An investments goal counts what your holdings are worth instead of an amount you enter.
export default function SavingsGoals({ state, update, goTo }) {
  const goals = state.goals || [];
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', target: '' });
  const [error, setError] = useState('');
  const [deposit, setDeposit] = useState('');
  const [editing, setEditing] = useState(false); // the open goal's name, target and icon

  const setGoals = (fn) => update((s) => ({ goals: fn(s.goals || []) }));
  const edit = (id, patch) => setGoals((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));

  const cancel = () => {
    setAdding(false);
    setDraft({ name: '', target: '' });
    setError('');
  };
  const add = (e) => {
    e.preventDefault();
    const name = draft.name.trim();
    const target = Number(draft.target);
    if (!name) return setError('Give the goal a name.');
    if (!(target > 0)) return setError('Set a target amount above 0.');
    const id = `goal|${Date.now()}`;
    setGoals((gs) => [...gs, { id, name, icon: guessIcon(name), target, saved: 0 }]);
    cancel();
    setOpen(id);
    setEditing(false);
  };
  const addMoney = (g, sign) => {
    const n = Number(deposit);
    if (!(n > 0)) return;
    edit(g.id, { saved: Math.max(0, (Number(g.saved) || 0) + sign * n) });
    setDeposit('');
  };
  const remove = (g) => {
    if (!window.confirm(`Delete the goal "${g.name}"?`)) return;
    setGoals((gs) => gs.filter((x) => x.id !== g.id));
  };

  const portfolio = portfolioTotals(state.holdings, state.quotes);
  const unpriced = portfolio.held - portfolio.priced;
  const savedFor = (g) => (followsInvestments(g.name) ? portfolio.value : Number(g.saved) || 0);

  const total = goals.reduce((s, g) => s + savedFor(g), 0);
  const target = goals.reduce((s, g) => s + (Number(g.target) || 0), 0);

  return (
    <section className="card goals">
      <div className="card-head">
        <div>
          <h2>Savings goals</h2>
          {goals.length > 0 && (
            <p className="muted">
              {money(total)} saved of {money(target)} across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
            </p>
          )}
        </div>
        {!adding && (
          <button className="with-icon" onClick={() => setAdding(true)}>
            <PlusIcon /> Add goal
          </button>
        )}
      </div>

      {adding && (
        <form className="goal-add" onSubmit={add} onKeyDown={(e) => e.key === 'Escape' && cancel()}>
          <input
            autoFocus
            placeholder="Goal, e.g. Japan trip"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            aria-label="Goal name"
            maxLength={40}
          />
          <label className="money-field">
            <span className="muted">SGD</span>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="Target"
              value={draft.target}
              onChange={(e) => setDraft({ ...draft, target: e.target.value })}
              aria-label="Target amount"
            />
          </label>
          <button className="primary" type="submit">Add</button>
          <button type="button" onClick={cancel}>Cancel</button>
          {error && <span className="bad goal-error">{error}</span>}
        </form>
      )}

      {goals.length === 0 && !adding ? (
        <p className="empty">No goals yet. Add one to track what you're saving for.</p>
      ) : (
        <ul className="goal-list">
          {goals.map((g) => {
            const Icon = GOAL_ICONS[g.icon] || SavingsIcon;
            const linked = followsInvestments(g.name);
            const saved = savedFor(g);
            const goal = Number(g.target) || 0;
            const pct = goal ? Math.min(100, Math.round((saved / goal) * 100)) : 0;
            const done = goal > 0 && saved >= goal;
            const isOpen = open === g.id;
            return (
              <li key={g.id} className={`goal ${isOpen ? 'open' : ''}`}>
                <button
                  className="goal-row"
                  onClick={() => {
                    setOpen(isOpen ? null : g.id);
                    setDeposit('');
                    setEditing(false);
                  }}
                  aria-expanded={isOpen}
                >
                  <span className="tile-icon"><Icon /></span>
                  <span className="goal-name">{g.name}</span>
                  <span className={`goal-pct ${done ? 'good' : 'muted'}`}>{done ? '✓ Done' : `${pct}%`}</span>
                  <span className="goal-track" aria-hidden="true">
                    <span className="goal-fill" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="goal-amounts">
                    <b>{money(saved)}</b>
                    <span className="muted"> / {money(goal)}</span>
                  </span>
                  <span className={`goal-chevron ${isOpen ? 'up' : ''}`}><ChevronDownIcon /></span>
                </button>

                {isOpen && (
                  <div className="goal-panel">
                    <div className="goal-line">
                      {linked ? (
                        <span className="muted">
                          {portfolio.held ? 'Follows what your holdings are worth now' : 'Follows your holdings. You have none yet'}
                          {unpriced > 0 && ` · ${unpriced} without a price, not included`}
                        </span>
                      ) : (
                        <>
                          <label className="money-field">
                            <span className="muted">SGD</span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="Amount"
                              value={deposit}
                              onChange={(e) => setDeposit(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && addMoney(g, 1)}
                              aria-label={`Amount to add to ${g.name}`}
                            />
                          </label>
                          <button className="primary" onClick={() => addMoney(g, 1)} disabled={!(Number(deposit) > 0)}>Add</button>
                          <button onClick={() => addMoney(g, -1)} disabled={!(Number(deposit) > 0)}>Take out</button>
                        </>
                      )}
                      <span className="spacer" />
                      {goal > saved && <span className="muted">{money(goal - saved)} to go</span>}
                      {linked && <button onClick={() => goTo('Investments')}>{portfolio.held ? 'View investments' : 'Add a holding'}</button>}
                      {!editing && <button onClick={() => setEditing(true)}>Edit</button>}
                    </div>

                    {editing && (
                      <div className="goal-form">
                        <label>
                          Name
                          <input value={g.name} onChange={(e) => edit(g.id, { name: e.target.value })} maxLength={40} />
                        </label>
                        <label>
                          Target (SGD)
                          <input type="number" min="0" step="any" value={g.target} onChange={(e) => edit(g.id, { target: e.target.value })} />
                        </label>
                        {!linked && (
                          <label>
                            Saved (SGD)
                            <input type="number" min="0" step="any" value={g.saved} onChange={(e) => edit(g.id, { saved: e.target.value })} />
                          </label>
                        )}
                        <div className="goal-icons" role="radiogroup" aria-label="Icon">
                          {Object.entries(GOAL_ICONS).map(([key, I]) => (
                            <button
                              key={key}
                              role="radio"
                              aria-checked={g.icon === key}
                              aria-label={key}
                              className={g.icon === key ? 'on' : ''}
                              onClick={() => edit(g.id, { icon: key })}
                            >
                              <I size={16} />
                            </button>
                          ))}
                        </div>
                        <div className="goal-line">
                          <button className="link danger-link" onClick={() => remove(g)}>Delete goal</button>
                          <span className="spacer" />
                          <button className="primary" onClick={() => setEditing(false)}>Done</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
