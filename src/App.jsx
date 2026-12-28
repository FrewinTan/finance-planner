import { useMemo, useRef, useState } from 'react';
import { BudgetIcon, ChartIcon, FileIcon, HomeIcon, ListIcon, WalletIcon } from './components/Icons.jsx';
import { MenuContext } from './lib/menus.js';
import { usePersistentState, clearBrowserCopy, currentMonth, monthLabel, shiftMonth, draftBatch, batchName, expenseCategories, fallbackExpense } from './lib/store.js';
import { INCOME_CATEGORIES, categorize, merchantKey, isNotCounted } from './lib/categorize.js';
import { mentionsAccount } from './lib/parseStatement.js';
import { announceSignedOut } from './lib/session.js';
import Dashboard from './components/Dashboard.jsx';
import Statements from './components/Statements.jsx';
import Transactions from './components/Transactions.jsx';
import Budget from './components/Budget.jsx';
import Investments from './components/Investments.jsx';

const TAB_ICONS = { Dashboard: HomeIcon, Budget: BudgetIcon, Statements: FileIcon, Transactions: ListIcon, Investments: ChartIcon };
const TABS = Object.keys(TAB_ICONS);
const CURRENCY = 'SGD';

export default function App({ session }) {
  const [state, setState, sync] = usePersistentState();
  const [tab, setTabState] = useState(() => TABS.find((t) => `#${t.toLowerCase()}` === location.hash) || 'Dashboard');
  const setTab = (t) => {
    setTabState(t);
    window.scrollTo(0, 0);
    history.replaceState(null, '', `#${t.toLowerCase()}`);
  };
  const latest = state.transactions.reduce((m, t) => (t.date > m ? t.date : m), '').slice(0, 7);
  const [month, setMonth] = useState(latest || currentMonth());

  const fmt = useMemo(() => {
    const f = new Intl.NumberFormat(undefined, { style: 'currency', currency: CURRENCY });
    return (n) => f.format(n);
  }, []);

  const update = (patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));

  // Adds parsed transactions, skipping ones already imported. Returns the count added.
  // ownAccounts: your account numbers found in the statements; transfers to or
  // from them are moving your own money, so they start out not counted.
  // New transactions join the upload waiting to be saved (started if needed).
  // files: the statements they came from, listed on the Transactions tab.
  // replace: re-extracting, so the waiting upload's rows read from statements
  // (not ones added by hand) and its file list are swapped for these.
  const addTransactions = (parsed, ownAccounts = [], files = [], { replace = false } = {}) => {
    const own = [...new Set([...(state.ownAccounts || []), ...ownAccounts])];
    const notCounted = (t) => isNotCounted(t.description) || mentionsAccount(t.description, own);
    const draftId = draftBatch(state)?.id;
    const replaced = (t) => replace && t.batchId === draftId && !t.id.startsWith('manual|');
    const seen = new Set(state.transactions.filter((t) => !replaced(t)).map((t) => t.id));
    const fresh = [];
    for (const t of parsed) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      let category = t.category || categorize(t.description, t.type, state.rules, state.customCategories);
      // A category you've deleted goes to your fallback instead.
      if (t.type === 'debit' && !expenseCategories(state).includes(category)) category = fallbackExpense(state);
      if (t.type === 'credit' && INCOME_CATEGORIES.includes(category) && state.hiddenCategories?.includes(category)) category = 'Miscellaneous';
      fresh.push({ ...t, category, ignored: t.ignored ?? notCounted(t) });
    }
    const newBatch = { id: `batch|${Date.now()}`, name: '', createdAt: new Date().toISOString(), saved: false, files: [] };
    setState((s) => {
      const draft = draftBatch(s) || newBatch;
      const batch = { ...draft, files: replace ? files : [...draft.files, ...files] };
      const kept = replace ? s.transactions.filter((t) => !(t.batchId === draft.id && !t.id.startsWith('manual|'))) : s.transactions;
      const ids = new Set(kept.map((t) => t.id));
      const batches = [...(s.batches || []).filter((b) => b.id !== draft.id), batch];
      const added = fresh.filter((t) => !ids.has(t.id)).map((t) => ({ ...t, batchId: batch.id }));
      // Earlier uploads may mention accounts we've only now learned are yours.
      const existing = kept.map((t) =>
        !t.ignored && !t.countEdited && mentionsAccount(t.description, own) ? { ...t, ignored: true } : t,
      );
      if (!replace && !added.length && !files.length) return { ...s, ownAccounts: own, transactions: existing };
      return { ...s, ownAccounts: own, batches, transactions: [...existing, ...added] };
    });
    return fresh.length;
  };

  const updateTransaction = (id, patch) =>
    setState((s) => {
      const target = s.transactions.find((t) => t.id === id);
      if (!patch.category || !target) {
        const extra = 'ignored' in patch ? { countEdited: true } : {};
        return { ...s, transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch, ...extra } : t)) };
      }
      // Changing a category teaches a rule for that merchant and applies it to
      // matching transactions you haven't categorised by hand.
      const key = merchantKey(target.description);
      const category = patch.category;
      const transactions = s.transactions.map((t) => {
        if (t.id === id) return { ...t, category, manualCategory: true };
        if (key && !t.manualCategory && merchantKey(t.description) === key) return { ...t, category };
        return t;
      });
      return { ...s, transactions, rules: key ? { ...s.rules, [key]: category } : s.rules };
    });

  // Files the upload waiting to be saved as a batch on the Transactions tab. Returns its name.
  const saveBatch = () => {
    const draft = draftBatch(state);
    if (!draft) return '';
    const name = draft.name || batchName(draft.files, state.transactions.filter((t) => t.batchId === draft.id));
    setState((s) => ({
      ...s,
      batches: s.batches.map((b) => (b.id === draft.id ? { ...b, name, saved: true, savedAt: new Date().toISOString() } : b)),
    }));
    draftFiles.current = [];
    return name;
  };

  // The PDFs of the upload waiting to be saved, kept in memory (never stored) so
  // they can be re-extracted this session. Cleared on Save.
  const draftFiles = useRef([]);
  const rememberFiles = (files) => {
    const names = new Set(files.map((f) => f.name));
    draftFiles.current = [...draftFiles.current.filter((f) => !names.has(f.name)), ...files];
  };

  const signOut = async () => {
    if (sync.status !== 'saved' && !window.confirm("Some changes aren't saved yet and will be lost. Sign out anyway?")) return;
    const res = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    if (!res?.ok) return window.alert("Couldn't sign out: the server isn't answering.");
    clearBrowserCopy();
    announceSignedOut();
  };

  const shared = { state, update, fmt, month, setMonth };

  return (
    <MenuContext.Provider value={{ state, update }}>
    <div className="app">
      <header className="topbar">
        <h1 className="brand">
          <span className="brand-mark"><WalletIcon size={22} /></span>
          Finance Planner
        </h1>
        <nav className="tabs" role="tablist">
          {Object.entries(TAB_ICONS).map(([t, Icon]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              <span className="tab-icon"><Icon /></span>
              {t}
            </button>
          ))}
        </nav>
        <div className="topbar-right">
          <SaveStatus sync={sync} />
          <div className="month-picker" aria-label="Month">
            <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">‹</button>
            <span>{monthLabel(month)}</span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">›</button>
          </div>
          {session.required && <button onClick={signOut}>Sign out</button>}
        </div>
      </header>

      <main>
        {tab === 'Dashboard' && <Dashboard {...shared} goTo={setTab} />}
        {tab === 'Statements' && (
          <Statements
            {...shared}
            addTransactions={addTransactions}
            updateTransaction={updateTransaction}
            saveBatch={saveBatch}
            draftFiles={draftFiles}
            rememberFiles={rememberFiles}
            goTo={setTab}
          />
        )}
        {tab === 'Transactions' && <Transactions {...shared} updateTransaction={updateTransaction} goTo={setTab} />}
        {tab === 'Budget' && <Budget {...shared} />}
        {tab === 'Investments' && <Investments {...shared} goTo={setTab} />}
      </main>
      <footer>
        Statement PDFs are read in this browser and never uploaded. Your data is saved{' '}
        {session.storage === 'cloud' ? 'to your own cloud database' : 'on this computer (data/finance.sqlite)'}. Investment prices
        come from Yahoo Finance: only the ticker symbols are sent.
      </footer>
    </div>
    </MenuContext.Provider>
  );
}

// Whether your changes have reached the database.
function SaveStatus({ sync }) {
  const time = sync.savedAt ? new Date(sync.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  const text = {
    loading: 'Loading…',
    saving: 'Saving…',
    saved: 'Saved',
    offline: 'Not saved: server offline',
  }[sync.status];
  const title = {
    loading: 'Reading your data',
    saving: 'Saving your changes',
    saved: time ? `Saved at ${time}` : 'Saved',
    offline: "The server isn't answering. Your changes are kept in this browser and will be saved once it's back.",
  }[sync.status];
  return (
    <span className={`save-status ${sync.status}`} title={title} role="status">
      <span className="save-dot" aria-hidden="true" />
      {text}
    </span>
  );
}
