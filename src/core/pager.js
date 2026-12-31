/**
 * The home screen pages, swiped as on an iPhone: the page sticks to the finger,
 * resists past the first and the last one, then settles on a spring. The App Library
 * comes after the last page and takes the place of the dock and the dots.
 */
import { isMultiTouch } from './gesture.js';
import { rubberband, runSpring } from './motion.js';
import { fingerX, fingerY } from './upright.js';

const SLOP = 8;
const FLICK = 320; // px per second: faster than this turns the page whatever the distance

export function bindPager(screen, { page, onPage }) {
  const pager = screen.querySelector('.home-pager');
  if (!pager) return () => {};
  const foot = screen.querySelector('.home-foot');
  const libraryWall = screen.querySelector('.home-library-wall');
  const dots = [...screen.querySelectorAll('.home-dots i')];
  const lastHome = dots.length - 1;
  const last = pager.children.length - 1;
  const width = () => screen.clientWidth || 375;
  const clamp = (i) => Math.min(last, Math.max(0, i));

  let current = clamp(page);
  let x = -current * width();
  let pointer = null;
  let start = null;
  let dragging = false;
  let swiped = false;
  let samples = [];
  let cancel = null;

  const place = (value) => {
    x = value;
    pager.style.transform = `translate3d(${value}px, 0, 0)`;
    const near = Math.min(lastHome, clamp(Math.round(-value / width())));
    dots.forEach((dot, i) => dot.classList.toggle('on', i === near));
    const past = Math.min(0, value + lastHome * width());
    foot.style.transform = `translate3d(${past}px, 0, 0)`;
    libraryWall.style.opacity = Math.min(1, -past / width());
  };

  const down = (e) => {
    if (pointer !== null || !e.isPrimary || isMultiTouch()) return;
    cancel?.();
    screen.querySelector('.home-fly')?.remove(); // the icons still landing would stay put
    pointer = e.pointerId;
    swiped = false;
    dragging = false;
    start = { x: fingerX(e), y: fingerY(e), at: x };
    samples = [{ x: start.x, t: e.timeStamp }];
  };

  const move = (e) => {
    if (e.pointerId !== pointer) return;
    const dx = fingerX(e) - start.x;
    const dy = fingerY(e) - start.y;
    if (!dragging) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        pointer = null; // a vertical slide belongs to the bottom bar
        return;
      }
      dragging = true;
      swiped = true;
      screen.classList.add('paging'); // a slide is not a press: no icon stays darkened
      screen.setPointerCapture?.(pointer);
    }
    samples.push({ x: fingerX(e), t: e.timeStamp });
    while (samples.length > 5) samples.shift();
    const min = -last * width();
    let next = start.at + dx;
    if (next > 0) next = rubberband(next, width());
    else if (next < min) next = min + rubberband(next - min, width());
    place(next);
  };

  const settle = (velocity) => {
    const w = width();
    const from = Math.round(-start.at / w);
    let target = Math.round(-x / w);
    if (velocity < -FLICK) target = from + 1;
    else if (velocity > FLICK) target = from - 1;
    target = clamp(Math.min(from + 1, Math.max(from - 1, target)));
    current = target;
    onPage(target);
    cancel = runSpring({
      from: x,
      to: -target * w,
      velocity,
      damping: 1,
      response: 0.36,
      onUpdate: place
    });
  };

  const up = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    screen.classList.remove('paging');
    if (!dragging) {
      if (x !== -current * width()) settle(0); // a tap caught the page mid flight
      return;
    }
    const first = samples[0];
    const end = samples[samples.length - 1];
    const dt = (end.t - first.t) / 1000;
    const still = e.timeStamp - end.t > 90; // the finger rested before lifting
    settle(!still && dt > 0.004 ? (end.x - first.x) / dt : 0);
  };

  // The click that ends a slide must not open anything
  const click = (e) => {
    if (!swiped) return;
    swiped = false;
    e.stopPropagation();
    e.preventDefault();
  };

  screen.addEventListener('pointerdown', down);
  screen.addEventListener('pointermove', move);
  screen.addEventListener('pointerup', up);
  screen.addEventListener('pointercancel', up);
  screen.addEventListener('click', click, true);

  return () => cancel?.();
}
