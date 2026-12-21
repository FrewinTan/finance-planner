import { useEffect, useRef, useState } from 'react';

const WIDTH = 88; // of the button behind the row (--swipe-width in styles.css)
const PHONE = '(max-width: 760px)';

// A table row that slides left on phones to show the button in its last .action
// cell, like in mail apps. Tapping anywhere else slides it back. On wider
// screens it's an ordinary row.
// bare: nothing to show under the name yet. fixed: has no button, so doesn't slide.
export default function SwipeRow({ children, bare, fixed }) {
  const row = useRef(null);
  const drag = useRef(null); // { x, y, from, at, moving }
  const [open, setOpen] = useState(false);

  const slideTo = (x) => row.current?.style.setProperty('--swipe', `${x}px`);
  useEffect(() => slideTo(open ? -WIDTH : 0), [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !row.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const start = (e) => {
    if (fixed || e.pointerType === 'mouse' || !e.isPrimary || !window.matchMedia(PHONE).matches) return;
    const from = open ? -WIDTH : 0;
    drag.current = { x: e.clientX, y: e.clientY, from, at: from, moving: false };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moving) {
      if (Math.abs(e.clientY - d.y) > Math.max(8, Math.abs(dx))) return void (drag.current = null); // scrolling
      if (Math.abs(dx) < 8) return;
      d.moving = true;
      row.current.dataset.swiping = '';
      row.current.setPointerCapture(e.pointerId);
    }
    d.at = Math.max(-WIDTH - 16, Math.min(0, d.from + dx));
    slideTo(d.at);
  };
  const end = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    delete row.current.dataset.swiping;
    // A tap on the open row, away from its button, closes it.
    if (!d.moving) return void (open && e.type === 'pointerup' && !e.target.closest('.action') && setOpen(false));
    const show = d.at < d.from - 24 || (d.from && d.at < d.from + 24) || d.at < -WIDTH / 2;
    setOpen(Boolean(show));
    slideTo(show ? -WIDTH : 0);
  };

  return (
    <tr
      ref={row}
      className={`swipe-row ${bare ? 'bare' : ''}`}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onFocus={(e) => e.target.closest('.action') && e.target.matches(':focus-visible') && setOpen(true)}
      onBlur={(e) => e.target.closest('.action') && setOpen(false)}
    >
      {children}
    </tr>
  );
}
