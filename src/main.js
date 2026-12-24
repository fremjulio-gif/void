import './styles/main.css';
import {
  RANKS,
  SUITS,
  cardWithArticle,
  getCardById,
  renderCardBackHTML,
  renderCardFaceHTML
} from './core/cards.js';
import {
  loadCustomHomeImage,
  loadSettings,
  saveCustomHomeImage,
  saveSettings
} from './core/settings.js';
import {
  playAirDropChime,
  playCallEndTone,
  playDeleteClick,
  playKeyClick,
  playShutterClick,
  speakCardLine,
  startRingtone,
  stopPhoneLineAmbience,
  stopRingtone,
  suspendAudio,
  unlockAudio
} from './core/audio.js';
import { PowerLifecycle } from './core/power.js';
import {
  ICON_AIRDROP,
  ICON_CAMERA,
  ICON_DOC_FILE,
  ICON_LOC_ARROW,
  ICON_TORCH
} from './core/icons.js';
import {
  loadCachedWeather,
  refreshNantesWeather,
  weatherGlyphSVG
} from './core/weather.js';
import { MotionTriggerEngine } from './core/motion-trigger.js';
import { attachSheetDrag, projectMomentum, rubberband, runSpring } from './core/motion.js';
import { drawLockClock } from './core/lockclock.js';
import { formatCallTimer, renderCallView } from './views/call.js';
import {
  escapeHTML,
  findLastCardMention,
  renderNoteEditorView,
  renderNotesListView
} from './views/notes.js';
import { bindCardReveal, renderCardRevealStage } from './views/card-reveal.js';

function refreshLockClock() {
  drawLockClock(document.getElementById('liveClock'), formatClock());
}

const settings = loadSettings();

// Apply URL preset if launched from an iOS Home Screen shortcut (?trick=notes&screen=notes)
const launchParams = new URLSearchParams(window.location.search);
const paramTrick = launchParams.get('trick');
const paramScreen = launchParams.get('screen');
const paramCard = launchParams.get('card');
if (paramTrick && ['passcode', 'airdrop', 'call', 'notes'].includes(paramTrick)) {
  settings.activeTrick = paramTrick;
  saveSettings(settings);
}
if (paramCard) {
  settings.armedCardId = paramCard;
  saveSettings(settings);
}
const allowedScreens = ['lock', 'passcode', 'unlocked', 'notes', 'noteEditor'];
const initialScreen =
  paramScreen && allowedScreens.includes(paramScreen)
    ? paramScreen
    : settings.activeTrick === 'notes'
      ? 'notes'
      : 'lock';

const state = {
  screen: initialScreen, // 'lock' | 'passcode' | 'unlocked' | 'call' | 'notes' | 'noteEditor' | 'cardReveal'
  settingsOpen: false,
  aodDimmed: false,
  armedCard: getCardById(settings.armedCardId),
  customHomeImage: loadCustomHomeImage(),
  motionStatus: 'idle', // 'idle' | 'armed' | 'denied'
  torchOn: false,
  pickerSuit: getCardById(settings.armedCardId).suitCode,

  // AirDrop (#8)
  airdropVisible: false,

  // Passcode (#9)
  enteredDigits: '',
  passcodeAttempts: 0,
  passcodeShake: false,
  passcodeBusy: false,

  // Call (#1)
  callStatus: 'incoming', // 'incoming' | 'active'
  callSeconds: 0,
  callStartedAt: 0,
  speakerOn: false,
  callMuted: false,
  callTimerId: null,
  callSpeaking: false,

  // Notes (#2)
  liveNoteText: settings.noteText,
  noteEditing: false,
  noteCorrecting: false,
  noteCorrected: false,
  noteTimers: [],

  // Weather (Nantes)
  weather: loadCachedWeather(),

  // Delayed triggers / backups
  backupTimer: null,
  callDelayTimer: null,
  noteDelayTimer: null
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

function getInitials(name) {
  return (name || 'IN')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function clearPendingTimers() {
  clearTimeout(state.backupTimer);
  clearTimeout(state.callDelayTimer);
  clearTimeout(state.noteDelayTimer);
  clearInterval(state.callTimerId);
  state.callTimerId = null;
  state.noteTimers.forEach((id) => clearTimeout(id));
  state.noteTimers = [];
}

function motionStatusLabel() {
  if (state.motionStatus === 'armed') return 'prêt (tap table)';
  if (state.motionStatus === 'denied') return 'refusé';
  return 'inactif';
}

const motionTrigger = new MotionTriggerEngine({
  getThreshold: () => Number(settings.motionThreshold) || 1.35,
  onStatusChange: (stage) => {
    state.motionStatus = stage;
    updateArmDot();
    syncWakeLock();
    const btn = document.getElementById('btnToggleMotion');
    const lbl = document.getElementById('motionStageLabel');
    if (btn) {
      btn.textContent = stage === 'armed' ? 'Couper capteur' : 'Activer capteur choc';
    }
    if (lbl) lbl.textContent = motionStatusLabel();
  },
  onTrigger: () => {
    if (settings.activeTrick === 'airdrop' && state.screen === 'lock' && !state.airdropVisible) {
      triggerAirDrop();
    } else if (settings.activeTrick === 'call' && state.screen === 'lock') {
      triggerCall();
    } else if (settings.activeTrick === 'notes' && state.screen === 'noteEditor') {
      triggerNoteCorrection();
    }
  }
});

function updateArmDot() {
  const dot = document.getElementById('armDot');
  if (!dot) return;
  dot.classList.toggle('visible', Boolean(settings.showArmDot) && state.motionStatus === 'armed');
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

function renderAirDropCard() {
  if (!state.airdropVisible) return '';
  const card = state.armedCard;
  const sender = settings.senderName || 'Inconnu';
  const mode = settings.airdropThumbMode || 'blur';

  let subtitle = `${escapeHTML(sender)} souhaite partager une photo`;
  let thumbClass = 'is-blurred';
  let thumb = renderCardBackHTML(settings.cardBackColor || 'red');

  if (mode === 'doc') {
    subtitle = `${escapeHTML(sender)} souhaite partager « IMG_4821.JPG »`;
    thumbClass = 'is-doc';
    thumb = ICON_DOC_FILE;
  } else if (mode === 'card') {
    subtitle = `${escapeHTML(sender)} souhaite partager une photo`;
    thumbClass = '';
    thumb = renderCardFaceHTML(card);
  }

  return `
    <div class="airdrop-card" id="airdropCard">
      <div class="airdrop-top">
        <div class="airdrop-icon-wrap">
          ${ICON_AIRDROP}
          <span class="airdrop-badge">${getInitials(sender)}</span>
        </div>
        <div class="airdrop-copy">
          <div class="airdrop-title">AirDrop</div>
          <div class="airdrop-sub">${subtitle}</div>
        </div>
        <div class="airdrop-thumb ${thumbClass}">${thumb}</div>
      </div>
      <div class="airdrop-actions">
        <button class="airdrop-btn" id="airdropDecline" type="button">Refuser</button>
        <button class="airdrop-btn" id="airdropAccept" type="button">Accepter</button>
      </div>
    </div>
  `;
}

function formatFrWeekdayShort() {
  const days = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
  return days[new Date().getDay()];
}

function renderLockView() {
  return `
    <div class="lock-screen ${state.aodDimmed ? 'is-aod' : ''}">
      ${statusBarHTML()}
      <div class="clock-block" id="clockHoldArea">
        <div class="lock-date">${formatFrDate()}</div>
        <canvas class="lock-clock-canvas" id="liveClock" aria-label="${formatClock()}"></canvas>
      </div>

      ${renderAirDropCard()}

      <div class="lock-bottom">
        <button class="glass-circle-btn ${state.torchOn ? 'torch-on' : ''}" id="torchBtn" type="button" aria-label="Torche">
          ${ICON_TORCH}
        </button>
        ${
          !state.airdropVisible && !state.aodDimmed
            ? `<div class="lock-notif-count"><span class="lock-notif-dot"></span>1 notification</div>`
            : ''
        }
        <button class="glass-circle-btn" id="cameraBtn" type="button" aria-label="Appareil photo">
          ${ICON_CAMERA}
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
                <button class="key-btn" data-digit="${n}" type="button">
                  <span class="key-num">${n}</span>
                  <span class="key-sub">${sub}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        <button class="pc-foot left" id="passcodeUrgence" type="button">Urgence</button>
        <button class="pc-foot right" id="passcodeRightAction" type="button">${rightLabel}</button>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

function renderUnlockedView() {
  if (settings.unlockMode === 'card') {
    return renderCardRevealView();
  }

  const src = state.customHomeImage || './home.jpg';
  const dayNum = new Date().getDate();
  const weekday = formatFrWeekdayShort();
  const w = state.weather;
  return `
    <div class="home-screen custom-img" style="background-image: url('${src}')">
      <div class="home-relock-zone" id="homeRelockZone"></div>
      ${
        state.customHomeImage
          ? ''
          : `<div class="home-weather-overlay" id="homeWeatherOverlay">
               <div class="hw-city">${escapeHTML(w.city)} ${ICON_LOC_ARROW}</div>
               <div class="hw-temp">${w.temp}°</div>
               <div class="hw-bottom">
                 <div class="hw-icon">${weatherGlyphSVG(w.icon)}</div>
                 <div class="hw-cond">${escapeHTML(w.label)}</div>
                 <div class="hw-hilo">↑ ${w.high}° &nbsp;↓ ${w.low}°</div>
               </div>
             </div>
             <button class="home-notes-hotspot" id="homeNotesIcon" type="button" aria-label="Notes"></button>
             <div class="home-cal-overlay" aria-label="${weekday} ${dayNum}">
               <span class="home-cal-weekday">${weekday}</span>
               <span class="home-cal-num">${dayNum}</span>
             </div>`
      }
    </div>
  `;
}

function getDecoyCard() {
  const id = settings.decoyCardId || '3C';
  if (id === state.armedCard.id) {
    return getCardById(id === '3C' ? '7S' : '3C');
  }
  return getCardById(id);
}

function renderCardRevealView() {
  return renderCardRevealStage({
    card: state.armedCard,
    decoyCard: getDecoyCard(),
    shakeChange: Boolean(settings.cardShakeChange),
    backColor: settings.cardBackColor || 'red',
    startSide: settings.cardStartSide || 'back',
    scalePct: settings.cardScalePct || 100,
    homeIndicatorHTML
  });
}

function renderCardPickerHTML() {
  const showPicker =
    settings.activeTrick !== 'passcode' || settings.unlockMode === 'card';
  if (!showPicker) return '';

  const suitsHTML = SUITS.map(
    (s) => `
      <button
        type="button"
        class="cp-suit ${state.pickerSuit === s.code ? 'active' : ''} ${s.code === 'H' || s.code === 'D' ? 'red' : ''}"
        data-suit="${s.code}"
      >${s.symbol}</button>
    `
  ).join('');

  const ranksHTML = RANKS.map((r) => {
    const isSelected =
      state.armedCard.suitCode === state.pickerSuit && state.armedCard.rankCode === r.code;
    return `
      <button
        type="button"
        class="cp-rank ${isSelected ? 'active' : ''}"
        data-rank="${r.code}"
      >${r.label}</button>
    `;
  }).join('');

  return `
    <div class="s-row">
      <div class="cp-header">
        <label>Carte armée (2 taps)</label>
        <span class="cp-armed-label" id="armedCardText">Armée : ${state.armedCard.label}</span>
      </div>
      <div class="cp-suits">${suitsHTML}</div>
      <div class="cp-ranks">${ranksHTML}</div>
    </div>
    <div class="s-row s-row-inline">
      <label>Dos Bicycle</label>
      <div class="s-back-toggle">
        <button type="button" class="s-back-btn red ${settings.cardBackColor === 'red' ? 'active' : ''}" data-back="red">Rouge</button>
        <button type="button" class="s-back-btn blue ${settings.cardBackColor === 'blue' ? 'active' : ''}" data-back="blue">Bleu</button>
      </div>
    </div>
    <div class="s-row s-row-inline">
      <label>Carte plein écran</label>
      <select class="s-select s-w-md" id="sCardStartSide">
        <option value="back" ${settings.cardStartSide === 'back' ? 'selected' : ''}>Dos d'abord (tap = révèle + gravité)</option>
        <option value="front" ${settings.cardStartSide === 'front' ? 'selected' : ''}>Face d'abord</option>
      </select>
    </div>
    <div class="s-row s-row-inline">
      <label>Gravité lourde dans l'écran</label>
      <input type="checkbox" id="sCardGravity" ${settings.cardGravity !== false ? 'checked' : ''} />
    </div>
    <div class="s-row s-row-inline">
      <label>Secousse magique (fausse → vraie)</label>
      <input type="checkbox" id="sShakeChange" ${settings.cardShakeChange ? 'checked' : ''} />
    </div>
    ${
      settings.cardShakeChange
        ? `
      <div class="s-row s-row-inline">
        <label>Fausse carte avant secousse</label>
        <select class="s-select s-w-md" id="sDecoyCard">
          ${['3C', '7S', '4D', '9C', 'JS', '2D']
            .map((id) => {
              const c = getCardById(id);
              return `<option value="${id}" ${settings.decoyCardId === id ? 'selected' : ''}>${c.label}</option>`;
            })
            .join('')}
        </select>
      </div>`
        : ''
    }
    <div class="s-row">
      <label>Taille carte (${settings.cardScalePct || 100}% — ratio poker 63×88)</label>
      <input class="s-range" type="range" min="80" max="115" step="1" id="sCardScale" value="${settings.cardScalePct || 100}" />
    </div>
  `;
}

function renderTrickSpecificSettings() {
  if (settings.activeTrick === 'passcode') {
    return `
      ${
        settings.lastEnteredCode
          ? `
        <div class="s-row s-row-inline">
          <label>Dernier code saisi (peek)</label>
          <span class="s-badge-code">${escapeHTML(settings.lastEnteredCode)}</span>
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
        <select class="s-select s-w-sm" id="sPassLen">
          <option value="6" ${Number(settings.passcodeLength) === 6 ? 'selected' : ''}>6 chiffres</option>
          <option value="4" ${Number(settings.passcodeLength) === 4 ? 'selected' : ''}>4 chiffres</option>
        </select>
      </div>
      <div class="s-row s-row-inline">
        <label>Déverrouiller à l'essai n°</label>
        <select class="s-select s-w-sm" id="sAttempt">
          <option value="1" ${Number(settings.unlockOnAttempt) === 1 ? 'selected' : ''}>1er essai</option>
          <option value="2" ${Number(settings.unlockOnAttempt) === 2 ? 'selected' : ''}>2e essai</option>
          <option value="3" ${Number(settings.unlockOnAttempt) === 3 ? 'selected' : ''}>3e essai</option>
        </select>
      </div>
      ${
        settings.unlockMode === 'homescreen'
          ? `
        <div class="s-row">
          <label>Capture d'accueil perso (optionnel)</label>
          <input class="s-input" type="file" accept="image/*" id="sHomeUpload" />
          ${
            state.customHomeImage
              ? `<button class="s-action" type="button" id="btnClearHomeImg">Utiliser capture par défaut</button>`
              : ''
          }
        </div>`
          : ''
      }
    `;
  }

  if (settings.activeTrick === 'airdrop') {
    return `
      <div class="s-row">
        <label>Expéditeur AirDrop</label>
        <input class="s-input" id="sSenderName" value="${escapeHTML(settings.senderName)}" placeholder="Inconnu" />
      </div>
      <div class="s-row s-row-inline">
        <label>Miniature à droite</label>
        <select class="s-select s-w-md" id="sAirDropThumb">
          <option value="blur" ${settings.airdropThumbMode === 'blur' ? 'selected' : ''}>Floutée sombre (zéro spoil)</option>
          <option value="doc" ${settings.airdropThumbMode === 'doc' ? 'selected' : ''}>Icône IMG_4821.JPG</option>
          <option value="card" ${settings.airdropThumbMode === 'card' ? 'selected' : ''}>Carte visible</option>
        </select>
      </div>
      <div class="s-row">
        <label>Sensibilité tap table (${Number(settings.motionThreshold).toFixed(2)})</label>
        <input class="s-range" type="range" min="0.5" max="3.5" step="0.1" id="sMotion" value="${settings.motionThreshold}" />
      </div>
      <div class="s-row s-row-inline">
        <label>Délai secours (appui long torche)</label>
        <select class="s-select s-w-sm" id="sBackupDelay">
          ${[1, 3, 5, 8, 12]
            .map(
              (s) => `<option value="${s}" ${Number(settings.backupDelaySec) === s ? 'selected' : ''}>${s} s</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="s-row s-row-inline">
        <label>Veille Always-On (assombri)</label>
        <input type="checkbox" id="sAodStandby" ${settings.aodStandby ? 'checked' : ''} />
      </div>
    `;
  }

  if (settings.activeTrick === 'call') {
    return `
      <div class="s-row">
        <label>Nom affiché</label>
        <input class="s-input" id="sCallerName" value="${escapeHTML(settings.callerName)}" placeholder="Numéro masqué" />
      </div>
      <div class="s-row s-row-inline">
        <label>Délai secours (appui long torche)</label>
        <select class="s-select s-w-sm" id="sCallDelay">
          ${[3, 5, 7, 10, 15, 25]
            .map(
              (s) => `<option value="${s}" ${Number(settings.callDelaySec) === s ? 'selected' : ''}>${s} s</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="s-row">
        <label>Sensibilité tap table (${Number(settings.motionThreshold).toFixed(2)})</label>
        <input class="s-range" type="range" min="0.5" max="3.5" step="0.1" id="sMotion" value="${settings.motionThreshold}" />
      </div>
      <div class="s-row">
        <label>Phrase vocale ({card} = carte armée)</label>
        <textarea class="s-input s-textarea" id="sCallTemplate" rows="2">${escapeHTML(settings.callLineTemplate)}</textarea>
      </div>
      <div class="s-row s-row-inline">
        <label>Veille Always-On (assombri)</label>
        <input type="checkbox" id="sAodStandby" ${settings.aodStandby ? 'checked' : ''} />
      </div>
    `;
  }

  return `
    <div class="s-row">
      <label>Texte initial de la note</label>
      <textarea class="s-input s-textarea" id="sNoteText" rows="3">${escapeHTML(settings.noteText)}</textarea>
    </div>
    <div class="s-row s-row-inline">
      <label>Style d'auto-correction</label>
      <select class="s-select s-w-md" id="sNoteStyle">
        <option value="retype" ${settings.noteStyle === 'retype' ? 'selected' : ''}>Réécriture (efface + tape)</option>
        <option value="strike" ${settings.noteStyle === 'strike' ? 'selected' : ''}>Barré + remplacement</option>
      </select>
    </div>
    <div class="s-row s-row-inline">
      <label>Délai avant correction</label>
      <select class="s-select s-w-sm" id="sNoteDelay">
        ${[1, 2, 3, 5, 8]
          .map(
            (s) => `<option value="${s}" ${Number(settings.noteDelaySec) === s ? 'selected' : ''}>${s} s</option>`
          )
          .join('')}
      </select>
    </div>
  `;
}

function renderSettingsDrawer() {
  if (!state.settingsOpen) return '';
  const tricks = [
    ['passcode', 'Code'],
    ['airdrop', 'AirDrop'],
    ['call', 'Appel'],
    ['notes', 'Notes']
  ];

  const primaryLabel =
    settings.activeTrick === 'passcode'
      ? 'Ouvrir écran Code'
      : settings.activeTrick === 'notes'
        ? 'Ouvrir Notes'
        : settings.aodStandby
          ? 'Mettre en veille AOD'
          : 'Mettre en place';

  const secondaryTestLabel =
    settings.activeTrick === 'airdrop'
      ? 'Tester dans 3s'
      : settings.activeTrick === 'call'
        ? 'Sonner dans 3s'
        : settings.activeTrick === 'notes'
          ? 'Corriger dans 3s'
          : 'Réinitialiser';

  return `
    <div class="settings-backdrop" id="settingsBackdrop">
      <div class="settings-sheet" id="settingsSheet">
        <div class="sheet-grabber-zone" id="sheetGrabber">
          <div class="sheet-grabber"></div>
        </div>
        <div class="settings-header">
          <h2>VOID</h2>
          <button class="s-btn-close" id="closeSettings" type="button">Fermer</button>
        </div>

        <div class="s-segmented" role="tablist">
          ${tricks
            .map(
              ([id, label]) => `
            <button
              type="button"
              class="s-seg-btn ${settings.activeTrick === id ? 'active' : ''}"
              data-trick="${id}"
            >${label}</button>`
            )
            .join('')}
        </div>

        ${renderCardPickerHTML()}
        ${renderTrickSpecificSettings()}

        <div class="s-row s-row-inline s-divider-top">
          <label>Point témoin capteur (<span id="motionStageLabel">${motionStatusLabel()}</span>)</label>
          <input type="checkbox" id="sShowDot" ${settings.showArmDot ? 'checked' : ''} />
        </div>
        <div class="s-row s-row-inline">
          <label>Fausse barre statut en PWA</label>
          <input type="checkbox" id="sForceBar" ${settings.forceCustomStatusBar ? 'checked' : ''} />
        </div>

        <div class="s-grid">
          <button class="s-action" type="button" id="btnToggleMotion">
            ${state.motionStatus === 'armed' ? 'Couper capteur' : 'Activer capteur choc'}
          </button>
          <button class="s-action" type="button" id="btnSecondaryTest">${secondaryTestLabel}</button>
        </div>
        <button class="s-action primary s-full" type="button" id="btnPrimarySetup">${primaryLabel}</button>
      </div>
    </div>
  `;
}

function syncPresetURLAndIcon() {
  const isNotesPreset =
    state.screen === 'notes' ||
    state.screen === 'noteEditor' ||
    (settings.activeTrick === 'notes' && state.screen !== 'unlocked');

  const urlScreen =
    state.screen === 'call' || state.screen === 'cardReveal' ? 'lock' : state.screen;
  const params = new URLSearchParams();
  params.set('trick', settings.activeTrick);
  params.set('screen', urlScreen);
  const nextSearch = `?${params.toString()}`;
  if (window.location.search !== nextSearch) {
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${nextSearch}`);
    } catch {
      // ignore history errors
    }
  }

  const desiredTitle = isNotesPreset ? 'Notes' : 'VOID';
  const desiredIcon = isNotesPreset ? './icon-notes.png' : './icon-void.png';
  if (document.title !== desiredTitle) document.title = desiredTitle;
  const metaTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (metaTitle && metaTitle.getAttribute('content') !== desiredTitle) {
    metaTitle.setAttribute('content', desiredTitle);
  }
  const touchIcon = document.getElementById('appleTouchIcon');
  if (touchIcon && touchIcon.getAttribute('href') !== desiredIcon) {
    touchIcon.setAttribute('href', desiredIcon);
  }
}

const power = new PowerLifecycle({
  onResume: () => {
    refreshLockClock();
    // Silently re-arm motion sensor if it was armed before switching apps
    if (state.motionStatus === 'armed' && !motionTrigger.running) {
      motionTrigger.start();
    }
    syncWakeLock();
  },
  onPause: () => {
    suspendAudio();
  }
});

function syncWakeLock() {
  const keepAwake =
    state.motionStatus === 'armed' ||
    state.aodDimmed ||
    state.screen === 'cardReveal' ||
    state.screen === 'call' ||
    state.screen === 'noteEditor';
  power.setWakeLock(keepAwake);
}

let cleanupCardReveal = null;

function render() {
  if (cleanupCardReveal) {
    cleanupCardReveal();
    cleanupCardReveal = null;
  }
  syncPresetURLAndIcon();
  syncWakeLock();
  const blurred = state.screen === 'passcode' || state.screen === 'call' ? 'blurred' : '';
  let content = '';
  if (state.screen === 'lock') content = renderLockView();
  else if (state.screen === 'passcode') content = renderPasscodeView();
  else if (state.screen === 'unlocked') content = renderUnlockedView();
  else if (state.screen === 'cardReveal') content = renderCardRevealView();
  else if (state.screen === 'call') {
    content = renderCallView({ statusBarHTML, homeIndicatorHTML, settings, state });
  } else if (state.screen === 'notes') {
    content = renderNotesListView({
      statusBarHTML,
      homeIndicatorHTML,
      liveNoteText: state.liveNoteText
    });
  } else if (state.screen === 'noteEditor') {
    content = renderNoteEditorView({
      statusBarHTML,
      homeIndicatorHTML,
      liveNoteText: state.liveNoteText,
      isEditing: state.noteEditing
    });
  }

  app.innerHTML = `
    <div class="phone-shell">
      <div class="wallpaper ${blurred} ${state.screen === 'lock' && state.aodDimmed ? 'is-aod' : ''}" id="wallpaperEl" style="background-image: url('./wallpaper.jpg')"></div>
      <div class="arm-dot ${settings.showArmDot && state.motionStatus === 'armed' ? 'visible' : ''}" id="armDot"></div>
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
  state.aodDimmed = false;
  state.enteredDigits = '';
  state.passcodeAttempts = 0;
  state.passcodeShake = false;
  state.passcodeBusy = false;
  render();
}

function triggerAirDrop() {
  unlockAudio();
  clearTimeout(state.backupTimer);
  motionTrigger.stop();
  state.aodDimmed = false;
  state.screen = 'lock';
  state.airdropVisible = true;
  playAirDropChime();
  render();
}

function triggerCall() {
  unlockAudio();
  clearTimeout(state.backupTimer);
  clearTimeout(state.callDelayTimer);
  clearInterval(state.callTimerId);
  motionTrigger.stop();
  stopPhoneLineAmbience();
  state.aodDimmed = false;
  state.airdropVisible = false;
  state.screen = 'call';
  state.callStatus = 'incoming';
  state.callSeconds = 0;
  state.speakerOn = false;
  state.callMuted = false;
  state.callSpeaking = false;
  startRingtone();
  render();
}

function triggerShutterReveal() {
  playShutterClick();
  const flash = document.createElement('div');
  flash.className = 'shutter-flash';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 260);
  state.screen = 'cardReveal';
  render();
  setTimeout(() => playCallEndTone(), 350);
}

function scheduleNoteCorrection() {
  clearTimeout(state.noteDelayTimer);
  const delay = Math.max(0, Number(settings.noteDelaySec) || 3) * 1000;
  state.noteDelayTimer = setTimeout(() => triggerNoteCorrection(), delay);
}

function triggerNoteCorrection() {
  if (state.noteCorrecting || state.noteCorrected) return;
  const field = document.getElementById('noteEditorField');
  if (!field) return;
  motionTrigger.stop();

  const currentText = field.innerText || state.liveNoteText;
  const mention = findLastCardMention(currentText);
  const replacement = cardWithArticle(state.armedCard);

  state.noteCorrecting = true;
  field.blur();

  if (settings.noteStyle === 'strike') {
    playKeyClick();
    if (mention) {
      const before = escapeHTML(currentText.slice(0, mention.start));
      const struck = escapeHTML(mention.text);
      const after = escapeHTML(currentText.slice(mention.end));
      field.innerHTML = `${before}<strike>${struck}</strike> <span class="note-autocorrect">${escapeHTML(replacement)}</span>${after}`;
    } else {
      field.innerHTML = `${escapeHTML(currentText)} <span class="note-autocorrect">${escapeHTML(replacement)}</span>`;
    }
    state.liveNoteText = field.innerText;
    state.noteCorrecting = false;
    state.noteCorrected = true;
    return;
  }

  // 'retype' mode: backspace wrong card char-by-char, pause, retype new card
  // Preserves focus and caret position cleanly if editor is focused
  const restoreCaret = (el, charPos) => {
    try {
      const sel = window.getSelection();
      if (!sel) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let remaining = charPos;
      let node;
      while ((node = walker.nextNode())) {
        if (remaining <= node.length) {
          const range = document.createRange();
          range.setStart(node, Math.max(0, remaining));
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
        remaining -= node.length;
      }
    } catch {
      // ignore caret errors
    }
  };

  const targetStart = mention ? mention.start : currentText.length;
  const targetEnd = mention ? mention.end : currentText.length;
  const before = currentText.slice(0, targetStart);
  const toDelete = mention ? mention.text : '';
  const after = currentText.slice(targetEnd);

  let delLen = toDelete.length;
  let tick = 0;

  const runType = () => {
    let typeIdx = 0;
    const typeStep = () => {
      if (!document.getElementById('noteEditorField')) return;
      typeIdx += 1;
      const typed = replacement.slice(0, typeIdx);
      field.innerHTML = `${escapeHTML(before)}<span class="note-typing">${escapeHTML(typed)}</span>${escapeHTML(after)}`;
      if (state.noteEditing) restoreCaret(field, before.length + typeIdx);
      if (typeIdx % 2 === 1) playKeyClick();
      if (typeIdx < replacement.length) {
        state.noteTimers.push(setTimeout(typeStep, 42));
      } else {
        state.liveNoteText = `${before}${replacement}${after}`;
        state.noteCorrecting = false;
        state.noteCorrected = true;
        state.noteTimers.push(
          setTimeout(() => {
            const el = document.getElementById('noteEditorField');
            if (el) {
              el.textContent = state.liveNoteText;
              if (state.noteEditing) restoreCaret(el, before.length + replacement.length);
            }
          }, 700)
        );
      }
    };
    typeStep();
  };

  const deleteStep = () => {
    if (!document.getElementById('noteEditorField')) return;
    if (delLen > 0) {
      delLen -= 1;
      tick += 1;
      field.textContent = `${before}${toDelete.slice(0, delLen)}${after}`;
      if (state.noteEditing) restoreCaret(field, before.length + delLen);
      if (tick % 2 === 1) playDeleteClick();
      state.noteTimers.push(setTimeout(deleteStep, 34));
    } else {
      state.noteTimers.push(setTimeout(runType, 120));
    }
  };

  deleteStep();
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

function openSettings() {
  clearPendingTimers();
  state.settingsOpen = true;
  render();
}

function bindHoldToOpenSettings(el, { onShortTap } = {}) {
  if (!el) return;
  let holdTimer = null;
  let holdTriggered = false;
  let tapCount = 0;
  let tapReset = null;

  const startHold = (e) => {
    if (e.cancelable) e.preventDefault();
    unlockAudio();
    holdTriggered = false;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      holdTriggered = true;
      openSettings();
    }, 550);
  };
  const endHold = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
  };

  el.addEventListener('pointerdown', startHold);
  el.addEventListener('pointerup', endHold);
  el.addEventListener('pointercancel', endHold);
  el.addEventListener('pointerleave', endHold);

  el.addEventListener('click', () => {
    if (holdTriggered) {
      holdTriggered = false;
      return;
    }
    tapCount += 1;
    clearTimeout(tapReset);
    if (tapCount >= 3) {
      tapCount = 0;
      openSettings();
      return;
    }
    tapReset = setTimeout(() => {
      if (tapCount === 1) onShortTap?.();
      tapCount = 0;
    }, onShortTap ? 260 : 450);
  });
}

function bindEvents() {
  // Universal secret settings triggers
  bindHoldToOpenSettings(document.getElementById('clockHoldArea'));
  bindHoldToOpenSettings(document.getElementById('passcodeUrgence'));
  bindHoldToOpenSettings(document.getElementById('notesMenu'));
  bindHoldToOpenSettings(document.getElementById('noteMenuBtn'), {
    onShortTap: () => scheduleNoteCorrection()
  });

  // Tap on AOD dimmed lock screen wakes up smoothly
  if (state.screen === 'lock' && state.aodDimmed) {
    document.querySelector('.lock-screen')?.addEventListener('click', (e) => {
      if (e.target.closest('#clockHoldArea')) return;
      state.aodDimmed = false;
      render();
    });
  }

  // Torch button: normal tap toggles glow; 450ms hold arms silent backup timer (AirDrop / Call)
  const torchBtn = document.getElementById('torchBtn');
  if (torchBtn) {
    let torchTimer = null;
    let torchHeld = false;
    const onTorchDown = (e) => {
      if (e.cancelable) e.preventDefault();
      unlockAudio();
      torchHeld = false;
      clearTimeout(torchTimer);
      torchTimer = setTimeout(() => {
        if (settings.activeTrick === 'airdrop') {
          torchHeld = true;
          clearTimeout(state.backupTimer);
          const ms = Math.max(0, Number(settings.backupDelaySec) || 3) * 1000;
          state.backupTimer = setTimeout(() => triggerAirDrop(), ms);
        } else if (settings.activeTrick === 'call') {
          torchHeld = true;
          clearTimeout(state.callDelayTimer);
          const ms = Math.max(0, Number(settings.callDelaySec) || 7) * 1000;
          state.callDelayTimer = setTimeout(() => triggerCall(), ms);
        }
      }, 450);
    };
    const onTorchUp = () => {
      clearTimeout(torchTimer);
      if (!torchHeld) {
        state.torchOn = !state.torchOn;
        torchBtn.classList.toggle('torch-on', state.torchOn);
      }
    };
    torchBtn.addEventListener('pointerdown', onTorchDown);
    torchBtn.addEventListener('pointerup', onTorchUp);
    torchBtn.addEventListener('pointercancel', () => clearTimeout(torchTimer));
    torchBtn.addEventListener('pointerleave', () => clearTimeout(torchTimer));
  }

  // Camera button: subtle visual feedback; when Notes trick active, opens Notes quickly
  document.getElementById('cameraBtn')?.addEventListener('click', () => {
    unlockAudio();
    if (settings.activeTrick === 'notes') {
      state.screen = 'notes';
      render();
    }
  });

  // AirDrop buttons (one-shot: never re-arms automatically on stray table knocks)
  document.getElementById('airdropDecline')?.addEventListener('click', () => {
    motionTrigger.stop();
    state.airdropVisible = false;
    render();
  });
  document.getElementById('airdropAccept')?.addEventListener('click', () => {
    unlockAudio();
    motionTrigger.stop();
    MotionTriggerEngine.requestPermissionIfNeeded();
    state.airdropVisible = false;
    state.screen = 'cardReveal';
    render();
  });

  // Swipe-up 1:1 on Lock Screen → Passcode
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
      const progress = Math.min(1, Math.max(0, -val / 240));
      lockEl.style.opacity = String(1 - progress * 0.45);
      if (wpEl) {
        wpEl.style.filter = `saturate(0.42) brightness(${0.78 - progress * 0.12}) contrast(1.08) hue-rotate(12deg)`;
      }
    };

    lockEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || e.target.closest('#clockHoldArea') || e.target.closest('#airdropCard')) return;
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

  // Passcode keypad — zero-rebuild DOM updates + juicy 340ms iOS glass decay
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

  // Tactile Bicycle Card Reveal (3-act: Back -> Tap flip + Heavy Gravity -> Shake-to-Change -> Drag & Pull-out)
  if (state.screen === 'cardReveal' || (state.screen === 'unlocked' && settings.unlockMode === 'card')) {
    cleanupCardReveal = bindCardReveal({
      realCard: state.armedCard,
      decoyCard: getDecoyCard(),
      shakeChange: Boolean(settings.cardShakeChange),
      initialFlipped: (settings.cardStartSide || 'back') === 'back',
      gravityEnabled: settings.cardGravity !== false,
      onExitToLock: () => {
        motionTrigger.stop();
        clearPendingTimers();
        state.airdropVisible = false;
        state.screen = 'lock';
        render();
      },
      onOpenSettings: () => openSettings()
    });
  }

  // Home screen: Notes icon opens Notes with authentic iOS 26 zoom-from-icon animation
  document.getElementById('homeNotesIcon')?.addEventListener('click', (e) => {
    unlockAudio();
    const iconRect = e.currentTarget.getBoundingClientRect();
    const shell = document.querySelector('.phone-shell');
    const shellRect = shell?.getBoundingClientRect() || {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight
    };
    const homeEl = document.querySelector('.home-screen');
    if (homeEl) homeEl.classList.add('is-launching-app');

    // Morph Notes snapshot directly out of the icon rect
    const startLeft = iconRect.left - shellRect.left;
    const startTop = iconRect.top - shellRect.top;
    const scaleX = iconRect.width / shellRect.width;
    const scaleY = iconRect.height / shellRect.height;

    state.notesOrigin = { startLeft, startTop, scaleX, scaleY };
    state.notesLaunchAnim = true;
    state.noteEditing = false;
    state.noteCorrecting = false;
    state.noteCorrected = false;

    setTimeout(() => {
      state.screen = 'notes';
      render();
      const notesEl = document.querySelector('.notes-screen');
      if (notesEl) {
        notesEl.style.transformOrigin = 'top left';
        notesEl.style.transform = `translate3d(${startLeft}px, ${startTop}px, 0) scale(${scaleX}, ${scaleY})`;
        notesEl.style.borderRadius = '28% / 14%';
        notesEl.style.opacity = '0.25';
        notesEl.style.overflow = 'hidden';
        void notesEl.offsetWidth;
        notesEl.classList.add('is-opening');
        notesEl.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';
        notesEl.style.borderRadius = '0px';
        notesEl.style.opacity = '1';
        setTimeout(() => {
          notesEl.classList.remove('is-opening');
          notesEl.style.transform = '';
          notesEl.style.transformOrigin = '';
          notesEl.style.borderRadius = '';
          notesEl.style.overflow = '';
          state.notesLaunchAnim = false;
        }, 440);
      }
    }, 55);
  });

  // Home screen top-right corner: hold 550ms → Settings, double-tap → Lock
  const relockZone = document.getElementById('homeRelockZone');
  if (relockZone) {
    let holdTimer = null;
    let held = false;
    let lastTap = 0;

    const down = (e) => {
      if (e.cancelable) e.preventDefault();
      held = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        held = true;
        openSettings();
      }, 550);
    };
    const up = () => {
      clearTimeout(holdTimer);
      holdTimer = null;
    };

    relockZone.addEventListener('pointerdown', down);
    relockZone.addEventListener('pointerup', up);
    relockZone.addEventListener('pointercancel', up);
    relockZone.addEventListener('pointerleave', up);

    relockZone.addEventListener('click', () => {
      if (held) {
        held = false;
        return;
      }
      const now = Date.now();
      if (now - lastTap < 360) {
        state.screen = 'lock';
        render();
      }
      lastTap = now;
    });
  }

  // Call (#1) handlers
  const endCall = () => {
    clearInterval(state.callTimerId);
    stopRingtone();
    stopPhoneLineAmbience();
    state.callSpeaking = false;
    state.screen = 'lock';
    render();
  };
  document.getElementById('callDecline')?.addEventListener('click', endCall);
  document.getElementById('callQuickMsg')?.addEventListener('click', endCall);
  document.getElementById('callQuickRemind')?.addEventListener('click', endCall);
  document.getElementById('callHangup')?.addEventListener('click', endCall);

  document.getElementById('callAccept')?.addEventListener('click', () => {
    stopRingtone();
    state.callStatus = 'active';
    state.callSeconds = 0;
    state.callStartedAt = performance.now();
    state.speakerOn = false;
    state.callMuted = false;
    clearInterval(state.callTimerId);
    state.callTimerId = setInterval(() => {
      const elapsed = Math.max(0, Math.floor((performance.now() - state.callStartedAt) / 1000));
      if (elapsed !== state.callSeconds) {
        state.callSeconds = elapsed;
        const timerEl = document.getElementById('callTimer');
        if (timerEl) timerEl.textContent = formatCallTimer(state.callSeconds);
      }
    }, 250);
    render();
  });

  document.getElementById('callMuteBtn')?.addEventListener('click', () => {
    state.callMuted = !state.callMuted;
    document.getElementById('callMuteBtn')?.classList.toggle('active', state.callMuted);
  });

  document.getElementById('callSpeaker')?.addEventListener('click', () => {
    state.speakerOn = !state.speakerOn;
    document.getElementById('callSpeaker')?.classList.toggle('active', state.speakerOn);
    if (state.speakerOn && !state.callSpeaking) {
      state.callSpeaking = true;
      setTimeout(() => {
        if (state.screen !== 'call') return;
        speakCardLine(state.armedCard, settings.callLineTemplate, () => {
          state.callSpeaking = false;
          clearInterval(state.callTimerId);
          triggerShutterReveal();
        });
      }, 320);
    }
  });

  // Notes (#2) handlers
  document.getElementById('notesBack')?.addEventListener('click', () => {
    const notesEl = document.querySelector('.notes-screen');
    if (notesEl && state.notesOrigin) {
      const { startLeft, startTop, scaleX, scaleY } = state.notesOrigin;
      notesEl.style.transformOrigin = 'top left';
      notesEl.style.overflow = 'hidden';
      notesEl.classList.add('is-closing');
      void notesEl.offsetWidth;
      notesEl.style.transform = `translate3d(${startLeft}px, ${startTop}px, 0) scale(${scaleX}, ${scaleY})`;
      notesEl.style.borderRadius = '28% / 14%';
      notesEl.style.opacity = '0';
      setTimeout(() => {
        state.screen = 'unlocked';
        render();
      }, 340);
      return;
    }
    state.screen = 'lock';
    render();
  });
  document.getElementById('openMagicNote')?.addEventListener('click', () => {
    state.screen = 'noteEditor';
    state.noteEditing = false;
    state.noteCorrecting = false;
    state.noteCorrected = false;
    render();
  });
  document.getElementById('notesNew')?.addEventListener('click', () => {
    state.screen = 'noteEditor';
    state.noteEditing = true;
    state.noteCorrecting = false;
    state.noteCorrected = false;
    render();
    document.getElementById('noteEditorField')?.focus();
  });
  document.getElementById('noteEditorBack')?.addEventListener('click', () => {
    clearPendingTimers();
    state.noteCorrecting = false;
    state.noteEditing = false;
    state.screen = 'notes';
    render();
  });

  document.getElementById('noteUndoBtn')?.addEventListener('click', () => {
    clearPendingTimers();
    state.noteCorrecting = false;
    state.noteCorrected = false;
    state.liveNoteText = settings.noteText;
    const f = document.getElementById('noteEditorField');
    if (f) f.textContent = state.liveNoteText;
  });

  document.getElementById('noteEditorNew')?.addEventListener('click', () => {
    clearPendingTimers();
    state.noteCorrecting = false;
    state.noteCorrected = false;
    state.liveNoteText = '';
    const f = document.getElementById('noteEditorField');
    if (f) {
      f.textContent = '';
      f.focus();
    }
  });

  const editorField = document.getElementById('noteEditorField');
  if (editorField) {
    editorField.addEventListener('focus', () => {
      state.noteEditing = true;
      document.getElementById('noteDoneBtn')?.classList.remove('hidden');
    });
    editorField.addEventListener('blur', () => {
      state.noteEditing = false;
      document.getElementById('noteDoneBtn')?.classList.add('hidden');
    });
    editorField.addEventListener('input', () => {
      state.liveNoteText = editorField.innerText;
      state.noteCorrected = false;
      const has = Boolean(state.liveNoteText.trim());
      document.getElementById('noteShareBtn')?.classList.toggle('is-dim', !has);
      document.getElementById('noteEditorNew')?.classList.toggle('is-dim', !has);
    });
  }
  document.getElementById('noteDoneBtn')?.addEventListener('click', () => {
    editorField?.blur();
  });

  // Secret Settings Sheet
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

  // Segmented trick picker
  document.querySelectorAll('.s-seg-btn[data-trick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings.activeTrick = btn.dataset.trick;
      saveSettings(settings);
      render();
    });
  });

  // Fast 2-tap card picker (zero 300ms delay via pointerdown)
  document.querySelectorAll('.cp-suit[data-suit]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.pickerSuit = btn.dataset.suit;
      const updated = getCardById(`${state.armedCard.rankCode}${state.pickerSuit}`);
      state.armedCard = updated;
      settings.armedCardId = updated.id;
      saveSettings(settings);
      render();
    });
  });
  document.querySelectorAll('.cp-rank[data-rank]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const updated = getCardById(`${btn.dataset.rank}${state.pickerSuit}`);
      state.armedCard = updated;
      settings.armedCardId = updated.id;
      saveSettings(settings);
      render();
    });
  });
  document.querySelectorAll('.s-back-btn[data-back]').forEach((btn) => {
    btn.addEventListener('click', () => {
      settings.cardBackColor = btn.dataset.back;
      saveSettings(settings);
      render();
    });
  });
  document.getElementById('sCardStartSide')?.addEventListener('change', (e) => {
    settings.cardStartSide = e.target.value;
    saveSettings(settings);
  });
  document.getElementById('sCardGravity')?.addEventListener('change', (e) => {
    settings.cardGravity = e.target.checked;
    saveSettings(settings);
  });
  document.getElementById('sShakeChange')?.addEventListener('change', (e) => {
    settings.cardShakeChange = e.target.checked;
    saveSettings(settings);
    render();
  });
  document.getElementById('sDecoyCard')?.addEventListener('change', (e) => {
    settings.decoyCardId = e.target.value;
    saveSettings(settings);
    preloadActiveAssets();
  });
  document.getElementById('sCardScale')?.addEventListener('input', (e) => {
    settings.cardScalePct = Number(e.target.value);
    saveSettings(settings);
    const lbl = e.target.previousElementSibling;
    if (lbl) lbl.textContent = `Taille carte (${settings.cardScalePct}% — ratio poker 63×88)`;
  });

  // Trick-specific controls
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

  document.getElementById('sSenderName')?.addEventListener('input', (e) => {
    settings.senderName = e.target.value || 'Inconnu';
    saveSettings(settings);
  });
  document.getElementById('sAirDropThumb')?.addEventListener('change', (e) => {
    settings.airdropThumbMode = e.target.value;
    saveSettings(settings);
  });
  document.getElementById('sMotion')?.addEventListener('input', (e) => {
    settings.motionThreshold = Number(e.target.value);
    saveSettings(settings);
    const lbl = e.target.previousElementSibling;
    if (lbl) lbl.textContent = `Sensibilité tap table (${Number(settings.motionThreshold).toFixed(2)})`;
  });
  document.getElementById('sBackupDelay')?.addEventListener('change', (e) => {
    settings.backupDelaySec = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sAodStandby')?.addEventListener('change', (e) => {
    settings.aodStandby = e.target.checked;
    saveSettings(settings);
  });

  document.getElementById('sCallerName')?.addEventListener('input', (e) => {
    settings.callerName = e.target.value || 'Numéro masqué';
    saveSettings(settings);
  });
  document.getElementById('sCallDelay')?.addEventListener('change', (e) => {
    settings.callDelaySec = Number(e.target.value);
    saveSettings(settings);
  });
  document.getElementById('sCallTemplate')?.addEventListener('input', (e) => {
    settings.callLineTemplate = e.target.value;
    saveSettings(settings);
  });

  document.getElementById('sNoteText')?.addEventListener('input', (e) => {
    settings.noteText = e.target.value;
    state.liveNoteText = e.target.value;
    state.noteCorrected = false;
    saveSettings(settings);
  });
  document.getElementById('sNoteStyle')?.addEventListener('change', (e) => {
    settings.noteStyle = e.target.value;
    saveSettings(settings);
  });
  document.getElementById('sNoteDelay')?.addEventListener('change', (e) => {
    settings.noteDelaySec = Number(e.target.value);
    saveSettings(settings);
  });

  document.getElementById('sShowDot')?.addEventListener('change', (e) => {
    settings.showArmDot = e.target.checked;
    saveSettings(settings);
    updateArmDot();
  });
  document.getElementById('sForceBar')?.addEventListener('change', (e) => {
    settings.forceCustomStatusBar = e.target.checked;
    saveSettings(settings);
    render();
  });

  // Settings action buttons
  document.getElementById('btnToggleMotion')?.addEventListener('click', async () => {
    unlockAudio();
    if (state.motionStatus === 'armed') {
      motionTrigger.stop();
    } else {
      await motionTrigger.start();
    }
    render();
  });

  document.getElementById('btnSecondaryTest')?.addEventListener('click', () => {
    unlockAudio();
    if (settings.activeTrick === 'airdrop') {
      state.settingsOpen = false;
      state.screen = 'lock';
      state.airdropVisible = false;
      state.aodDimmed = Boolean(settings.aodStandby);
      clearTimeout(state.backupTimer);
      state.backupTimer = setTimeout(() => triggerAirDrop(), 3000);
      render();
    } else if (settings.activeTrick === 'call') {
      state.settingsOpen = false;
      state.screen = 'lock';
      state.aodDimmed = Boolean(settings.aodStandby);
      clearTimeout(state.callDelayTimer);
      state.callDelayTimer = setTimeout(() => triggerCall(), 3000);
      render();
    } else if (settings.activeTrick === 'notes') {
      state.settingsOpen = false;
      state.screen = 'noteEditor';
      state.noteCorrecting = false;
      state.noteCorrected = false;
      render();
      clearTimeout(state.noteDelayTimer);
      state.noteDelayTimer = setTimeout(() => triggerNoteCorrection(), 3000);
    } else {
      state.passcodeAttempts = 0;
      state.enteredDigits = '';
      settings.lastEnteredCode = '';
      saveSettings(settings);
      state.settingsOpen = false;
      state.screen = 'lock';
      render();
    }
  });

  document.getElementById('btnPrimarySetup')?.addEventListener('click', async () => {
    unlockAudio();
    state.settingsOpen = false;
    state.airdropVisible = false;

    if (settings.activeTrick === 'passcode') {
      openPasscodeScreen();
    } else if (settings.activeTrick === 'notes') {
      state.aodDimmed = false;
      state.screen = 'notes';
      state.noteCorrecting = false;
      state.noteCorrected = false;
      render();
      await motionTrigger.start();
    } else if (settings.activeTrick === 'airdrop' || settings.activeTrick === 'call') {
      state.screen = 'lock';
      state.aodDimmed = Boolean(settings.aodStandby);
      render();
      await motionTrigger.start();
    }
  });
}

// Preload home screenshot & armed + decoy Bicycle card assets for 0ms reveal & morph
function preloadActiveAssets() {
  const urls = [
    state.customHomeImage || './home.jpg',
    `./cards/${state.armedCard.id}.webp`,
    `./cards/${getDecoyCard().id}.webp`,
    `./cards/back_${settings.cardBackColor || 'red'}.webp`
  ];
  urls.forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}
preloadActiveAssets();

// Silently refresh Nantes weather (Open-Meteo, cached 30 min, offline fallback)
refreshNantesWeather((next) => {
  state.weather = next;
  if (state.screen === 'unlocked' && !state.customHomeImage) render();
});

setInterval(refreshLockClock, 10000);
window.addEventListener('resize', refreshLockClock);
document.fonts?.ready?.then(refreshLockClock);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
