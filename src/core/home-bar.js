/**
 * The iPhone's bottom bar. Hidden until a finger touches or slides the bottom of
 * the screen. A slide that starts there is reported so the app can follow it.
 */
import { isMultiTouch } from './gesture.js';
import { fingerY, viewH } from './upright.js';

// Tall enough to be reached above the strip iOS keeps for its own gesture
const ZONE = 76;
const LINGER_MS = 900;

export function bindHomeBar(bar, { isAvailable, onMove, onEnd }) {
  let pointer = null;
  let startY = 0;
  let dy = 0;
  let samples = [];
  let timer = null;

  const show = () => {
    clearTimeout(timer);
    bar.classList.add('visible');
  };
  const linger = () => {
    clearTimeout(timer);
    timer = setTimeout(() => bar.classList.remove('visible'), LINGER_MS);
  };
  const rest = () => {
    bar.classList.remove('dragging');
    bar.style.transform = '';
  };
  const inZone = (e) => fingerY(e) >= viewH() - ZONE;

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (pointer !== null || isMultiTouch() || !inZone(e) || !isAvailable()) return;
      pointer = e.pointerId;
      startY = fingerY(e);
      dy = 0;
      samples = [{ y: startY, t: performance.now() }];
      show();
    },
    true
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      if (pointer === null) {
        // A finger sliding down into the bottom reveals the bar too
        if (e.buttons && inZone(e) && isAvailable()) {
          show();
          linger();
        }
        return;
      }
      if (e.pointerId !== pointer || isMultiTouch()) return;
      dy = Math.min(0, fingerY(e) - startY);
      samples.push({ y: fingerY(e), t: performance.now() });
      while (samples.length > 5) samples.shift();
      if (dy > -8) return;
      bar.classList.add('dragging');
      bar.style.transform = `translate3d(-50%, ${Math.max(-26, dy * 0.2)}px, 0)`;
      onMove?.(dy);
    },
    true
  );

  const end = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0.005 ? (last.y - first.y) / dt : 0;
    rest();
    linger();
    onEnd?.({ dy, velocity, cancelled: e.type === 'pointercancel' });
  };
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);

  // Without this a list under the finger would scroll and steal the slide
  document.addEventListener(
    'touchmove',
    (e) => {
      if (pointer !== null && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );

  return {
    hide() {
      pointer = null;
      clearTimeout(timer);
      rest();
      bar.classList.remove('visible');
    }
  };
}
