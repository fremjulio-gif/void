import {
  ICON_ALARM,
  ICON_HOLD,
  ICON_KEYPAD,
  ICON_MESSAGE,
  ICON_MIC_MUTE,
  ICON_MORE,
  ICON_PERSON_ADD,
  ICON_PHONE_DOWN,
  ICON_PHONE_UP,
  ICON_SEARCH,
  ICON_SPEAKER,
  ICON_VIDEO_UNKNOWN
} from '../core/icons.js';
import { projectMomentum, runSpring } from '../core/motion.js';
import { escapeHTML } from './notes.js';
import { fingerX } from '../core/upright.js';

export function formatCallTimer(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function incomingControls(answerStyle) {
  // A locked iPhone answers with a slider; the two round buttons are the unlocked layout
  const answer =
    answerStyle === 'buttons'
      ? `<div class="call-main-row">
           <div class="call-action">
             <button class="call-round decline" id="callDecline" type="button" aria-label="Refuser">${ICON_PHONE_DOWN}</button>
             <span>Refuser</span>
           </div>
           <div class="call-action">
             <button class="call-round accept" id="callAccept" type="button" aria-label="Accepter">${ICON_PHONE_UP}</button>
             <span>Accepter</span>
           </div>
         </div>`
      : `<div class="call-slider" id="callSlider">
           <span class="call-slider-label" id="callSliderLabel">glisser pour répondre</span>
           <button class="call-slider-knob" id="callKnob" type="button" aria-label="Répondre">${ICON_PHONE_UP}</button>
         </div>`;

  return `
    <div class="call-incoming-bottom">
      <div class="call-quick-row">
        <button class="call-quick-btn" id="callQuickRemind" type="button">
          <span class="call-quick-icon">${ICON_ALARM}</span><span>Rappel</span>
        </button>
        <button class="call-quick-btn" id="callQuickMsg" type="button">
          <span class="call-quick-icon">${ICON_MESSAGE}</span><span>Message</span>
        </button>
      </div>
      ${answer}
    </div>
  `;
}

function gridItem(label, icon, { id = '', extra = '', off = false } = {}) {
  return `
    <div class="call-grid-item ${off ? 'is-off' : ''}">
      <button class="call-grid-btn ${extra}" ${id ? `id="${id}"` : ''} type="button" aria-label="${label}" ${off ? 'disabled' : ''}>${icon}</button>
      <span>${label}</span>
    </div>
  `;
}

const DIAL = [
  ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
  ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
  ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
  ['*', ''], ['0', '+'], ['#', '']
];

function dialPad() {
  return `
    <div class="call-dial" id="callDial" hidden>
      <div class="call-dial-grid">
        ${DIAL.map(
          ([n, sub]) => `<button class="call-grid-btn call-dial-key" type="button" data-tone="${n}">
              <span class="key-num">${n}</span><span class="key-sub">${sub}</span>
            </button>`
        ).join('')}
      </div>
      <div class="call-dial-foot">
        <button class="call-grid-btn hangup" id="callDialHangup" type="button" aria-label="Raccrocher">${ICON_PHONE_DOWN}</button>
        <button class="call-dial-hide" id="callDialHide" type="button">Masquer</button>
      </div>
    </div>
  `;
}

// Ordinary names, sorted by family name as the Contacts app does
const CONTACTS = [
  ['Camille', 'Bernard'], ['Chloé', 'Dubois'], ['Léa', 'Fontaine'], ['Thomas', 'Garnier'],
  ['Hugo', 'Girard'], ['Sophie', 'Laurent'], ['Antoine', 'Leroy'], ['', 'Maman'], ['Alice', 'Martin'],
  ['Lucas', 'Moreau'], ['', 'Papa'], ['Julie', 'Petit'], ['Mathieu', 'Roux']
];

// The "Plus" button of iOS: the entries named in Apple's guide
function moreMenu() {
  return `
    <div class="call-more" id="callMore" hidden>
      <button type="button" id="callAdd">${ICON_PERSON_ADD}<span>Ajouter des personnes</span></button>
      <button type="button" id="callHold">${ICON_HOLD}<span>Assistance de mise en attente</span></button>
    </div>
  `;
}

function contactsSheet() {
  let letter = '';
  const rows = CONTACTS.map(([first, last]) => {
    const head = last[0] !== letter ? `<h3>${(letter = last[0])}</h3>` : '';
    return `${head}<button type="button" class="contacts-row">${first} <b>${last}</b></button>`;
  }).join('');
  return `
    <div class="call-contacts" id="callContacts">
      <div class="contacts-bar"><strong>Contacts</strong><button type="button" id="contactsCancel">Annuler</button></div>
      <div class="contacts-search">${ICON_SEARCH}<span>Rechercher</span></div>
      <div class="contacts-list">${rows}</div>
    </div>
  `;
}

/** Keypad and contacts: everything a curious finger can open during the call. */
export function bindCallExtras(root, { onTone, onHangup }) {
  const screen = root.querySelector('.call-screen');
  const grid = root.querySelector('.call-grid');
  const dial = root.querySelector('#callDial');
  const name = root.querySelector('.call-name');
  if (!screen || !grid || !dial) return;
  const caller = name.textContent;
  let typed = '';

  const swap = (show, hide) => {
    hide.hidden = true;
    show.hidden = false;
    show.animate(
      [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  };

  root.querySelector('#callKeypad')?.addEventListener('click', () => swap(dial, grid));
  root.querySelector('#callDialHide')?.addEventListener('click', () => {
    name.textContent = caller;
    typed = '';
    swap(grid, dial);
  });
  root.querySelector('#callDialHangup')?.addEventListener('click', onHangup);

  const more = root.querySelector('#callMore');
  const closeMore = () => {
    if (!more || more.hidden) return;
    more.hidden = true;
  };
  root.querySelector('#callMoreBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    more.hidden = !more.hidden;
    if (more.hidden) return;
    more.animate(
      [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  });
  screen.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#callMore, #callMoreBtn')) closeMore();
  });
  root.querySelector('#callHold')?.addEventListener('click', closeMore);
  dial.querySelectorAll('[data-tone]').forEach((key) =>
    key.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      typed = (typed + key.dataset.tone).slice(-14);
      name.textContent = typed;
      onTone(key.dataset.tone);
    })
  );

  root.querySelector('#callAdd')?.addEventListener('click', () => {
    closeMore();
    screen.insertAdjacentHTML('beforeend', contactsSheet());
    const sheet = screen.lastElementChild;
    sheet.animate([{ transform: 'translate3d(0, 100%, 0)' }, { transform: 'translate3d(0, 0, 0)' }], {
      duration: 420,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)'
    });
    const dismiss = () => {
      sheet.style.pointerEvents = 'none';
      sheet
        .animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(0, 100%, 0)' }], {
          duration: 300,
          easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
          fill: 'forwards'
        })
        .finished.then(() => sheet.remove())
        .catch(() => sheet.remove());
    };
    sheet.querySelectorAll('button').forEach((button) => button.addEventListener('click', dismiss));
  });
}

export function renderCallView({ statusBarHTML, settings, state }) {
  const caller = escapeHTML(settings.callerName || 'Numéro masqué');
  const incoming = state.callStatus === 'incoming';

  return `
    <div class="call-screen ${incoming ? '' : 'is-active'}">
      ${statusBarHTML()}
      <div class="call-header">
        ${
          incoming
            ? '<div class="call-label">appel mobile…</div>'
            : `<div class="call-timer" id="callTimer">${formatCallTimer(state.callSeconds)}</div>`
        }
        <div class="call-name">${caller}</div>
      </div>
      ${
        incoming
          ? incomingControls(settings.callAnswerStyle)
          : `<div class="call-active-bottom">
              <div class="call-grid">
                ${gridItem('Haut-parleur', ICON_SPEAKER, { id: 'callSpeaker', extra: state.speakerOn ? 'active' : '' })}
                ${gridItem('FaceTime', ICON_VIDEO_UNKNOWN, { off: true })}
                ${gridItem('Couper le son', ICON_MIC_MUTE, { id: 'callMuteBtn', extra: state.callMuted ? 'active' : '' })}
                ${gridItem('Plus', ICON_MORE, { id: 'callMoreBtn' })}
                ${gridItem('Raccrocher', ICON_PHONE_DOWN, { id: 'callHangup', extra: 'hangup' })}
                ${gridItem('Clavier', ICON_KEYPAD, { id: 'callKeypad' })}
              </div>
              ${moreMenu()}
              ${dialPad()}
            </div>`
      }
    </div>
  `;
}

/** 1:1 "slide to answer" with velocity hand-off and spring return. */
export function bindSlideToAnswer(slider, knob, label, onAnswer) {
  if (!slider || !knob) return;
  let dragging = false;
  let startX = 0;
  let x = 0;
  let cancelSpring = null;
  const samples = [];
  const travel = () => slider.clientWidth - knob.offsetWidth - 12;
  const set = (value) => {
    x = Math.max(0, Math.min(travel(), value));
    knob.style.transform = `translate3d(${x}px, 0, 0)`;
    if (label) label.style.opacity = String(Math.max(0, 1 - x / (travel() * 0.45)));
  };

  knob.addEventListener('pointerdown', (e) => {
    cancelSpring?.();
    dragging = true;
    startX = fingerX(e) - x;
    samples.length = 0;
    knob.setPointerCapture(e.pointerId);
  });
  knob.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    set(fingerX(e) - startX);
    samples.push({ x: fingerX(e), t: performance.now() });
    while (samples.length > 5) samples.shift();
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = first && last ? (last.t - first.t) / 1000 : 0;
    const velocity = dt > 0.005 ? (last.x - first.x) / dt : 0;
    const answered = x + projectMomentum(velocity, 0.99) > travel() * 0.8;
    cancelSpring = runSpring({
      from: x,
      to: answered ? travel() : 0,
      velocity,
      damping: answered ? 1 : 0.86,
      response: answered ? 0.22 : 0.34,
      onUpdate: set,
      onComplete: () => answered && onAnswer()
    });
  };
  knob.addEventListener('pointerup', end);
  knob.addEventListener('pointercancel', end);
}
