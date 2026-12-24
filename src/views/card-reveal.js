import { renderCardBackHTML, renderCardFaceHTML } from '../core/cards.js';
import { projectMomentum, runSpring } from '../core/motion.js';
import { MotionTriggerEngine } from '../core/motion-trigger.js';

const IS_IOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Fullscreen pure-black OLED Bicycle card stage (real poker 63×88 ratio, ~95% width):
 * Act 1: Shows Bicycle Rider Back (centered, still — zero spoil).
 * Act 2: Single tap → 3D flip reveals card face (or decoy card if Shake-to-Change is enabled)
 *        AND activates heavy gravity + real mass inertia inside the screen glass.
 * Act 2b (if Shake-to-Change): One crisp shake of the iPhone spins & morphs the decoy card
 *        mid-motion into the real armed Bicycle card (one-shot, never reverts).
 * Act 3: Touch & drag in ANY direction at any moment → 1:1 tracking & pull-out off the screen
 *        leaving pure OLED black behind (or toss back into the glass if released gently).
 */
export function renderCardRevealStage({
  card,
  decoyCard = null,
  shakeChange = false,
  backColor = 'red',
  startSide = 'back',
  scalePct = 100,
  homeIndicatorHTML
}) {
  const flippedClass = startSide === 'back' ? 'is-flipped' : '';
  const scaleFactor = Math.max(0.7, Math.min(1.15, Number(scalePct || 100) / 100));
  const widthPx = Math.round(356 * scaleFactor);
  const initialFrontCard = shakeChange && decoyCard && decoyCard.id !== card.id ? decoyCard : card;

  return `
    <div class="card-reveal" id="cardReveal">
      <div class="card-reveal-hold" id="cardRevealHold"></div>
      <div class="card-stage-3d" id="cardStage3d" style="width: min(95vw, ${widthPx}px);">
        <div class="card-drag-shell" id="cardDragShell">
          <div class="card-flipper ${flippedClass}" id="cardFlipper">
            <div class="card-face card-front" id="cardFrontFace">${renderCardFaceHTML(initialFrontCard)}</div>
            <div class="card-face card-back">${renderCardBackHTML(backColor)}</div>
          </div>
        </div>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

/**
 * Binds tactile flip, heavy gravity + linear inertia physics, Shake-to-Change morph,
 * and interruptible 1:1 drag-and-out. Returns a cleanup function.
 */
export function bindCardReveal({
  realCard,
  decoyCard = null,
  shakeChange = false,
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
  const frontFace = document.getElementById('cardFrontFace');
  if (!backdrop || !stageEl || !dragShell || !flipper || !frontFace) return () => {};

  let isFlipped = initialFlipped;
  let gravityActive = !initialFlipped && gravityEnabled;
  let needsShakeMorph = Boolean(shakeChange && decoyCard && realCard && decoyCard.id !== realCard.id);
  let morphing = false;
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

  // Gravity & inertial impulse in screen coordinates (+X right, +Y down)
  let gx = 0;
  let gy = 0;
  let linX = 0;
  let linY = 0;
  let revealedAt = initialFlipped ? 0 : performance.now();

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
    const margin = 4;
    return {
      maxX: Math.max(8, (vw - cw) / 2 - margin),
      maxY: Math.max(16, (vh - ch) / 2 - margin)
    };
  };

  const triggerShakeMorph = () => {
    if (!needsShakeMorph || morphing || pulledOut || destroyed) return;
    needsShakeMorph = false;
    morphing = true;

    // Snappy 3D physical spin-swap right at the 90° edge-on peak so the change feels seamless
    flipper.classList.add('is-shake-morph');
    setTimeout(() => {
      if (destroyed) return;
      frontFace.innerHTML = renderCardFaceHTML(realCard);
    }, 155);
    setTimeout(() => {
      if (destroyed) return;
      flipper.classList.remove('is-shake-morph');
      morphing = false;
    }, 380);
  };

  const onDeviceMotion = (e) => {
    const ag = e.accelerationIncludingGravity;
    if (ag && ag.x !== null && ag.y !== null) {
      // Map hardware axes to screen coordinates (+X right, +Y down)
      const rawX = IS_IOS ? ag.x : -ag.x;
      const rawY = IS_IOS ? -ag.y : ag.y;
      // Fast, responsive blend so tilting grabs the card immediately with real weight
      gx = gx * 0.56 + rawX * 0.44;
      gy = gy * 0.56 + rawY * 0.44;
    }

    const lin = e.acceleration;
    if (lin && lin.x !== null && lin.y !== null) {
      const lx = IS_IOS ? lin.x : -lin.x;
      const ly = IS_IOS ? -lin.y : lin.y;
      linX = lx;
      linY = ly;

      // Detect intentional sharp shake (distinct from gentle tilting) after card is face-up
      const shakeMag = Math.hypot(lin.x, lin.y, lin.z || 0);
      if (
        needsShakeMorph &&
        !isFlipped &&
        !dragging &&
        performance.now() - revealedAt > 550 &&
        shakeMag > 13.5
      ) {
        triggerShakeMorph();
      }
    }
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
      // Tiny static friction deadzone so the card sits still only when truly flat
      const deadzone = 0.35;
      const effX = Math.abs(gx) > deadzone ? gx - Math.sign(gx) * deadzone : 0;
      const effY = Math.abs(gy) > deadzone ? gy - Math.sign(gy) * deadzone : 0;

      // Strong, weighty gravity + opposite inertial push when jolting the phone (Newton's 1st law)
      const gravityAccel = 560;
      const inertiaScale = 95;
      vx += (effX * gravityAccel - linX * inertiaScale) * dt;
      vy += (effY * gravityAccel - linY * inertiaScale) * dt;

      // Decay momentary linear jolt
      linX *= 0.7;
      linY *= 0.7;

      // Crisp low-friction glass glide (heavy card builds genuine momentum!)
      const glideDamping = Math.pow(0.28, dt);
      vx *= glideDamping;
      vy *= glideDamping;

      // Clamp terminal velocity inside the screen
      const maxSpeed = 1650;
      vx = Math.max(-maxSpeed, Math.min(maxSpeed, vx));
      vy = Math.max(-maxSpeed, Math.min(maxSpeed, vy));

      x += vx * dt;
      y += vy * dt;

      // Weighty banking tilt proportional to velocity + tilt
      const targetRot = Math.max(-9.5, Math.min(9.5, (vx / 420) * 6.5 + effX * 0.45));
      vrot += (targetRot - rot) * 34 * dt;
      vrot *= Math.pow(0.035, dt);
      rot += vrot * dt;

      // Heavy cardstock thud & crisp damped rebound on all 4 bezel edges
      const { maxX, maxY } = getBounds();
      const restitution = 0.24;

      if (x > maxX) {
        x = maxX;
        if (vx > 55) vrot -= Math.min(55, vx * 0.055);
        vx = -Math.abs(vx) * restitution;
      } else if (x < -maxX) {
        x = -maxX;
        if (vx < -55) vrot += Math.min(55, -vx * 0.055);
        vx = Math.abs(vx) * restitution;
      }

      if (y > maxY) {
        y = maxY;
        if (vy > 65) vrot += (gx >= 0 ? 1 : -1) * Math.min(48, vy * 0.045);
        vy = -Math.abs(vy) * restitution;
      } else if (y < -maxY) {
        y = -maxY;
        if (vy < -65) vrot -= (gx >= 0 ? 1 : -1) * Math.min(48, -vy * 0.045);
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

    // Short tap (< 8px move): 3D flip reveal + activate heavy gravity!
    if (!moved) {
      isFlipped = !isFlipped;
      flipper.classList.toggle('is-flipped', isFlipped);
      scale = 1;
      applyTransform();

      if (!isFlipped) {
        revealedAt = performance.now();
        if (gravityEnabled) startGravityLoop();
      }
      return;
    }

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
      // Hand off finger velocity straight into live heavy gravity inside the glass!
      scale = 1;
      vx = Math.max(-1600, Math.min(1600, rvx));
      vy = Math.max(-1600, Math.min(1600, rvy));
      applyTransform();
    } else {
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
