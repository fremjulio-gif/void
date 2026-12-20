/**
 * iOS 26 "Liquid Glass" lock-screen clock drawn on canvas.
 * The digits are stretched to fill the exact box measured on the
 * iPhone 13 mini reference screenshot (x 39→335pt, y 126→354pt).
 */

const BASE_W = 375;
const BOX = { w: 296, h: 228 };

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function drawLockClock(canvas, text) {
  if (!canvas) return;
  const vw = Math.min(window.innerWidth || BASE_W, 430);
  const k = vw / BASE_W;
  const boxW = BOX.w * k;
  const boxH = BOX.h * k;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);

  canvas.style.width = `${boxW}px`;
  canvas.style.height = `${boxH}px`;
  const W = Math.round(boxW * dpr);
  const H = Math.round(boxH * dpr);
  canvas.width = W;
  canvas.height = H;

  // 1. Mask: white digits stretched to fill the box
  const mask = makeCanvas(W, H);
  const m = mask.getContext('2d');
  const base = 200;
  m.font = `500 ${base}px -apple-system, "SF Pro Display", system-ui, sans-serif`;
  const met = m.measureText(text);
  const inkW = met.actualBoundingBoxLeft + met.actualBoundingBoxRight || met.width;
  const inkH = met.actualBoundingBoxAscent + met.actualBoundingBoxDescent || base * 0.72;
  const pad = 4 * dpr;
  const sx = (W - pad * 2) / inkW;
  const sy = (H - pad * 2) / inkH;
  m.save();
  m.translate(pad, pad);
  m.scale(sx, sy);
  m.fillStyle = '#fff';
  m.fillText(text, met.actualBoundingBoxLeft || 0, met.actualBoundingBoxAscent || base * 0.72);
  m.restore();

  // 2. Eroded mask (for a uniform glass rim)
  const rimPx = Math.max(1, Math.round(1.3 * dpr));
  const eroded = makeCanvas(W, H);
  const e = eroded.getContext('2d');
  e.drawImage(mask, 0, 0);
  e.globalCompositeOperation = 'destination-in';
  [[rimPx, 0], [-rimPx, 0], [0, rimPx], [0, -rimPx]].forEach(([dx, dy]) => e.drawImage(mask, dx, dy));

  // 3. Body: translucent smoked glass gradient
  const body = makeCanvas(W, H);
  const b = body.getContext('2d');
  const grad = b.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(178, 186, 194, 0.60)');
  grad.addColorStop(0.45, 'rgba(128, 136, 146, 0.50)');
  grad.addColorStop(1, 'rgba(150, 160, 170, 0.58)');
  b.fillStyle = grad;
  b.fillRect(0, 0, W, H);
  // soft cyan reflection band like the reference
  const band = b.createLinearGradient(0, H * 0.35, W, H * 0.65);
  band.addColorStop(0, 'rgba(120, 200, 230, 0)');
  band.addColorStop(0.55, 'rgba(120, 200, 230, 0.16)');
  band.addColorStop(1, 'rgba(120, 200, 230, 0)');
  b.fillStyle = band;
  b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'destination-in';
  b.drawImage(mask, 0, 0);

  // 4. Rim: mask minus eroded mask, lit from the top
  const rim = makeCanvas(W, H);
  const r = rim.getContext('2d');
  const rimGrad = r.createLinearGradient(0, 0, 0, H);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  rimGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.38)');
  rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
  r.fillStyle = rimGrad;
  r.fillRect(0, 0, W, H);
  r.globalCompositeOperation = 'destination-in';
  r.drawImage(mask, 0, 0);
  r.globalCompositeOperation = 'destination-out';
  r.drawImage(eroded, 0, 0);

  // 5. Composite onto the visible canvas
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 16 * dpr;
  ctx.shadowOffsetY = 3 * dpr;
  ctx.drawImage(body, 0, 0);
  ctx.restore();
  ctx.drawImage(rim, 0, 0);
}
