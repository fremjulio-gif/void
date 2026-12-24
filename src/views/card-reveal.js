import { renderCardBackHTML, renderCardFaceHTML } from '../core/cards.js';
import { projectMomentum, runSpring } from '../core/motion.js';
import { MotionTriggerEngine } from '../core/motion-trigger.js';

const IS_IOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const FIXED_DT = 1 / 120; // Deterministic physics identical at 30fps (Low Power), 60fps & 120fps

/**
 * Fullscreen pure-black OLED Bicycle card stage (real poker 63×88 ratio, ~95% width):
 * - Act 1: Shows Bicycle Rider Back (centered, still — zero spoil).
 * - Act 2: Single tap → 3D flip reveals card face (or decoy card if Shake-to-Change is enabled)
 *          AND activates heavy gravity + mass inertia inside the screen glass.
 * - Act 2b: Sharp shake morphs decoy → real armed card via snappy 3D spin (one-shot).
 * - Act 3: Interruptible 1:1 drag in ANY direction to pull the card out of the phone.
 * - Auto-sleeps rAF at rest (0% idle GPU/battery) and wakes instantly on tilt or touch.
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

  // Live physics state
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let rot = 0;
  let vrot = 0;
  let scale = 1;

  // Gravity & inertial impulse (+X right, +Y down)
  let gx = 0;
  let gy = 0;
  let linX = 0;
  let linY = 0;
  let revealedAt = initialFlipped ? 0 : performance.now();

  // Fixed-timestep accumulator & idle sleep tracker
  let accumulator = 0;
  let idleFrames = 0;
  let cachedBounds = null;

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

  const refreshBounds = () => {
    const vw = backdrop.clientWidth || window.innerWidth || 375;
    const vh = backdrop.clientHeight || window.innerHeight || 812;
    const cw = stageEl.offsetWidth || 340;
    const ch = stageEl.offsetHeight || 475;
    const margin = 4;
    cachedBounds = {
      maxX: Math.max(8, (vw - cw) / 2 - margin),
      maxY: Math.max(16, (vh - ch) / 2 - margin)
    };
    return cachedBounds;
  };

  const wakePhysicsLoop = () => {
    if (!gravityActive || destroyed || pulledOut || dragging) return;
    idleFrames = 0;
    if (!rafId) {
      lastFrameTime = performance.now();
      accumulator = 0;
      dragShell.style.willChange = 'transform';
      rafId = requestAnimationFrame(physicsFrame);
    }
  };

  const sleepPhysicsLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    dragShell.style.willChange = 'auto';
  };

  const triggerShakeMorph = () => {
    if (!needsShakeMorph || morphing || pulledOut || destroyed) return;
    needsShakeMorph = false;
    morphing = true;

    flipper.classList.add('is-shake-morph');
    setTimeout(() => {
      if (destroyed) return;
      frontFace.innerHTML = renderCardFaceHTML(realCard);
    }, 155);
    setTimeout(() => {
      if (destroyed) return;
      flipper.classList.remove('is-shake-morph');
      morphing = false;
      wakePhysicsLoop();
    }, 380);
  };

  const onDeviceMotion = (e) => {
    const ag = e.accelerationIncludingGravity;
    if (ag && ag.x !== null && ag.y !== null) {
      const rawX = IS_IOS ? ag.x : -ag.x;
      const rawY = IS_IOS ? -ag.y : ag.y;
      const prevGx = gx;
      const prevGy = gy;
      gx = gx * 0.56 + rawX * 0.44;
      gy = gy * 0.56 + rawY * 0.44;
      if (Math.abs(gx - prevGx) > 0.12 || Math.abs(gy - prevGy) > 0.12) {
        wakePhysicsLoop();
      }
    }

    const lin = e.acceleration;
    if (lin && lin.x !== null && lin.y !== null) {
      const lx = IS_IOS ? lin.x : -lin.x;
      const ly = IS_IOS ? -lin.y : lin.y;
      linX = lx;
      linY = ly;
      if (Math.abs(lx) > 0.4 || Math.abs(ly) > 0.4) {
        wakePhysicsLoop();
      }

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
        window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
        motionListening = true;
      }
    }
    gravityActive = true;
    refreshBounds();
    wakePhysicsLoop();
  };

  // Single deterministic physics substep (1/120s) — identical feel at 30, 60, and 120 FPS
  const stepSimulation = (dt) => {
    const deadzone = 0.35;
    const effX = Math.abs(gx) > deadzone ? gx - Math.sign(gx) * deadzone : 0;
    const effY = Math.abs(gy) > deadzone ? gy - Math.sign(gy) * deadzone : 0;

    const gravityAccel = 560;
    const inertiaScale = 95;
    vx += (effX * gravityAccel - linX * inertiaScale) * dt;
    vy += (effY * gravityAccel - linY * inertiaScale) * dt;

    linX *= 0.82;
    linY *= 0.82;

    const glideDamping = Math.pow(0.28, dt);
    vx *= glideDamping;
    vy *= glideDamping;

    const maxSpeed = 1650;
    vx = Math.max(-maxSpeed, Math.min(maxSpeed, vx));
    vy = Math.max(-maxSpeed, Math.min(maxSpeed, vy));

    x += vx * dt;
    y += vy * dt;

    const targetRot = Math.max(-9.5, Math.min(9.5, (vx / 420) * 6.5 + effX * 0.45));
    vrot += (targetRot - rot) * 34 * dt;
    vrot *= Math.pow(0.035, dt);
    rot += vrot * dt;

    const { maxX, maxY } = cachedBounds || refreshBounds();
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
  };

  const physicsFrame = (now) => {
    if (destroyed || pulledOut || !gravityActive || dragging) {
      rafId = null;
      return;
    }

    const frameDt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;
    accumulator += frameDt;

    const prevX = x;
    const prevY = y;
    const prevRot = rot;

    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < 6) {
      stepSimulation(FIXED_DT);
      accumulator -= FIXED_DT;
      substeps += 1;
    }

    applyTransform();

    // Auto-sleep rAF when card is completely settled (saves battery in Low Power Mode)
    const delta = Math.abs(x - prevX) + Math.abs(y - prevY) + Math.abs(rot - prevRot);
    if (delta < 0.04 && Math.abs(vx) < 2 && Math.abs(vy) < 2 && Math.abs(vrot) < 0.2) {
      idleFrames += 1;
      if (idleFrames > 24) {
        sleepPhysicsLoop();
        return;
      }
    } else {
      idleFrames = 0;
    }

    rafId = requestAnimationFrame(physicsFrame);
  };

  const onResize = () => refreshBounds();
  window.addEventListener('resize', onResize, { passive: true });

  if (gravityActive) {
    startGravityLoop();
  }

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
    sleepPhysicsLoop();
    dragging = true;
    moved = false;
    pointerId = e.pointerId;
    dragShell.setPointerCapture(pointerId);
    dragShell.style.willChange = 'transform';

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

    if (!moved) {
      isFlipped = !isFlipped;
      flipper.classList.toggle('is-flipped', isFlipped);
      scale = 1;
      applyTransform();
      dragShell.style.willChange = 'auto';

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
    const { maxX, maxY } = cachedBounds || refreshBounds();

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
          dragShell.style.willChange = 'auto';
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
      scale = 1;
      vx = Math.max(-1600, Math.min(1600, rvx));
      vy = Math.max(-1600, Math.min(1600, rvy));
      applyTransform();
      wakePhysicsLoop();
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
        },
        onComplete: () => {
          dragShell.style.willChange = 'auto';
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
    sleepPhysicsLoop();
    clearTimeout(holdTimer);
    window.removeEventListener('resize', onResize);
    if (motionListening) {
      window.removeEventListener('devicemotion', onDeviceMotion);
      motionListening = false;
    }
  };
}
