import { renderCardBackHTML, renderCardFaceHTML } from '../core/cards.js';
import { projectMomentum, runSpring } from '../core/motion.js';
import { MotionTriggerEngine } from '../core/motion-trigger.js';

const IS_IOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Fullscreen pure-black OLED Bicycle card stage (real poker 63×88 ratio, ~95% width):
 * Act 1: Shows Bicycle Rider Back (centered, still — zero spoil).
 * Act 2: Single tap → 3D flip reveals card face AND enables real 60/120fps gravity inside the glass
 *        (tilting/rotating the iPhone slides & gently bounces the card against the 4 screen edges).
 * Act 3: Touch & drag in ANY direction at any moment → 1:1 tracking & pull-out off the screen
 *        leaving pure OLED black behind (or toss back into the glass if released gently).
 */
export function renderCardRevealStage({
  card,
  backColor = 'red',
  startSide = 'back',
  scalePct = 100,
  homeIndicatorHTML
}) {
  const flippedClass = startSide === 'back' ? 'is-flipped' : '';
  const scaleFactor = Math.max(0.7, Math.min(1.15, Number(scalePct || 100) / 100));
  const widthPx = Math.round(356 * scaleFactor);

  return `
    <div class="card-reveal" id="cardReveal">
      <div class="card-reveal-hold" id="cardRevealHold"></div>
      <div class="card-stage-3d" id="cardStage3d" style="width: min(95vw, ${widthPx}px);">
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
 * Binds 3-act tactile flip, real accelerometer gravity physics inside screen bounds,
 * and interruptible 1:1 drag-and-out. Returns a cleanup function.
 */
export function bindCardReveal({
  onExitToLock,
  onOpenSettings,
  initialFlipped = true,
  gravityEnabled = true
}) {
  const backdrop = document.getElementById('cardReveal');
  const holdZone = document.getElementById('cardRevealHold');
  const stageEl = document.getElementById('cardStage3d');
  const dragShell = document.getElementById('cardDragShell');
  const flipper = document.getElementById('cardFlipper');
  if (!backdrop || !stageEl || !dragShell || !flipper) return () => {};

  let isFlipped = initialFlipped;
  let gravityActive = !initialFlipped && gravityEnabled;
  let pulledOut = false;
  let destroyed = false;

  // Live physics state (centered origin 0,0)
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let rot = 0;
  let vrot = 0;
  let scale = 1;

  // Smoothed gravity vector in screen coordinates (m/s², +x right, +y down)
  let gx = 0;
  let gy = 0;

  let dragging = false;
  let moved = false;
  let pointerId = null;
  let grabOffsetY = 0;
  let dragOriginX = 0;
  let dragOriginY = 0;
  let startClientX = 0;
  let startClientY = 0;
  let cancelSpringX = null;
  let cancelSpringY = null;
  let cancelSpringRot = null;
  let rafId = null;
  let lastFrameTime = performance.now();
  let motionListening = false;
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

  const getBounds = () => {
    const vw = backdrop.clientWidth || window.innerWidth || 375;
    const vh = backdrop.clientHeight || window.innerHeight || 812;
    const cw = stageEl.offsetWidth || 340;
    const ch = stageEl.offsetHeight || 475;
    const margin = 8;
    return {
      maxX: Math.max(10, (vw - cw) / 2 - margin),
      maxY: Math.max(18, (vh - ch) / 2 - margin)
    };
  };

  const onDeviceMotion = (e) => {
    const ag = e.accelerationIncludingGravity;
    if (!ag || ag.x === null || ag.y === null) return;
    // Map hardware axes to screen coordinates (+X right, +Y down)
    const rawX = IS_IOS ? ag.x : -ag.x;
    const rawY = IS_IOS ? -ag.y : ag.y;
    // Low-pass filter for buttery 60/120fps motion without micro-jitter
    gx = gx * 0.72 + rawX * 0.28;
    gy = gy * 0.72 + rawY * 0.28;
  };

  const startGravityLoop = async () => {
    if (!gravityEnabled || destroyed) return;
    if (!motionListening) {
      const granted = await MotionTriggerEngine.requestPermissionIfNeeded();
      if (destroyed) return;
      if (granted) {
        window.addEventListener('devicemotion', onDeviceMotion);
        motionListening = true;
      }
    }
    gravityActive = true;
    lastFrameTime = performance.now();
    if (!rafId) rafId = requestAnimationFrame(physicsStep);
  };

  const physicsStep = (now) => {
    if (destroyed || pulledOut) {
      rafId = null;
      return;
    }

    const dt = Math.min((now - lastFrameTime) / 1000, 0.032);
    lastFrameTime = now;

    if (gravityActive && !dragging) {
      // Static friction deadzone so the card rests calmly when phone is nearly flat
      const deadzone = 0.65;
      const effX = Math.abs(gx) > deadzone ? gx - Math.sign(gx) * deadzone : 0;
      const effY = Math.abs(gy) > deadzone ? gy - Math.sign(gy) * deadzone : 0;

      // Air-cushion cardstock sliding physics inside the screen
      const accelScale = 235;
      vx += effX * accelScale * dt;
      vy += effY * accelScale * dt;

      // Viscous air-cushion damping (frame-rate independent)
      const damping = Math.pow(0.08, dt);
      vx *= damping;
      vy *= damping;

      x += vx * dt;
      y += vy * dt;

      // Subtle physical tilt responding to lateral glide + spring return toward 0°
      const targetRot = Math.max(-7.5, Math.min(7.5, (vx / 380) * 5.5 + effX * 0.35));
      vrot += (targetRot - rot) * 28 * dt;
      vrot *= Math.pow(0.04, dt);
      rot += vrot * dt;

      // Soft bezel collisions on all 4 edges with subtle realistic rebound
      const { maxX, maxY } = getBounds();
      const restitution = 0.3;

      if (x > maxX) {
        x = maxX;
        if (vx > 45) vrot -= Math.min(40, vx * 0.05);
        vx = -Math.abs(vx) * restitution;
      } else if (x < -maxX) {
        x = -maxX;
        if (vx < -45) vrot += Math.min(40, -vx * 0.05);
        vx = Math.abs(vx) * restitution;
      }

      if (y > maxY) {
        y = maxY;
        if (vy > 60) vrot += (gx >= 0 ? 1 : -1) * Math.min(35, vy * 0.04);
        vy = -Math.abs(vy) * restitution;
      } else if (y < -maxY) {
        y = -maxY;
        if (vy < -60) vrot -= (gx >= 0 ? 1 : -1) * Math.min(35, -vy * 0.04);
        vy = Math.abs(vy) * restitution;
      }

      applyTransform();
    }

    rafId = requestAnimationFrame(physicsStep);
  };

  if (gravityActive) {
    startGravityLoop();
  }

  // Secret settings hold in top-center of pure black stage
  let holdTimer = null;
  if (holdZone) {
    const startHold = (e) => {
      if (e.cancelable) e.preventDefault();
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => onOpenSettings?.(), 550);
    };
    const endHold = () => {
      clearTimeout(holdTimer);
      holdTimer = null;
    };
    holdZone.addEventListener('pointerdown', startHold);
    holdZone.addEventListener('pointerup', endHold);
    holdZone.addEventListener('pointercancel', endHold);
    holdZone.addEventListener('pointerleave', endHold);
  }

  // After card exits the screen (pure OLED black), double-tap returns cleanly to Lock Screen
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
    grabOffsetY = e.clientY - (rect.top + rect.height / 2);
    dragOriginX = x;
    dragOriginY = y;
    startClientX = e.clientX;
    startClientY = e.clientY;
    vx = 0;
    vy = 0;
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

    // Track 1:1 from live presentation position (no jump!)
    x = dragOriginX + dx;
    y = dragOriginY + dy;

    const leverage = Math.max(-1, Math.min(1, -grabOffsetY / 180));
    const naturalTilt = dx * 0.032 * (0.45 + 0.55 * leverage) + dx * 0.014;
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

    // Short tap (< 8px move): 3D flip reveal + activate live gravity!
    if (!moved) {
      isFlipped = !isFlipped;
      flipper.classList.toggle('is-flipped', isFlipped);
      scale = 1;
      applyTransform();

      if (!isFlipped && gravityEnabled) {
        // Slight subtle physical drop impulse right after flip completes
        startGravityLoop();
      }
      return;
    }

    // Compute finger release velocity (px/s)
    let rvx = 0;
    let rvy = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.005) {
        rvx = (last.x - first.x) / dt;
        rvy = (last.y - first.y) / dt;
      }
    }

    const projX = x + projectMomentum(rvx, 0.992);
    const projY = y + projectMomentum(rvy, 0.992);
    const { maxX, maxY } = getBounds();

    // Check if dragged/flicked cleanly beyond the bezel edge → pull OUT of the phone!
    const pastEdge =
      Math.abs(x) > maxX + 85 ||
      Math.abs(y) > maxY + 95 ||
      Math.abs(projX) > maxX + 145 ||
      Math.abs(projY) > maxY + 155;

    if (pastEdge) {
      pulledOut = true;
      const vw = window.innerWidth || 375;
      const vh = window.innerHeight || 812;
      const exitDist = Math.hypot(vw, vh) * 0.95;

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
        velocity: rvx,
        damping: 1.0,
        response: 0.32,
        onUpdate: (val) => {
          x = val;
          applyTransform();
        },
        onComplete: onAxisDone
      });
      cancelSpringY = runSpring({
        from: y,
        to: targetY,
        velocity: rvy,
        damping: 1.0,
        response: 0.32,
        onUpdate: (val) => {
          y = val;
          applyTransform();
        },
        onComplete: onAxisDone
      });
      cancelSpringRot = runSpring({
        from: rot,
        to: targetRot,
        velocity: rvx * 0.02,
        damping: 1.0,
        response: 0.32,
        onUpdate: (val) => {
          rot = val;
          applyTransform();
        }
      });
    } else if (gravityActive) {
      // Hand off release velocity directly into live gravity physics inside the glass!
      scale = 1;
      vx = Math.max(-1400, Math.min(1400, rvx));
      vy = Math.max(-1400, Math.min(1400, rvy));
      applyTransform();
    } else {
      // Still on back side before reveal: spring smoothly back to center
      scale = 1;
      cancelSpringX = runSpring({
        from: x,
        to: 0,
        velocity: rvx,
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
        velocity: rvy,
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

  return () => {
    destroyed = true;
    stopSprings();
    clearTimeout(holdTimer);
    if (rafId) cancelAnimationFrame(rafId);
    if (motionListening) {
      window.removeEventListener('devicemotion', onDeviceMotion);
      motionListening = false;
    }
  };
}
