import { useState } from 'react';

const R = 80; // outer radius
const r = 52; // inner radius (donut hole)
const C = 90; // centre

const point = (rad, a) => [C + rad * Math.sin(a), C - rad * Math.cos(a)];

// One ring segment from angle a0 to a1 (radians, clockwise from 12 o'clock).
function arc(a0, a1) {
  if (a1 - a0 >= Math.PI * 2 - 1e-6) a1 = a0 + Math.PI * 2 - 1e-4; // a full ring
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = point(R, a0);
  const [x1, y1] = point(R, a1);
  const [x2, y2] = point(r, a1);
  const [x3, y3] = point(r, a0);
  return `M${x0} ${y0}A${R} ${R} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${large} 0 ${x3} ${y3}Z`;
}

// Width of a line of legend text in the page font, so columns can be sized to fit exactly.
let ctx;
function textWidth(text, weight, size = 14) {
  ctx ||= document.createElement('canvas').getContext('2d');
  ctx.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  return ctx.measureText(text).width;
}

// The largest size, up to `max`, at which text fits across the hole with room
// to spare, so a long total never runs into the ring.
const HOLE = 2 * r - 16;
const fitSize = (text, weight, max) => Math.min(max, (max * HOLE) / textWidth(text, weight, max));

// A donut with a two-column legend. segments: [{ name, amount, slot }], where
// slot picks the fixed series colour (--s1 … --s11).
export default function Donut({ segments, fmt, label }) {
  const [hover, setHover] = useState(null);
  const parts = segments.filter((p) => p.amount > 0).sort((a, b) => b.amount - a.amount);
  const total = parts.reduce((s, p) => s + p.amount, 0);
  const pct = (a) => `${Math.round((a / total) * 100)}%`;

  let angle = 0;
  const segs = parts.map((p) => {
    const a0 = angle;
    angle += (p.amount / total) * Math.PI * 2;
    return { ...p, a0, a1: angle };
  });
  const active = segs.find((s) => s.name === hover);
  const centreLabel = active ? active.name : 'Total';
  const centreValue = fmt(active ? active.amount : total);

  return (
    <div className="pie-wrap">
      <svg
        viewBox="0 0 180 180"
        className="pie"
        role="img"
        aria-label={`${label}: ` + parts.map((p) => `${p.name} ${fmt(p.amount)} (${pct(p.amount)})`).join(', ')}
        onMouseLeave={() => setHover(null)}
      >
        {segs.map((s) => (
          <path
            key={s.name}
            d={arc(s.a0, s.a1)}
            style={{ fill: `var(--s${s.slot})` }}
            className={hover && hover !== s.name ? 'dim' : ''}
            onMouseEnter={() => setHover(s.name)}
          />
        ))}
        <text x={C} y={C - 4} textAnchor="middle" className="pie-label" style={{ fontSize: fitSize(centreLabel, 400, 11) }}>
          {centreLabel}
        </text>
        <text x={C} y={C + 14} textAnchor="middle" className="pie-value" style={{ fontSize: fitSize(centreValue, 650, 14) }}>
          {centreValue}
        </text>
      </svg>
      <ul
        className="pie-legend"
        style={{
          // Every item gets the same column widths, so both legend columns line up.
          '--name-w': `${Math.ceil(Math.max(...segs.map((x) => textWidth(x.name, 400))))}px`,
          '--amt-w': `${Math.ceil(Math.max(...segs.map((x) => textWidth(fmt(x.amount), 600))))}px`,
          // swatch + gaps + % column + padding around the name and amount
          '--item-w': `${Math.ceil(Math.max(...segs.map((x) => textWidth(x.name, 400))) + Math.max(...segs.map((x) => textWidth(fmt(x.amount), 600)))) + 10 + 24 + 34 + 20}px`,
        }}
      >
        {segs.map((s) => (
          <li
            key={s.name}
            className={hover === s.name ? 'on' : ''}
            onMouseEnter={() => setHover(s.name)}
            onMouseLeave={() => setHover(null)}
          >
            <span className={`swatch s${s.slot}`} aria-hidden="true" />
            <span className="legend-name">{s.name}</span>
            <span className="legend-value">{fmt(s.amount)}</span>
            <span className="muted">{pct(s.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
