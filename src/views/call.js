import {
  ICON_ALARM,
  ICON_KEYPAD,
  ICON_MESSAGE,
  ICON_MIC_MUTE,
  ICON_PHONE_DOWN,
  ICON_PHONE_UP,
  ICON_PLUS,
  ICON_SPEAKER,
  ICON_VIDEO
} from '../core/icons.js';
import { projectMomentum, runSpring } from '../core/motion.js';
import { escapeHTML } from './notes.js';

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

function gridItem(label, icon, { id = '', extra = '' } = {}) {
  return `
    <div class="call-grid-item">
      <button class="call-grid-btn ${extra}" ${id ? `id="${id}"` : ''} type="button" aria-label="${label}">${icon}</button>
      <span>${label}</span>
    </div>
  `;
}

export function renderCallView({ statusBarHTML, homeIndicatorHTML, settings, state }) {
  const caller = escapeHTML(settings.callerName || 'Numéro masqué');
  const incoming = state.callStatus === 'incoming';

  return `
    <div class="call-screen">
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
                ${gridItem('Audio', ICON_SPEAKER, { id: 'callSpeaker', extra: state.speakerOn ? 'active' : '' })}
                ${gridItem('FaceTime', ICON_VIDEO)}
                ${gridItem('Muet', ICON_MIC_MUTE, { id: 'callMuteBtn', extra: state.callMuted ? 'active' : '' })}
                ${gridItem('Ajouter', ICON_PLUS)}
                ${gridItem('Raccrocher', ICON_PHONE_DOWN, { id: 'callHangup', extra: 'hangup' })}
                ${gridItem('Clavier', ICON_KEYPAD)}
              </div>
            </div>`
      }
      ${homeIndicatorHTML()}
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
    startX = e.clientX - x;
    samples.length = 0;
    knob.setPointerCapture(e.pointerId);
  });
  knob.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    set(e.clientX - startX);
    samples.push({ x: e.clientX, t: performance.now() });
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
