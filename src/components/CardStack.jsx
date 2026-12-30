import { useRef, useState } from 'react';

const GAP = 12; // between slides; matches .stack-track in styles.css
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Cards grouped on the dashboard: one at a time, side by side in a strip you
// swipe (or scroll) through. The strip snaps a card into place, with the
// browser's own momentum and edge bounce. Dots below say which card is showing
// and jump to one; on screens with a pointer, arrows step through them.
export default function CardStack({ ids, byId, label }) {
  const track = useRef(null);
  const [at, setAt] = useState(0);

  const onScroll = () => {
    const el = track.current;
    if (el) setAt(Math.min(ids.length - 1, Math.max(0, Math.round(el.scrollLeft / (el.clientWidth + GAP)))));
  };
  const go = (i) => {
    const el = track.current;
    if (!el) return;
    const next = Math.min(ids.length - 1, Math.max(0, i));
    el.scrollTo({ left: next * (el.clientWidth + GAP), behavior: reduceMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div className="card-stack" role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="stack-track" ref={track} onScroll={onScroll}>
        {ids.map((id, i) => (
          <div key={id} className="stack-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${ids.length}: ${byId[id].title}`} inert={i !== at ? '' : undefined}>
            {byId[id].render()}
          </div>
        ))}
      </div>
      <div className="stack-nav">
        <button className="stack-arrow" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous card">‹</button>
        <div className="stack-dots">
          {ids.map((id, i) => (
            <button key={id} className={`stack-dot ${i === at ? 'on' : ''}`} onClick={() => go(i)} aria-label={`Show ${byId[id].title}`} aria-current={i === at ? 'true' : undefined} />
          ))}
        </div>
        <button className="stack-arrow" onClick={() => go(at + 1)} disabled={at === ids.length - 1} aria-label="Next card">›</button>
      </div>
    </div>
  );
}
