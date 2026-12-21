import { useMemo, useRef, useState } from 'react';
import { shownOptions } from '../lib/menus.js';
import { monthLabel, paybackInfo, yourShare, draftBatch } from '../lib/store.js';
import Upload, { readStatements, pdfFiles } from './Upload.jsx';
import { RefreshIcon } from './Icons.jsx';
import Select from './Select.jsx';
import SpendingSummary from './SpendingSummary.jsx';
import TransactionTable, { HEADERS, toExportRow } from './TransactionTable.jsx';

// Where you upload statements and check what was read. New uploads gather here
// until you press Save, which files them as one batch on the Transactions tab.
export default function Statements({
  state, update, fmt, month, setMonth, addTransactions, updateTransaction, saveBatch, goTo, draftFiles, rememberFiles,
}) {
  const [scope, setScope] = useState('all');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('all');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(null); // { count, name } after saving
  const [rereading, setRereading] = useState(false);
  const [reread, setReread] = useState(null); // { text, bad } after re-extracting
  const pickRef = useRef(null);

  const draft = draftBatch(state);
  const pb = useMemo(() => paybackInfo(state.transactions), [state.transactions]);
  const draftRows = useMemo(
    () => (draft ? state.transactions.filter((t) => t.batchId === draft.id) : []),
    [state.transactions, draft],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return draftRows
      .filter(
        (t) =>
          (scope === 'all' || t.date.startsWith(month)) &&
          (!q || `${t.description} ${t.account || ''}`.toLowerCase().includes(q)) &&
          (!category || t.category === category) &&
          (status === 'all' || (status === 'ignored') === t.ignored),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || (a.order ?? 0) - (b.order ?? 0));
  }, [draftRows, scope, month, query, category, status]);

  const counted = rows.filter((r) => !r.ignored);
  // Expenses net of paybacks; a payback only adds what it had left over after its bills.
  const expenses = counted.filter((t) => t.type === 'debit').reduce((s, t) => s + yourShare(t, pb.paid), 0);
  const income = counted
    .filter((t) => t.type === 'credit')
    .reduce((s, t) => s + (pb.isPayback(t) ? pb.excess[t.id] || 0 : t.amount), 0);

  const clearFilters = () => {
    setScope('all');
    setQuery('');
    setCategory('');
    setStatus('all');
  };

  const addRow = () => {
    const today = new Date().toISOString().slice(0, 10);
    addTransactions([
      {
        id: `manual|${Date.now()}`,
        date: today.startsWith(month) ? today : `${month}-01`,
        description: '',
        amount: 0,
        type: 'debit',
        category: 'Others',
        account: '',
        source: 'Added by hand',
        manualCategory: true,
        ignored: false,
        order: -1,
      },
    ]);
  };

  // Re-extract: read this upload's statements again and swap in what's found.
  const runReextract = async (files) => {
    setRereading(true);
    setReread(null);
    const { out, all, ownAccounts, read } = await readStatements(files);
    const failed = out.filter((r) => r.error || !r.found).map((r) => r.name);
    if (read.length) {
      addTransactions(all, ownAccounts, read, { replace: true });
      setReread({
        text: `Re-extracted ${all.length} ${all.length === 1 ? 'transaction' : 'transactions'} from ${read.length} ${read.length === 1 ? 'statement' : 'statements'}.${failed.length ? ` Couldn't read ${failed.join(', ')}.` : ''}`,
        bad: failed.length > 0,
      });
    } else {
      setReread({ text: `Nothing was read from ${failed.join(', ') || 'those files'}, so your rows were left as they were.`, bad: true });
    }
    setRereading(false);
  };
  const reextract = () => {
    const ok = window.confirm(
      'Read the statements in this upload again?\n\nTheir rows are replaced by a fresh extraction, so edits you made to those rows are lost. Rows you added by hand stay.',
    );
    if (!ok) return;
    // The PDFs are only kept in memory, so after a reload you choose them again.
    if (draftFiles.current.length) runReextract(draftFiles.current);
    else pickRef.current?.click();
  };

  const save = () => {
    const name = saveBatch();
    setSaved({ count: draftRows.length, name });
    setReread(null);
    clearFilters();
  };

  // Exports the counted rows shown, with the spreadsheet headers.
  const exportRows = counted.map((t) => toExportRow(t, pb));
  const copyForSheet = async () => {
    const tsv = [HEADERS, ...exportRows].map((r) => r.map((v) => String(v).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
    await navigator.clipboard.writeText(tsv);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const downloadCsv = () => {
    const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v);
    const csv = [HEADERS, ...exportRows].map((r) => r.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = scope === 'month' ? `transactions-${month}.csv` : 'transactions.csv';
    a.click();
  };

  // Hidden categories can still be filtered by while there are transactions in them.
  const usedCats = [category, ...state.transactions.map((t) => t.category)];
  const filterCats = [...shownOptions(state, 'expense', usedCats), ...shownOptions(state, 'income', usedCats)];

  return (
    <div className="stack">
      <Upload addTransactions={addTransactions} setMonth={setMonth} rememberFiles={rememberFiles} />
      <SpendingSummary state={state} fmt={fmt} month={month} setMonth={setMonth} />

      <section className="card">
        <div className="txn-head">
          <div>
            <h2>New transactions</h2>
            <p className="muted">
              {draftRows.length
                ? `${draftRows.length} not saved yet · ${draft.files.length} ${draft.files.length === 1 ? 'statement' : 'statements'}`
                : 'Nothing waiting to be saved'}
            </p>
          </div>
          <div className="txn-actions">
            <Select
              value={null}
              className="export"
              aria-label="Export counted rows"
              disabled={!exportRows.length}
              title="Export the counted rows shown"
              trigger={
                <>
                  {copied ? 'Copied ✓' : 'Export'}
                  <svg className="select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              }
              options={[
                { value: 'copy', label: 'Copy for spreadsheet' },
                { value: 'csv', label: 'Download CSV' },
              ]}
              onChange={(v) => (v === 'copy' ? copyForSheet() : downloadCsv())}
            />
            <button
              className="with-icon"
              onClick={reextract}
              disabled={rereading || !draft?.files.length}
              title={
                draftFiles.current.length
                  ? 'Read these statements again and replace their rows'
                  : 'Choose these statements again to re-read them (files are not kept after a reload)'
              }
            >
              <RefreshIcon className={rereading ? 'spin' : ''} />
              {rereading ? 'Re-extracting…' : 'Re-extract'}
            </button>
            <input
              ref={pickRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              hidden
              onChange={(e) => {
                const files = pdfFiles(e.target.files);
                e.target.value = '';
                if (!files.length) return;
                rememberFiles(files);
                runReextract(files);
              }}
            />
            <button onClick={addRow}>+ Add row</button>
            <button className="primary" onClick={save} disabled={!draftRows.length} title="File these transactions as one upload on the Transactions tab">
              Save
            </button>
          </div>
        </div>

        {saved && !draftRows.length && (
          <p className="saved-note">
            ✓ Saved {saved.count} {saved.count === 1 ? 'transaction' : 'transactions'} as “{saved.name}”.{' '}
            <button className="link" onClick={() => goTo('Transactions')}>View in Transactions</button>
          </p>
        )}

        {reread && <p className={`saved-note ${reread.bad ? 'warn' : ''}`}>{reread.bad ? '⚠ ' : '✓ '}{reread.text}</p>}

        {draftRows.length > 0 && (
          <div className="txn-filters">
            <label className="search">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input type="search" placeholder="Search description or account" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <Select
              value={scope}
              onChange={setScope}
              aria-label="Period"
              options={[
                { value: 'all', label: 'All months' },
                { value: 'month', label: monthLabel(month) },
              ]}
            />
            <Select
              value={category}
              onChange={setCategory}
              aria-label="Category filter"
              options={[{ value: '', label: 'All categories' }, ...filterCats.map((c) => ({ value: c, label: c }))]}
            />
            <Select
              value={status}
              onChange={setStatus}
              aria-label="Status filter"
              options={[
                { value: 'all', label: 'All rows' },
                { value: 'counted', label: 'Counted' },
                { value: 'ignored', label: 'Not counted' },
              ]}
            />
            <div className="txn-totals">
              <span>Expenses <b>{fmt(expenses)}</b></span>
              <span>Income <b className="good">{fmt(income)}</b></span>
            </div>
          </div>
        )}

        {draftRows.length === 0 ? (
          <p className="empty">Upload statements above. Their transactions appear here to check, then Save files them on the Transactions tab.</p>
        ) : rows.length === 0 ? (
          <p className="empty">No transactions match these filters.</p>
        ) : (
          <TransactionTable rows={rows} state={state} update={update} fmt={fmt} updateTransaction={updateTransaction} onReveal={clearFilters} />
        )}
        <p className="muted hint">
          Every cell can be edited, here and after saving. Changing a category also re-files other transactions from the same
          merchant and is remembered for future uploads. Transfers between your own accounts and card repayments start out not
          counted. When a friend pays you back, set the transfer's Type to Payback and pick the bills it covers. New
          transactions count in your totals straight away, saved or not.
        </p>
      </section>
    </div>
  );
}
