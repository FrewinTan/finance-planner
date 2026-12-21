import { categorySlot } from '../lib/categorize.js';
import { monthLabel } from '../lib/store.js';
import Donut from './Donut.jsx';

// Donut of counted spending by category for one month.
export default function SpendingPie({ spent, categories, custom, fmt, month }) {
  const segments = [...new Set([...categories, ...Object.keys(spent)])].map((name) => ({
    name,
    amount: Math.max(0, spent[name] || 0),
    slot: categorySlot(name, custom),
  }));
  const any = segments.some((s) => s.amount > 0);

  return (
    <section className="card">
      <h2>Spending breakdown · {monthLabel(month)}</h2>
      {any ? (
        <Donut segments={segments} fmt={fmt} label={`Spending in ${monthLabel(month)}`} />
      ) : (
        <p className="empty">Nothing counted this month.</p>
      )}
    </section>
  );
}
