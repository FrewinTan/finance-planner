# Finance Planner

A private budgeting dashboard for one person. Drop in your bank statements, and see your spending,
budget, savings goals and investments in one place. It runs on your own computer, or online behind a
password and an authenticator code.

![Dashboard with income, expenses, savings, investments and cashflow](docs/dashboard.png)

*All pictures use made-up data.*

- **Statements stay with you.** PDFs are read in your browser and never uploaded.
- **Your own database.** A file on your computer, or your own Neon database when hosted.
- **Works on your phone.** Tables turn into cards and the tabs move to the bottom.

Built for Singapore: it reads DBS, POSB and MariBank statements and totals everything in SGD.
Statements from other banks may work, as long as the PDF contains text.

## What it does

### Transactions
Each upload is grouped, categorised and editable. When a friend pays you back, link the transfer to the
bill so only your share counts.

![Transactions table with a payback linked to a dinner](docs/transactions.png)

### Budget
Set the income you expect and a budget per category, then see what's left as the month goes on.
Add your own categories and income sources, and hide the ones you don't use.

![Budget page with projected income and category budgets](docs/budget.png)

### Investments
Live prices from Yahoo Finance, realised and unrealised profit, and a plan of what to buy or sell next.

![Investments page with holdings and an investment plan](docs/investments.png)

### On your phone

Tables turn into compact rows: tap a stock for its details, or swipe a category left to delete it.

![Dashboard, budget and investments on a phone](docs/phone.png)

## Get started

You need [Node](https://nodejs.org) 22.13 or later.

```sh
git clone https://github.com/FrewinTan/finance-planner.git
cd finance-planner
npm install
npm run dev      # open the printed http://localhost:5173 link
npm test
```

Nothing else to set up: your data is saved in `data/finance.sqlite` on your computer.

## Sign-in

Sign-in needs a password and, as a second factor, a 6-digit code from Microsoft Authenticator (any
authenticator app works). It's off on your own computer until you set it up, and required online.

```sh
npm run setup-auth                 # choose a password, link your phone
npm run setup-auth -- --password   # change only the password
npm run setup-auth -- --phone      # link a new phone
```

The script asks for a password (typing is hidden) and shows a QR code. In Microsoft Authenticator choose
**+ → Other account** and scan it. Once a code from your phone checks out, `PASSWORD_HASH` and `TOTP_SECRET`
are saved to `.env.local`. The password itself isn't stored anywhere. After any change, update the same two
values in Vercel; every device is then signed out.

- You stay signed in for 14 days. **Sign out** also clears the browser's copy of your data. When a session
  simply runs out, that copy stays in the browser, so sign out on shared computers.
- Each code works once. Five failed sign-ins lock it for 15 minutes, doubling for every five more, up to a
  day. To unlock it yourself, run `UPDATE auth SET fails = 0, locked_until = 0` on the database.
- Forgot the password or lost your phone? Run the matching command above.

## Deploy

**This puts your financial data online**, in a database only your deployment can reach. Vercel has no
permanent disk, so the SQLite file can't be used there and [Neon](https://neon.tech) (hosted Postgres) is used instead.
Without it, the deployed app refuses to open.

1. Run `npm run setup-auth` if you haven't.
2. Create a Neon project and put its connection string in `.env.local` as `DATABASE_URL` (see
   `.env.example`). `npm run dev` now uses that database too. Pick the region closest to your Vercel one.
3. Run `npm run copy-to-cloud` to copy your local data into it. Do this before opening the deployed app.
4. Push your copy to a GitHub repository and import it in Vercel. Your data and `.env.local` are ignored by git, so neither is pushed. The settings are in `vercel.json`.
5. In Vercel → Settings → Environment Variables, add `PASSWORD_HASH`, `TOTP_SECRET` and
   `DATABASE_URL`, then redeploy.

Vercel limits a single save to 4.5 MB, which is many thousands of transactions. Yahoo Finance may limit
requests from Vercel's servers more than from your home.

## How data is saved

- Each part of your data (transactions, budgets, plan, …) is a row of the `state` table, saved a moment
  after you change it. The top bar shows **Saved**, **Saving…** or **Not saved: server offline**.
- The browser keeps a copy too. If the server is down, changes wait there and are saved once it's back.
- The `backups` table keeps a copy of everything, taken at most every 6 hours (the newest 30 are kept).
  `GET /api/state/backups` lists them; `POST /api/state/restore` with `{ "id": … }` puts one back.
- To back up the local file yourself, copy `data/finance.sqlite` while the server is stopped. Set
  `FINANCE_DB=/path/to/file.sqlite` to use another file.
- `data/`, `statements/` and `.env.local` are ignored by git and by Vercel.

## Code

- `src/`: the React app. `src/lib/` holds the logic (statement parsing, categories, totals, prices).
- `server/`: the API, database and sign-in, shared by the local server (`vite.config.js`) and Vercel
  (`api/index.js`).
- `scripts/`: the two setup commands above. `tests/`: all with made-up data.

## Tabs
- **Dashboard**: income, spending, savings, budget used, investment total, cashflow, savings goals, spending by category.
- **Statements**: drop PDF statements in (password-protected ones prompt for the password). The statement's
  month and bank (DBS, POSB, MariBank) are read automatically. New transactions are listed with
  Date, Description, Type (Income / Expense / Payback), Category, Account, Amount; every cell is editable and
  unticking a row leaves it out of your totals. *Save* files them as one upload on the Transactions tab.
- **Transactions**: your saved uploads, each grouping the statements uploaded together.
- **Budget**: projected income for the month, and a budget per category (the starting
  amounts are `DEFAULT_BUDGET` in `src/lib/store.js`). Categories and income sources can be added, hidden (**Edit**) or deleted (the bin next to your own ones under **Edit**, or swipe left on a phone).
- **Investments**: holdings, their current value, what you've sold, and your buy / sell plan.

On a phone the tabs sit along the bottom and each table row becomes a card. On Investments, tap a stock to see its details, edit it or sell it. To have it as an app, open the
site in Safari or Chrome and choose **Add to Home Screen**.

## If a statement isn't recognised
The upload result shows "No transactions recognised" with the text that was read.
Parsing rules live in `src/lib/parseStatement.js`; keywords for auto-categories in
`src/lib/categorize.js`. Scanned (image-only) PDFs aren't supported.

## Paybacks

When friends pay you back, set the incoming transfer's Type to **Payback** and pick the bills it covers (one or more). The money goes to the bills oldest first, each up to what is still owed; the bills then count only your share (in their own month). Anything left over counts as income (Miscellaneous).

## Statements and Transactions

Upload PDFs on the **Statements** tab and check what was read. New transactions gather there (and already count in your totals) until you press **Save**, which files them as one upload on the **Transactions** tab. There each upload lists its statements and can be opened to edit, renamed or deleted. Transactions from before uploads were grouped appear as "Earlier uploads".

**Ticking rows**: press a tick box to flip it, and keep the button down while dragging to give every row you pass the same state. Shift-click another row to set every row in between (inclusive). **Select** (top right of the table) works like Edit on a phone: tap or drag across rows to pick them, shift-click for a range, then Count, Don't count, set a Category or Delete them all from the bar at the bottom. Esc or Done leaves select mode.

**Re-extract** reads the statements in the unsaved upload again and replaces their rows with a fresh read (rows you added by hand stay; edits to the others are lost). The PDFs are only kept in memory, never saved, so after reloading the page it asks you to choose them again.

## Income

On the **Budget** tab, enter the income you expect for the month, per source, in the **Projected income** table. The card at the top shows the total, and the table shows what has come in so far. The budget plans against that until the month ends; after that it uses the actual income read from your statements.

**+ Add source** adds your own. On a phone, swiping one left and pressing **Delete** deletes it, moving its transactions to Miscellaneous, which always stays. **Edit** above the table picks which income sources to show. A hidden source still appears in a month that has money in it, so the totals always add up.

**Edit** above the budget table does the same for expense categories, and so does **Edit list…** in a transaction's Category menu. Hiding one moves nothing: it still appears in a month you spent on it, and in other months its budget is kept but not counted. On a phone, swiping a category left and pressing **Delete** deletes it instead, moving its transactions to Others.

## Dashboard layout

Press **Customize** on the Dashboard to arrange it: drag cards (or use ← →) to reorder, ⇔ to change a card's width, × to hide it. Hidden cards wait in the **Add cards** tray, shown as they'd look: press **+** on one, or drag it onto the dashboard where you want it; **Reset** restores the default layout. The **Investment total** card shows what your holdings are worth now, with your gain overall and today. The layout is saved with your other data.

## Savings goals

On the Dashboard. Add a goal with a name and a target, then open it to add or take out money. **Edit** changes its name, target or icon, or deletes it. A goal named like *Investments* or *Portfolio* follows what your holdings are worth now, instead of an amount you enter.

## Investments

Add each holding with its Yahoo Finance symbol (e.g. `ES3.SI` for an SGX fund, `AAPL`, `VOO`, `BTC-USD`), the quantity and the price you paid per unit, in the holding's own currency. Current prices and exchange rates come from Yahoo Finance: they refresh when you open the Dashboard or this tab (if older than 5 minutes) or with **Refresh prices**. Values and gains are shown in SGD at today's exchange rate.

There is one row per stock. Adding more of a stock you already hold adds to its row, at the average price paid; bought at another brokerage, the row names both.

**Sell** records a sale: how many, at what price and when. A stock you've sold out of leaves the table. What its sales made is kept as **Realised P&L**, in SGD at the exchange rate when you recorded it: in the stock's row while you hold it (or buy it again), otherwise on the line under the table. Press the figure to list the sales or undo one. **Unrealised P&L** is the gain on what you still hold. **×** takes a holding away without recording a sale, for ones added by mistake.

**Lifetime portfolio value** is what you hold now plus everything your sales brought in, and **Lifetime gain** is unrealised plus realised. Money from sales that you invest again counts in both parts of the lifetime value, so it can be more than you have. A sale isn't added to your income.

Prices are fetched through the app's server, because browsers can't call Yahoo directly. Only ticker symbols are sent. Yahoo's quote endpoint is free but unofficial, so it may change or limit requests.

### Investment plan

Below the holdings, list what you mean to buy or sell, grouped by type (e.g. Dividend stocks). Columns: Stock, Brokerage (pick from the list; **Edit list…** at the bottom of the menu hides the ones you don't use. All of them are in `BROKERAGES` in `src/lib/portfolio.js`), Buy / Sell (click the pill to switch; buy is green, sell is red), Currency, Buy price (your target), Qty, Cost in SGD, Price now (green once a buy is at or below its price, or a sell at or above), Bought (how much your holdings already cover), and Note. **Bought** opens the Add holding form filled in from the plan. Everything but the symbol can be edited in the row.

**+ Add stock** at the end of a group opens a row to fill in: Enter (or clicking away with a symbol typed) adds it, Escape or clicking away empty cancels. **+ Add group** does the same with a group name.

**Import** takes one line per stock, comma- or tab-separated (so a spreadsheet paste works): `Type, Brokerage, Symbol, Strategy, Note`, where the strategy reads like `Buy 100 Shares@$2.50`.
