import { useEffect, useRef, useState } from 'react';
import { project, rubberband, spring, velocityTracker } from '../lib/gesture.js';

const WIDTH = 88; // of the button behind the row (--swipe-width in styles.css)
const PHONE = '(max-width: 760px)';

// A table row that slides left on phones to show a Delete button, like in mail
// apps. Tapping anywhere else slides it back. On wider screens it's an ordinary
// row. The button is the row's last .action cell, or, given onDelete, a cell
// of its own that only phones show.
//
// The row follows the finger 1:1 and can be caught mid-slide. Past either end
// it resists. On release it heads where the flick was going and settles with
// a spring that starts at the finger's speed (see lib/gesture.js).
// bare: nothing to show under the name yet. fixed: has no button, so doesn't slide.
export default function SwipeRow({ children, bare, fixed, className = '', onDelete, deleteLabel = 'Delete', onPointerDown, ...rest }) {
  const row = useRef(null);
  const x = useRef(0); // where the row is now, in px (0 shut, -WIDTH open)
  const drag = useRef(null); // { startX, startY, from, moving }
  const stop = useRef(() => {});
  const speed = useRef(velocityTracker());
  const swiped = useRef(false); // a swipe just ended
  const [open, setOpen] = useState(false);

  // Cells only carry a transform while the row is moved: a transform would make
  // each cell the box that a row's absolutely placed parts (like the tap-to-open
  // button of a stock) measure from.
  const place = (value) => {
    x.current = value;
    const el = row.current;
    if (!el) return;
    if (value) el.dataset.shifted = '';
    else delete el.dataset.shifted;
    el.style.setProperty('--swipe', `${value}px`);
  };
  const settle = (target, velocity = 0) => {
    stop.current();
    setOpen(target !== 0);
    if (x.current === target && !velocity) return;
    // A flick earns a little bounce; a slow release or a tap settles flat.
    const flick = Math.abs(velocity) > 400;
    stop.current = spring({ from: x.current, to: target, velocity, damping: flick ? 0.8 : 1, response: 0.3, onUpdate: place });
  };

  useEffect(() => () => stop.current(), []);
  useEffect(() => void (fixed && x.current && settle(0)), [fixed]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !row.current?.contains(e.target) && settle(0);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const start = (e) => {
    onPointerDown?.(e);
    if (fixed || e.pointerType === 'mouse' || !e.isPrimary || !window.matchMedia(PHONE).matches) return;
    if (e.target.closest('.count')) return; // the tick box drags to tick several rows
    stop.current(); // catch it mid-slide, from where it is on screen
    speed.current.reset();
    speed.current.add(x.current);
    drag.current = { startX: e.clientX, startY: e.clientY, from: x.current, moving: false };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    if (!d.moving) {
      if (Math.abs(e.clientY - d.startY) > Math.max(10, Math.abs(dx))) return void (drag.current = null); // scrolling
      if (Math.abs(dx) < 10) return;
      d.moving = true;
      d.startX = e.clientX; // start tracking here, so the row doesn't jump by the 10px it took to decide
      row.current.dataset.swiping = '';
      row.current.setPointerCapture(e.pointerId);
      return;
    }
    const raw = d.from + dx;
    const value = raw > 0 ? rubberband(raw, WIDTH) : raw < -WIDTH ? -WIDTH + rubberband(raw + WIDTH, WIDTH) : raw;
    speed.current.add(value);
    place(value);
  };
  const end = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    delete row.current.dataset.swiping;
    if (!d.moving) {
      // A tap on the open row, away from its button, closes it.
      if (x.current && e.type === 'pointerup' && !e.target.closest('.action, .swipe-action')) settle(0);
      else if (x.current && !open) settle(0); // caught mid-close and let go
      return;
    }
    swiped.current = true;
    setTimeout(() => (swiped.current = false));
    const velocity = speed.current.velocity();
    const landing = x.current + project(velocity);
    settle(landing < -WIDTH / 2 ? -WIDTH : 0, velocity);
  };
  // A swipe ends in a click on whatever it started on: don't let that open a menu.
  const swallow = (e) => {
    if (swiped.current) e.stopPropagation();
  };

  const isButton = (e) => e.target.closest('.action, .swipe-action') && !e.target.closest('.action .select, .plan-actions');

  return (
    <tr
      ref={row}
      {...rest}
      className={`swipe-row ${bare ? 'bare' : ''} ${className}`}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClickCapture={swallow}
      onFocus={(e) => isButton(e) && e.target.matches(':focus-visible') && window.matchMedia(PHONE).matches && settle(-WIDTH)}
      onBlur={(e) => isButton(e) && !row.current?.contains(e.relatedTarget) && settle(0)}
    >
      {children}
      {onDelete && (
        <td className="swipe-action">
          <button type="button" className="icon" tabIndex={open ? 0 : -1} onClick={() => { settle(0); onDelete(); }}>
            {deleteLabel}
          </button>
        </td>
      )}
    </tr>
  );
}
