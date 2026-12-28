import { portfolioSeries, riskScore, usePriceHistory } from '../lib/history.js';
import Hatch from './Hatch.jsx';

const CX = 120;
const CY = 124;
const R = 96;
// A point on the gauge, f = 0 (left) to 1 (right), over the top.
const at = (f) => [CX + R * Math.cos(Math.PI * (1 - f)), CY - R * Math.sin(Math.PI * (1 - f))];
const arc = (f) => {
  const [x, y] = at(f);
  return `M${CX - R},${CY} A${R},${R} 0 0 1 ${x.toFixed(2)},${y.toFixed(2)}`;
};

// How much your portfolio swings, from a year of daily values, as a score out
// of 100 on a gauge. Higher is riskier.
export default function RiskScore({ state }) {
  const { loading, histories, failed, none } = usePriceHistory(state.holdings, '1y');
  const risk = riskScore(portfolioSeries(state.holdings, state.quotes, histories));
  const f = risk ? Math.max(0.02, risk.score / 100) : 0;
  const level = risk?.level.toLowerCase();

  let note;
  if (none) note = 'Add a holding to see how much it swings.';
  else if (loading) note = 'Loading price history…';
  else if (!risk && failed.length && !Object.keys(histories).length) note = "Couldn't load price history. Try again later.";
  else if (!risk) note = 'Not enough price history yet.';
  else if (risk.change != null && Math.abs(risk.change) >= 0.01)
    note = `${risk.change < 0 ? 'Steadier' : 'Swinging more'} lately, by ${Math.round(Math.abs(risk.change) * 100)}%`;
  else note = `Usually moves about ${Math.round(risk.vol * 100)}% in a year`;

  return (
    <section className="card risk-score">
      <h3>Risk score</h3>
      <div className="risk-figure">
        <span className="risk-value">{risk ? risk.score : '—'}</span>
        <span className="muted">/100</span>
        {risk && <span className={`chip risk-${level}`}>{risk.level}</span>}
      </div>
      <svg className="risk-gauge" viewBox="0 0 240 136" role="img" aria-label={risk ? `Risk score ${risk.score} out of 100, ${level}` : 'Risk score not available'}>
        <defs>
          <Hatch id="risk-hatch" />
        </defs>
        <path d={arc(1)} className="risk-track" stroke="url(#risk-hatch)" />
        {risk && (
          <>
            <path d={arc(f)} className={`risk-fill risk-${level}`} />
            <circle cx={CX - R} cy={CY} r="5" className="risk-start" />
            <line x1={at(f)[0]} y1={at(f)[1]} x2={CX + (at(f)[0] - CX) * 0.62} y2={CY + (at(f)[1] - CY) * 0.62} className="risk-needle" />
            <circle cx={at(f)[0]} cy={at(f)[1]} r="9" className="risk-knob" />
          </>
        )}
      </svg>
      <p className="risk-note">{note}</p>
    </section>
  );
}
