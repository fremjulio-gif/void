import { renderCardBackHTML, renderCardFaceHTML } from '../core/cards.js';
import { ICON_AIRDROP, ICON_DOC_FILE, ICON_PERSON } from '../core/icons.js';
import { escapeHTML } from './notes.js';

function badge(sender) {
  if (!sender || /^inconnu$/i.test(sender.trim())) return ICON_PERSON;
  const initials = sender
    .trim()
    .split(/[\s\-’']+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return escapeHTML(initials);
}

export function airdropCardHTML(settings, card) {
  const sender = settings.senderName || 'Inconnu';
  const mode = settings.airdropThumbMode || 'blur';

  let subtitle = `${escapeHTML(sender)} souhaite partager une photo`;
  let thumbClass = 'is-blurred';
  let thumb = renderCardBackHTML(settings.cardBackColor);

  if (mode === 'doc') {
    // No-break spaces: a closing quote never ends up alone on its line
    subtitle = `${escapeHTML(sender)} souhaite partager «\u00a0IMG_4821.JPG\u00a0»`;
    thumbClass = 'is-doc';
    thumb = ICON_DOC_FILE;
  } else if (mode === 'card') {
    thumbClass = '';
    thumb = renderCardFaceHTML(card);
  }

  return `
    <div class="airdrop-top">
      <div class="airdrop-icon-wrap">
        ${ICON_AIRDROP}
        <span class="airdrop-badge">${badge(sender)}</span>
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
  `;
}
