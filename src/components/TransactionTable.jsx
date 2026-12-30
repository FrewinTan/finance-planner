import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMenu } from '../lib/menus.js';
import { TYPE_LABEL, categorySlot } from '../lib/categorize.js';
import { paybackInfo, paybackLinks, yourShare } from '../lib/store.js';
import Select from './Select.jsx';
import SwipeRow from './SwipeRow.jsx';
import PaybackPicker from './PaybackPicker.jsx';

export const HEADERS = ['Date', 'Description', 'Type', 'Category', 'Account', 'Amount'];

const initials = (text) =>
  (text.replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase();

const prettyDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

// Shows "Sep 25, 2026"; clicking opens the browser's date picker.
function DateCell({ value, onChange }) {
  const ref = useRef(null);
  return (
    <span className="date-cell">
      <button type="button" className="cell-text" onClick={() => ref.current?.showPicker?.() ?? ref.current?.focus()}>
        {prettyDate(value)}
      </button>
      <input ref={ref} type="date" value={value} tabIndex={-1} aria-label="Date" onChange={(e) => e.target.value && onChange(e.target.value)} />
    </span>
  );
}

// Shows the formatted amount; editing switches to the plain number.
function AmountCell({ t, fmt, onChange }) {
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = (raw) => {
    setEditing(false);
    const amount = Math.round(Math.abs(parseFloat(raw) || 0) * 100) / 100;
    if (amount !== t.amount) onChange(amount);
  };
  return editing ? (
    <input
      ref={ref}
      type="number"
      step="0.01"
      min="0"
      className={`amount ${t.type}`}
      defaultValue={t.amount.toFixed(2)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setEditing(false);
      }}
      aria-label="Amount"
    />
  ) : (
    <button type="button" className={`cell-text amount ${t.type}`} onClick={() => setEditing(true)} aria-label={`Amount ${t.amount.toFixed(2)}, edit`}>
      {t.type === 'credit' ? '+' : ''}
      {fmt(t.amount)}
    </button>
  );
}

const ICON_PATH = {
  credit: 'M9 3 3 9M3 4.5V9h4.5',
  debit: 'M3 9 9 3M4.5 3H9v4.5',
  payback: 'M4.5 3 2.5 5l2 2M2.5 5H7a2.5 2.5 0 0 1 0 5H5.5',
};
const TypeIcon = ({ type }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d={ICON_PATH[type]}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// One row for "Copy for spreadsheet" / CSV. A payback is listed as such, under
// its first bill's category.
export function toExportRow(t, pb) {
  const bill = pb.isPayback(t) ? pb.linkedBills(t).sort((a, b) => a.date.localeCompare(b.date))[0] : null;
  return [t.date, t.description, bill ? 'Payback' : TYPE_LABEL[t.type], bill ? bill.category : t.category, t.account || '', t.amount.toFixed(2)];
}

// The editable transactions table, shared by the Statements and Transactions tabs.
// rows: the transactions to show, already filtered and sorted.
// onReveal(id): optional; called before jumping to a row so the parent can clear
// filters that would hide it.
export default function TransactionTable({ rows, state, update, fmt, updateTransaction, onReveal }) {
  const listId = useId();
  const [picking, setPicking] = useState(null); // the transfer being linked to bills
  const [flash, setFlash] = useState(null); // a row to scroll to and highlight

  // Select mode, like Edit on a phone: tap rows, or drag across them, to pick
  // several, then act on them all from the bar at the bottom.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const picked = rows.filter((r) => selected.has(r.id));
  const setPicked = (ids, on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) on ? next.add(id) : next.delete(id);
      return next;
    });
  const stopSelecting = () => {
    anchor.current = null;
    setSelecting(false);
    setSelected(new Set());
  };
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e) => e.key === 'Escape' && stopSelecting();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting]);

  // Dragging down the rows applies one state to every row you pass, filling in
  // any a fast drag jumps over.
  // Pressing a row flips it straight away; drag on and the rows you pass take
  // the same new state. Works for the tick boxes and in select mode.
  const drag = useRef(null); // { from, last, apply }
  const [painting, setPainting] = useState(false);
  const live = useRef({});
  live.current = { rows };
  const startDrag = (e, t, apply) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selection while dragging
    const index = rows.findIndex((r) => r.id === t.id);
    drag.current = { from: index, last: index, apply };
    setPainting(true);
    const move = (ev) => {
      const d = drag.current;
      const list = live.current.rows;
      const tr = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('tr[data-row]');
      const at = tr ? list.findIndex((r) => r.id === tr.dataset.row) : -1;
      if (!d || at < 0 || at === d.last) return;
      const step = at > d.last ? 1 : -1;
      const passed = [];
      for (let i = d.last + step; ; i += step) {
        if (list[i] && i !== d.from) passed.push(list[i]);
        if (i === at) break;
      }
      d.apply(passed);
      d.last = at;
    };
    const end = (ev) => {
      if (ev.type === 'pointerup') move(ev);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setPainting(false);
      drag.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  // Shift-click: every row from the last one you clicked to this one, inclusive,
  // takes the state this row flips to.
  const anchor = useRef(null);
  const rangeTo = (t) => {
    const a = rows.findIndex((r) => r.id === anchor.current);
    const b = rows.findIndex((r) => r.id === t.id);
    if (a < 0 || b < 0) return null;
    return rows.slice(Math.min(a, b), Math.max(a, b) + 1);
  };
  const shiftClick = (e, t, applyRange) => {
    if (e.button !== 0 || !e.shiftKey) return false;
    const range = rangeTo(t);
    if (!range) return false;
    e.preventDefault(); // no text selection
    applyRange(range);
    anchor.current = t.id;
    return true;
  };

  const dragCount = (e, t) => {
    const ignored = !t.ignored; // the state this row flips to
    // One save for all the rows a step of the drag passes, not one per row.
    const setRows = (list) => {
      const ids = new Set(list.filter((r) => !!r.ignored !== ignored).map((r) => r.id));
      if (ids.size) update((s) => ({ transactions: s.transactions.map((x) => (ids.has(x.id) ? { ...x, ignored, countEdited: true } : x)) }));
    };
    if (shiftClick(e, t, setRows)) return;
    if (e.button !== 0) return;
    anchor.current = t.id;
    setRows([t]);
    startDrag(e, t, setRows);
  };
  // On a touch screen only the round marks start a drag. Elsewhere on a row a
  // swipe scrolls the page, and a tap (tapSelect) picks the row.
  const swipes = useRef(false);
  const dragSelect = (e, t) => {
    if (e.target.closest('.action')) return;
    swipes.current = e.pointerType === 'touch' && !e.target.closest('.count');
    if (swipes.current) return;
    const on = !selected.has(t.id);
    if (shiftClick(e, t, (range) => setPicked(range.map((r) => r.id), on))) return;
    if (e.button === 0) anchor.current = t.id;
    setPicked([t.id], on);
    startDrag(e, t, (passed) => setPicked(passed.map((r) => r.id), on));
  };

  const tapSelect = (e, t) => {
    if (swipes.current && !e.target.closest('.action')) setPicked([t.id], !selected.has(t.id));
  };

  const pb = useMemo(() => paybackInfo(state.transactions), [state.transactions]);
  // The bills a payback is linked to (empty for anything else).
  const billsOf = (t) => (pb.isPayback(t) ? pb.linkedBills(t).sort((a, b) => a.date.localeCompare(b.date)) : []);
  const counted = rows.filter((r) => !r.ignored);

  // Link a transfer to the bills it pays back, or unlink it (billIds empty).
  const setPayback = (id, billIds) =>
    update((s) => ({
      transactions: s.transactions.map((t) => {
        if (t.id !== id) return t;
        const { paybackFor, ...rest } = t;
        return billIds?.length ? { ...rest, type: 'credit', paybackFor: billIds } : rest;
      }),
    }));

  const showRow = (id) => {
    onReveal?.(id);
    setFlash(id);
  };
  useEffect(() => {
    if (!flash) return;
    document.querySelector(`tr[data-row="${CSS.escape(flash)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const timer = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(timer);
  }, [flash]);

  const setIgnoredForShown = (ignored) => {
    const ids = new Set(rows.map((r) => r.id));
    update((s) => ({ transactions: s.transactions.map((t) => (ids.has(t.id) ? { ...t, ignored } : t)) }));
  };
  // Deleting a bill drops it from its paybacks; one with no bills left is ordinary income again.
  const removeMany = (ids) => {
    const gone = new Set(ids);
    update((s) => ({
      transactions: s.transactions
        .filter((t) => !gone.has(t.id))
        .map((t) => {
          const links = paybackLinks(t);
          if (!links.some((l) => gone.has(l))) return t;
          const { paybackFor, ...rest } = t;
          const keep = links.filter((l) => !gone.has(l));
          return keep.length ? { ...rest, paybackFor: keep } : rest;
        }),
    }));
  };
  const remove = (id) => removeMany([id]);

  // Bulk actions for the rows picked in select mode.
  const editPicked = (patch) => {
    const ids = new Set(picked.map((r) => r.id));
    update((s) => ({ transactions: s.transactions.map((t) => (ids.has(t.id) ? { ...t, ...patch } : t)) }));
  };
  const deletePicked = () => {
    const n = picked.length;
    if (!window.confirm(`Delete ${n} ${n === 1 ? 'transaction' : 'transactions'}?`)) return;
    removeMany(picked.map((r) => r.id));
    setSelected(new Set());
  };

  const custom = [...(state.customCategories || []), ...(state.customIncome || [])];
  const expenseMenu = useMenu('expense', 'Show in Expense');
  const incomeMenu = useMenu('income', 'Show in Income');
  const categoryEdit = [expenseMenu.section, incomeMenu.section];
  const categoryOptions = (current) => [
    { group: 'Expense', options: expenseMenu.shown([current]).map((c) => ({ value: c, label: c })) },
    { group: 'Income', options: incomeMenu.shown([current]).map((c) => ({ value: c, label: c })) },
  ];

  return (
    <div className="table-wrap txn-wrap">
      <table className={`txn ${painting ? 'painting' : ''} ${selecting ? 'selecting' : ''}`}>
        <thead>
          <tr>
            {selecting ? (
              <th className="count">
                <button
                  className={`sel-dot ${picked.length === rows.length ? 'on' : picked.length ? 'some' : ''}`}
                  onClick={() => setPicked(rows.map((r) => r.id), picked.length !== rows.length)}
                  aria-label={picked.length === rows.length ? 'Select none' : 'Select all shown rows'}
                  title={picked.length === rows.length ? 'Select none' : 'Select all'}
                />
              </th>
            ) : (
            <th className="count">
              <label className="check-hit">
                <input
                  type="checkbox"
                  checked={counted.length === rows.length}
                  ref={(el) => el && (el.indeterminate = counted.length > 0 && counted.length < rows.length)}
                  onChange={(e) => setIgnoredForShown(!e.target.checked)}
                  aria-label="Count all shown rows"
                  title="Untick a row to leave it out of your totals"
                />
              </label>
            </th>
            )}
            {HEADERS.map((h) => (
              <th key={h} className={h === 'Amount' ? 'num' : ''}>{h}</th>
            ))}
            <th className="action">
              <button className={`select-toggle ${selecting ? 'on' : ''}`} onClick={() => {
                  anchor.current = null;
                  selecting ? stopSelecting() : setSelecting(true);
                }}>
                {selecting ? 'Done' : 'Select'}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const linked = billsOf(t);
            const bill = linked[0];
            const linkedCats = [...new Set(linked.map((b) => b.category))];
            const paidBack = t.type === 'debit' ? pb.paid[t.id] || 0 : 0;
            return (
            <SwipeRow
              key={t.id}
              data-row={t.id}
              className={`${t.ignored ? 'ignored' : ''} ${flash === t.id ? 'flash' : ''} ${selected.has(t.id) ? 'picked' : ''}`}
              onPointerDown={selecting ? (e) => dragSelect(e, t) : undefined}
              onClick={selecting ? (e) => tapSelect(e, t) : undefined}
              fixed={selecting}
              onDelete={() => remove(t.id)}
              deleteLabel="Delete"
            >
              {selecting ? (
              <td className="count">
                <span className={`sel-dot ${selected.has(t.id) ? 'on' : ''}`} role="checkbox" aria-checked={selected.has(t.id)} aria-label={`Select ${t.description}`} />
              </td>
              ) : (
              <td className="count">
                <label
                  className="check-hit"
                  title={`${t.ignored ? 'Count this row' : 'Leave this row out of your totals'} · drag to set several, shift-click for a range`}
                  onPointerDown={(e) => dragCount(e, t)}
                  // Pressing already toggled the row, so the browser's own click mustn't.
                  onClick={(e) => e.preventDefault()}
                >
                  <input
                    type="checkbox"
                    checked={!t.ignored}
                    readOnly
                    onKeyDown={(e) => {
                      if (e.key !== ' ') return;
                      e.preventDefault();
                      updateTransaction(t.id, { ignored: !t.ignored });
                    }}
                    aria-label={`Count ${t.description}`}
                  />
                </label>
              </td>
              )}
              <td className="nowrap">
                <DateCell value={t.date} onChange={(date) => updateTransaction(t.id, { date })} />
              </td>
              <td className="desc" title={t.source ? `From ${t.source}` : undefined}>
                <span className="desc-cell">
                  <span className={`avatar s${categorySlot(t.category, custom)}`} aria-hidden="true">{initials(t.description)}</span>
                  <input
                    value={t.description}
                    placeholder="Description"
                    onChange={(e) => updateTransaction(t.id, { description: e.target.value })}
                    aria-label="Description"
                  />
                </span>
                {bill && (
                  <span className="desc-note">
                    ↩ Pays back{' '}
                    {linked.map((b, i) => (
                      <span key={b.id}>
                        {i > 0 && ', '}
                        <button className="link-note" onClick={() => showRow(b.id)} title={prettyDate(b.date)}>
                          {b.description || 'a bill'}
                        </button>
                      </span>
                    ))}
                    {pb.excess[t.id] > 0 && (
                      <>
                        {' · '}
                        <b className="good">{fmt(pb.excess[t.id])}</b> extra counted as income
                      </>
                    )}
                  </span>
                )}
                {paidBack > 0 && (
                  <span className="desc-note">
                    {fmt(paidBack)} paid back · <span className="nowrap">Your share <b>{fmt(yourShare(t, pb.paid))}</b></span>
                  </span>
                )}
              </td>
              <td>
                <Select
                  value={bill ? 'payback' : t.type}
                  onChange={(type) => {
                    if (type === 'payback') return setPicking(t);
                    if (t.paybackFor) setPayback(t.id, []);
                    if (type !== t.type) updateTransaction(t.id, { type });
                  }}
                  aria-label="Type"
                  className={`pill ${bill ? 'payback' : t.type}`}
                  trigger={
                    <>
                      <TypeIcon type={bill ? 'payback' : t.type} />
                      {bill ? 'Payback' : TYPE_LABEL[t.type]}
                    </>
                  }
                  options={[
                    { value: 'debit', label: 'Expense' },
                    { value: 'credit', label: 'Income' },
                    ...(t.type === 'credit' ? [{ value: 'payback', label: bill ? 'Payback (change bills…)' : 'Payback…' }] : []),
                  ]}
                />
              </td>
              <td>
                {bill ? (
                  <span className="cell-static" title="A payback takes its bills' category">
                    {linkedCats.length === 1 ? linkedCats[0] : linkedCats.join(', ')}
                  </span>
                ) : (
                <Select
                  value={t.category}
                  onChange={(category) => updateTransaction(t.id, { category })}
                  aria-label="Category"
                  className={`cell cat-chip s${categorySlot(t.category, custom)}`}
                  options={categoryOptions(t.category)}
                  edit={categoryEdit}
                />
                )}
              </td>
              <td>
                <input
                  className="cell-input"
                  value={t.account || ''}
                  placeholder="—"
                  onChange={(e) => updateTransaction(t.id, { account: e.target.value })}
                  aria-label="Account"
                  list={listId}
                />
              </td>
              <td className="num">
                <AmountCell t={t} fmt={fmt} onChange={(amount) => updateTransaction(t.id, { amount })} />
              </td>
              <td className="action">
                <Select
                  value={null}
                  className="more"
                  aria-label={`Actions for ${t.description}`}
                  trigger={<span aria-hidden="true">⋯</span>}
                  options={[
                    ...(t.type === 'credit'
                      ? bill
                        ? [
                            { value: 'link', label: 'Change bills…' },
                            { value: 'unlink', label: 'Not a payback' },
                          ]
                        : [{ value: 'link', label: 'Mark as payback…' }]
                      : []),
                    { value: 'toggle', label: t.ignored ? 'Count this row' : "Don't count this row" },
                    { value: 'delete', label: 'Delete row' },
                  ]}
                  onChange={(v) => {
                    if (v === 'link') setPicking(t);
                    else if (v === 'unlink') setPayback(t.id, []);
                    else if (v === 'delete') remove(t.id);
                    else updateTransaction(t.id, { ignored: !t.ignored });
                  }}
                />
              </td>
            </SwipeRow>
            );
          })}
        </tbody>
      </table>
      {selecting && (
        <div className="bulk-bar" role="toolbar" aria-label="Selected rows">
          <span className="bulk-count">
            {picked.length ? `${picked.length} selected` : 'Tap or drag rows to select'}
          </span>
          <button disabled={!picked.length} onClick={() => editPicked({ ignored: false, countEdited: true })}>Count</button>
          <button disabled={!picked.length} onClick={() => editPicked({ ignored: true, countEdited: true })}>Don't count</button>
          <Select
            value={null}
            disabled={!picked.length}
            aria-label="Set category of selected rows"
            trigger={
              <>
                Category
                <svg className="select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </>
            }
            options={categoryOptions()}
            edit={categoryEdit}
            onChange={(category) => editPicked({ category, manualCategory: true })}
          />
          <button className="danger" disabled={!picked.length} onClick={deletePicked}>Delete</button>
          <button className="primary" onClick={stopSelecting}>Done</button>
        </div>
      )}
      {picking && (
        <PaybackPicker
          payback={picking}
          transactions={state.transactions}
          fmt={fmt}
          onClose={() => setPicking(null)}
          onPick={(billIds) => {
            setPayback(picking.id, billIds);
            setPicking(null);
          }}
        />
      )}
      <datalist id={listId}>
        {[...new Set(state.transactions.map((t) => t.account).filter(Boolean))].map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </div>
  );
}
