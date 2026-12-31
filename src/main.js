import './styles/main.css';
import { cardWithArticle, getCardById } from './core/cards.js';
import { loadCustomHomeImage, loadSettings, saveCustomHomeImage, saveSettings } from './core/settings.js';
import {
  playDialTone,
  playAirDropChime,
  playCallEndTone,
  playDeleteClick,
  playKeyClick,
  playShutterClick,
  primeSpeech,
  speakCardLine,
  startRingtone,
  stopPhoneLineAmbience,
  stopRingtone,
  suspendAudio,
  unlockAudio
} from './core/audio.js';
import { PowerLifecycle } from './core/power.js';
import { loadCachedWeather, refreshNantesWeather } from './core/weather.js';
import { ICON_FACEID_LOCK, statusIcons } from './core/icons.js';
import { MotionTriggerEngine } from './core/motion-trigger.js';
import { prefersReducedMotion, projectMomentum, rubberband, runSpring } from './core/motion.js';
import { drawLockClock } from './core/lockclock.js';
import { createScreenStack } from './core/screens.js';
import { bindTwoFingerHold, isMultiTouch } from './core/gesture.js';
import { bindHomeBar } from './core/home-bar.js';
import { enterCall, enterKeypad, enterLock, enterSheet, flyInHome, pressKey } from './core/choreography.js';
import { installSpringVariables } from './core/springs.js';
import { formatFrDate, renderLockView } from './views/lock.js';
import { emergencyHTML, renderPasscodeView } from './views/passcode.js';
import { PIECES, calendarHTML, renderHomeView, weatherHTML } from './views/home.js';
import { bindPager } from './core/pager.js';
import { loadSounds } from './core/sounds.js';
import { boxOf, fingerY, fitScreen, sideways, turnAngle } from './core/upright.js';
import { noteHTML, placeCaret, readNote, tidyNote } from './core/notetext.js';
import { airdropCardHTML } from './views/airdrop.js';
import { bindCallExtras, bindSlideToAnswer, formatCallTimer, renderCallView } from './views/call.js';
import {
  FILLER_NOTES,
  escapeHTML,
  findLastCardMention,
  renderNoteEditorView,
  renderNotesListView,
  bindFolderMenu,
  bindNotesSearch
} from './views/notes.js';
import { bindCardReveal, renderCardRevealStage } from './views/card-reveal.js';
import { createMenu } from './views/menu.js';

const PASSCODE_DIM = 0.58; // measured: code_screen capture vs lock capture

const settings = loadSettings();

// Only the Notes home-screen shortcut and an explicit ?card= override the saved settings.
// Any other ?trick= left in an older home-screen icon is ignored, so the menu choice sticks.
const launch = new URLSearchParams(window.location.search);
const notesShortcut = launch.get('trick') === 'notes';
if (notesShortcut) settings.activeTrick = 'notes';
if (launch.get('card')) settings.armedCardId = getCardById(launch.get('card')).id;
if (notesShortcut || launch.get('card')) saveSettings(settings);

const state = {
  screen: settings.activeTrick === 'notes' ? 'notes' : 'lock', // 'lock' | 'passcode' | 'unlocked' | 'call' | 'notes' | 'noteEditor' | 'cardReveal'
  aodDimmed: false,
  armedCard: getCardById(settings.armedCardId),
  customHomeImage: loadCustomHomeImage(),
  motionStatus: 'idle', // 'idle' | 'armed' | 'denied'

  airdropVisible: false,
  atHome: false, // the card was swiped away: show the home screen instead

  enteredDigits: '',
  passcodeAttempts: 0,
  passcodeBusy: false,

  callStatus: 'incoming', // 'incoming' | 'active'
  callSeconds: 0,
  callStartedAt: 0,
  speakerOn: false,
  callMuted: false,
  callTimerId: null,
  callSpeaking: false,

  openNoteId: 'magic',
  draftNote: '',
  liveNoteText: settings.noteText,
  homePage: 0,
  noteCorrecting: false,
  noteCorrected: false,
  noteTimers: [],
  notesOrigin: null,

  weather: loadCachedWeather(),

  backupTimer: null,
  callDelayTimer: null,
  noteDelayTimer: null
};

const app = document.getElementById('app');
app.innerHTML = `
  <div class="phone-shell">
    <div class="wallpaper" id="wallpaperEl" style="background-image: url('./wallpaper.jpg')"></div>
    <div class="home-behind" id="homeBehind"></div>
    <div id="screens"></div>
    <div class="face-lock" id="faceLock" aria-hidden="true">${ICON_FACEID_LOCK}</div>
    <div class="home-bar" id="homeBar" aria-hidden="true"></div>
    <div id="menuLayer"></div>
    <div class="arm-dot" id="armDot"></div>
  </div>
`;
const wallpaper = document.getElementById('wallpaperEl');
const screens = createScreenStack(document.getElementById('screens'));
const faceLock = document.getElementById('faceLock');
const homeBehind = document.getElementById('homeBehind');
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- chrome

function isStandalonePWA() {
  return (
    window.navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true
  );
}

function formatClock(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const fakeChrome = () => !isStandalonePWA() || settings.forceCustomStatusBar;

function safeAreaTop() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)';
  document.body.appendChild(probe);
  const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return inset;
}

// With the black status bar the page is one status bar shorter than the phone and starts
// under it. The height gap alone tells: the iPhone can still report a top safe area there.
function fitStandaloneScreen() {
  if (!isStandalonePWA()) return;
  const angle = sideways();
  const turning = angle !== turnAngle();
  // An open keyboard changes the height: do not mistake it for a status bar
  if (!turning && document.activeElement?.matches?.('input, textarea')) return;
  // iOS would open the keyboard across our upright page
  if (turning) document.activeElement?.blur?.();
  fitScreen(angle);
  drawTurnedBar();
}

/** iOS hides its status bar sideways: VOID shows its own where the real one was. */
function drawTurnedBar() {
  let bar = $('turnedBar');
  if (!bar) {
    if (!turnAngle()) return;
    bar = document.createElement('div');
    bar.id = 'turnedBar';
    bar.className = 'turned-bar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
  }
  bar.innerHTML = turnAngle() ? statusBarMarkup() : '';
}

const statusBarHTML = () => (fakeChrome() ? statusBarMarkup() : '');

function statusBarMarkup() {
  // Like iOS: the carrier on the lock screens, the time everywhere else
  const onLock = ['lock', 'passcode', 'call'].includes(state.screen);
  return `
    <div class="status-bar">
      <span class="status-left">${onLock ? escapeHTML(settings.carrier) : formatClock()}</span>
      ${statusIcons(Number(settings.battery) || 0, onLock && state.screen !== 'call')}
    </div>
  `;
}

function updateArmDot() {
  $('armDot').classList.toggle('visible', Boolean(settings.showArmDot) && state.motionStatus === 'armed');
}

/** The big clock and date change exactly when the real status bar does. */
function refreshClock() {
  drawTurnedBar();
  drawLockClock($('liveClock'), formatClock());
  const date = $('lockDate');
  if (date) date.textContent = formatFrDate();
  const calendar = $('homeCalendar');
  if (calendar) calendar.innerHTML = calendarHTML();
}

function tickClock() {
  setTimeout(() => {
    refreshClock();
    tickClock();
  }, 60000 - (Date.now() % 60000) + 30);
}

// Only useful in Safari, where the "Notes" home-screen shortcut gets created
function syncPresetURLAndIcon() {
  if (isStandalonePWA()) return;
  const inNotes =
    state.screen === 'notes' ||
    state.screen === 'noteEditor' ||
    (settings.activeTrick === 'notes' && state.screen !== 'unlocked');
  const search = inNotes ? '?trick=notes&screen=notes' : '';
  if (window.location.search !== search) {
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${search}`);
    } catch {
      // ignore history errors
    }
  }
  const title = inNotes ? 'Notes' : 'VOID';
  if (document.title !== title) document.title = title;
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', title);
  $('appleTouchIcon')?.setAttribute('href', inNotes ? './icon-notes.png' : './icon-void.png');
}

// ---------------------------------------------------------------- power & motion

const power = new PowerLifecycle({
  onResume: () => {
    refreshClock();
    updateWeather();
    // Silently re-arm motion sensor if it was armed before switching apps
    if (state.motionStatus === 'armed' && !motionTrigger.running) motionTrigger.start();
    syncWakeLock();
  },
  onPause: () => suspendAudio()
});

// The card is shown by its own screen, or as the "Photo" right after the passcode
function showsCard() {
  return (
    state.screen === 'cardReveal' ||
    (state.screen === 'unlocked' && settings.unlockMode === 'card' && !state.atHome)
  );
}

function syncWakeLock() {
  // Always while the app is up: an auto-lock would show the real lock screen mid-trick
  power.setWakeLock(true);
}

// "1 notification" doubles as the magician's sign that a tap on the table will now be heard
function syncLockNotif() {
  const needsSensor = settings.activeTrick === 'airdrop' || settings.activeTrick === 'call';
  const unheard = needsSensor && state.motionStatus !== 'armed';
  $('lockNotif')?.classList.toggle('is-hidden', unheard || state.airdropVisible);
}

const motionTrigger = new MotionTriggerEngine({
  getThreshold: () => Number(settings.motionThreshold) || 1.35,
  getStabilize: () => settings.motionStabilize !== false,
  onStatusChange: (stage) => {
    state.motionStatus = stage;
    updateArmDot();
    syncLockNotif();
    syncWakeLock();
    menu?.refresh();
  },
  onTrigger: () => {
    if (menu.isOpen()) return;
    if (settings.activeTrick === 'airdrop' && state.screen === 'lock' && !state.airdropVisible) {
      triggerAirDrop();
    } else if (settings.activeTrick === 'call' && state.screen === 'lock') {
      triggerCall();
    } else if (settings.activeTrick === 'notes' && state.screen === 'noteEditor') {
      triggerNoteCorrection();
    }
  }
});

function clearPendingTimers() {
  clearTimeout(state.backupTimer);
  clearTimeout(state.callDelayTimer);
  clearTimeout(state.noteDelayTimer);
  state.noteTimers.forEach((id) => clearTimeout(id));
  state.noteTimers = [];
}

// ---------------------------------------------------------------- rendering

function getDecoyCard() {
  const id = settings.decoyCardId || '3C';
  if (id === state.armedCard.id) return getCardById(id === '3C' ? '7S' : '3C');
  return getCardById(id);
}

// The aces routine has its own fixed pair and look, whatever is set for the other routines
function cardSetup() {
  if (settings.activeTrick === 'aces') {
    return { card: getCardById('AC'), decoy: getCardById('AS'), shakeChange: true, startSide: 'front', gravity: true };
  }
  return {
    card: state.armedCard,
    decoy: getDecoyCard(),
    shakeChange: Boolean(settings.cardShakeChange),
    startSide: settings.cardStartSide || 'back',
    gravity: settings.cardGravity !== false
  };
}

function noteTime() {
  const today = new Date().toDateString();
  if (new Date(settings.noteStampAt || 0).toDateString() !== today) {
    settings.noteStampAt = Date.now();
    saveSettings(settings);
  }
  return formatClock(new Date(settings.noteStampAt));
}

function currentNoteText() {
  if (state.openNoteId === 'magic') return state.liveNoteText;
  if (state.openNoteId === 'new') return state.draftNote;
  return FILLER_NOTES.find((n) => n.id === state.openNoteId)?.body || '';
}

function viewHTML() {
  if (showsCard()) {
    const setup = cardSetup();
    return renderCardRevealStage({
      card: setup.card,
      decoyCard: setup.decoy,
      shakeChange: setup.shakeChange,
      backColor: settings.cardBackColor || 'red',
      startSide: setup.startSide,
      scalePct: settings.cardScalePct || 100
    });
  }
  const chrome = { statusBarHTML };
  switch (state.screen) {
    case 'lock':
      return renderLockView({ ...chrome, aodDimmed: state.aodDimmed });
    case 'passcode':
      return renderPasscodeView({ ...chrome, length: passcodeLength() });
    case 'unlocked':
      return renderHomeView({ customImage: state.customHomeImage, weather: state.weather, page: state.homePage });
    case 'call':
      return renderCallView({ ...chrome, settings, state });
    case 'notes':
      return renderNotesListView({ ...chrome, liveNoteText: state.liveNoteText, noteTime: noteTime() });
    case 'noteEditor':
      return renderNoteEditorView({ ...chrome, text: currentNoteText() });
    default:
      return '';
  }
}

let cleanupCardReveal = null;

function syncWallpaper() {
  wallpaper.style.filter = '';
  wallpaper.classList.toggle('blurred', state.screen === 'passcode' || state.screen === 'call');
  wallpaper.classList.toggle('is-aod', state.screen === 'lock' && state.aodDimmed);
  // Notes is plain black up to its top buttons: no soft edge to draw over them
  app.classList.toggle('is-notes', state.screen === 'notes' || state.screen === 'noteEditor');
  syncFaceLock();
}

function syncFaceLock() {
  const locked = state.screen === 'lock' || state.screen === 'passcode';
  faceLock.classList.toggle('visible', locked);
  faceLock.classList.toggle('is-aod', state.screen === 'lock' && state.aodDimmed);
  app.classList.toggle('has-face-lock', locked);
  // The lock screen keeps the bottom bar in sight, elsewhere it waits for a finger
  $('homeBar').classList.toggle('resting', state.screen === 'lock' && !state.aodDimmed);
}

// Face ID did not recognise the face: the padlock shakes as the keypad comes in
function shakeFaceLock() {
  if (prefersReducedMotion()) return;
  faceLock.animate(
    [0, -7, 7, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 500, delay: 120, easing: 'ease-in-out' }
  );
}

function render(transition = 'none', opts) {
  cleanupCardReveal?.();
  cleanupCardReveal = null;
  syncPresetURLAndIcon();
  syncWakeLock();
  syncWallpaper();
  const root = screens.show(viewHTML(), transition, opts);
  bindScreen(root);
  syncLockNotif();
  refreshClock();
  if (!barAllowed()) homeBar.hide();
}

function go(screen, transition, opts) {
  if (screen === 'lock') state.homePage = 0;
  state.screen = screen;
  render(transition, opts);
}

// ---------------------------------------------------------------- AirDrop (#8)

function mountAirDrop(lockEl, animate) {
  const card = document.createElement('div');
  card.className = 'airdrop-card';
  card.id = 'airdropCard';
  card.innerHTML = airdropCardHTML(settings, state.armedCard);
  lockEl.appendChild(card);
  syncLockNotif();

  if (animate) enterSheet(card);

  card.querySelector('#airdropDecline').addEventListener('click', () => {
    motionTrigger.stop();
    state.airdropVisible = false;
    card.style.pointerEvents = 'none';
    card.removeAttribute('id');
    card
      .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0, 40px, 0) scale(0.94)' }], {
        duration: 240,
        easing: 'ease-in',
        fill: 'forwards'
      })
      .finished.then(() => {
        card.remove();
        syncLockNotif();
      });
  });

  card.querySelector('#airdropAccept').addEventListener('click', () => {
    unlockAudio();
    motionTrigger.stop();
    MotionTriggerEngine.requestPermissionIfNeeded();
    state.airdropVisible = false;
    go('cardReveal', 'card');
  });
}

function triggerAirDrop() {
  clearTimeout(state.backupTimer);
  motionTrigger.stop();
  playAirDropChime();
  state.airdropVisible = true;
  state.aodDimmed = false;

  const lockEl = state.screen === 'lock' && screens.current?.querySelector('.lock-screen');
  if (!lockEl) return go('lock', 'fade');

  // Wake the standby screen in place, then slide the sheet in
  lockEl.classList.remove('is-aod');
  lockEl.style.transform = '';
  lockEl.style.opacity = '';
  syncWallpaper();
  syncWakeLock();
  mountAirDrop(lockEl, true);
}

// ---------------------------------------------------------------- Lock screen

function bindSwipeToUnlock(lockEl) {
  let dragging = false;
  let startY = 0;
  let dy = 0;
  let cancelSpring = null;
  const samples = [];

  const apply = (value) => {
    dy = value;
    const progress = Math.min(1, Math.max(0, -value / 240));
    lockEl.style.transform = `translate3d(0, ${value}px, 0)`;
    lockEl.style.opacity = String(1 - progress * 0.4);
    wallpaper.style.transition = 'none';
    wallpaper.style.filter = `brightness(${1 - progress * (1 - PASSCODE_DIM)})`;
  };
  const rest = () => {
    lockEl.style.transform = '';
    lockEl.style.opacity = '';
    wallpaper.style.filter = '';
    wallpaper.style.transition = '';
    dy = 0;
  };

  lockEl.addEventListener('pointerdown', (e) => {
    if (state.airdropVisible || state.aodDimmed || e.target.closest('button')) return;
    cancelSpring?.();
    dragging = true;
    startY = fingerY(e) - dy;
    samples.length = 0;
    samples.push({ y: fingerY(e), t: performance.now() });
    lockEl.setPointerCapture(e.pointerId);
  });

  lockEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (isMultiTouch()) {
      dragging = false;
      rest();
      return;
    }
    const raw = fingerY(e) - startY;
    if (Math.abs(raw) < 8 && dy === 0) return;
    apply(raw > 0 ? rubberband(raw, 400, 0.28) : raw);
    samples.push({ y: fingerY(e), t: performance.now() });
    while (samples.length > 5) samples.shift();
  });

  const end = () => {
    if (!dragging) return;
    dragging = false;
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0.005 ? (last.y - first.y) / dt : 0;

    if (dy < 0 && dy + projectMomentum(velocity, 0.992) < -115) {
      wallpaper.style.transition = '';
      openPasscodeScreen(dy);
    } else if (dy !== 0) {
      cancelSpring = runSpring({
        from: dy,
        to: 0,
        velocity,
        damping: 0.88,
        response: 0.34,
        onUpdate: apply,
        onComplete: rest
      });
    }
  };
  lockEl.addEventListener('pointerup', end);
  lockEl.addEventListener('pointercancel', end);
}

function bindTorch(button) {
  if (!button) return;
  let timer = null;
  const release = () => clearTimeout(timer);

  // A real iPhone ignores a short tap here. A long press silently arms the backup delay.
  button.addEventListener('pointerdown', () => {
    unlockAudio();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (settings.activeTrick === 'airdrop') {
        clearTimeout(state.backupTimer);
        state.backupTimer = setTimeout(triggerAirDrop, (Number(settings.backupDelaySec) || 3) * 1000);
      } else if (settings.activeTrick === 'call') {
        clearTimeout(state.callDelayTimer);
        state.callDelayTimer = setTimeout(triggerCall, (Number(settings.callDelaySec) || 7) * 1000);
      }
    }, 450);
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('pointerleave', release);
}

function bindLock(root) {
  const lockEl = root.querySelector('.lock-screen');
  enterLock(root);
  bindSwipeToUnlock(lockEl);
  bindTorch($('torchBtn'));

  lockEl.addEventListener('click', () => {
    if (!state.aodDimmed) return;
    state.aodDimmed = false;
    lockEl.classList.remove('is-aod');
    syncWallpaper();
    syncWakeLock();
  });

  $('cameraBtn').addEventListener('click', () => {
    unlockAudio();
    if (settings.activeTrick === 'notes') go('notes', 'fade');
  });

  if (state.airdropVisible) mountAirDrop(lockEl, false);
}

// ---------------------------------------------------------------- Passcode (#9)

function passcodeLength() {
  return Number(settings.passcodeLength) === 4 ? 4 : 6;
}

function openPasscodeScreen(fromY = 0) {
  unlockAudio();
  state.aodDimmed = false;
  state.atHome = false;
  state.enteredDigits = '';
  state.passcodeAttempts = 0;
  state.passcodeBusy = false;
  go('passcode', 'unlock-up', { fromY });
  shakeFaceLock();
}

function syncPasscodeDOM() {
  $('passcodeDots')
    ?.querySelectorAll('.p-dot')
    .forEach((dot, i) => dot.classList.toggle('filled', i < state.enteredDigits.length));
  const right = $('passcodeRightAction');
  if (right) right.textContent = state.enteredDigits.length > 0 ? 'Effacer' : 'Annuler';
}

function handleDigitPress(digit) {
  // Two thumbs overlap when typing fast: every key counts
  if (state.passcodeBusy) return;
  unlockAudio();
  playKeyClick();
  const length = passcodeLength();
  if (state.enteredDigits.length >= length) return;

  state.enteredDigits += digit;
  syncPasscodeDOM();
  if (state.enteredDigits.length < length) return;

  state.passcodeBusy = true;
  settings.lastEnteredCode = state.enteredDigits;
  saveSettings(settings);
  state.passcodeAttempts += 1;

  if (state.passcodeAttempts < (Number(settings.unlockOnAttempt) || 2)) {
    setTimeout(() => {
      const dots = $('passcodeDots');
      dots?.classList.add('shake');
      setTimeout(() => {
        dots?.classList.remove('shake');
        state.enteredDigits = '';
        state.passcodeBusy = false;
        syncPasscodeDOM();
      }, 480);
    }, 110);
  } else {
    setTimeout(() => {
      state.enteredDigits = '';
      state.passcodeBusy = false;
      if (settings.unlockMode === 'card') go('unlocked', 'card');
      else if (state.customHomeImage) go('unlocked', 'zoom-home');
      else {
        go('unlocked', 'fly-home');
        flyInHome(screens.current.querySelector('.home-screen'), PIECES);
      }
    }, 140);
  }
}

function bindPasscode(root) {
  enterKeypad(root);
  root.querySelectorAll('.key-btn[data-digit]').forEach((button) => {
    let bounce = () => {};
    const release = () => {
      bounce();
      setTimeout(() => button.classList.remove('lit'), 40);
    };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.classList.add('lit');
      bounce = pressKey(button);
      handleDigitPress(button.dataset.digit);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  });

  $('passcodeRightAction').addEventListener('click', () => {
    if (state.passcodeBusy) return;
    if (state.enteredDigits.length > 0) {
      state.enteredDigits = state.enteredDigits.slice(0, -1);
      syncPasscodeDOM();
    } else {
      go('lock', 'drop-down');
    }
  });

  $('passcodeUrgence').addEventListener('click', () => openEmergency(root));
}

/** "Urgence" opens a dialer, as on the phone. No call is ever placed. */
function openEmergency(root) {
  const screen = root.querySelector('.passcode-screen');
  if (!screen || screen.querySelector('.sos')) return;
  screen.insertAdjacentHTML('beforeend', emergencyHTML());
  const sos = screen.lastElementChild;
  const number = sos.querySelector('.sos-number');
  sos.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  sos.querySelectorAll('[data-sos]').forEach((key) =>
    key.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      number.textContent = (number.textContent + key.dataset.sos).slice(-14);
      playDialTone(key.dataset.sos);
    })
  );
  sos.querySelector('#sosCancel').addEventListener('click', () => {
    sos.style.pointerEvents = 'none';
    sos
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' })
      .finished.then(() => sos.remove())
      .catch(() => sos.remove());
  });
}

// ---------------------------------------------------------------- Home screen & card

function bindHome(root) {
  bindPager(root.querySelector('.home-screen'), {
    page: state.homePage,
    onPage: (page) => {
      state.homePage = page;
    }
  });

  $('homeNotesIcon')?.addEventListener('click', (e) => {
    unlockAudio();
    const r = boxOf(e.currentTarget);
    state.notesOrigin = { left: r.left, top: r.top, width: r.width, height: r.height };
    state.noteCorrecting = false;
    state.noteCorrected = false;
    go('notes', 'from-icon', { rect: state.notesOrigin });
  });

  // Double tap in the top-right corner locks the phone again
  let lastTap = 0;
  $('homeRelockZone')?.addEventListener('click', () => {
    if (Date.now() - lastTap < 360) go('lock', 'fade');
    lastTap = Date.now();
  });
}

function bindCard() {
  const setup = cardSetup();
  cleanupCardReveal = bindCardReveal({
    realCard: setup.card,
    decoyCard: setup.decoy,
    shakeChange: setup.shakeChange,
    initialFlipped: setup.startSide === 'back',
    gravityEnabled: setup.gravity,
    onExitToLock: () => {
      motionTrigger.stop();
      clearPendingTimers();
      state.airdropVisible = false;
      go('lock', 'fade');
    }
  });
}

// ---------------------------------------------------------------- Bottom bar

function barAllowed() {
  if (menu?.isOpen()) return false;
  if (state.screen === 'lock') return !state.aodDimmed;
  return ['unlocked', 'cardReveal', 'notes', 'noteEditor'].includes(state.screen);
}

// What a swipe up closes. The lock screen has its own swipe, the home screen has nothing to close
const inApp = () => showsCard() || state.screen === 'notes' || state.screen === 'noteEditor';

/** The home screen, seen around the app while it shrinks. */
function showHomeBehind() {
  if (homeBehind.childElementCount) return;
  homeBehind.innerHTML = renderHomeView({ customImage: state.customHomeImage, weather: state.weather, page: state.homePage });
  homeBehind.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
}

// The app follows the finger and shrinks, like on an iPhone
function dragApp(dy) {
  if (!inApp()) return;
  const screen = screens.current;
  showHomeBehind();
  const scale = 1 - Math.min(1, -dy / 320) * 0.3;
  const x = (screen.offsetWidth * (1 - scale)) / 2;
  const y = (screen.offsetHeight * (1 - scale)) / 2 + dy * 0.45;
  screen.getAnimations().forEach((a) => a.cancel());
  screen.style.transformOrigin = 'top left';
  screen.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  screen.style.borderRadius = `${Math.min(44, -dy / 2)}px`;
}

function settleApp() {
  const screen = screens.current;
  const { transform, borderRadius } = screen.style;
  if (!transform) return;
  screen.style.transform = '';
  screen.style.borderRadius = '';
  screen
    .animate(
      [
        { transform, borderRadius },
        { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '0px' }
      ],
      { duration: 320, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    )
    .finished.then(() => {
      if (screen.style.transform) return; // grabbed again
      screen.style.transformOrigin = '';
      homeBehind.innerHTML = '';
    })
    .catch(() => {});
}

function goHome() {
  const { transform: from, borderRadius: radius } = screens.current.style;
  let origin = null;
  if (showsCard()) {
    motionTrigger.stop();
    clearPendingTimers();
    state.airdropVisible = false;
  } else {
    origin = state.notesOrigin;
    state.notesOrigin = null;
    document.activeElement?.blur?.();
    stopCorrection();
  }
  showHomeBehind();
  state.atHome = true;
  go('unlocked', origin ? 'close-to-icon' : 'swipe-home', { rect: origin, from, radius });
  setTimeout(() => {
    homeBehind.innerHTML = '';
  }, 450);
}

const homeBar = bindHomeBar($('homeBar'), {
  isAvailable: barAllowed,
  onMove: dragApp,
  onEnd: ({ dy, velocity, cancelled }) => {
    if (!inApp()) return;
    if (!cancelled && (dy < -90 || (velocity < -500 && dy < -30))) goHome();
    else settleApp();
  }
});

// ---------------------------------------------------------------- Call (#1)

function triggerCall() {
  unlockAudio();
  clearTimeout(state.backupTimer);
  clearTimeout(state.callDelayTimer);
  clearInterval(state.callTimerId);
  motionTrigger.stop();
  stopPhoneLineAmbience();
  Object.assign(state, {
    aodDimmed: false,
    airdropVisible: false,
    callStatus: 'incoming',
    callSeconds: 0,
    speakerOn: false,
    callMuted: false,
    callSpeaking: false
  });
  startRingtone();
  go('call', 'fade');
}

function answerCall() {
  if (state.screen !== 'call' || state.callStatus !== 'incoming') return;
  stopRingtone();
  state.callStatus = 'active';
  state.callStartedAt = performance.now();
  clearInterval(state.callTimerId);
  state.callTimerId = setInterval(() => {
    const elapsed = Math.max(0, Math.floor((performance.now() - state.callStartedAt) / 1000));
    if (elapsed === state.callSeconds) return;
    state.callSeconds = elapsed;
    const timer = $('callTimer');
    if (timer) timer.textContent = formatCallTimer(elapsed);
  }, 250);
  render('fade');
}

function endCall() {
  clearInterval(state.callTimerId);
  stopRingtone();
  stopPhoneLineAmbience();
  window.speechSynthesis?.cancel();
  state.callSpeaking = false;
  go('lock', 'fade');
}

function triggerShutterReveal() {
  if (state.screen !== 'call') return;
  playShutterClick();
  const flash = document.createElement('div');
  flash.className = 'shutter-flash';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 260);
  go('cardReveal');
  setTimeout(() => playCallEndTone(), 350);
}

function bindCall(root) {
  enterCall(root);
  ['callDecline', 'callQuickMsg', 'callQuickRemind', 'callHangup'].forEach((id) =>
    $(id)?.addEventListener('click', endCall)
  );
  $('callAccept')?.addEventListener('click', answerCall);
  bindSlideToAnswer(
    root.querySelector('#callSlider'),
    root.querySelector('#callKnob'),
    root.querySelector('#callSliderLabel'),
    answerCall
  );

  bindCallExtras(root, {
    onTone: playDialTone,
    onHangup: endCall
  });

  $('callMuteBtn')?.addEventListener('click', (e) => {
    state.callMuted = !state.callMuted;
    e.currentTarget.classList.toggle('active', state.callMuted);
  });

  $('callSpeaker')?.addEventListener('click', (e) => {
    state.speakerOn = !state.speakerOn;
    e.currentTarget.classList.toggle('active', state.speakerOn);
    if (!state.speakerOn || state.callSpeaking) return;
    state.callSpeaking = true;
    primeSpeech(); // iOS only lets speech start from the tap itself
    setTimeout(() => {
      if (state.screen !== 'call') return;
      speakCardLine(state.armedCard, settings.callLineTemplate, () => {
        state.callSpeaking = false;
        clearInterval(state.callTimerId);
        triggerShutterReveal();
      });
    }, 320);
  });
}

// ---------------------------------------------------------------- Notes (#2)

function scheduleNoteCorrection(delayMs) {
  clearTimeout(state.noteDelayTimer);
  state.noteDelayTimer = setTimeout(
    triggerNoteCorrection,
    delayMs ?? (Number(settings.noteDelaySec) || 3) * 1000
  );
}

function triggerNoteCorrection() {
  if (state.noteCorrecting || state.noteCorrected || state.openNoteId !== 'magic') return;
  const field = $('noteEditorField');
  if (!field) return;
  motionTrigger.stop();

  const text = readNote(field) || state.liveNoteText;
  const mention = findLastCardMention(text);
  const replacement = cardWithArticle(state.armedCard);
  const before = text.slice(0, mention ? mention.start : text.length);
  const toDelete = mention ? mention.text : '';
  const after = text.slice(mention ? mention.end : text.length);
  const editing = document.activeElement === field;

  state.noteCorrecting = true;

  if (settings.noteStyle === 'strike') {
    playKeyClick();
    const struck = mention ? `<strike>${escapeHTML(toDelete)}</strike> ` : ' ';
    const at = mention ? mention.start : text.length;
    field.innerHTML = noteHTML(text, {
      from: at,
      to: mention ? mention.end : at,
      html: `${struck}<span class="note-autocorrect">${escapeHTML(replacement)}</span>`
    });
    state.liveNoteText = readNote(field);
    state.noteCorrecting = false;
    state.noteCorrected = true;
    return;
  }

  // 'retype': backspace the wrong card one character at a time, then type the new one
  const later = (fn, ms) => state.noteTimers.push(setTimeout(fn, ms));
  let remaining = toDelete.length;
  let typed = 0;

  const type = () => {
    if (!field.isConnected || !state.noteCorrecting) return;
    typed += 1;
    field.innerHTML = noteHTML(`${before}${replacement.slice(0, typed)}${after}`);
    if (editing) placeCaret(field, before.length + typed);
    if (typed % 2 === 1) playKeyClick();
    if (typed < replacement.length) return later(type, 48 + Math.random() * 60);
    state.liveNoteText = `${before}${replacement}${after}`;
    state.noteCorrecting = false;
    state.noteCorrected = true;
  };

  const erase = () => {
    if (!field.isConnected || !state.noteCorrecting) return;
    if (remaining === 0) return later(type, 160);
    remaining -= 1;
    field.innerHTML = noteHTML(`${before}${toDelete.slice(0, remaining)}${after}`);
    if (editing) placeCaret(field, before.length + remaining);
    if (remaining % 2 === 0) playDeleteClick();
    later(erase, 42);
  };

  erase();
}

function openNote(id) {
  state.openNoteId = id;
  state.noteCorrecting = false;
  state.noteCorrected = false;
  go('noteEditor', 'push');
}

function bindNotesList(root) {
  bindNotesSearch(root, state.liveNoteText);
  bindFolderMenu(root);
  $('notesBack').addEventListener('click', () => {
    const origin = state.notesOrigin;
    state.notesOrigin = null;
    if (origin) go('unlocked', 'close-to-icon', { rect: origin });
    else go('lock', 'fade');
  });
  root.querySelectorAll('.note-row').forEach((row) => {
    const note = FILLER_NOTES.find((n) => n.id === row.dataset.note);
    if (note?.locked) return;
    row.addEventListener('click', () => openNote(row.dataset.note));
  });
  $('notesNew').addEventListener('click', () => {
    state.draftNote = '';
    openNote('new');
    $('noteEditorField')?.focus({ preventScroll: true });
  });
}

function setNoteText(value) {
  if (state.openNoteId === 'magic') state.liveNoteText = value;
  else if (state.openNoteId === 'new') state.draftNote = value;
}

function syncNoteButtons(text) {
  const has = Boolean(text.trim());
  $('noteShareBtn')?.classList.toggle('is-dim', !has);
  $('noteEditorNew')?.classList.toggle('is-dim', !has);
}

function stopCorrection() {
  clearPendingTimers();
  state.noteCorrecting = false;
  state.noteCorrected = false;
}

function bindNoteEditor() {
  const field = $('noteEditorField');
  const done = $('noteDoneBtn');

  field.addEventListener('focus', () => done.classList.remove('hidden'));
  field.addEventListener('blur', () => done.classList.add('hidden'));
  field.addEventListener('input', () => {
    tidyNote(field);
    const text = readNote(field);
    setNoteText(text);
    state.noteCorrected = false;
    syncNoteButtons(text);
  });
  done.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    field.blur();
  });

  $('noteEditorBack').addEventListener('click', () => {
    stopCorrection();
    go('notes', 'pop');
  });
  $('noteUndoBtn').addEventListener('click', () => {
    stopCorrection();
    if (state.openNoteId === 'magic') state.liveNoteText = settings.noteText;
    field.innerHTML = noteHTML(currentNoteText());
    syncNoteButtons(readNote(field));
  });
  $('noteEditorNew').addEventListener('click', () => {
    stopCorrection();
    state.openNoteId = 'new';
    state.draftNote = '';
    field.innerHTML = noteHTML('');
    syncNoteButtons('');
    field.focus({ preventScroll: true });
  });
  // Short tap on ••• is the silent backup trigger
  $('noteMenuBtn').addEventListener('click', () => {
    if (!isMultiTouch()) scheduleNoteCorrection();
  });
}

// Keep the editor toolbar above the keyboard
window.visualViewport?.addEventListener('resize', () => {
  const keyboard = Math.max(0, window.innerHeight - window.visualViewport.height);
  document.documentElement.style.setProperty('--keyboard', `${keyboard > 120 ? keyboard : 0}px`);
});

function bindScreen(root) {
  if (showsCard()) return bindCard();
  const binders = {
    lock: bindLock,
    passcode: bindPasscode,
    unlocked: bindHome,
    call: bindCall,
    notes: bindNotesList,
    noteEditor: bindNoteEditor
  };
  binders[state.screen]?.(root);
}

// ---------------------------------------------------------------- Settings menu

/** The ✓ button: put the phone in the starting position of the chosen routine. */
function startRoutine({ arm = true } = {}) {
  clearPendingTimers();
  clearInterval(state.callTimerId);
  Object.assign(state, {
    airdropVisible: false,
    atHome: false,
    enteredDigits: '',
    passcodeAttempts: 0,
    passcodeBusy: false,
    notesOrigin: null,
    noteCorrecting: false,
    noteCorrected: false,
    liveNoteText: settings.noteText
  });
  const trick = settings.activeTrick;
  if (trick === 'aces') {
    // One tap: iOS grants motion from it, then the card is ready to be laid on its screen
    motionTrigger.stop();
    MotionTriggerEngine.requestPermissionIfNeeded().then(() => go('cardReveal', 'fade'));
    return;
  }
  state.aodDimmed = (trick === 'airdrop' || trick === 'call') && Boolean(settings.aodStandby);
  // Called straight from the tap: iOS only grants motion access from a user gesture
  if (arm && trick !== 'passcode') motionTrigger.start();
  else {
    motionTrigger.stop();
    // The card will need it too: ask now, never on the card in front of the spectator
    if (trick !== 'passcode' || settings.unlockMode === 'card') MotionTriggerEngine.requestPermissionIfNeeded();
  }
  go(trick === 'notes' ? 'notes' : 'lock', 'fade');
}

const menu = createMenu($('menuLayer'), {
  settings,
  save: () => {
    saveSettings(settings);
    updateArmDot();
  },
  cardsChanged: () => {
    state.armedCard = getCardById(settings.armedCardId);
    preloadActiveAssets();
  },
  noteChanged: () => {
    state.liveNoteText = settings.noteText;
    settings.noteStampAt = Date.now();
    saveSettings(settings);
  },
  motionArmed: () => state.motionStatus === 'armed',
  toggleMotion: () => {
    unlockAudio();
    if (state.motionStatus === 'armed') motionTrigger.stop();
    else motionTrigger.start();
  },
  hasHomeImage: () => Boolean(state.customHomeImage),
  screenInfo: () => `${window.innerWidth}×${window.innerHeight} / ${window.screen.height} · ${safeAreaTop()}`,
  setHomeImage: (dataUrl) => {
    if (saveCustomHomeImage(dataUrl)) state.customHomeImage = dataUrl;
  },
  resetCode: () => {
    state.passcodeAttempts = 0;
    state.enteredDigits = '';
    settings.lastEnteredCode = '';
    saveSettings(settings);
  },
  onClose: () => render(),
  onConfirm: () => {
    unlockAudio();
    startRoutine();
  },
  onPreview: () => {
    unlockAudio();
    startRoutine({ arm: false });
    if (settings.activeTrick === 'airdrop') state.backupTimer = setTimeout(triggerAirDrop, 3000);
    else if (settings.activeTrick === 'call') state.callDelayTimer = setTimeout(triggerCall, 3000);
    else if (settings.activeTrick === 'notes') {
      openNote('magic');
      scheduleNoteCorrection(3000);
    }
  }
});

bindTwoFingerHold({
  canOpen: () => state.screen !== 'call' && !menu.isOpen(),
  onHold: () => {
    unlockAudio();
    clearPendingTimers();
    state.noteCorrecting = false;
    document.activeElement?.blur?.();
    menu.open();
  }
});

// iOS only applies :active styles when a touch listener exists
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------------------------------------------------------------- boot

function preloadActiveAssets() {
  const setup = cardSetup();
  [
    './wallpaper.jpg',
    './wallpaper-glass.jpg',
    './home-wall.jpg',
    './home-icons.webp',
    './home-p2.webp',
    './home-p3.webp',
    './home-lib.webp',
    './home-lib-wall.jpg',
    ...(state.customHomeImage ? [state.customHomeImage] : []),
    `./cards/${setup.card.id}.webp`,
    `./cards/${setup.decoy.id}.webp`,
    `./cards/back_${settings.cardBackColor || 'red'}.webp`
  ].forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

function updateWeather() {
  refreshNantesWeather((next) => {
    state.weather = next;
    const widget = $('homeWeather');
    if (widget) widget.innerHTML = weatherHTML(next); // no re-render, no replayed animation
  });
}

installSpringVariables();
fitStandaloneScreen();
window.addEventListener('resize', fitStandaloneScreen);
// iOS announces the turn before the page has its new size: look again once it has
window.addEventListener('orientationchange', () => setTimeout(fitStandaloneScreen, 350));
preloadActiveAssets();
loadSounds();
updateWeather();
tickClock();
window.addEventListener('resize', refreshClock);
document.fonts?.ready?.then(refreshClock);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
