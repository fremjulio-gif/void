/**
 * Persistent screen stack. The wallpaper and the settings menu live outside it, so a
 * state change mounts only the new screen and both screens can animate together.
 */
import { prefersReducedMotion } from './motion.js';

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

// Transitions where the outgoing screen has to stay above the incoming one
const OLD_ON_TOP = new Set(['pop', 'close-to-icon']);

function iconTransform(rect) {
  const sx = rect.width / window.innerWidth;
  const sy = rect.height / window.innerHeight;
  return `translate3d(${rect.left}px, ${rect.top}px, 0) scale(${sx}, ${sy})`;
}

function frames(type, { rect, fromY = 0 }) {
  const full = 'translate3d(0, 0, 0) scale(1)';
  switch (type) {
    case 'fade':
      return {
        duration: 240,
        next: [{ opacity: 0 }, { opacity: 1 }],
        prev: [{ opacity: 1 }, { opacity: 0 }]
      };
    case 'unlock-up': // lock → passcode
      return {
        duration: 360,
        next: [{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }],
        prev: [
          { opacity: 0.6, transform: `translate3d(0, ${fromY}px, 0)` },
          { opacity: 0, transform: 'translate3d(0, -100%, 0)' }
        ]
      };
    case 'drop-down': // passcode → lock
      return {
        duration: 340,
        next: [{ opacity: 0, transform: 'translate3d(0, -28%, 0)' }, { opacity: 1, transform: full }],
        prev: [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }]
      };
    case 'zoom-home':
      return {
        duration: 440,
        next: [{ opacity: 0, transform: 'scale(1.14)' }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: 'scale(1)' }],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.92)', offset: 0.45 }, { opacity: 0 }]
      };
    case 'card':
      return {
        duration: 260,
        next: [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'scale(1)' }],
        prev: [{ opacity: 1 }, { opacity: 1 }]
      };
    case 'push':
      return {
        duration: 420,
        next: [{ transform: 'translate3d(100%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
        prev: [{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0.4, transform: 'translate3d(-30%, 0, 0)' }]
      };
    case 'pop':
      return {
        duration: 420,
        next: [{ opacity: 0.4, transform: 'translate3d(-30%, 0, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }],
        prev: [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100%, 0, 0)' }]
      };
    case 'from-icon':
      return {
        duration: 440,
        next: [
          { opacity: 0.25, transform: iconTransform(rect), borderRadius: '28% / 14%' },
          { opacity: 1, offset: 0.45 },
          { opacity: 1, transform: full, borderRadius: '0px' }
        ],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0.4, transform: 'scale(0.92)' }]
      };
    case 'close-to-icon':
      return {
        duration: 360,
        next: [{ opacity: 0.4, transform: 'scale(0.92)' }, { opacity: 1, transform: 'scale(1)' }],
        prev: [
          { opacity: 1, transform: full, borderRadius: '0px' },
          { opacity: 1, offset: 0.6 },
          { opacity: 0, transform: iconTransform(rect), borderRadius: '28% / 14%' }
        ]
      };
    default:
      return null;
  }
}

export function createScreenStack(container) {
  let current = null;

  function show(html, transition = 'none', opts = {}) {
    // Finish any transition still running
    [...container.children].forEach((el) => {
      if (el !== current) el.remove();
    });

    const prev = current;
    const next = document.createElement('div');
    next.className = 'screen';
    next.innerHTML = html;

    if (prev) {
      // Handlers look elements up by id: the outgoing screen must stop matching
      prev.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      prev.style.pointerEvents = 'none';
      prev.getAnimations().forEach((a) => a.cancel());
    }

    if (prev && OLD_ON_TOP.has(transition)) container.insertBefore(next, prev);
    else container.appendChild(next);
    current = next;

    const type = prefersReducedMotion() && transition !== 'none' ? 'fade' : transition;
    const spec = prev && frames(type, opts);
    if (!spec) {
      prev?.remove();
      return next;
    }

    const timing = { duration: spec.duration, easing: EASE, fill: 'both' };
    next.style.transformOrigin = type === 'from-icon' ? 'top left' : 'center';
    prev.style.transformOrigin = type === 'close-to-icon' ? 'top left' : 'center';
    const incoming = next.animate(spec.next, timing);
    const outgoing = prev.animate(spec.prev, timing);
    outgoing.finished.then(() => prev.remove()).catch(() => {});
    // Drop the animation afterwards so backdrop blurs sample the wallpaper again
    incoming.finished
      .then(() => {
        incoming.cancel();
        next.style.transformOrigin = '';
      })
      .catch(() => {});
    return next;
  }

  return {
    show,
    get current() {
      return current;
    }
  };
}
