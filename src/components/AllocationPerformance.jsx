import { holdingStats } from '../lib/portfolio.js';
import { percent } from '../lib/chart.js';
import Select from './Select.jsx';

const GROUPS = [
  { value: 'holding', label: 'By holding' },
  { value: 'brokerage', label: 'By brokerage' },
];

// How each part of your portfolio has done since you bought it: one column per
// holding (or brokerage), its height the gain or loss, against a hatched track.
export default function AllocationPerformance({ state, update, fmt }) {
  const by = state.settings?.allocationBy || 'holding';
  const setBy = (v) => update((s) => ({ settings: { ...s.settings, allocationBy: v } }));

  const groups = {};
  for (const h of state.holdings) {
    if (!Number(h.qty)) continue;
    const s = holdingStats(h, state.quotes);
    if (s.valueBase == null) continue;
    const name = by === 'brokerage' ? h.brokerage || 'No brokerage' : h.symbol;
    const g = (groups[name] ||= { name, value: 0, cost: 0 });
    g.value += s.valueBase;
    g.cost += s.costBase;
  }
  const rows = Object.values(groups)
    .map((g) => ({ ...g, pct: g.cost ? (g.value - g.cost) / g.cost : 0 }))
    .sort((a, b) => b.value - a.value);
  const most = Math.max(0.01, ...rows.map((r) => Math.abs(r.pct)));

  return (
    <section className="card allocation">
      <div className="card-head">
        <h3>Allocation performance</h3>
        <Select value={by} onChange={setBy} options={GROUPS} aria-label="Group holdings" />
      </div>
      {rows.length === 0 ? (
        <p className="empty">Add a holding to see how it's doing.</p>
      ) : (
        <ul className="alloc-cols">
          {rows.map((r) => {
            const h = Math.max(0.1, Math.abs(r.pct) / most);
            return (
              <li key={r.name} title={`${r.name}: ${fmt(r.value)}, cost ${fmt(r.cost)}`}>
                <div className="alloc-track">
                  <div className={`alloc-fill ${r.pct < 0 ? 'bad' : 'good'} ${h < 0.24 ? 'short' : ''}`} style={{ height: `${h * 100}%` }}>
                    <span>{percent(r.pct, 0)}</span>
                  </div>
                </div>
                <span className="alloc-name">{r.name}</span>
                <span className="alloc-sub">{fmt(r.value)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
