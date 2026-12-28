import { useMemo, useState } from 'react';
import { monthLabel, paybackInfo, yourShare } from '../lib/store.js';
import Select from './Select.jsx';
import TransactionTable from './TransactionTable.jsx';

const when = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

const Chevron = ({ open }) => (
  <svg className={`batch-chevron ${open ? 'open' : ''}`} width="14" height="14" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Your saved uploads, newest first. Each upload groups the transactions from
// the statements you uploaded together, and can be opened to edit them.
export default function Transactions({ state, update, fmt, updateTransaction, goTo }) {
  const [open, setOpen] = useState(() => new Set());
  const [query, setQuery] = useState('');
  const pb = useMemo(() => paybackInfo(state.transactions), [state.transactions]);

  const saved = (state.batches || []).filter((b) => b.saved);
  const draftCount = state.transactions.filter((t) => (state.batches || []).some((b) => !b.saved && b.id === t.batchId)).length;
  const q = query.trim().toLowerCase();

  const batches = saved
    .map((b) => {
      const all = state.transactions.filter((t) => t.batchId === b.id);
      const rows = (q ? all.filter((t) => `${t.description} ${t.account || ''}`.toLowerCase().includes(q)) : all).sort(
        (x, y) => y.date.localeCompare(x.date) || (x.order ?? 0) - (y.order ?? 0),
      );
      const counted = all.filter((t) => !t.ignored);
      return {
        ...b,
        all,
        rows,
        expenses: counted.filter((t) => t.type === 'debit').reduce((s, t) => s + yourShare(t, pb.paid), 0),
        income: counted.filter((t) => t.type === 'credit').reduce((s, t) => s + (pb.isPayback(t) ? pb.excess[t.id] || 0 : t.amount), 0),
      };
    })
    .filter((b) => !q || b.rows.length)
    .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));

  const toggle = (id) =>
    setOpen((o) => {
      const next = new Set(o);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const rename = (id, name) => update((s) => ({ batches: s.batches.map((b) => (b.id === id ? { ...b, name } : b)) }));
  const removeBatch = (b) => {
    if (!window.confirm(`Delete “${b.name}” and its ${b.all.length} transactions? This can't be undone.`)) return;
    update((s) => ({
      batches: s.batches.filter((x) => x.id !== b.id),
      transactions: s.transactions.filter((t) => t.batchId !== b.id),
    }));
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="txn-head">
          <div>
            <h2>Transactions</h2>
            <p className="muted">
              {saved.length} {saved.length === 1 ? 'upload' : 'uploads'} ·{' '}
              {state.transactions.filter((t) => saved.some((b) => b.id === t.batchId)).length} transactions
            </p>
          </div>
          <label className="search">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input type="search" placeholder="Search all uploads" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>

        {draftCount > 0 && (
          <p className="saved-note standing">
            {draftCount} new {draftCount === 1 ? 'transaction is' : 'transactions are'} waiting on the Statements tab.{' '}
            <button className="link" onClick={() => goTo('Statements')}>Review and save</button>
          </p>
        )}

        {batches.length === 0 && (
          <p className="empty">
            {q ? 'No transactions match your search.' : 'Nothing saved yet. Upload statements on the Statements tab, then press Save.'}
          </p>
        )}

        <div className="batches">
          {batches.map((b) => {
            const isOpen = open.has(b.id) || !!q;
            return (
              <article key={b.id} className={`batch ${isOpen ? 'open' : ''}`}>
                <div className="batch-head">
                  <button className="batch-toggle" onClick={() => toggle(b.id)} aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} ${b.name}`}>
                    <Chevron open={isOpen} />
                  </button>
                  <div className="batch-title">
                    <input className="batch-name" value={b.name} onChange={(e) => rename(b.id, e.target.value)} aria-label="Upload name" />
                    <span className="muted">
                      {[when(b.savedAt) && `Saved ${when(b.savedAt)}`, `${b.files.length} ${b.files.length === 1 ? 'statement' : 'statements'}`, `${b.all.length} transactions`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div className="batch-totals">
                    <span>Expenses <b>{fmt(b.expenses)}</b></span>
                    <span>Income <b className="good">{fmt(b.income)}</b></span>
                  </div>
                  <Select
                    value={null}
                    className="more"
                    aria-label={`Actions for ${b.name}`}
                    trigger={<span aria-hidden="true">⋯</span>}
                    options={[
                      { value: 'toggle', label: isOpen ? 'Hide transactions' : 'Show transactions' },
                      { value: 'delete', label: 'Delete upload' },
                    ]}
                    onChange={(v) => (v === 'delete' ? removeBatch(b) : toggle(b.id))}
                  />
                </div>
                {b.files.length > 0 && (
                  <ul className="batch-files">
                    {b.files.map((f, i) => (
                      <li key={`${f.name}-${i}`} title={f.name}>
                        {[f.account || 'Statement', f.month && monthLabel(f.month), `${f.count} ${f.count === 1 ? 'transaction' : 'transactions'}`].filter(Boolean).join(' · ')}
                      </li>
                    ))}
                  </ul>
                )}
                {isOpen &&
                  (b.rows.length ? (
                    <TransactionTable rows={b.rows} state={state} update={update} fmt={fmt} updateTransaction={updateTransaction} />
                  ) : (
                    <p className="empty">This upload has no transactions left.</p>
                  ))}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
