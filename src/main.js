import './styles/main.css';
import { ALL_CARDS, getCardById, renderCardSVG } from './core/cards.js';
import {
  loadCustomHomeImage,
  loadSettings,
  saveCustomHomeImage,
  saveSettings
} from './core/settings.js';
import { playKeyClick, unlockAudio } from './core/audio.js';
import { MicEngine } from './core/mic.js';
import { attachSheetDrag, projectMomentum, rubberband, runSpring } from './core/motion.js';
import { drawLockClock } from './core/lockclock.js';

function refreshLockClock() {
  drawLockClock(document.getElementById('liveClock'), formatClock());
}

const settings = loadSettings();

const state = {
  screen: 'lock', // 'lock' | 'passcode' | 'unlocked'
  settingsOpen: false,
  armedCard: getCardById(settings.armedCardId),
  customHomeImage: loadCustomHomeImage(),
  micStatus: 'idle',
  // passcode
  enteredDigits: '',
  passcodeAttempts: 0,
  passcodeShake: false,
  passcodeBusy: false
};

const app = document.getElementById('app');

function isStandalonePWA() {
  return (
    window.navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

function formatClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatFrDate() {
  const now = new Date();
  const raw = now.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

const mic = new MicEngine({
  onStatusChange: (s) => {
    state.micStatus = s;
    updateArmDot();
  },
  onCardDetected: (card) => {
    state.armedCard = card;
    settings.armedCardId = card.id;
    saveSettings(settings);
    updateArmDot();
  }
});

function updateArmDot() {
  const dot = document.getElementById('armDot');
  if (!dot) return;
  dot.classList.toggle('armed', state.micStatus === 'listening');
}

function statusBarHTML() {
  const hideBar = isStandalonePWA() && !settings.forceCustomStatusBar;
  return `
    <div class="status-bar ${hideBar ? 'is-standalone' : ''}">
      <span>${settings.carrier}</span>
      <div class="status-right">
        <span class="signal-bars"><i></i><i></i><i></i><i></i></span>
        <svg class="wifi-icon" viewBox="0 0 16 12" fill="none" stroke="white" stroke-width="1.6" stroke-linecap="round">
          <path d="M1.5 4.2C5.2 0.8 10.8 0.8 14.5 4.2"/>
          <path d="M4.1 6.9C6.4 4.8 9.6 4.8 11.9 6.9"/>
          <circle cx="8" cy="9.8" r="1.2" fill="white" stroke="none"/>
        </svg>
        <span class="battery-pill">${settings.battery}</span>
      </div>
    </div>
  `;
}

function homeIndicatorHTML() {
  const hide = isStandalonePWA() && !settings.forceCustomStatusBar;
  return `<div class="home-indicator ${hide ? 'is-standalone' : ''}"></div>`;
}

function renderLockView() {
  return `
    <div class="lock-screen">
      ${statusBarHTML()}
      <div class="clock-block" id="clockHoldArea">
        <div class="lock-date">${formatFrDate()}</div>
        <canvas class="lock-clock-canvas" id="liveClock" aria-label="${formatClock()}"></canvas>
      </div>

      <div class="lock-bottom">
        <button class="glass-circle-btn" id="torchBtn" aria-label="Torche">
          <svg width="20" height="24" viewBox="0 0 20 24" fill="currentColor">
            <path d="M5 1h10v3.5L13 8v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8L5 4.5V1zm5 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>
          </svg>
        </button>
        <button class="glass-circle-btn" id="cameraBtn" aria-label="Appareil photo">
          <svg width="24" height="20" viewBox="0 0 24 20" fill="currentColor">
            <path d="M8.5 2l1.4-1.5h4.2L15.5 2H20a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3h4.5zm3.5 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>
          </svg>
        </button>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

function renderPasscodeView() {
  const len = Number(settings.passcodeLength) === 4 ? 4 : 6;
  const dots = Array.from({ length: len }, (_, i) => {
    const filled = i < state.enteredDigits.length ? 'filled' : '';
    return `<span class="p-dot ${filled}"></span>`;
  }).join('');

  const keys = [
    ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
    ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
    ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
    ['empty', ''], ['0', ''], ['empty', '']
  ];

  const rightLabel = state.enteredDigits.length > 0 ? 'Effacer' : 'Annuler';

  return `
    <div class="passcode-screen">
      ${statusBarHTML()}
      <div class="pc-stage">
        <div class="passcode-title">Saisissez le code</div>
        <div class="passcode-dots ${state.passcodeShake ? 'shake' : ''}" id="passcodeDots">${dots}</div>
        <div class="keypad">
          ${keys
            .map(([n, sub]) => {
              if (n === 'empty') return `<div class="key-empty"></div>`;
              return `
                <button class="key-btn" data-digit="${n}">
                  <span class="key-num">${n}</span>
                  <span class="key-sub">${sub}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        <button class="pc-foot left" id="passcodeUrgence">Urgence</button>
        <button class="pc-foot right" id="passcodeRightAction">${rightLabel}</button>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

function renderHomeScreenFallback() {
  const icons = [
    { label: 'Calendrier', bg: '#ffffff', color: '#ff3b30', glyph: '20' },
    { label: 'Photos', bg: 'linear-gradient(135deg,#ff9f0a,#ff375f,#5e5ce6)', color: '#fff', glyph: '✿' },
    { label: 'Appareil', bg: '#2c2c2e', color: '#e5e5ea', glyph: '◉' },
    { label: 'Météo', bg: 'linear-gradient(180deg,#1c7ed6,#4dabf7)', color: '#fff', glyph: '☁' },
    { label: 'Horloge', bg: '#1c1c1e', color: '#fff', glyph: '◷' },
    { label: 'Plans', bg: 'linear-gradient(135deg,#34c759,#0a84ff)', color: '#fff', glyph: '➤' },
    { label: 'Notes', bg: 'linear-gradient(180deg,#ffd60a 28%,#ffffff 28%)', color: '#1c1c1e', glyph: '≡' },
    { label: 'Rappels', bg: '#ffffff', color: '#0a84ff', glyph: '☰' },
    { label: 'Réglages', bg: '#636366', color: '#fff', glyph: '⚙' },
    { label: 'Wallet', bg: '#1c1c1e', color: '#ffd60a', glyph: '▭' },
    { label: 'Musique', bg: 'linear-gradient(135deg,#fc3c44,#ff2d55)', color: '#fff', glyph: '♫' },
    { label: 'App Store', bg: 'linear-gradient(180deg,#0a84ff,#0055d4)', color: '#fff', glyph: 'A' }
  ];

  const dock = [
    { bg: '#30d158', color: '#fff', glyph: '✆' },
    { bg: 'linear-gradient(180deg,#4dabf7,#0a84ff)', color: '#fff', glyph: '◎' },
    { bg: '#30d158', color: '#fff', glyph: '💬' },
    { bg: 'linear-gradient(135deg,#fc3c44,#ff2d55)', color: '#fff', glyph: '♫' }
  ];

  return `
    <div class="home-screen">
      <div class="home-relock-zone" id="homeRelockZone"></div>
      <div class="app-grid">
        ${icons
          .map(
            (i) => `
          <div class="app-icon-item">
            <div class="app-icon-tile" style="background:${i.bg};color:${i.color};font-weight:700;">${i.glyph}</div>
            <div class="app-icon-label">${i.label}</div>
          </div>`
          )
          .join('')}
      </div>
      <div class="home-dock">
        ${dock
          .map(
            (d) =>
              `<div class="app-icon-tile" style="background:${d.bg};color:${d.color};width:56px;height:56px;">${d.glyph}</div>`
          )
          .join('')}
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

function renderUnlockedView() {
  if (settings.unlockMode === 'card') {
    return `
      <div class="card-reveal" id="cardReveal">
        <div class="card-reveal-frame">${renderCardSVG(state.armedCard)}</div>
        ${homeIndicatorHTML()}
      </div>
    `;
  }

  const src = state.customHomeImage || './home.jpg';
  return `
    <div class="home-screen custom-img" style="background-image: url('${src}')">
      <div class="home-relock-zone" id="homeRelockZone"></div>
    </div>
  `;
}

function renderSettingsDrawer() {
  if (!state.settingsOpen) return '';
  const cardOptions = ALL_CARDS.map(
    (c) => `<option value="${c.id}" ${c.id === state.armedCard.id ? 'selected' : ''}>${c.label}</option>`
  ).join('');

  return `
    <div class="settings-backdrop" id="settingsBackdrop">
      <div class="settings-sheet" id="settingsSheet">
        <div class="sheet-grabber-zone" id="sheetGrabber">
          <div class="sheet-grabber"></div>
        </div>
        <div class="settings-header">
          <h2>VOID — Tour du Code</h2>
          <button class="s-btn-close" id="closeSettings">Fermer</button>
        </div>

        ${
          settings.lastEnteredCode
            ? `
          <div class="s-row s-row-inline">
            <label>Dernier code saisi (peek)</label>
            <span class="s-badge-code">${settings.lastEnteredCode}</span>
          </div>`
            : ''
        }

        <div class="s-row">
          <label>Après déverrouillage</label>
          <select class="s-select" id="sUnlockMode">
            <option value="homescreen" ${settings.unlockMode === 'homescreen' ? 'selected' : ''}>Écran d'accueil réaliste</option>
            <option value="card" ${settings.unlockMode === 'card' ? 'selected' : ''}>Photo de carte plein écran</option>
          </select>
        </div>

        <div class="s-row s-row-inline">
          <label>Longueur du code</label>
          <select class="s-select" style="width:130px" id="sPassLen">
            <option value="6" ${Number(settings.passcodeLength) === 6 ? 'selected' : ''}>6 chiffres</option>
            <option value="4" ${Number(settings.passcodeLength) === 4 ? 'selected' : ''}>4 chiffres</option>
          </select>
        </div>

        <div class="s-row s-row-inline">
          <label>Déverrouiller à l'essai n°</label>
          <select class="s-select" style="width:130px" id="sAttempt">
            <option value="1" ${Number(settings.unlockOnAttempt) === 1 ? 'selected' : ''}>1er essai</option>
            <option value="2" ${Number(settings.unlockOnAttempt) === 2 ? 'selected' : ''}>2e essai</option>
            <option value="3" ${Number(settings.unlockOnAttempt) === 3 ? 'selected' : ''}>3e essai</option>
          </select>
        </div>

        ${
          settings.unlockMode === 'card'
            ? `
          <div class="s-row">
            <label>Carte armée (Micro : ${state.micStatus})</label>
            <select class="s-select" id="sArmedCard">${cardOptions}</select>
          </div>`
            : `
          <div class="s-row">
            <label>Capture de ton vrai écran d'accueil (optionnel)</label>
            <input class="s-input" type="file" accept="image/*" id="sHomeUpload" />
            ${
              state.customHomeImage
                ? `<button class="s-action" id="btnClearHomeImg">Supprimer ma capture perso</button>`
                : ''
            }
          </div>`
        }

        <div class="s-row s-row-inline">
          <label>Afficher fausse barre statut en PWA</label>
          <input type="checkbox" id="sForceBar" ${settings.forceCustomStatusBar ? 'checked' : ''} />
        </div>

        <div class="s-grid">
          <button class="s-action primary" id="btnOpenPasscode">Ouvrir l'écran Code</button>
          ${
            settings.unlockMode === 'card'
              ? `<button class="s-action" id="btnToggleMic">${state.micStatus === 'listening' ? 'Couper micro' : 'Activer micro'}</button>`
              : `<button class="s-action" id="btnResetAttempts">Réinitialiser</button>`
          }
        </div>
      </div>
    </div>
  `;
}

function render() {
  const blurred = state.screen === 'passcode' ? 'blurred' : '';
  let content = '';
  if (state.screen === 'lock') content = renderLockView();
  else if (state.screen === 'passcode') content = renderPasscodeView();
  else if (state.screen === 'unlocked') content = renderUnlockedView();

  app.innerHTML = `
    <div class="phone-shell">
      <div class="wallpaper ${blurred}" id="wallpaperEl" style="background-image: url('./wallpaper.jpg')"></div>
      <div class="arm-dot ${state.micStatus === 'listening' ? 'armed' : ''}" id="armDot"></div>
      ${content}
      ${renderSettingsDrawer()}
    </div>
  `;
  bindEvents();
  refreshLockClock();
}

function openPasscodeScreen() {
  unlockAudio();
  state.screen = 'passcode';
  state.enteredDigits = '';
  state.passcodeAttempts = 0;
  state.passcodeShake = false;
  state.passcodeBusy = false;
  render();
}

function syncPasscodeDOM() {
  const dotsEl = document.getElementById('passcodeDots');
  if (dotsEl) {
    const dotNodes = dotsEl.querySelectorAll('.p-dot');
    dotNodes.forEach((dot, i) => {
      dot.classList.toggle('filled', i < state.enteredDigits.length);
    });
    dotsEl.classList.toggle('shake', state.passcodeShake);
  }
  const rightBtn = document.getElementById('passcodeRightAction');
  if (rightBtn) {
    rightBtn.textContent = state.enteredDigits.length > 0 ? 'Effacer' : 'Annuler';
  }
}

function handleDigitPress(digit) {
  if (state.passcodeBusy) return;
  unlockAudio();
  playKeyClick();
  const targetLen = Number(settings.passcodeLength) === 4 ? 4 : 6;
  if (state.enteredDigits.length >= targetLen) return;

  state.enteredDigits += digit;
  syncPasscodeDOM();

  if (state.enteredDigits.length === targetLen) {
    state.passcodeBusy = true;
    settings.lastEnteredCode = state.enteredDigits;
    saveSettings(settings);

    state.passcodeAttempts += 1;
    const unlockAt = Number(settings.unlockOnAttempt) || 2;

    if (state.passcodeAttempts < unlockAt) {
      setTimeout(() => {
        state.passcodeShake = true;
        syncPasscodeDOM();
        setTimeout(() => {
          state.passcodeShake = false;
          state.enteredDigits = '';
          state.passcodeBusy = false;
          syncPasscodeDOM();
        }, 420);
      }, 90);
    } else {
      setTimeout(() => {
        document.querySelector('.passcode-screen')?.classList.add('pc-out');
        setTimeout(() => {
          state.enteredDigits = '';
          state.passcodeBusy = false;
          state.screen = 'unlocked';
          render();
        }, 170);
      }, 110);
    }
  }
}

function bindHoldToOpenSettings(el) {
  if (!el) return;
  let holdTimer = null;
  let tapCount = 0;
  let tapReset = null;

  const open = () => {
    state.settingsOpen = true;
    render();
  };

  const startHold = (e) => {
    if (e.cancelable) e.preventDefault();
    unlockAudio();
    clearTimeout(holdTimer);
    holdTimer = setTimeout(open, 550);
  };
  const endHold = () => clearTimeout(holdTimer);

  el.addEventListener('touchstart', startHold, { passive: false });
  el.addEventListener('touchend', endHold);
  el.addEventListener('touchcancel', endHold);
  el.addEventListener('mousedown', startHold);
  el.addEventListener('mouseup', endHold);
  el.addEventListener('mouseleave', endHold);

  // Backup: triple-tap also opens settings reliably
  el.addEventListener('click', () => {
    tapCount += 1;
    clearTimeout(tapReset);
    if (tapCount >= 3) {
      tapCount = 0;
      open();
    } else {
      tapReset = setTimeout(() => {
        tapCount = 0;
      }, 450);
    }
  });
}

function bindEvents() {
  // Secret long-press on Lock clock or Passcode "Urgence"
  bindHoldToOpenSettings(document.getElementById('clockHoldArea'));
  bindHoldToOpenSettings(document.getElementById('passcodeUrgence'));

  // Swipe-up 1:1 on Lock Screen → Passcode
  const lockEl = document.querySelector('.lock-screen');
  const wpEl = document.getElementById('wallpaperEl');
  if (lockEl) {
    let dragging = false;
    let startY = 0;
    let dy = 0;
    const samples = [];
    let cancelLockSpring = null;

    const applyLockOffset = (val) => {
      dy = val;
      lockEl.style.transform = `translate3d(0, ${val}px, 0)`;
      const progress = Math.min(1, Math.max(0, -val / 240));
      lockEl.style.opacity = String(1 - progress * 0.45);
      if (wpEl) {
        wpEl.style.filter = `saturate(0.42) brightness(${0.78 - progress * 0.12}) contrast(1.08) hue-rotate(12deg)`;
      }
    };

    lockEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || e.target.closest('#clockHoldArea')) return;
      if (cancelLockSpring) cancelLockSpring();
      dragging = true;
      startY = e.clientY;
      samples.length = 0;
      samples.push({ y: e.clientY, t: performance.now() });
    });

    lockEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const raw = e.clientY - startY;
      if (Math.abs(raw) < 10 && dy === 0) return;
      const offset = raw > 0 ? rubberband(raw, 400, 0.28) : raw;
      applyLockOffset(offset);
      samples.push({ y: e.clientY, t: performance.now() });
      while (samples.length > 5) samples.shift();
    });

    const endLockDrag = () => {
      if (!dragging) return;
      dragging = false;
      let velocity = 0;
      if (samples.length >= 2) {
        const dt = (samples[samples.length - 1].t - samples[0].t) / 1000;
        if (dt > 0.005) velocity = (samples[samples.length - 1].y - samples[0].y) / dt;
      }
      const projected = dy + projectMomentum(velocity, 0.992);
      if (projected < -115) {
        openPasscodeScreen();
      } else if (dy !== 0) {
        cancelLockSpring = runSpring({
          from: dy,
          to: 0,
          velocity,
          damping: 0.88,
          response: 0.34,
          onUpdate: applyLockOffset,
          onComplete: () => {
            lockEl.style.transform = '';
            lockEl.style.opacity = '';
            if (wpEl) wpEl.style.filter = '';
          }
        });
      }
    };

    lockEl.addEventListener('pointerup', endLockDrag);
    lockEl.addEventListener('pointercancel', endLockDrag);
  }

  // Passcode keypad — instant bright flash + juicy 340ms iOS glass decay (no DOM rebuild!)
  document.querySelectorAll('.key-btn[data-digit]').forEach((btn) => {
    const press = (e) => {
      e.preventDefault();
      btn.classList.add('lit');
      handleDigitPress(btn.dataset.digit);
    };
    const release = () => {
      setTimeout(() => btn.classList.remove('lit'), 40);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });

  // Right footer button: "Effacer" if digits typed, "Annuler" if empty
  document.getElementById('passcodeRightAction')?.addEventListener('click', () => {
    if (state.passcodeBusy) return;
    if (state.enteredDigits.length > 0) {
      state.enteredDigits = state.enteredDigits.slice(0, -1);
      syncPasscodeDOM();
    } else {
      state.screen = 'lock';
      state.enteredDigits = '';
      render();
    }
  });

  // Discreet relock from unlocked screen
  document.getElementById('cardReveal')?.addEventListener('click', () => {
    state.screen = 'lock';
    render();
  });

  const relockZone = document.getElementById('homeRelockZone');
  if (relockZone) {
    let lastTap = 0;
    relockZone.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastTap < 360) {
        state.screen = 'lock';
        render();
      }
      lastTap = now;
    });
  }

  // Settings drawer
  attachSheetDrag(
    document.getElementById('sheetGrabber'),
    document.getElementById('settingsSheet'),
    {
      onDismiss: () => {
        state.settingsOpen = false;
        render();
      }
    }
  );
  document.getElementById('closeSettings')?.addEventListener('click', () => {
    state.settingsOpen = false;
    render();
  });
  document.getElementById('settingsBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'settingsBackdrop') {
      state.settingsOpen = false;
      render();
    }
  });

  document.getElementById('sUnlockMode')?.addEventListener('change', (e) => {
    settings.unlockMode = e.target.value;
    saveSettings(settings);
    render();
  });
  document.getElementById('sPassLen')?.addEventListener('change', (e) => {
    settings.passcodeLength = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sAttempt')?.addEventListener('change', (e) => {
    settings.unlockOnAttempt = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sArmedCard')?.addEventListener('change', (e) => {
    settings.armedCardId = e.target.value;
    state.armedCard = getCardById(settings.armedCardId);
    saveSettings(settings);
  });
  document.getElementById('sForceBar')?.addEventListener('change', (e) => {
    settings.forceCustomStatusBar = e.target.checked;
    saveSettings(settings);
    render();
  });

  document.getElementById('sHomeUpload')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (saveCustomHomeImage(dataUrl)) {
        state.customHomeImage = dataUrl;
        render();
      }
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('btnClearHomeImg')?.addEventListener('click', () => {
    saveCustomHomeImage('');
    state.customHomeImage = '';
    render();
  });

  document.getElementById('btnOpenPasscode')?.addEventListener('click', () => {
    state.settingsOpen = false;
    openPasscodeScreen();
  });

  document.getElementById('btnResetAttempts')?.addEventListener('click', () => {
    state.passcodeAttempts = 0;
    state.enteredDigits = '';
    settings.lastEnteredCode = '';
    saveSettings(settings);
    state.settingsOpen = false;
    state.screen = 'lock';
    render();
  });

  document.getElementById('btnToggleMic')?.addEventListener('click', async () => {
    unlockAudio();
    if (state.micStatus === 'listening') mic.stop();
    else await mic.start({ voice: true, clap: false });
    render();
  });
}

setInterval(refreshLockClock, 10000);
window.addEventListener('resize', refreshLockClock);
document.fonts?.ready?.then(refreshLockClock);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
