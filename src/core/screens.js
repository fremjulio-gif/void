/**
 * Persistent screen stack. The wallpaper and the settings menu live outside it, so a
 * state change mounts only the new screen and both screens can animate together.
 */
import { prefersReducedMotion } from './motion.js';
import { spring } from './springs.js';
import { viewH, viewW } from './upright.js';

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

// Transitions where the outgoing screen has to stay above the incoming one
const OLD_ON_TOP = new Set(['pop', 'close-to-icon', 'swipe-home']);

function iconTransform(rect) {
  const sx = rect.width / viewW();
  const sy = rect.height / viewH();
  return `translate3d(${rect.left}px, ${rect.top}px, 0) scale(${sx}, ${sy})`;
}

const full = 'translate3d(0, 0, 0) scale(1)';

/** Timing of an iOS spring: response in seconds, damping fraction. */
const on = (response, damping) => {
  const { duration, easing } = spring(response, damping);
  return { duration, easing };
};
const linear = (from, to, duration, delay = 0) => ({
  frames: [{ opacity: from }, { opacity: to }],
  timing: { duration, delay, easing: 'ease-out' }
});

function frames(type, { rect, fromY = 0, from, radius }) {
  switch (type) {
    case 'fade':
      return {
        duration: 240,
        next: [{ opacity: 0 }, { opacity: 1 }],
        prev: [{ opacity: 1 }, { opacity: 0 }]
      };
    case 'unlock-up': // lock → passcode: the keys bring their own motion
      return {
        duration: 360,
        next: [{ opacity: 0 }, { opacity: 1 }],
        prev: [
          { opacity: 0.6, transform: `translate3d(0, ${fromY}px, 0)` },
          { opacity: 0, transform: 'translate3d(0, -100%, 0)' }
        ]
      };
    case 'drop-down': // passcode → lock
      return {
        duration: 240,
        next: [{ opacity: 0 }, { opacity: 1 }],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.06)' }]
      };
    case 'fly-home': // the keypad melts away while each icon flies in (choreography.js)
      return {
        duration: 280,
        easing: 'ease-out',
        next: [{ opacity: 0 }, { opacity: 1 }],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.14)' }]
      };
    case 'zoom-home': // imported picture: frosted glass, then the home screen comes into focus
      return {
        ...on(0.6, 0.86),
        next: [{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.1)' }],
        prevTiming: { duration: 300, easing: 'ease-out' },
        also: [
          linear(0, 1, 240),
          { selector: '.home-glass', ...linear(1, 0, 560, 140) }
        ]
      };
    case 'card':
      return {
        ...on(0.5, 0.72),
        next: [{ transform: 'translate3d(0, 40px, 0) scale(0.8)' }, { transform: full }],
        prev: [{ opacity: 1 }, { opacity: 1 }],
        also: [linear(0, 1, 160)]
      };
    case 'push':
      return {
        ...on(0.46, 1),
        next: [{ transform: 'translate3d(100%, 0, 0)' }, { transform: 'translate3d(0, 0, 0)' }],
        prev: [{ opacity: 1, transform: 'translate3d(0, 0, 0)' }, { opacity: 0.4, transform: 'translate3d(-30%, 0, 0)' }]
      };
    case 'pop':
      return {
        ...on(0.46, 1),
        next: [{ opacity: 0.4, transform: 'translate3d(-30%, 0, 0)' }, { opacity: 1, transform: 'translate3d(0, 0, 0)' }],
        prev: [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100%, 0, 0)' }]
      };
    case 'from-icon': // an app grows out of its icon
      return {
        ...on(0.46, 0.8),
        next: [
          { transform: iconTransform(rect), borderRadius: '28% / 14%' },
          { transform: full, borderRadius: '0px' }
        ],
        prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0.4, transform: 'scale(0.92)' }],
        also: [linear(0.2, 1, 140)]
      };
    case 'close-to-icon':
      return {
        ...on(0.44, 0.82),
        next: [{ opacity: 0.4, transform: 'scale(0.92)' }, { opacity: 1, transform: 'scale(1)' }],
        prev: [
          { transform: from || full, borderRadius: radius || '0px' },
          { transform: iconTransform(rect), borderRadius: '28% / 14%' }
        ],
        also: [{ on: 'prev', ...linear(1, 0, 130, 230) }]
      };
    case 'swipe-home': // the app shrinks away from where the finger left it
      return {
        ...on(0.46, 0.86),
        next: [{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }],
        prev: [
          { transform: from || full, borderRadius: radius || '0px' },
          {
            transform: `translate3d(${viewW() * 0.38}px, ${viewH() * 0.3}px, 0) scale(0.24)`,
            borderRadius: '60px'
          }
        ],
        also: [{ on: 'prev', ...linear(1, 0, 180, 160) }]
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

    const timing = { duration: spec.duration, easing: spec.easing || EASE, fill: 'both' };
    next.style.transformOrigin = type === 'from-icon' ? 'top left' : 'center';
    prev.style.transformOrigin = type === 'close-to-icon' || opts.from || type === 'swipe-home' ? 'top left' : 'center';
    const incoming = next.animate(spec.next, timing);
    const outgoing = prev.animate(spec.prev, { ...timing, ...spec.prevTiming });
    const extras = (spec.also || []).map((layer) => {
      const root = layer.on === 'prev' ? prev : next;
      return (layer.selector ? root.querySelector(layer.selector) : root)?.animate(layer.frames, {
        fill: 'both',
        ...layer.timing
      });
    });
    outgoing.finished.then(() => prev.remove()).catch(() => {});
    // Drop the animation afterwards so backdrop blurs sample the wallpaper again
    incoming.finished
      .then(() => {
        incoming.cancel();
        extras.forEach((a) => a?.cancel());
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
