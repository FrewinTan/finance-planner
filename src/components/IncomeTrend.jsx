import { useState } from 'react';
import { currentMonth, incomeEntries, monthLabel } from '../lib/store.js';
import { dayLabel, percent, smoothPath, useWidth } from '../lib/chart.js';
import Select from './Select.jsx';

const HEIGHT = 128;
const PAD = 10; // keeps the line's ends and the dot inside the chart

const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// The days a period covers, ending on `end`, and the same span just before it.
function windows(period, month, end) {
  let start;
  if (period === 'month') start = new Date(+month.slice(0, 4), +month.slice(5) - 1, 1);
  else start = addDays(new Date(end.getFullYear(), end.getMonth() - Number(period), end.getDate()), 1);
  const days = Math.round((end - start) / 86400000) + 1;
  const prevStart = period === 'month' ? new Date(start.getFullYear(), start.getMonth() - 1, 1) : addDays(start, -days);
  return { start, days, prevStart, prevEnd: period === 'month' ? addDays(prevStart, days - 1) : addDays(start, -1) };
}

// Income over a period: the total, how it compares with the period before, and
// a line of the running total, day by day.
export default function IncomeTrend({ state, update, fmt, month }) {
  const period = state.settings?.incomePeriod || 'month';
  const setPeriod = (p) => update((s) => ({ settings: { ...s.settings, incomePeriod: p } }));
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const isCurrent = month === currentMonth();
  const end = isCurrent ? new Date() : new Date(+month.slice(0, 4), +month.slice(5), 0);
  const end0 = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const { start, days, prevStart, prevEnd } = windows(period, month, end0);

  const byDay = {};
  for (const e of incomeEntries(state.transactions, state.customIncome)) byDay[e.date] = (byDay[e.date] || 0) + e.amount;
  const sum = (from, to) => Object.entries(byDay).reduce((s, [d, v]) => (d >= key(from) && d <= key(to) ? s + v : s), 0);

  let running = 0;
  const points = Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    running += byDay[key(d)] || 0;
    return { day: key(d), total: running };
  });
  const total = running;
  const before = sum(prevStart, prevEnd);
  const change = before > 0 ? (total - before) / before : null;

  const max = Math.max(1, ...points.map((p) => p.total));
  const x = (i) => PAD + (days > 1 ? (i / (days - 1)) * (width - PAD * 2) : 0);
  const y = (v) => PAD + (1 - Math.max(0, v) / max) * (HEIGHT - PAD * 2);
  const pts = points.map((p, i) => [x(i), y(p.total)]);
  const line = smoothPath(pts);

  const periods = [
    { value: 'month', label: isCurrent ? 'This month' : monthLabel(month) },
    { value: '3', label: 'Past 3 months' },
    { value: '12', label: 'Past 12 months' },
  ];
  const against = period === 'month' ? 'vs last month' : `vs the ${period} months before`;

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left - PAD) / (r.width - PAD * 2);
    setHover(Math.max(0, Math.min(days - 1, Math.round(f * (days - 1)))));
  };

  return (
    <section className="card income-trend">
      <div className="card-head">
        <h3>Income over time</h3>
        <Select value={period} onChange={setPeriod} options={periods} aria-label="Income period" />
      </div>
      <div className="it-body">
        <div className="it-figure">
          <span className="it-value">{fmt(total)}</span>
          {change != null ? (
            <span className="it-change">
              <span className={`pill ${change < 0 ? 'bad' : 'good'}`}>{percent(change)}</span>
              <span className="muted">{against}</span>
            </span>
          ) : (
            <span className="muted it-change">{total ? 'Nothing to compare with yet' : 'No income counted yet'}</span>
          )}
        </div>
        <div className="it-chart" ref={ref} onPointerMove={move} onPointerLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={width} height={HEIGHT} role="img" aria-label={`Income ${fmt(total)} from ${dayLabel(points[0].day)} to ${dayLabel(points.at(-1).day)}`}>
              <defs>
                <linearGradient id="it-fade" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" className="it-fade-top" />
                  <stop offset="1" className="it-fade-bottom" />
                </linearGradient>
              </defs>
              <path d={`${line}L${x(days - 1)},${HEIGHT}L${x(0)},${HEIGHT}Z`} fill="url(#it-fade)" />
              <path d={line} className="it-line" />
              {hover != null && (
                <>
                  <line className="it-cursor" x1={x(hover)} x2={x(hover)} y1="0" y2={HEIGHT} />
                  <circle className="it-dot" cx={x(hover)} cy={y(points[hover].total)} r="4.5" />
                </>
              )}
            </svg>
          )}
          {hover != null && (
            <div className="chart-tip" style={{ left: Math.max(60, Math.min(width - 60, x(hover))) }}>
              <span>{dayLabel(points[hover].day)}</span>
              <b>{fmt(points[hover].total)}</b>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
