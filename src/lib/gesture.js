// Touch physics for swipes and sheets, after Apple's "Designing Fluid
// Interfaces": track the finger's speed, project where a flick is heading,
// resist past the edges, and settle with a spring that starts at the finger's
// speed and can be grabbed again at any moment.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// How far a flick would carry on its own (px), from its speed (px/s). Apple's
// exponential deceleration; 0.998 feels like a normal scroll.
export function project(velocity, rate = 0.998) {
  return ((velocity / 1000) * rate) / (1 - rate);
}

// Past an edge, follow less and less the further you pull.
export function rubberband(overshoot, dimension, constant = 0.55) {
  return (Math.sign(overshoot) * (Math.abs(overshoot) * dimension * constant)) / (dimension + constant * Math.abs(overshoot));
}

// The finger's speed over its last ~100ms of movement, in px/s.
export function velocityTracker() {
  let samples = [];
  return {
    add(value, time = performance.now()) {
      samples.push({ value, time });
      samples = samples.filter((s) => time - s.time <= 100);
    },
    velocity() {
      if (samples.length < 2) return 0;
      const a = samples[0];
      const b = samples[samples.length - 1];
      const dt = (b.time - a.time) / 1000;
      return dt > 0 ? (b.value - a.value) / dt : 0;
    },
    reset() {
      samples = [];
    },
  };
}

// A spring from `from` to `to`, starting at `velocity` (px/s). Apple's two
// settings: damping (1 = no overshoot, lower bounces) and response (seconds;
// lower is snappier). Calls onUpdate each frame and onDone once settled.
// Returns a function that stops it where it is.
export function spring({ from, to, velocity = 0, damping = 1, response = 0.35, onUpdate, onDone }) {
  if (reducedMotion()) {
    onUpdate(to);
    onDone?.();
    return () => {};
  }
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  let x = from - to; // offset from the target
  let v = velocity;
  let last = performance.now();
  let frame = requestAnimationFrame(function step(now) {
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    // Small fixed steps keep a stiff spring stable on a slow frame.
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      v += (-stiffness * x - friction * v) * h;
      x += v * h;
      dt -= h;
    }
    if (Math.abs(x) < 0.5 && Math.abs(v) < 5) {
      onUpdate(to);
      onDone?.();
      return;
    }
    onUpdate(to + x);
    frame = requestAnimationFrame(step);
  });
  return () => cancelAnimationFrame(frame);
}
