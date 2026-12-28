import { useState } from 'react';
import { RANGES, portfolioSeries, usePriceHistory } from '../lib/history.js';
import Hatch from './Hatch.jsx';
import { compact, dayLabel, niceStep, percent, useWidth } from '../lib/chart.js';

const HEIGHT = 220;
const TOP = 14;
const BOTTOM = 28; // room for the date labels

// Where to put date labels along the bottom: at each new month (each new year
// over five years, each week over one month), never closer than 56px.
function dateTicks(series, x, range) {
  const out = [];
  let lastX = -Infinity;
  series.forEach(({ day }, i) => {
    const prev = series[i - 1]?.day;
    let label = null;
    if (range === '5y') label = !prev || prev.slice(0, 4) !== day.slice(0, 4) ? day.slice(0, 4) : null;
    else if (range === '1mo') label = i % 5 === 0 ? dayLabel(day) : null;
    else if (prev && prev.slice(0, 7) !== day.slice(0, 7)) label = dayLabel(day, { month: 'short' });
    if (!label || x(i) - lastX < 56 || x(i) > x(series.length - 1) - 20) return;
    out.push({ i, label });
    lastX = x(i);
  });
  return out;
}

// What the holdings you have now were worth over time, with a choice of range.
// Hover for one day's value; drag across to compare two days.
export default function PortfolioValue({ state, update, fmt }) {
  const range = state.settings?.portfolioRange || '1y';
  const setRange = (r) => {
    setSel(null);
    update((s) => ({ settings: { ...s.settings, portfolioRange: r } }));
  };
  const { loading, histories, failed, none } = usePriceHistory(state.holdings, range);
  const series = portfolioSeries(state.holdings, state.quotes, histories);
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const [sel, setSel] = useState(null); // { a, b, dragging }

  const n = series.length;
  const first = series[0]?.value;
  const last = series.at(-1)?.value;
  const change = n > 1 && first ? (last - first) / first : null;
  const tone = change == null ? '' : change < 0 ? 'bad' : 'good';

  // Scales.
  const values = series.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = niceStep(max - min || max || 1, 3);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(lo + step, Math.ceil(max / step) * step);
  const x = (i) => (n > 1 ? (i / (n - 1)) * width : 0);
  const y = (v) => TOP + ((hi - v) / (hi - lo)) * (HEIGHT - TOP - BOTTOM);
  const base = HEIGHT - BOTTOM;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);

  const line = series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const area = n > 1 ? `${line}L${width},${base}L0,${base}Z` : '';

  const indexAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
  };
  const down = (e) => {
    if (e.button !== 0 || n < 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const i = indexAt(e);
    setSel({ a: i, b: i, dragging: true });
  };
  const move = (e) => {
    if (n < 2) return;
    const i = indexAt(e);
    if (sel?.dragging) setSel({ ...sel, b: i });
    else setHover(i);
  };
  const up = () => {
    if (!sel) return;
    if (sel.a === sel.b) setSel(null);
    else setSel({ ...sel, dragging: false });
  };

  const span = sel && sel.a !== sel.b ? [Math.min(sel.a, sel.b), Math.max(sel.a, sel.b)] : null;
  const point = (i) => ({ left: x(i), top: y(series[i].value) });
  const tipAt = span ? (x(span[0]) + x(span[1])) / 2 : hover != null ? x(hover) : null;
  const tipStyle = tipAt == null ? null : { left: Math.max(90, Math.min(width - 90, tipAt)) };

  let body;
  if (none) body = <p className="empty">Add a holding to see what it's worth over time.</p>;
  else if (loading && !n) body = <div className="pv-loading" aria-busy="true">Loading price history…</div>;
  else if (n < 2) body = <p className="empty">Couldn't load price history. Try again later.</p>;

  return (
    <section className="card portfolio-value">
      <div className="pv-head">
        <div>
          <h3>Portfolio value</h3>
          <div className="pv-figure">
            <span className="pv-value">{last != null ? fmt(last) : '—'}</span>
            {change != null && (
              <span className={`pill ${tone}`} title={`Since ${dayLabel(series[0].day, { day: 'numeric', month: 'short', year: 'numeric' })}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {change < 0 ? <><path d="M7 7l10 10" /><path d="M17 8v9H8" /></> : <><path d="M7 17L17 7" /><path d="M8 7h9v9" /></>}
                </svg>
                {percent(change)}
              </span>
            )}
          </div>
        </div>
        <div className="range-tabs" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button key={r.value} className={r.value === range ? 'active' : ''} aria-pressed={r.value === range} onClick={() => setRange(r.value)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pv-chart" ref={ref}>
        {body ||
          (width > 0 && (
            <>
              <svg width={width} height={HEIGHT} role="img" aria-label={`Portfolio value from ${fmt(first)} on ${dayLabel(series[0].day)} to ${fmt(last)} today, ${percent(change)}`}>
                <defs>
                  <Hatch id="pv-hatch" />
                  {span && (
                    <clipPath id="pv-span">
                      <rect x={x(span[0])} y="0" width={x(span[1]) - x(span[0])} height={HEIGHT} />
                    </clipPath>
                  )}
                </defs>
                {ticks.map((v) => (
                  <g key={v} className="pv-grid">
                    <line x1="0" x2={width} y1={y(v)} y2={y(v)} />
                    <text x="0" y={y(v) - 6}>{compact.format(v)}</text>
                  </g>
                ))}
                <path d={area} fill="url(#pv-hatch)" className="pv-area" />
                {span && (
                  <>
                    <rect className="pv-band" x={x(span[0])} y={TOP - 6} width={x(span[1]) - x(span[0])} height={base - TOP + 6} />
                    <path d={area} className={`pv-area-on ${tone}`} clipPath="url(#pv-span)" />
                  </>
                )}
                <path d={line} className={`pv-line ${tone}`} />
                {dateTicks(series, x, range).map(({ i, label }) => (
                  <text key={i} className="pv-date" x={x(i)} y={HEIGHT - 8}>{label}</text>
                ))}
                {!span && hover != null && <line className="pv-cursor" x1={x(hover)} x2={x(hover)} y1={TOP} y2={base} />}
              </svg>
              <div
                className="pv-hit"
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={() => setSel(null)}
                onPointerLeave={() => setHover(null)}
              />
              {(span ? span : hover != null ? [hover] : []).map((i) => (
                <span key={i} className={`pv-dot ${tone}`} style={point(i)} />
              ))}
              {span ? (
                <div className="chart-tip pv-compare" style={tipStyle}>
                  <div><span>{dayLabel(series[span[0]].day)}</span><b>{fmt(series[span[0]].value)}</b></div>
                  <span className={`pill ${series[span[1]].value < series[span[0]].value ? 'bad' : 'good'}`}>
                    {percent((series[span[1]].value - series[span[0]].value) / series[span[0]].value, 2)}
                  </span>
                  <div><span>{dayLabel(series[span[1]].day)}</span><b>{fmt(series[span[1]].value)}</b></div>
                </div>
              ) : (
                hover != null && (
                  <div className="chart-tip" style={tipStyle}>
                    <span>{dayLabel(series[hover].day, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <b>{fmt(series[hover].value)}</b>
                  </div>
                )
              )}
            </>
          ))}
      </div>
      {n > 1 && (
        <p className="muted hint">
          The shares you hold now, at today's exchange rates. Drag across the chart to compare two dates.
          {failed.length > 0 && ` No price history for ${failed.join(', ')}, so ${failed.length === 1 ? "it's" : "they're"} left out.`}
        </p>
      )}
    </section>
  );
}
