import { fingerY, viewH } from './upright.js';
/**
 * Two-finger hold in the upper half of the screen: the only way into the settings menu.
 * A spectator will not trigger it by accident, unlike a one-finger long press.
 */
let multiTouch = false;
let releaseTimer = null;

/** True while a second finger is (or was just) on the glass: ignore taps and drags. */
export function isMultiTouch() {
  return multiTouch;
}

export function bindTwoFingerHold({ onHold, canOpen, holdMs = 900 }) {
  let timer = null;
  let origin = [];

  const cancel = () => {
    clearTimeout(timer);
    timer = null;
  };

  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        clearTimeout(releaseTimer);
        multiTouch = false;
        return;
      }
      multiTouch = true;
      clearTimeout(releaseTimer);
      const pair = [e.touches[0], e.touches[1]];
      if (!canOpen() || pair.some((p) => fingerY(p) > viewH() * 0.55)) return;
      if (e.cancelable) e.preventDefault(); // no pinch, no text selection
      origin = pair.map((p) => ({ x: p.clientX, y: p.clientY }));
      cancel();
      timer = setTimeout(() => {
        timer = null;
        onHold();
      }, holdMs);
    },
    { passive: false }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!timer) return;
      const moved = origin.some((o, i) => {
        const p = e.touches[i];
        return !p || Math.hypot(p.clientX - o.x, p.clientY - o.y) > 30;
      });
      if (moved) cancel();
    },
    { passive: true }
  );

  const release = (e) => {
    if (e.touches.length < 2) cancel();
    if (e.touches.length === 0 && multiTouch) {
      releaseTimer = setTimeout(() => {
        multiTouch = false;
      }, 350);
    }
  };
  document.addEventListener('touchend', release, { passive: true });
  document.addEventListener('touchcancel', release, { passive: true });
}
