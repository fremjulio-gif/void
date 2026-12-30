/**
 * Lock-screen clock drawn on a canvas and calibrated on IMG_1492.PNG (375×812 pt):
 * "15:30" occupies x 61→312 and a cap height of 72.5 pt, its top at y 126.
 * The stretch factors are derived from the device's own font, then applied to any time.
 */
import { viewW } from './upright.js';

const BASE_W = 375;
const REF_TEXT = '15:30';
const REF_W = 250.7;
const REF_H = 72.5;
const BOX_W = 320;
const BOX_H = 84;
const PAD = 6;
// The iOS digits are thick with softened corners: a lighter weight swollen by a round stroke
const SOFT = 4;

export function drawLockClock(canvas, text) {
  if (!canvas || document.hidden) return;
  const vw = Math.min(viewW() || BASE_W, 430);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const cacheKey = `${text}|${vw}|${dpr}`;
  if (canvas.dataset.clockKey === cacheKey) return;
  canvas.dataset.clockKey = cacheKey;

  const k = vw / BASE_W;
  canvas.setAttribute('aria-label', text);
  canvas.style.width = `${BOX_W * k}px`;
  canvas.style.height = `${BOX_H * k}px`;
  canvas.width = Math.round(BOX_W * k * dpr);
  canvas.height = Math.round(BOX_H * k * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.font = `700 100px -apple-system, "SF Pro Display", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';

  const ref = ctx.measureText(REF_TEXT);
  const unit = k * dpr;
  const sx = ((REF_W * 1.036 - SOFT) * unit) / (ref.actualBoundingBoxLeft + ref.actualBoundingBoxRight);
  const sy = ((REF_H - SOFT) * unit) / ref.actualBoundingBoxAscent;

  ctx.translate(canvas.width / 2 - 1.4 * unit, (PAD + REF_H - SOFT / 2) * unit);
  ctx.scale(sx, sy);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineJoin = 'round';
  ctx.lineWidth = (SOFT * unit * 2) / (sx + sy);
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
}
