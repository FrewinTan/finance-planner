// Turns the text lines of a bank / credit-card statement into transactions.
// Pure functions only (no pdf.js), so it can be unit-tested with plain lines.
//
// A "line" is { text, cells: [{ start, end, x }], page, y } where cells map
// character ranges of `text` back to their x position on the page (used to tell
// the Withdrawal column from the Deposit column) and y is its height on the
// page (used to group a row's description lines). Plain strings work too.

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};
// Whole month names only, so "JANE" or "DECATHLON" aren't read as months.
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])';

// Date patterns accepted at the start of a transaction line.
const DATE_PATTERNS = [
  { re: /^(\d{4})-(\d{1,2})-(\d{1,2})\b/, kind: 'ymd' },
  { re: /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/, kind: 'num' },
  { re: new RegExp(`^(\\d{1,2})[ -]?${MON}\\.?(?:[ ,]+(\\d{4})|-(\\d{2}))?(?![\\d.,])\\b`, 'i'), kind: 'dmon' },
  { re: new RegExp(`^${MON}\\.? (\\d{1,2})(?!\\d|[.,]\\d)(?:,? (\\d{4}))?\\b`, 'i'), kind: 'mond' },
  { re: /^(\d{1,2})[/.](\d{1,2})(?![/.\d])/, kind: 'num' },
  // Month only, e.g. "NOV  Interest": the end of that month.
  { re: new RegExp(`^${MON}\\b`, 'i'), kind: 'mon' },
];

// Money: 1,234.56 / -12.00 / +12.00 / (12.00) / $12.00 / 12.00 CR / 12.00-
const AMOUNT_RE =
  /\(?[+-]?(?:S\$|US\$|A\$|RM|\$|£|€|¥|₹)?\s?\d{1,3}(?:,\d{3})*\.\d{2}\)?(?:\s?(?:CR|DR|Cr|Dr)\b)?-?/g;

const FOREIGN_CCY_RE =
  /\b(USD|SGD|MYR|EUR|GBP|JPY|AUD|NZD|CAD|CHF|CNY|RMB|HKD|TWD|KRW|THB|IDR|VND|PHP|INR|AED|SEK|NOK|DKK)\s*$/;
const SKIP_RE =
  /\b(balance b\/?f|brought forward|carried forward|b\/f|c\/f|opening balance|closing balance|previous balance|new balance|total|sub-?total|minimum payment|credit limit|available credit|payment due|statement balance|interest rate)\b/i;
const OPENING_RE = /\b(balance b\/?f|brought forward|b\/f|opening balance|previous balance|balance from previous)\b/i;
const CREDIT_WORDS_RE =
  /\b(salary|payroll|refund|reversal|cashback|cash back|interest credit|interest earned|deposit|payment received|payment - thank|payment thank|thank you|inward|transfer from|credit adj|rebate)\b/i;

const DEBIT_HEADER_RE = /\b(withdrawals?|debits?|money out|paid out|spent|outgoing)\b/i;
const CREDIT_HEADER_RE = /\b(deposits?|credits?|money in|paid in|received|incoming)\b/i;
// Column header of a description column, e.g. "DESCRIPTION" or "TRANSACTION".
const DESC_HEADER_RE = /\b(description|particulars|details|transaction(?!\s+date))\b/i;
// Headings of tables that are not transactions (summaries, interest per day…).
const SECTION_END_RE =
  /\b(interest details|previous day balance|account summary|statement summary|reward details|disclosure table|important information|investments\s*-)/i;

function toLine(l) {
  return typeof l === 'string' ? { text: l, cells: [] } : l;
}

// plusMode: the statement marks money in with "+" and money out with "-".
export function parseAmount(raw, plusMode = false) {
  const s = raw.trim();
  const value = parseFloat(s.replace(/[^\d.]/g, ''));
  if (plusMode && /^[+-]/.test(s)) return { value, credit: s.startsWith('+'), marked: true };
  const credit = /CR\b/i.test(s) || /^\(.*\)$/.test(s.replace(/\s?(CR|DR)$/i, '')) || /^-/.test(s.replace(/^\(?[^\d-]*/, '')) || /-$/.test(s);
  const debitMarked = /DR\b/i.test(s);
  return { value, credit: credit && !debitMarked, marked: credit || debitMarked };
}

function matchDate(text) {
  for (const p of DATE_PATTERNS) {
    const m = text.match(p.re);
    if (m) return { m, kind: p.kind, length: m[0].length };
  }
  return null;
}

// Decides whether numeric dates are day-first or month-first for a whole file.
export function detectNumericOrder(lines) {
  let dmy = 0;
  let mdy = 0;
  for (const raw of lines) {
    const t = toLine(raw).text.trim();
    const m = t.match(/^(\d{1,2})[/.-](\d{1,2})/);
    if (!m) continue;
    if (+m[1] > 12) dmy++;
    if (+m[2] > 12) mdy++;
  }
  return mdy > dmy ? 'mdy' : 'dmy';
}

// Latest full date (with year) anywhere in the statement, used to infer years.
export function detectStatementEnd(lines, order) {
  let best = null;
  const consider = (d) => {
    if (d && !isNaN(d) && d.getFullYear() > 1990 && (!best || d > best)) best = d;
  };
  for (const raw of lines) {
    const t = toLine(raw).text;
    for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})[ -]${MON}[ ,-]+(\\d{4})\\b`, 'gi')))
      consider(new Date(+m[3], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]));
    for (const m of t.matchAll(new RegExp(`\\b${MON} (\\d{1,2}),? (\\d{4})\\b`, 'gi')))
      consider(new Date(+m[3], MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2]));
    for (const m of t.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g)) {
      const [d, mo] = order === 'mdy' ? [+m[2], +m[1]] : [+m[1], +m[2]];
      if (mo >= 1 && mo <= 12) consider(new Date(+m[3], mo - 1, d));
    }
    for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) consider(new Date(+m[1], +m[2] - 1, +m[3]));
  }
  return best;
}

function buildDate(hit, order, end) {
  const { m, kind } = hit;
  let y, mo, d;
  if (kind === 'ymd') [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  else if (kind === 'num') {
    [d, mo] = order === 'mdy' ? [+m[2], +m[1] - 1] : [+m[1], +m[2] - 1];
    y = m[3] ? +m[3] : null;
  } else if (kind === 'dmon') {
    d = +m[1];
    mo = MONTHS[m[2].toLowerCase().slice(0, 3)];
    y = m[3] ? +m[3] : m[4] ? +m[4] : null;
  } else if (kind === 'mon') {
    mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
    const ref = end || new Date();
    y = ref.getFullYear() - (mo > ref.getMonth() ? 1 : 0);
    d = new Date(y, mo + 1, 0).getDate();
    if (new Date(y, mo, d) > ref) d = ref.getDate();
  } else {
    mo = MONTHS[m[1].toLowerCase().slice(0, 3)];
    d = +m[2];
    y = m[3] ? +m[3] : null;
  }
  if (y !== null && y < 100) y += 2000;
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
  if (y === null) {
    const ref = end || new Date();
    y = ref.getFullYear();
    // A Dec transaction on a statement ending in Jan belongs to the previous year.
    if (new Date(y, mo, d) - ref > 1000 * 60 * 60 * 24 * 7) y -= 1;
  }
  const date = new Date(y, mo, d);
  if (date.getMonth() !== mo) return null;
  return `${y}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function xAt(line, index) {
  let x = null;
  for (const c of line.cells) if (c.start <= index) x = c.xCenter ?? c.x;
  return x;
}

// Finds the money amounts at the end of the line (amount, and maybe balance).
function tailAmounts(text) {
  const all = [...text.matchAll(AMOUNT_RE)].map((m) => ({ raw: m[0], index: m.index, end: m.index + m[0].length }));
  const tail = [];
  let cursor = text.trimEnd().length;
  for (let i = all.length - 1; i >= 0; i--) {
    const a = all[i];
    if (text.slice(a.end, cursor).trim() !== '') break;
    // "JPY 12,000.00" is the foreign amount, part of the description.
    if (tail.length && FOREIGN_CCY_RE.test(text.slice(0, a.index))) break;
    tail.unshift(a);
    cursor = a.index;
  }
  return tail;
}

// Lines that are page furniture, never part of a transaction description.
const NOISE_RE =
  /(statement\s*$|statement (date|period|summary))|\b(page \d|balance|total|continued|account (no|number)|account:|www\.|https?:|co\. reg|gst reg|printed|deposit insurance|sdic|important|please|customer service|transaction details|no recent transaction|value date)\b/i;

const ENTITIES = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ' };
const decodeEntities = (t) => t.replace(/&(amp|apos|quot|lt|gt|nbsp);/gi, (_, e) => ENTITIES[e.toLowerCase()]);

// The account holders' names: "From Jane Tan" on outgoing transfers, and the
// name lines printed above the address at the top of the statement.
function detectHolders(lines) {
  const counts = {};
  for (const l of lines) {
    const m = l.text.trim().match(/^From ([A-Za-z][A-Za-z'-]*(?: [A-Za-z][A-Za-z'-]*){1,5})$/);
    if (m) counts[m[1].toUpperCase()] = (counts[m[1].toUpperCase()] || 0) + 1;
  }
  const names = Object.entries(counts).filter(([, n]) => n >= 2).map(([k]) => k);
  // Only the top of page 1, before any table or dated line.
  const top = [];
  for (const l of lines) {
    const t = l.text.trim();
    if ((l.page ?? 1) !== 1 || top.length >= 20 || (matchDate(t) && tailAmounts(t).length) || /\bdate\b/i.test(t)) break;
    top.push(t.replace(/\/$/, ''));
  }
  for (const t of top) {
    // Upper-case words only (no digits), 2-5 of them, e.g. "JANE TAN MEI LING".
    if (/^[A-Z][A-Z'-]*( [A-Z][A-Z'-]*){1,4}$/.test(t) && !/\b(STATEMENT|BANK|CARD|ACCOUNT|SINGAPORE|DEPOSIT|CONSOLIDATED)\b/.test(t)) names.push(t);
  }
  return [...new Set(names)];
}

const sameWords = (a, b) => a.split(/\s+/).sort().join(' ') === b.split(/\s+/).sort().join(' ');

// Is this row money moved to or from one of the holders?
function isOwnTransfer(raw, holders) {
  const upper = raw.toUpperCase();
  for (const name of holders) {
    if (startsWithName(upper, name)) return true;
    for (const m of upper.matchAll(/\b(?:FROM|TO):\s*([A-Z][A-Z' -]+?)(?=\s{2,}|\s+(?:TRANSFER|OTHER|PAYNOW)\b|$)/g)) {
      if (sameWords(m[1].trim(), name)) return true;
    }
  }
  return false;
}

// Your own account numbers printed in the statement ("Account No. 123-456789-0").
export function detectOwnAccounts(input) {
  const found = new Set();
  for (const l of input.map(toLine)) {
    for (const m of l.text.matchAll(/\b(?:account(?: no\.?| number)?:?)\s*(\d[\d -]{6,}\d)\b/gi)) found.add(m[1].replace(/\D/g, ''));
    const row = l.text.match(/^My Account[^\d]*?(\d{3}-\d{5,6}-\d)\b/);
    if (row) found.add(row[1].replace(/\D/g, ''));
  }
  return [...found].filter((n) => n.length >= 8);
}

// Does a description mention one of your own account numbers?
export function mentionsAccount(description, accounts) {
  const groups = description.match(/\d[\d-]{6,}\d/g) || [];
  return groups.some((g) => accounts.includes(g.replace(/\D/g, '')));
}

// Does the description start with the holder's name, maybe masked ("JANXX TAX")?
function startsWithName(description, name) {
  const want = name.split(' ');
  const got = description.toUpperCase().split(/\s+/).slice(0, want.length);
  if (got.length < want.length) return false;
  return want.every((w, i) => got[i].length === w.length && [...w].every((ch, j) => got[i][j] === ch || got[i][j] === 'X'));
}

function cleanDescription(text, holders) {
  let t = decodeEntities(text);
  for (const h of holders) t = t.replace(new RegExp(`\\bFrom ${h.replace(/ /g, '\\s+')}\\b`, 'i'), ' ');
  return t
    .replace(/^Advice\s+/i, '')
    .replace(/\b(OTHR|OTHER)\s*$/g, ' ')
    .replace(/\bOTHR\b/g, ' ')
    .replace(/\b(?=[\w-]*\d)[\w-]{14,}\b/g, ' ') // long reference codes
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseStatementLines(input, { source = '' } = {}) {
  const lines = input.map(toLine);
  const order = detectNumericOrder(lines);
  const end = detectStatementEnd(lines, order);
  // Statements that print "+12.00" for money in use "-12.00" for money out.
  const plusMode = lines.some((l) => tailAmounts(l.text).some((a) => a.raw.trim().startsWith('+')));
  // With positions we can group each row's description lines by height.
  const positioned = lines.some((l) => typeof l.y === 'number');

  const rows = [];
  const loose = [];
  const headerY = {};
  let columns = null; // { debitX, creditX }
  let descX = null;
  let useSecondDate = false;
  let active = true;
  let balance = null;
  let lastDate = null;
  let lastRow = null; // without positions: descriptions continue on the next lines
  let continued = 0;
  let tableRows = 0; // rows since the last table header (0 after a closing line)
  let beforeFirstRow = false; // between a table header and its first row
  let foreign = false; // inside a non-SGD section (amounts aren't in SGD)

  for (const line of lines) {
    const text = line.text.replace(/\s+$/, '');
    const trimmed = text.trimStart();
    const amounts = tailAmounts(text);

    // "CURRENCY: US DOLLAR", "SAVINGS (USD) - TRANSACTION DETAILS", "Balance Brought Forward USD 10.00".
    const currency = text.match(/CURRENCY:\s*(.+)$/i)?.[1] ||
      text.match(/\((USD|EUR|GBP|JPY|AUD|MYR|HKD|CNY)\)\s*-\s*TRANSACTION/i)?.[1] ||
      text.match(/Brought Forward\s+([A-Z]{3})\s/i)?.[1];
    if (currency) foreign = !/^(SGD|SINGAPORE DOLLAR)/i.test(currency.trim());
    else if (/\(SGD\)\s*-\s*TRANSACTION/i.test(text)) foreign = false;

    if (SECTION_END_RE.test(text)) {
      active = false;
      lastRow = null;
      tableRows = 0;
      continue;
    }

    // Column headers like "Date  Description  Withdrawal  Deposit  Balance".
    const moneyCols = DEBIT_HEADER_RE.test(text) && CREDIT_HEADER_RE.test(text);
    const descCol = DESC_HEADER_RE.test(text) && /\bamount\b/i.test(text) && /\bdate\b/i.test(text);
    if ((moneyCols || descCol) && !amounts.length && !matchDate(trimmed)) {
      active = true;
      lastRow = null;
      tableRows = 0;
      beforeFirstRow = true;
      if (moneyCols && line.cells.length) {
        columns = {
          debitX: xAt(line, text.match(DEBIT_HEADER_RE).index),
          creditX: xAt(line, text.match(CREDIT_HEADER_RE).index),
        };
      }
      const dm = text.match(/\bdescription\b/i) || text.match(DESC_HEADER_RE);
      if (dm && line.cells.length) descX = line.cells.filter((c) => c.start <= dm.index).at(-1)?.x ?? null;
      // "POSTED DATE  TRANSACTION DATE": the second date is when you spent.
      const posted = text.search(/\bpost(ed|ing)? date\b/i);
      const spent = text.search(/\btrans(action)? date\b/i);
      useSecondDate = posted !== -1 && spent > posted;
      if (line.page != null && typeof line.y === 'number') headerY[line.page] = line.y;
      continue;
    }
    if (!active || foreign) continue;

    if (OPENING_RE.test(text) && amounts.length) {
      balance = parseAmount(amounts[amounts.length - 1].raw).value;
      lastRow = null;
      tableRows = 0;
      continue;
    }

    const hit = matchDate(trimmed);
    // "MYR 10.00" under a description is the foreign amount, not a row.
    const currencyOnly = !hit && amounts.length && /^[A-Z]{3}$/.test(text.slice(0, amounts[0].index).trim());

    if (!amounts.length || currencyOnly) {
      const x = line.cells[0]?.x;
      const usable =
        trimmed &&
        trimmed.length <= 70 &&
        !hit &&
        !NOISE_RE.test(trimmed) &&
        /[a-z]{2}/i.test(trimmed) &&
        (descX == null || x == null || x >= descX - 8);
      if (positioned) {
        if (usable && typeof line.y === 'number')
          loose.push({ page: line.page, y: line.y, text: trimmed, after: tableRows ? rows.at(-1) : null, beforeFirstRow });
      } else if (usable && lastRow && continued < 2) {
        lastRow.parts.push({ text: trimmed });
        continued++;
      } else {
        lastRow = null;
      }
      continue;
    }
    lastRow = null;

    let rest = trimmed;
    let date = null;
    if (hit) {
      date = buildDate(hit, order, end);
      rest = rest.slice(hit.length).trimStart();
      // Credit cards often print a second (posting) date.
      const second = matchDate(rest);
      if (second && second.length < rest.length) {
        if (useSecondDate) date = buildDate(second, order, end) || date;
        rest = rest.slice(second.length).trimStart();
      }
    }
    if (!date) {
      // Some banks print the date only once per day; reuse it for lines that
      // clearly look like a transaction.
      if (!lastDate) continue;
      date = lastDate;
    }
    if (SKIP_RE.test(rest)) {
      tableRows = 0; // e.g. "Balance Carried Forward": nothing below belongs to a row
      continue;
    }

    const own = text.slice(text.length - rest.length, amounts[0].index).replace(/\s+/g, ' ').trim();
    if (!positioned && !/[a-z]/i.test(own)) continue;
    lastDate = date;

    const first = parseAmount(amounts[0].raw, plusMode);
    const newBalance = amounts.length >= 2 ? parseAmount(amounts[amounts.length - 1].raw).value : null;
    let credit = first.credit;
    if (!first.marked) {
      if (balance !== null && newBalance !== null && Math.abs(Math.abs(newBalance - balance) - first.value) < 0.011) {
        credit = newBalance > balance;
      } else if (columns && columns.debitX != null && columns.creditX != null) {
        const x = xAt(line, amounts[0].index + amounts[0].raw.search(/\d/));
        if (x != null) credit = Math.abs(x - columns.creditX) < Math.abs(x - columns.debitX);
      } else {
        credit = CREDIT_WORDS_RE.test(own);
      }
    }
    if (newBalance !== null) balance = newBalance;
    if (!first.value) continue;

    const row = { date, amount: first.value, credit, page: line.page, y: line.y, parts: own ? [{ text: own, y: line.y }] : [] };
    rows.push(row);
    lastRow = row;
    continued = 0;
    tableRows++;
    beforeFirstRow = false;
  }

  // Where do descriptions sit? If text appears between a table header and its
  // first row, rows are centred on their description (lines above and below);
  // otherwise the description starts on the date line and continues below.
  const centred = loose.some((l) => l.beforeFirstRow);
  for (const l of loose) {
    if (headerY[l.page] != null && l.y >= headerY[l.page]) continue;
    if (!centred) {
      if (l.after && l.after.page === l.page && l.after.parts.length < 6) l.after.parts.push({ text: l.text, y: l.y });
      continue;
    }
    let best = null;
    for (const r of rows) {
      if (r.page !== l.page) continue;
      const d = Math.abs(r.y - l.y);
      if (d <= 40 && (!best || d < best.d)) best = { r, d };
    }
    if (best) best.r.parts.push({ text: l.text, y: l.y });
  }

  const holders = detectHolders(lines);
  const seen = new Map();
  const txns = [];
  for (const r of rows) {
    const parts = positioned ? [...r.parts].sort((a, b) => b.y - a.y) : r.parts;
    const raw = parts.map((p) => p.text).join(' ');
    const description = cleanDescription(raw, holders);
    if (!/[a-z]/i.test(description)) continue;
    const key = `${r.date}|${description}|${r.amount}|${r.credit}`;
    const n = (seen.get(key) || 0) + 1;
    seen.set(key, n);
    const txn = { id: `${key}|${n}`, date: r.date, description, amount: r.amount, type: r.credit ? 'credit' : 'debit', source };
    // Money moved between your own accounts isn't spending or income.
    if (isOwnTransfer(decodeEntities(raw), holders)) txn.ignored = true;
    txns.push(txn);
  }
  return txns;
}

// Which bank account a statement is from, e.g. "DBS", "DBS Credit Card", "MariBank",
// or a DBS account's alias.
export function detectAccount(input) {
  // DBS prints "POSB Biz Reg No." in every footer, so ignore that.
  const text = input
    .map((l) => toLine(l).text)
    .slice(0, 80)
    .join('\n')
    .replace(/POSB Biz Reg No\.?/gi, '');
  const bank = /mari\s?bank|mari invest|mari savings/i.test(text)
    ? 'MariBank'
    : /\bposb\b/i.test(text)
      ? 'POSB'
      : /\bdbs\b|development bank of singapore/i.test(text)
        ? 'DBS'
        : '';
  const card = /credit card|card statement|minimum payment|credit limit/i.test(text);
  // DBS/POSB deposit statements name the account by its alias: "My Account (Bills)".
  const alias = bank !== 'MariBank' && !card && text.match(/My Account\s*\(([^)]+)\)/i)?.[1].trim();
  if (alias) return alias;
  return [bank, card ? 'Credit Card' : ''].filter(Boolean).join(' ');
}

// The month a statement covers ("2026-12"): the month most of its
// transactions fall in, or else the statement's own date.
export function statementMonth(transactions, input) {
  const counts = {};
  for (const t of transactions) counts[t.date.slice(0, 7)] = (counts[t.date.slice(0, 7)] || 0) + 1;
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  if (best) return best[0];
  const lines = input.map(toLine);
  const end = detectStatementEnd(lines, detectNumericOrder(lines));
  return end ? `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}` : null;
}
