import { renderCardBackHTML, renderCardFaceHTML } from '../core/cards.js';
import { projectMomentum, runSpring } from '../core/motion.js';

/**
 * Renders the fullscreen pure-black OLED Bicycle card stage.
 * - Real Poker ratio (63×88 mm) scaled to fit iPhone 13 mini + optional fine % calibration
 * - Double-sided 3D card (face ↔ Bicycle Red/Blue Rider Back)
 * - 1:1 tactile drag & flick in ANY direction (up, down, left, right, diagonal)
 *   to create the illusion of pulling a physical hidden card out of the screen.
 */
export function renderCardRevealStage({ card, backColor = 'red', startSide = 'front', scalePct = 100, homeIndicatorHTML }) {
  const flippedClass = startSide === 'back' ? 'is-flipped' : '';
  const scaleFactor = Math.max(0.7, Math.min(1.25, Number(scalePct || 100) / 100));
  const widthPx = Math.round(356 * scaleFactor);

  return `
    <div class="card-reveal" id="cardReveal">
      <div class="card-reveal-hold" id="cardRevealHold"></div>
      <div class="card-stage-3d" id="cardStage3d" style="width: min(94vw, ${widthPx}px);">
        <div class="card-drag-shell" id="cardDragShell">
          <div class="card-flipper ${flippedClass}" id="cardFlipper">
            <div class="card-face card-front">${renderCardFaceHTML(card)}</div>
            <div class="card-face card-back">${renderCardBackHTML(backColor)}</div>
          </div>
        </div>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

/**
 * Binds tactile 1:1 drag/pull-out + 3D flip + blank-screen wake/relock gestures.
 */
export function bindCardReveal({ onExitToLock, onOpenSettings, initialFlipped = false }) {
  const backdrop = document.getElementById('cardReveal');
  const holdZone = document.getElementById('cardRevealHold');
  const dragShell = document.getElementById('cardDragShell');
  const flipper = document.getElementById('cardFlipper');
  if (!backdrop || !dragShell || !flipper) return;

  let isFlipped = initialFlipped;
  let pulledOut = false;

  let x = 0;
  let y = 0;
  let rot = 0;
  let scale = 1;

  let dragging = false;
  let moved = false;
  let pointerId = null;
  let grabOffsetX = 0;
  let grabOffsetY = 0;
  let startClientX = 0;
  let startClientY = 0;
  let cancelSpringX = null;
  let cancelSpringY = null;
  let cancelSpringRot = null;
  const samples = [];

  const applyTransform = () => {
    dragShell.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  };

  const stopSprings = () => {
    cancelSpringX?.();
    cancelSpringY?.();
    cancelSpringRot?.();
    cancelSpringX = null;
    cancelSpringY = null;
    cancelSpringRot = null;
  };

  // Secret settings hold in top-center of pure black stage
  if (holdZone) {
    let holdTimer = null;
    const startHold = (e) => {
      if (e.cancelable) e.preventDefault();
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => onOpenSettings?.(), 550);
    };
    const endHold = () => clearTimeout(holdTimer);
    holdZone.addEventListener('touchstart', startHold, { passive: false });
    holdZone.addEventListener('touchend', endHold);
    holdZone.addEventListener('touchcancel', endHold);
    holdZone.addEventListener('mousedown', startHold);
    holdZone.addEventListener('mouseup', endHold);
    holdZone.addEventListener('mouseleave', endHold);
  }

  // After card exits the screen (pure OLED black), tap returns to Lock Screen
  let lastBlackTap = 0;
  backdrop.addEventListener('click', (e) => {
    if (e.target.closest('#cardRevealHold')) return;
    if (!pulledOut) return;
    const now = Date.now();
    if (now - lastBlackTap < 420) {
      onExitToLock?.();
    }
    lastBlackTap = now;
  });

  dragShell.addEventListener('pointerdown', (e) => {
    if (pulledOut) return;
    e.preventDefault();
    stopSprings();
    dragging = true;
    moved = false;
    pointerId = e.pointerId;
    dragShell.setPointerCapture(pointerId);

    const rect = dragShell.getBoundingClientRect();
    grabOffsetX = e.clientX - (rect.left + rect.width / 2);
    grabOffsetY = e.clientY - (rect.top + rect.height / 2);
    startClientX = e.clientX;
    startClientY = e.clientY;
    samples.length = 0;
    samples.push({ x: e.clientX, y: e.clientY, t: performance.now() });

    dragShell.classList.add('is-grabbed');
    scale = 1.02;
    applyTransform();
  });

  dragShell.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - startClientX;
    const dy = e.clientY - startClientY;

    if (!moved && Math.hypot(dx, dy) > 8) {
      moved = true;
    }

    x = dx;
    y = dy;

    // Physical card leverage tilt based on drag delta + vertical grab point
    const leverage = Math.max(-1, Math.min(1, -grabOffsetY / 180));
    const naturalTilt = dx * 0.032 * (0.45 + 0.55 * leverage) + dx * 0.015;
    rot = Math.max(-24, Math.min(24, naturalTilt));
    applyTransform();

    const now = performance.now();
    samples.push({ x: e.clientX, y: e.clientY, t: now });
    while (samples.length > 6) samples.shift();
  });

  const finishDrag = (e) => {
    if (!dragging) return;
    if (e && pointerId !== null && e.pointerId !== pointerId) return;
    dragging = false;
    dragShell.classList.remove('is-grabbed');

    // Short tap (< 8px move): smooth 3D flip between Face ↔ Bicycle Back
    if (!moved) {
      isFlipped = !isFlipped;
      flipper.classList.toggle('is-flipped', isFlipped);
      scale = 1;
      applyTransform();
      return;
    }

    // Compute release velocity vector (px/s)
    let vx = 0;
    let vy = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.005) {
        vx = (last.x - first.x) / dt;
        vy = (last.y - first.y) / dt;
      }
    }

    const projX = x + projectMomentum(vx, 0.992);
    const projY = y + projectMomentum(vy, 0.992);
    const projDist = Math.hypot(projX, projY);
    const currentDist = Math.hypot(x, y);

    // Threshold: flicked OR dragged far enough in ANY direction → slide cleanly out of the phone
    if (projDist > 165 || currentDist > 145) {
      pulledOut = true;
      const vw = window.innerWidth || 375;
      const vh = window.innerHeight || 812;
      const exitDist = Math.hypot(vw, vh) * 0.95;

      // Follow the exact drag/flick direction
      const dirX = Math.abs(projX) + Math.abs(projY) > 10 ? projX : x;
      const dirY = Math.abs(projX) + Math.abs(projY) > 10 ? projY : y;
      const len = Math.hypot(dirX, dirY) || 1;
      const ux = dirX / len;
      const uy = dirY / len;

      const targetX = x + ux * exitDist;
      const targetY = y + uy * exitDist;
      const targetRot = rot + ux * 18;

      let doneCount = 0;
      const onAxisDone = () => {
        doneCount += 1;
        if (doneCount === 2) {
          dragShell.style.visibility = 'hidden';
        }
      };

      cancelSpringX = runSpring({
        from: x,
        to: targetX,
        velocity: vx,
        damping: 1.0,
        response: 0.34,
        onUpdate: (val) => {
          x = val;
          applyTransform();
        },
        onComplete: onAxisDone
      });
      cancelSpringY = runSpring({
        from: y,
        to: targetY,
        velocity: vy,
        damping: 1.0,
        response: 0.34,
        onUpdate: (val) => {
          y = val;
          applyTransform();
        },
        onComplete: onAxisDone
      });
      cancelSpringRot = runSpring({
        from: rot,
        to: targetRot,
        velocity: vx * 0.02,
        damping: 1.0,
        response: 0.34,
        onUpdate: (val) => {
          rot = val;
          applyTransform();
        }
      });
    } else {
      // Gently snap back to center (critically damped feel)
      scale = 1;
      cancelSpringX = runSpring({
        from: x,
        to: 0,
        velocity: vx,
        damping: 0.86,
        response: 0.34,
        onUpdate: (val) => {
          x = val;
          applyTransform();
        }
      });
      cancelSpringY = runSpring({
        from: y,
        to: 0,
        velocity: vy,
        damping: 0.86,
        response: 0.34,
        onUpdate: (val) => {
          y = val;
          applyTransform();
        }
      });
      cancelSpringRot = runSpring({
        from: rot,
        to: 0,
        velocity: 0,
        damping: 0.86,
        response: 0.34,
        onUpdate: (val) => {
          rot = val;
          applyTransform();
        }
      });
    }
  };

  dragShell.addEventListener('pointerup', finishDrag);
  dragShell.addEventListener('pointercancel', finishDrag);
}
