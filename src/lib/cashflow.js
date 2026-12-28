import { totalIncome, spendingByCategory, shiftMonth } from './store.js';

// The periods the cashflow cards can show.
export const PERIODS = [
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
  { value: 'year', label: 'This year' },
];

// The period both cashflow cards show, saved with your settings.
export const cashflowPeriod = (state) => state.settings?.cashflowPeriod || '6';

// Income and expenses for each month of the period ending at `month`.
export function cashflowData(state, month, period) {
  const months =
    period === 'year'
      ? Array.from({ length: 12 }, (_, i) => `${month.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`)
      : Array.from({ length: +period }, (_, i) => shiftMonth(month, i + 1 - +period));
  return months.map((m) => ({
    m,
    income: Math.max(0, totalIncome(state, m)),
    expense: Math.max(0, Object.values(spendingByCategory(state.transactions, m, state.customIncome)).reduce((a, b) => a + b, 0)),
  }));
}
