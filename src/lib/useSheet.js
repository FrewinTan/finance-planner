import { useCallback, useEffect, useRef } from 'react';
import { project, rubberband, spring, velocityTracker } from './gesture.js';

const PHONE = '(max-width: 760px)';
const phone = () => window.matchMedia(PHONE).matches;

// A pop-up that's a bottom sheet on phones: drag its top down to dismiss it.
// It follows the finger, resists being pulled up, and on release goes where
// the flick was heading. Closing it any other way slides it back down the way
// it came, so it leaves along the path it arrived by. On wider screens, close
// is instant, as before.
// Returns refs for the backdrop and the sheet, pointer handlers for the part
// you drag (the grabber and header), and close().
export default function useSheet(onClose) {
  const sheet = useRef(null);
  const backdrop = useRef(null);
  const y = useRef(0);
  const drag = useRef(null); // { startY, from, moving }
  const stop = useRef(() => {});
  const speed = useRef(velocityTracker());
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => () => stop.current(), []);

  // The CSS opening transition hands over to the spring once you touch it.
  const takeOver = () => {
    if (sheet.current) sheet.current.style.transition = 'none';
    if (backdrop.current) backdrop.current.style.transition = 'none';
  };
  const place = (value) => {
    y.current = value;
    const el = sheet.current;
    if (!el) return;
    el.style.translate = value ? `0 ${value}px` : '';
    // The scrim lifts as the sheet goes, so the page comes back with it.
    if (backdrop.current) backdrop.current.style.opacity = value > 0 ? String(Math.max(0, 1 - value / el.offsetHeight)) : '';
  };

  const close = useCallback((velocity = 0) => {
    if (closing.current) return;
    if (!phone() || !sheet.current) return onCloseRef.current();
    closing.current = true;
    stop.current();
    takeOver();
    stop.current = spring({
      from: y.current,
      to: sheet.current.offsetHeight,
      velocity: Math.max(0, velocity),
      damping: 1,
      response: 0.3,
      onUpdate: place,
      onDone: () => onCloseRef.current(),
    });
  }, []);

  const onPointerDown = (e) => {
    if (!phone() || !e.isPrimary || closing.current || e.target.closest('button, input, a')) return;
    stop.current(); // catch it mid-way, from where it is
    speed.current.reset();
    speed.current.add(y.current);
    drag.current = { startY: e.clientY, from: y.current, moving: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    if (!d.moving) {
      if (Math.abs(dy) < 8) return;
      d.moving = true;
      d.startY = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
      takeOver();
      return;
    }
    const raw = d.from + dy;
    const value = raw < 0 ? rubberband(raw, sheet.current.offsetHeight) : raw;
    speed.current.add(value);
    place(value);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moving) return;
    const velocity = speed.current.velocity();
    const landing = y.current + project(velocity);
    if (landing > sheet.current.offsetHeight * 0.5) return close(velocity);
    stop.current = spring({ from: y.current, to: 0, velocity, damping: velocity < -400 ? 0.8 : 1, response: 0.3, onUpdate: place });
  };

  return {
    sheetRef: sheet,
    backdropRef: backdrop,
    handle: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
    close,
  };
}
