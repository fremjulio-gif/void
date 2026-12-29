/**
 * How things arrive on screen, the way iOS does it: each part on its own spring,
 * a little after the one before. Everything here is skipped with Reduce Motion.
 * No element carrying a backdrop blur is ever scaled.
 */
import { prefersReducedMotion } from './motion.js';
import { spring } from './springs.js';

const STILL = 'translate3d(0, 0, 0) scale(1)';
const move = (x, y, scale = 1) => `translate3d(${x}px, ${y}px, 0) scale(${scale})`;

/** Bring an element in from `from` on a spring, fading in quickly. */
function arrive(el, from, { delay = 0, response = 0.5, damping = 0.72, fade = 170 } = {}) {
  if (!el) return null;
  const { duration, easing } = spring(response, damping);
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade, delay, easing: 'ease-out', fill: 'backwards' });
  return el.animate([{ transform: from }, { transform: STILL }], { duration, easing, delay, fill: 'backwards' });
}

// ---------------------------------------------------------------- Keypad

/** The ten keys drop in row by row and bounce, the glass catching the light as they land. */
export function enterKeypad(root) {
  if (prefersReducedMotion()) return;
  arrive(root.querySelector('.passcode-title'), move(0, -18, 0.96), { delay: 20 });
  arrive(root.querySelector('.passcode-dots'), move(0, -18, 0.9), { delay: 60 });
  root.querySelectorAll('.key-btn').forEach((key) => {
    const digit = Number(key.dataset.digit);
    const row = digit === 0 ? 3 : Math.floor((digit - 1) / 3);
    const column = digit === 0 ? 1 : (digit - 1) % 3;
    const delay = 70 + row * 58 + column * 22;
    arrive(key, move(0, -46, 0.6), { delay, response: 0.52, damping: 0.6 });
    key
      .querySelector('.key-glass')
      ?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], {
        duration: 620,
        delay: delay + 70,
        easing: 'ease-out'
      });
  });
  root.querySelectorAll('.pc-foot').forEach((foot) => arrive(foot, move(0, 10), { delay: 340 }));
}

/** A key swells under the finger and bounces back when let go. Returns the release. */
export function pressKey(key) {
  if (prefersReducedMotion()) return () => {};
  key.getAnimations().forEach((a) => a.cancel());
  const down = spring(0.24, 0.8);
  const held = key.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }], {
    duration: down.duration,
    easing: down.easing,
    fill: 'forwards'
  });
  const start = performance.now();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    // A very quick tap still gets to swell before it bounces back
    setTimeout(
      () => {
        const from = getComputedStyle(key).transform;
        held.cancel();
        const up = spring(0.4, 0.48);
        key.animate([{ transform: from === 'none' ? 'scale(1)' : from }, { transform: 'scale(1)' }], {
          duration: up.duration,
          easing: up.easing
        });
      },
      Math.max(0, 110 - (performance.now() - start))
    );
  };
}

// ---------------------------------------------------------------- Lock screen

export function enterLock(root) {
  if (prefersReducedMotion() || root.querySelector('.lock-screen.is-aod')) return;
  arrive(root.querySelector('.clock-block'), move(0, 16, 0.94), { response: 0.55, damping: 0.76 });
  arrive(root.querySelector('#torchBtn'), move(0, 34, 0.45), { delay: 90, damping: 0.58 });
  arrive(root.querySelector('#cameraBtn'), move(0, 34, 0.45), { delay: 130, damping: 0.58 });
}

/** The AirDrop sheet rises with a bounce. It is blurred glass: translated, never scaled. */
export function enterSheet(sheet) {
  if (prefersReducedMotion()) return;
  arrive(sheet, 'translate3d(0, 130px, 0)', { response: 0.52, damping: 0.7, fade: 220 });
  arrive(sheet.querySelector('.airdrop-icon-wrap'), move(0, 0, 0.3), { delay: 110, damping: 0.55 });
  arrive(sheet.querySelector('.airdrop-thumb'), move(0, 12, 0.6), { delay: 170, damping: 0.6 });
  sheet
    .querySelectorAll('.airdrop-btn')
    .forEach((button, i) => arrive(button, move(0, 16, 0.9), { delay: 190 + i * 50 }));
}

// ---------------------------------------------------------------- Call

export function enterCall(root) {
  if (prefersReducedMotion()) return;
  arrive(root.querySelector('.call-header'), move(0, -26, 0.96), { response: 0.55, damping: 0.8 });
  root
    .querySelectorAll('.call-quick-btn')
    .forEach((button, i) => arrive(button, move(0, 40, 0.7), { delay: 90 + i * 40, damping: 0.62 }));
  arrive(root.querySelector('#callSlider'), move(0, 50, 0.9), { delay: 170 });
  root
    .querySelectorAll('.call-action')
    .forEach((button, i) => arrive(button, move(0, 46, 0.6), { delay: 150 + i * 60, damping: 0.6 }));
  root.querySelectorAll('.call-grid-item').forEach((item, i) => {
    const delay = 40 + Math.floor(i / 3) * 70 + (i % 3) * 24;
    arrive(item, move(0, 44, 0.55), { delay, damping: 0.6 });
  });
}

// ---------------------------------------------------------------- Home screen

/**
 * After the code, every widget, icon and the dock fly into place on their own.
 * Only for the built-in picture, which is the one cut into layers.
 */
export function flyInHome(home, pieces) {
  if (prefersReducedMotion() || !home) return;
  const unit = home.clientWidth / 375;
  const pct = (value) => `${value * 100}%`;

  const layer = document.createElement('div');
  layer.className = 'home-fly';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<div class="home-fly-plate"></div><div class="home-fly-veil"></div>';
  home.appendChild(layer);

  const running = [];
  const plate = spring(0.6, 1);
  layer.firstElementChild.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], {
    duration: plate.duration,
    easing: plate.easing
  });
  layer.children[1].animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, easing: 'ease-in-out', fill: 'both' });

  pieces.forEach(({ box: [bx, by, bw, bh], overlay, kind }) => {
    const [x, y, w, h] = [bx - 2, by - 2, bw + 4, bh + 4]; // the glass rim travels with its icon
    const piece = document.createElement('div');
    piece.className = 'home-piece';
    Object.assign(piece.style, {
      left: pct(x / 375),
      top: pct(y / 812),
      width: pct(w / 375),
      height: pct(h / 812),
      backgroundSize: `${pct(375 / w)} ${pct(812 / h)}`,
      backgroundPosition: `${pct(x / (375 - w))} ${pct(y / (812 - h))}`
    });
    layer.appendChild(piece);

    // The live date and weather ride on their widget
    const live = overlay && home.querySelector(overlay);
    if (live) {
      const copy = live.cloneNode(true);
      copy.removeAttribute('id');
      Object.assign(copy.style, {
        left: `${live.offsetLeft - piece.offsetLeft}px`,
        top: `${live.offsetTop - piece.offsetTop}px`,
        width: `${live.offsetWidth}px`,
        height: `${live.offsetHeight}px`,
        right: 'auto',
        bottom: 'auto'
      });
      piece.appendChild(copy);
    }

    const dx = x + w / 2 - 187.5;
    const dy = y + h / 2 - 406;
    if (kind === 'dock') {
      running.push(arrive(piece, move(0, 130 * unit, 1.08), { delay: 90, response: 0.56, damping: 0.76 }));
    } else if (kind === 'dots') {
      running.push(arrive(piece, move(0, 24 * unit), { delay: 240, fade: 260 }));
    } else {
      // Icons come from in front of the screen; the middle ones land first
      const delay = 40 + (Math.abs(dy) / 406) * 120 + (Math.abs(dx) / 187.5) * 45;
      running.push(
        arrive(piece, move(dx * 0.55 * unit, dy * 0.4 * unit, 1.45), { delay, response: 0.58, damping: 0.72, fade: 200 })
      );
    }
  });

  // Hand over to the untouched screenshot once everything has landed
  Promise.all(running.map((a) => a.finished))
    .then(() => layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished)
    .then(() => layer.remove())
    .catch(() => layer.remove());
}
