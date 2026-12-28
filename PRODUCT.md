# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primarily the owner: one person in Singapore managing their own money. Secondarily, other people in
Singapore who clone the open-source repository and run their own private copy, on their computer or on
their own Vercel and Neon deployment. Each copy has exactly one user; there are no shared accounts,
households or roles.

The jobs, in the owner's own rhythm:
- **Monthly import:** at a computer, upload the month's bank statements, check what was read, fix
  categories, link friends' paybacks to bills, and save the upload.
- **Planning sessions:** at the start of a month, set projected income per source, a budget per category,
  and savings goals.
- **Quick phone checks:** during the month, glance at the dashboard, budget or investments on a phone.
- **Investment tracking:** check holdings and live prices, record sales, and work through a buy and sell
  plan.

## Product Purpose

A private budgeting dashboard for one person: drop in bank statements and see spending, budget, savings
goals and investments in one place. Success is knowing where the month's money went and what is left,
without handing statements or financial data to a third party.

## Positioning

Statements never leave the browser: PDFs are read on the device and never uploaded. Data lives in a
database the user owns: a SQLite file on their computer, or their own Neon database when hosted. It is
built for Singapore: it reads DBS, POSB and MariBank statements and totals everything in SGD. There is no
service, account provider or company in between.

## Operating Context

- Desktop browser for imports and planning; phone browser (often added to the Home Screen) for checks.
  On a phone, tabs move to the bottom and table rows become cards or compact rows.
- Inputs: text-based PDF bank statements (password-protected ones prompt for the password). Scanned,
  image-only PDFs are not supported.
- Prices and exchange rates come from Yahoo Finance's unofficial quote endpoint through the app's own
  server; only ticker symbols are sent.
- Hosted copies sit behind a password plus a 6-digit authenticator code; sessions last 14 days.

## Capabilities and Constraints

- Tabs: Dashboard, Budget, Statements, Transactions, Investments.
- Dashboard cards can be reordered, resized and hidden (Customize); savings goals live on the Dashboard,
  and a goal named like Investments or Portfolio follows the holdings' value.
- Statements: parsed transactions wait as an unsaved upload until **Save** files them on Transactions.
  Every cell is editable; unticking a row leaves it out of totals; **Re-extract** rereads the PDFs, which
  are kept in memory only.
- Transactions: uploads grouped, renamable and deletable; bulk select to count, not count, categorise or
  delete. Changing a category teaches a rule for that merchant.
- Paybacks: a friend's transfer is linked to one or more bills, so each bill counts only the user's share;
  any surplus counts as income.
- Budget: projected income per source and a budget per category; categories and income sources can be
  added, hidden or deleted.
- Investments: holdings in their own currency, valued in SGD; realised and unrealised P&L; sales can be
  undone; a buy and sell plan grouped by type, with import from spreadsheet lines.
- Saving: each part of the data is saved shortly after a change, with a status in the top bar (Saved,
  Saving…, Not saved: server offline); the browser keeps a copy while the server is unreachable; backups
  are taken at most every 6 hours.
- Vercel limits a single save to 4.5 MB.
- Terminology used in the product: upload, statement, payback, counted / not counted, projected income,
  planned savings, holdings, realised and unrealised P&L, lifetime value, investment plan.

## Brand Commitments

- Name: Finance Planner.
- Voice: plain and direct, as in the README and interface copy; explains what happens to the user's data.

## Evidence on Hand

- Screenshots with made-up data: `docs/dashboard.png`, `docs/transactions.png`, `docs/budget.png`,
  `docs/investments.png`, `docs/phone.png`.
- Tests use made-up data only (`tests/`).
- No testimonials, user counts, press or benchmarks exist; do not invent any.

## Product Principles

1. **Privacy by construction.** Statements stay on the device and data stays in the user's own database;
   say plainly where data goes.
2. **The numbers are the product.** Figures must be correct, legible and quick to read; nothing gets in
   the way of reading them.
3. **Fit the user's rhythm.** Make the monthly import and planning sessions thorough at a desk, and the
   phone check-in fast.
4. **Nothing is lost silently.** Unsaved changes, hidden categories and destructive actions are always
   visible, explained and reversible where possible.
5. **One person, no overhead.** No accounts, sharing or settings beyond what a single user needs.
