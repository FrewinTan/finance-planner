import { useState } from 'react';
import { extractLines, PasswordNeededError } from '../lib/pdfText.js';
import { parseStatementLines, detectAccount, detectOwnAccounts, statementMonth } from '../lib/parseStatement.js';
import { monthLabel } from '../lib/store.js';

// Passwords you typed this session, so re-reading a file doesn't ask again. Kept in memory only.
const passwords = new Map();
const fileKey = (f) => `${f.name}|${f.size}|${f.lastModified}`;

async function readPdf(file) {
  let password = passwords.get(fileKey(file));
  for (;;) {
    try {
      const lines = await extractLines(file, password);
      if (password) passwords.set(fileKey(file), password);
      return lines;
    } catch (err) {
      if (!(err instanceof PasswordNeededError)) throw err;
      const msg = err.incorrect
        ? `Wrong password for ${file.name}. Try again:`
        : `${file.name} is password protected. Enter its password:`;
      password = window.prompt(msg);
      if (password === null) throw new Error('Skipped: no password given');
    }
  }
}

export const pdfFiles = (fileList) =>
  [...fileList].filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));

// Reads statement PDFs in the browser. Returns what each file gave, every
// transaction found, your own account numbers, and the files that had transactions.
export async function readStatements(files) {
  const out = [];
  const all = [];
  const ownAccounts = [];
  for (const file of files) {
    try {
      const lines = await readPdf(file);
      const account = detectAccount(lines);
      ownAccounts.push(...detectOwnAccounts(lines));
      const transactions = parseStatementLines(lines, { source: file.name }).map((t) => ({ ...t, account }));
      const month = statementMonth(transactions, lines);
      all.push(...transactions);
      out.push({ name: file.name, found: transactions.length, account, month, lines: lines.map((l) => l.text) });
    } catch (err) {
      out.push({ name: file.name, error: err.message || String(err) });
    }
  }
  const read = out.filter((r) => !r.error && r.found).map((r) => ({ name: r.name, account: r.account, month: r.month, count: r.found }));
  return { out, all, ownAccounts, read };
}

export default function Upload({ addTransactions, setMonth, rememberFiles }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState([]);
  const [dragging, setDragging] = useState(false);

  const handleFiles = async (fileList) => {
    const files = pdfFiles(fileList);
    if (!files.length) return;
    setBusy(true);
    const { out, all, ownAccounts, read } = await readStatements(files);
    rememberFiles(files);
    const added = addTransactions(all, ownAccounts, read);
    // Jump to the month of the newest statement uploaded.
    const months = out.map((r) => r.month).filter(Boolean).sort();
    if (months.length) setMonth(months.at(-1));
    setResults(out.map((r, i) => (i === out.length - 1 ? { ...r, batchAdded: added, batchFound: all.length } : r)));
    setBusy(false);
  };

  const batch = results.at(-1);

  return (
    <section className="card">
      <label
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
        <strong>{busy ? 'Reading statements…' : 'Drop PDF statements here or click to choose'}</strong>
        <span className="muted">Bank and credit-card statements. You can add several at once; repeats are skipped.</span>
      </label>

      {results.length > 0 && (
        <div className="upload-results">
          {batch && batch.batchFound !== undefined && (
            <p>
              Found {batch.batchFound} transactions, added {batch.batchAdded} new
              {batch.batchFound > batch.batchAdded ? ` (${batch.batchFound - batch.batchAdded} already imported)` : ''}.
            </p>
          )}
          <ul>
            {results.map((r) => (
              <li key={r.name}>
                <span className="file">{r.name}</span>
                {r.error ? (
                  <span className="bad">⚠ {r.error}</span>
                ) : r.found === 0 ? (
                  <span className="bad">
                    ⚠ No transactions recognised.{' '}
                    {r.lines.length === 0 ? 'It has no text layer (a scanned image?).' : ''}
                    {r.lines.length > 0 && (
                      <details>
                        <summary>Show the text that was read</summary>
                        <pre>{r.lines.slice(0, 120).join('\n')}</pre>
                      </details>
                    )}
                  </span>
                ) : (
                  <span>
                    {r.month ? `${monthLabel(r.month)} statement` : 'Statement'}
                    {r.account ? ` · ${r.account}` : ''} · {r.found} transactions
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
