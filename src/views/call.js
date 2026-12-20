import {
  ICON_ALARM,
  ICON_CONTACTS,
  ICON_KEYPAD,
  ICON_MESSAGE,
  ICON_MIC_MUTE,
  ICON_PHONE_DOWN,
  ICON_PHONE_UP,
  ICON_PLUS,
  ICON_SPEAKER,
  ICON_VIDEO
} from '../core/icons.js';

export function formatCallTimer(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function renderCallView({ statusBarHTML, homeIndicatorHTML, settings, state }) {
  const caller = settings.callerName || 'Numéro masqué';

  if (state.callStatus === 'incoming') {
    return `
      <div class="call-screen">
        ${statusBarHTML()}
        <div class="call-header">
          <div class="call-label">appel mobile…</div>
          <div class="call-name">${caller}</div>
        </div>

        <div class="call-incoming-bottom">
          <div class="call-quick-row">
            <button class="call-quick-btn" id="callQuickMsg" type="button">
              <span class="call-quick-icon">${ICON_MESSAGE}</span>
              <span>Message</span>
            </button>
            <button class="call-quick-btn" id="callQuickRemind" type="button">
              <span class="call-quick-icon">${ICON_ALARM}</span>
              <span>Rappel</span>
            </button>
          </div>
          <div class="call-main-row">
            <div class="call-action">
              <button class="call-round decline" id="callDecline" type="button" aria-label="Refuser">${ICON_PHONE_DOWN}</button>
              <span>Refuser</span>
            </div>
            <div class="call-action">
              <button class="call-round accept" id="callAccept" type="button" aria-label="Accepter">${ICON_PHONE_UP}</button>
              <span>Accepter</span>
            </div>
          </div>
        </div>
        ${homeIndicatorHTML()}
      </div>
    `;
  }

  return `
    <div class="call-screen is-active">
      ${statusBarHTML()}
      <div class="call-header">
        <div class="call-timer" id="callTimer">${formatCallTimer(state.callSeconds)}</div>
        <div class="call-name">${caller}</div>
      </div>

      <div class="call-active-bottom">
        <div class="call-grid">
          <div class="call-grid-item">
            <button class="call-grid-btn ${state.callMuted ? 'active' : ''}" id="callMuteBtn" type="button" aria-label="Muet">${ICON_MIC_MUTE}</button>
            <span>Muet</span>
          </div>
          <div class="call-grid-item">
            <button class="call-grid-btn" type="button" aria-label="Clavier">${ICON_KEYPAD}</button>
            <span>Clavier</span>
          </div>
          <div class="call-grid-item">
            <button class="call-grid-btn ${state.speakerOn ? 'active' : ''}" id="callSpeaker" type="button" aria-label="Audio">${ICON_SPEAKER}</button>
            <span>Audio</span>
          </div>
          <div class="call-grid-item">
            <button class="call-grid-btn" type="button" aria-label="Ajouter">${ICON_PLUS}</button>
            <span>Ajouter</span>
          </div>
          <div class="call-grid-item">
            <button class="call-grid-btn" type="button" aria-label="FaceTime">${ICON_VIDEO}</button>
            <span>FaceTime</span>
          </div>
          <div class="call-grid-item">
            <button class="call-grid-btn" type="button" aria-label="Contacts">${ICON_CONTACTS}</button>
            <span>Contacts</span>
          </div>
        </div>

        <div class="call-hangup-row">
          <button class="call-round decline" id="callHangup" type="button" aria-label="Raccrocher">${ICON_PHONE_DOWN}</button>
        </div>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}
