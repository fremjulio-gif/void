import './styles/main.css';
import { ALL_CARDS, getCardById, renderCardSVG } from './core/cards.js';
import { loadSettings, saveSettings } from './core/settings.js';
import {
  playAirDropChime,
  playKeyClick,
  playShutterClick,
  speakCardLine,
  startRingtone,
  stopRingtone,
  unlockAudio
} from './core/audio.js';
import { MicEngine } from './core/mic.js';
import { attachSheetDrag, projectMomentum, rubberband, runSpring } from './core/motion.js';

const settings = loadSettings();

const state = {
  screen: 'lock', // 'lock' | 'passcode' | 'call' | 'notes' | 'noteEditor'
  airdropVisible: false,
  cardRevealVisible: false,
  settingsOpen: false,
  armedCard: getCardById(settings.armedCardId),
  micStatus: 'idle',
  lastTranscript: '',
  // passcode
  enteredDigits: '',
  passcodeAttempts: 0,
  passcodeShake: false,
  // call
  callStatus: 'incoming', // 'incoming' | 'active'
  callSeconds: 0,
  speakerOn: false,
  callTimerId: null,
  callDelayTimer: null,
  // notes
  noteCorrected: false
};

const app = document.getElementById('app');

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
  getThreshold: () => Number(settings.clapThreshold) || 0.32,
  onStatusChange: (s) => {
    state.micStatus = s;
    updateArmDot();
  },
  onCardDetected: (card, transcript) => {
    state.armedCard = card;
    settings.armedCardId = card.id;
    state.lastTranscript = transcript;
    saveSettings(settings);
    updateArmDot();

    if (settings.activeTrick === 'call' && state.screen === 'lock') {
      clearTimeout(state.callDelayTimer);
      state.callDelayTimer = setTimeout(() => triggerCall(), Number(settings.callDelayMs) || 6000);
    } else if (settings.activeTrick === 'notes' && state.screen === 'noteEditor') {
      triggerNoteCorrection();
    }
  },
  onClapDetected: () => {
    if (settings.activeTrick === 'airdrop' && state.screen === 'lock' && !state.airdropVisible) {
      triggerAirDrop();
    } else if (settings.activeTrick === 'notes' && state.screen === 'noteEditor') {
      triggerNoteCorrection();
    }
  }
});

function updateArmDot() {
  const dot = document.getElementById('armDot');
  if (!dot) return;
  dot.classList.toggle('armed', state.micStatus === 'listening');
}

function getInitials(name) {
  return (name || 'IN')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function statusBarHTML() {
  return `
    <div class="status-bar">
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

function airdropIconSVG() {
  return `
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <circle cx="21" cy="21" r="17" stroke="#0A84FF" stroke-width="2.6" stroke-dasharray="84 23" transform="rotate(130 21 21)" stroke-linecap="round"/>
      <circle cx="21" cy="21" r="12" stroke="#0A84FF" stroke-width="2.6" stroke-dasharray="58 18" transform="rotate(132 21 21)" stroke-linecap="round"/>
      <circle cx="21" cy="21" r="7" stroke="#0A84FF" stroke-width="2.6" stroke-dasharray="33 12" transform="rotate(135 21 21)" stroke-linecap="round"/>
      <circle cx="21" cy="21" r="2.6" fill="#0A84FF"/>
    </svg>
  `;
}

function renderLockView() {
  const card = state.armedCard;
  return `
    <div class="lock-screen">
      ${statusBarHTML()}
      <div class="clock-block" id="clockHoldArea">
        <div class="lock-date">${formatFrDate()}</div>
        <div class="lock-time" id="liveClock">${formatClock()}</div>
      </div>

      ${
        state.airdropVisible
          ? `
        <div class="airdrop-card">
          <div class="airdrop-top">
            <div class="airdrop-icon-wrap">
              ${airdropIconSVG()}
              <span class="airdrop-badge">${getInitials(settings.senderName)}</span>
            </div>
            <div class="airdrop-copy">
              <div class="airdrop-title">AirDrop</div>
              <div class="airdrop-sub">${settings.senderName} souhaite partager « ${card.fileName} »</div>
            </div>
            <div class="airdrop-thumb">${renderCardSVG(card)}</div>
          </div>
          <div class="airdrop-actions">
            <button class="airdrop-btn" id="airdropDecline">Refuser</button>
            <button class="airdrop-btn" id="airdropAccept">Accepter</button>
          </div>
        </div>`
          : ''
      }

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
      <div class="home-indicator"></div>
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
    ['empty', ''], ['0', ''], ['del', '']
  ];

  return `
    <div class="passcode-screen">
      <div class="passcode-title">Saisissez le code</div>
      <div class="passcode-dots ${state.passcodeShake ? 'shake' : ''}">${dots}</div>
      <div class="keypad">
        ${keys
          .map(([n, sub]) => {
            if (n === 'empty') return `<div class="key-empty"></div>`;
            if (n === 'del') {
              return `<div class="key-empty" style="display:flex;align-items:center;justify-content:center;">
                <button id="passcodeDel" style="background:none;border:none;color:#fff;font-size:16px;cursor:pointer;">${state.enteredDigits.length ? 'Effacer' : ''}</button>
              </div>`;
            }
            return `
              <button class="key-btn" data-digit="${n}">
                <span class="key-num">${n}</span>
                <span class="key-sub">${sub}</span>
              </button>
            `;
          })
          .join('')}
      </div>
      <div class="passcode-footer">
        <button id="passcodeCancelLeft">Urgence</button>
        <button id="passcodeCancelRight">Annuler</button>
      </div>
    </div>
  `;
}

function renderCallView() {
  const mins = String(Math.floor(state.callSeconds / 60)).padStart(2, '0');
  const secs = String(state.callSeconds % 60).padStart(2, '0');

  return `
    <div class="call-screen">
      <div class="call-label">${state.callStatus === 'incoming' ? 'appel entrant…' : 'appel en cours'}</div>
      <div class="call-name">Numéro masqué</div>
      <div class="call-timer">${state.callStatus === 'active' ? `${mins}:${secs}` : ''}</div>

      <div class="call-controls">
        ${
          state.callStatus === 'incoming'
            ? `
          <div class="call-action">
            <button class="call-round decline" id="callDecline">✕</button>
            <span>Refuser</span>
          </div>
          <div class="call-action">
            <button class="call-round accept" id="callAccept">✆</button>
            <span>Accepter</span>
          </div>`
            : `
          <div class="call-action">
            <button class="call-round glass ${state.speakerOn ? 'active' : ''}" id="callSpeaker">🔊</button>
            <span>Haut-parleur</span>
          </div>
          <div class="call-action">
            <button class="call-round decline" id="callHangup">✕</button>
            <span>Raccrocher</span>
          </div>`
        }
      </div>
    </div>
  `;
}

function renderNotesView() {
  return `
    <div class="notes-screen">
      ${statusBarHTML()}
      <div class="notes-topbar">
        <button class="notes-pill-btn" id="notesBack">‹</button>
        <button class="notes-pill-btn" id="notesMenu">⋯</button>
      </div>
      <h1 class="notes-title">Notes</h1>
      <div class="notes-count">248 notes</div>
      <div class="notes-scroll">
        <div class="notes-section-label">7 jours précédents</div>
        <div class="notes-group">
          <div class="note-row" id="openMagicNote">
            <div class="note-row-title">Prédiction de ce soir</div>
            <div class="note-row-meta">aujourd'hui &nbsp; Pas d'autre texte</div>
          </div>
          <div class="note-row">
            <div class="note-row-title">Rêves</div>
            <div class="note-row-meta">mercredi &nbsp; Verrouillée</div>
          </div>
        </div>
        <div class="notes-section-label">30 jours précédents</div>
        <div class="notes-group">
          <div class="note-row">
            <div class="note-row-title">Nouvelle note</div>
            <div class="note-row-meta">06/12/2026 &nbsp; Pas d'autre texte</div>
          </div>
          <div class="note-row">
            <div class="note-row-title">Idées week-end</div>
            <div class="note-row-meta">24/11/2026 &nbsp; Courses, billet de train…</div>
          </div>
        </div>
      </div>
      <div class="notes-bottom-bar">
        <div class="notes-search"><span>🔍 Recherche</span><span>🎙</span></div>
        <button class="notes-pill-btn" id="notesNew">✎</button>
      </div>
    </div>
  `;
}

function renderNoteEditorView() {
  const card = state.armedCard;
  const body = state.noteCorrected
    ? `Prédiction de ce soir : je pense que tu vas choisir <strike>le 3 de Trèfle</strike> <span class="corrected">${card.label}</span>.`
    : settings.noteDraft;

  return `
    <div class="notes-screen">
      ${statusBarHTML()}
      <div class="notes-topbar">
        <button class="notes-pill-btn" id="noteEditorBack">‹</button>
        <button class="notes-pill-btn" id="noteTriggerBtn">⋯</button>
      </div>
      <div class="note-editor">${body}</div>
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
          <h2>VOID — Réglages</h2>
          <button class="s-btn-close" id="closeSettings">Fermer</button>
        </div>

        <div class="s-row">
          <label>Tour actif</label>
          <select class="s-select" id="sActiveTrick">
            <option value="airdrop" ${settings.activeTrick === 'airdrop' ? 'selected' : ''}>#8 AirDrop Fantôme</option>
            <option value="passcode" ${settings.activeTrick === 'passcode' ? 'selected' : ''}>#9 Code de Verrouillage</option>
            <option value="call" ${settings.activeTrick === 'call' ? 'selected' : ''}>#1 Appel iOS 26 + Obturateur</option>
            <option value="notes" ${settings.activeTrick === 'notes' ? 'selected' : ''}>#2 La Note qui se Corrige</option>
          </select>
        </div>

        <div class="s-row">
          <label>Carte armée (secours / test) — Micro : ${state.micStatus}</label>
          <select class="s-select" id="sArmedCard">${cardOptions}</select>
        </div>

        <div class="s-row">
          <label>Expéditeur AirDrop</label>
          <input class="s-input" id="sSenderName" value="${settings.senderName}" />
        </div>

        <div class="s-row s-row-inline">
          <label>Code verrouillage</label>
          <select class="s-select" style="width:120px" id="sPassLen">
            <option value="6" ${Number(settings.passcodeLength) === 6 ? 'selected' : ''}>6 chiffres</option>
            <option value="4" ${Number(settings.passcodeLength) === 4 ? 'selected' : ''}>4 chiffres</option>
          </select>
        </div>

        <div class="s-row s-row-inline">
          <label>Faux échec au 1er essai</label>
          <input type="checkbox" id="sFakeFail" ${settings.passcodeFakeFailOnce ? 'checked' : ''} />
        </div>

        <div class="s-row">
          <label>Sensibilité claquement (${Number(settings.clapThreshold).toFixed(2)})</label>
          <input type="range" min="0.12" max="0.7" step="0.02" id="sClap" value="${settings.clapThreshold}" />
        </div>

        <div class="s-row s-row-inline">
          <label>Opérateur / Batterie (%)</label>
          <div style="display:flex;gap:8px;width:180px">
            <input class="s-input" id="sCarrier" value="${settings.carrier}" />
            <input class="s-input" style="width:68px" type="number" min="1" max="100" id="sBattery" value="${settings.battery}" />
          </div>
        </div>

        <div class="s-grid">
          <button class="s-action primary" id="btnToggleMic">${state.micStatus === 'listening' ? 'Couper micro' : 'Activer micro'}</button>
          <button class="s-action" id="btnTestAirDrop">Tester AirDrop</button>
          <button class="s-action" id="btnOpenPasscode">Ouvrir Code</button>
          <button class="s-action" id="btnTestCall">Tester Appel</button>
          <button class="s-action" id="btnOpenNotes">Ouvrir Notes</button>
          <button class="s-action" id="btnShowCard">Voir carte armée</button>
        </div>
      </div>
    </div>
  `;
}

function renderCardReveal() {
  if (!state.cardRevealVisible) return '';
  return `
    <div class="card-reveal" id="cardReveal">
      <div class="card-reveal-frame">${renderCardSVG(state.armedCard)}</div>
    </div>
  `;
}

function render() {
  const blurred = state.screen === 'passcode' ? 'blurred' : '';
  let content = '';
  if (state.screen === 'lock') content = renderLockView();
  else if (state.screen === 'passcode') content = renderPasscodeView();
  else if (state.screen === 'call') content = renderCallView();
  else if (state.screen === 'notes') content = renderNotesView();
  else if (state.screen === 'noteEditor') content = renderNoteEditorView();

  app.innerHTML = `
    <div class="phone-shell">
      <div class="wallpaper ${blurred}" id="wallpaperEl" style="background-image: url('./wallpaper.jpg')"></div>
      <div class="arm-dot ${state.micStatus === 'listening' ? 'armed' : ''}" id="armDot"></div>
      ${content}
      ${renderCardReveal()}
      ${renderSettingsDrawer()}
    </div>
  `;
  bindEvents();
}

function triggerAirDrop() {
  unlockAudio();
  playAirDropChime();
  state.screen = 'lock';
  state.airdropVisible = true;
  render();
}

function triggerCall() {
  unlockAudio();
  state.screen = 'call';
  state.callStatus = 'incoming';
  state.callSeconds = 0;
  state.speakerOn = false;
  startRingtone();
  render();
}

function triggerShutterReveal() {
  playShutterClick();
  const flash = document.createElement('div');
  flash.className = 'shutter-flash';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 260);
  state.cardRevealVisible = true;
  render();
}

function triggerNoteCorrection() {
  if (state.noteCorrected) return;
  playKeyClick();
  state.noteCorrected = true;
  render();
}

function bindEvents() {
  // Secret long-press on clock to open settings
  const clockArea = document.getElementById('clockHoldArea');
  if (clockArea) {
    let holdTimer = null;
    const startHold = () => {
      unlockAudio();
      holdTimer = setTimeout(() => {
        state.settingsOpen = true;
        render();
      }, 650);
    };
    const endHold = () => clearTimeout(holdTimer);
    clockArea.addEventListener('pointerdown', startHold);
    clockArea.addEventListener('pointerup', endHold);
    clockArea.addEventListener('pointerleave', endHold);
    clockArea.addEventListener('pointercancel', endHold);
  }

  // Quick swipe-up/tap on lock buttons
  document.getElementById('cameraBtn')?.addEventListener('click', () => {
    unlockAudio();
    if (settings.activeTrick === 'passcode') {
      state.screen = 'passcode';
      state.enteredDigits = '';
      state.passcodeAttempts = 0;
      render();
    } else if (settings.activeTrick === 'notes') {
      state.screen = 'notes';
      render();
    } else if (settings.activeTrick === 'airdrop') {
      mic.start({ voice: settings.voiceEnabled, clap: settings.clapEnabled });
    } else if (settings.activeTrick === 'call') {
      mic.start({ voice: settings.voiceEnabled, clap: false });
    }
  });

  document.getElementById('torchBtn')?.addEventListener('click', () => {
    unlockAudio();
    if (settings.activeTrick === 'airdrop') triggerAirDrop();
    else if (settings.activeTrick === 'passcode') {
      state.screen = 'passcode';
      state.enteredDigits = '';
      render();
    } else if (settings.activeTrick === 'call') triggerCall();
    else if (settings.activeTrick === 'notes') {
      state.screen = 'notes';
      render();
    }
  });

  // AirDrop buttons
  document.getElementById('airdropDecline')?.addEventListener('click', () => {
    state.airdropVisible = false;
    render();
  });
  document.getElementById('airdropAccept')?.addEventListener('click', () => {
    state.airdropVisible = false;
    state.cardRevealVisible = true;
    render();
  });

  // Card reveal close
  document.getElementById('cardReveal')?.addEventListener('click', () => {
    state.cardRevealVisible = false;
    state.screen = 'lock';
    render();
  });

  // Swipe-up 1:1 tracking on Lock Screen to open Passcode (Apple Fluid Interfaces)
  const lockEl = document.querySelector('.lock-screen');
  const wpEl = document.getElementById('wallpaperEl');
  if (lockEl && !state.airdropVisible) {
    let dragging = false;
    let startY = 0;
    let dy = 0;
    const samples = [];
    let cancelLockSpring = null;

    const applyLockOffset = (val) => {
      dy = val;
      lockEl.style.transform = `translate3d(0, ${val}px, 0)`;
      const progress = Math.min(1, Math.max(0, -val / 260));
      lockEl.style.opacity = String(1 - progress * 0.45);
      if (wpEl) {
        wpEl.style.filter = `saturate(${0.58 - progress * 0.08}) brightness(${0.84 - progress * 0.22}) blur(${progress * 22}px)`;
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
      if (Math.abs(raw) < 10 && dy === 0) return; // 10px gesture hysteresis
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
      if (projected < -140) {
        unlockAudio();
        state.screen = 'passcode';
        state.enteredDigits = '';
        state.passcodeAttempts = 0;
        render();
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

  // Passcode keypad — instant response on pointerdown (Apple Design §1 & §13)
  document.querySelectorAll('.key-btn[data-digit]').forEach((btn) => {
    btn.addEventListener('pointerdown', () => {
      unlockAudio();
      playKeyClick();
      btn.classList.add('pressed');
      const targetLen = Number(settings.passcodeLength) === 4 ? 4 : 6;
      if (state.enteredDigits.length >= targetLen) return;
      state.enteredDigits += btn.dataset.digit;
      render();

      if (state.enteredDigits.length === targetLen) {
        state.passcodeAttempts += 1;
        if (settings.passcodeFakeFailOnce && state.passcodeAttempts === 1) {
          state.passcodeShake = true;
          render();
          setTimeout(() => {
            state.passcodeShake = false;
            state.enteredDigits = '';
            render();
          }, 420);
        } else {
          setTimeout(() => {
            state.enteredDigits = '';
            state.cardRevealVisible = true;
            render();
          }, 150);
        }
      }
    });
  });

  document.getElementById('passcodeDel')?.addEventListener('click', () => {
    state.enteredDigits = state.enteredDigits.slice(0, -1);
    render();
  });
  const backToLock = () => {
    state.screen = 'lock';
    state.enteredDigits = '';
    render();
  };
  document.getElementById('passcodeCancelLeft')?.addEventListener('click', backToLock);
  document.getElementById('passcodeCancelRight')?.addEventListener('click', backToLock);

  // Call events
  document.getElementById('callDecline')?.addEventListener('click', () => {
    stopRingtone();
    state.screen = 'lock';
    render();
  });
  document.getElementById('callAccept')?.addEventListener('click', () => {
    stopRingtone();
    state.callStatus = 'active';
    state.callSeconds = 0;
    clearInterval(state.callTimerId);
    state.callTimerId = setInterval(() => {
      state.callSeconds += 1;
      const timerEl = document.querySelector('.call-timer');
      if (timerEl) {
        const m = String(Math.floor(state.callSeconds / 60)).padStart(2, '0');
        const s = String(state.callSeconds % 60).padStart(2, '0');
        timerEl.textContent = `${m}:${s}`;
      }
    }, 1000);
    render();
  });
  document.getElementById('callSpeaker')?.addEventListener('click', () => {
    state.speakerOn = !state.speakerOn;
    render();
    if (state.speakerOn) {
      setTimeout(() => {
        speakCardLine(state.armedCard.label, () => {
          triggerShutterReveal();
          clearInterval(state.callTimerId);
        });
      }, 350);
    }
  });
  document.getElementById('callHangup')?.addEventListener('click', () => {
    clearInterval(state.callTimerId);
    stopRingtone();
    state.screen = 'lock';
    render();
  });

  // Notes events
  document.getElementById('notesBack')?.addEventListener('click', () => {
    state.screen = 'lock';
    render();
  });
  document.getElementById('openMagicNote')?.addEventListener('click', () => {
    state.screen = 'noteEditor';
    state.noteCorrected = false;
    render();
  });
  document.getElementById('notesNew')?.addEventListener('click', () => {
    state.screen = 'noteEditor';
    state.noteCorrected = false;
    render();
  });
  document.getElementById('noteEditorBack')?.addEventListener('click', () => {
    state.screen = 'notes';
    render();
  });
  document.getElementById('noteTriggerBtn')?.addEventListener('click', () => {
    triggerNoteCorrection();
  });

  // Settings drawer 1:1 drag-to-dismiss + close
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
  document.getElementById('sActiveTrick')?.addEventListener('change', (e) => {
    settings.activeTrick = e.target.value;
    saveSettings(settings);
  });
  document.getElementById('sArmedCard')?.addEventListener('change', (e) => {
    settings.armedCardId = e.target.value;
    state.armedCard = getCardById(settings.armedCardId);
    saveSettings(settings);
  });
  document.getElementById('sSenderName')?.addEventListener('input', (e) => {
    settings.senderName = e.target.value || 'Inconnu';
    saveSettings(settings);
  });
  document.getElementById('sPassLen')?.addEventListener('change', (e) => {
    settings.passcodeLength = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sFakeFail')?.addEventListener('change', (e) => {
    settings.passcodeFakeFailOnce = e.target.checked;
    saveSettings(settings);
  });
  document.getElementById('sClap')?.addEventListener('input', (e) => {
    settings.clapThreshold = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sCarrier')?.addEventListener('input', (e) => {
    settings.carrier = e.target.value || 'Bouygues';
    saveSettings(settings);
  });
  document.getElementById('sBattery')?.addEventListener('input', (e) => {
    settings.battery = Math.min(100, Math.max(1, Number(e.target.value) || 81));
    saveSettings(settings);
  });

  document.getElementById('btnToggleMic')?.addEventListener('click', async () => {
    unlockAudio();
    if (state.micStatus === 'listening') mic.stop();
    else await mic.start({ voice: settings.voiceEnabled, clap: settings.clapEnabled });
    render();
  });
  document.getElementById('btnTestAirDrop')?.addEventListener('click', () => {
    state.settingsOpen = false;
    triggerAirDrop();
  });
  document.getElementById('btnOpenPasscode')?.addEventListener('click', () => {
    state.settingsOpen = false;
    state.screen = 'passcode';
    state.enteredDigits = '';
    state.passcodeAttempts = 0;
    render();
  });
  document.getElementById('btnTestCall')?.addEventListener('click', () => {
    state.settingsOpen = false;
    triggerCall();
  });
  document.getElementById('btnOpenNotes')?.addEventListener('click', () => {
    state.settingsOpen = false;
    state.screen = 'notes';
    render();
  });
  document.getElementById('btnShowCard')?.addEventListener('click', () => {
    state.settingsOpen = false;
    state.cardRevealVisible = true;
    render();
  });
}

// Keep clock updated
setInterval(() => {
  const el = document.getElementById('liveClock');
  if (el) el.textContent = formatClock();
}, 15000);

// Register service worker for offline PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
