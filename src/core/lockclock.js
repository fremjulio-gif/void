/**
 * Solid bold white iOS 26 lock-screen clock matching IMG_1492.PNG
 * Measured on iPhone 13 mini (375×812pt): x 61→311pt (250pt wide), y 107→198pt (91pt tall)
 */

const BASE_W = 375;

export function drawLockClock(canvas, text) {
  if (!canvas) return;
  const vw = Math.min(window.innerWidth || BASE_W, 430);
  const k = vw / BASE_W;
  const boxW = 290 * k;
  const boxH = 96 * k;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);

  canvas.style.width = `${boxW}px`;
  canvas.style.height = `${boxH}px`;
  const W = Math.round(boxW * dpr);
  const H = Math.round(boxH * dpr);
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const fontSize = Math.round(98 * k * dpr);
  ctx.font = `900 ${fontSize}px "SF Pro Rounded", -apple-system, "SF Pro Display", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(W / 2, H / 2 + 2 * dpr);
  ctx.scale(1.03, 0.96);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
