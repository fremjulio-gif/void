import { frost } from '../core/frost.js';
import { ICON_CAMERA, ICON_TORCH } from '../core/icons.js';

export function formatFrDate(date = new Date()) {
  const raw = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function renderLockView({ statusBarHTML, aodDimmed }) {
  return `
    <div class="lock-screen ${aodDimmed ? 'is-aod' : ''}">
      ${statusBarHTML()}
      <div class="clock-block">
        <div class="lock-date" id="lockDate">${formatFrDate()}</div>
        <canvas class="lock-clock-canvas" id="liveClock"></canvas>
      </div>

      <div class="lock-bottom">
        <button class="glass-circle-btn" id="torchBtn" type="button" style="${frost(46, 704)}" aria-label="Torche">${ICON_TORCH}</button>
        <div class="lock-notif-count" id="lockNotif"><span class="lock-notif-dot"></span>1 notification</div>
        <button class="glass-circle-btn" id="cameraBtn" type="button" style="${frost(272, 704)}" aria-label="Appareil photo">${ICON_CAMERA}</button>
      </div>
    </div>
  `;
}
