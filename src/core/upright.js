/**
 * An iPhone's lock screen and home screen stay put when the phone is turned, but iOS turns
 * a web app anyway. VOID turns itself back, and gives every gesture the position of the
 * finger as if nothing had moved. Also measures the black status bar above the page.
 */
const MEASURES_KEY = 'void_upright';

let turn = 0; // 90: the top of the phone points left, -90: right
let inset = 0; // height of the status bar the page starts under

/** The phone's own size, whichever way it is held. Only meaningful for a turned phone. */
const phone = () => {
  const { width, height } = window.screen;
  return { w: Math.min(width, height), h: Math.max(width, height) };
};

export const turnAngle = () => turn;

/** How far iOS has turned the page: 0 upright, 90 or -90 sideways on a phone. */
export function sideways() {
  if (window.innerWidth <= window.innerHeight || phone().w > 500) return 0;
  const angle = window.orientation ?? window.screen.orientation?.angle;
  if (angle === 90) return 90;
  return angle === -90 || angle === 270 ? -90 : 0;
}

export function fingerX(p) {
  if (turn === 90) return window.innerHeight - p.clientY;
  if (turn === -90) return p.clientY;
  return p.clientX;
}

export function fingerY(p) {
  if (turn === 90) return p.clientX - inset;
  if (turn === -90) return window.innerWidth - p.clientX - inset;
  return p.clientY;
}

export const viewW = () => (turn ? phone().w : window.innerWidth);
export const viewH = () => (turn ? phone().h - inset : window.innerHeight);

/** getBoundingClientRect, in the same coordinates as the finger. */
export function boxOf(el) {
  const rect = el.getBoundingClientRect();
  if (!turn) return rect;
  const a = { clientX: rect.left, clientY: rect.top };
  const b = { clientX: rect.right, clientY: rect.bottom };
  const [x1, x2, y1, y2] = [fingerX(a), fingerX(b), fingerY(a), fingerY(b)];
  return new DOMRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
}

function measure() {
  const gap = window.screen.height - window.innerHeight;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);
  const bottom = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  probe.remove();
  const measures = { inset: gap >= 20 && gap <= 70 ? gap : 0, bottom };
  try {
    localStorage.setItem(MEASURES_KEY, JSON.stringify(measures));
  } catch {
    // only needed when the app is opened sideways
  }
  return measures;
}

/** Sideways nothing can be measured: use what was seen upright. */
function remembered() {
  try {
    const saved = JSON.parse(localStorage.getItem(MEASURES_KEY));
    if (saved) return saved;
  } catch {
    // fall through to the usual values
  }
  return phone().h >= 812 ? { inset: 50, bottom: 34 } : { inset: 20, bottom: 0 };
}

export function fitScreen(angle) {
  const measures = angle ? remembered() : measure();
  turn = angle;
  inset = measures.inset;
  const root = document.documentElement;
  root.classList.toggle('status-outside', inset > 0);
  root.classList.toggle('turned', angle !== 0);
  root.classList.toggle('turned-left', angle === 90);
  root.classList.toggle('turned-right', angle === -90);
  const set = (name, value) => root.style.setProperty(name, `${value}px`);
  set('--status-out', inset);
  set('--screen-h', angle ? phone().h : window.screen.height);
  set('--phone-w', phone().w);
  set('--phone-h', phone().h);
  set('--view-w', window.innerWidth);
  set('--view-h', window.innerHeight);
  // The home indicator area differs sideways: keep the upright one
  if (angle) set('--bottom-inset', Math.max(measures.bottom, 24));
  else root.style.removeProperty('--bottom-inset');
}
