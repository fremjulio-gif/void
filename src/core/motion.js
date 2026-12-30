import { fingerY } from './upright.js';
/**
 * Lightweight Apple Fluid Interfaces motion primitives:
 * - Momentum projection (WWDC 2018 exponential decay)
 * - Progressive rubber-banding at boundaries
 * - Interruptible 1D spring solver driven by requestAnimationFrame
 */

export function projectMomentum(velocityPxPerSec, decelerationRate = 0.998) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

export function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Critically damped / lightly under-damped spring animation.
 * Returns a cancel function so any gesture can interrupt mid-flight.
 */
export function runSpring({
  from,
  to,
  velocity = 0,
  damping = 1.0,
  response = 0.34,
  onUpdate,
  onComplete
}) {
  if (prefersReducedMotion()) {
    onUpdate(to);
    onComplete?.();
    return () => {};
  }

  const stiffness = Math.pow((2 * Math.PI) / response, 2);
  const dampingCoeff = (4 * Math.PI * damping) / response;

  let value = from;
  let v = velocity;
  let lastTime = performance.now();
  let rafId = null;
  let cancelled = false;

  const step = (now) => {
    if (cancelled) return;
    const dt = Math.min((now - lastTime) / 1000, 0.032);
    lastTime = now;

    const displacement = value - to;
    const accel = -stiffness * displacement - dampingCoeff * v;
    v += accel * dt;
    value += v * dt;

    onUpdate(value);

    if (Math.abs(v) < 0.8 && Math.abs(value - to) < 0.4) {
      onUpdate(to);
      onComplete?.();
      return;
    }
    rafId = requestAnimationFrame(step);
  };

  rafId = requestAnimationFrame(step);
  return () => {
    cancelled = true;
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Attach 1:1 vertical drag-to-dismiss to a sheet or modal with velocity handoff + rubber-banding.
 */
export function attachSheetDrag(handleEl, sheetEl, { onDismiss }) {
  if (!handleEl || !sheetEl) return;

  let dragging = false;
  let startY = 0;
  let currentY = 0;
  let cancelSpring = null;
  const samples = [];

  const setOffset = (y) => {
    currentY = y;
    sheetEl.style.transform = `translate3d(0, ${y}px, 0)`;
  };

  handleEl.addEventListener('pointerdown', (e) => {
    if (cancelSpring) cancelSpring();
    dragging = true;
    startY = fingerY(e) - currentY;
    samples.length = 0;
    samples.push({ y: fingerY(e), t: performance.now() });
    handleEl.setPointerCapture(e.pointerId);
  });

  handleEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rawDelta = fingerY(e) - startY;
    const dim = sheetEl.offsetHeight || 400;
    const y = rawDelta < 0 ? rubberband(rawDelta, dim, 0.35) : rawDelta;
    setOffset(y);

    const now = performance.now();
    samples.push({ y: fingerY(e), t: now });
    while (samples.length > 5) samples.shift();
  });

  const finish = () => {
    if (!dragging) return;
    dragging = false;

    let velocity = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.005) velocity = (last.y - first.y) / dt;
    }

    const projected = currentY + projectMomentum(velocity, 0.992);
    const dim = sheetEl.offsetHeight || 420;

    if (projected > dim * 0.34) {
      cancelSpring = runSpring({
        from: currentY,
        to: dim + 40,
        velocity: Math.max(velocity, 300),
        damping: 1.0,
        response: 0.28,
        onUpdate: setOffset,
        onComplete: () => onDismiss?.()
      });
    } else {
      cancelSpring = runSpring({
        from: currentY,
        to: 0,
        velocity,
        damping: 0.86,
        response: 0.34,
        onUpdate: setOffset
      });
    }
  };

  handleEl.addEventListener('pointerup', finish);
  handleEl.addEventListener('pointercancel', finish);
}
