import {
  ICON_CHECKLIST,
  ICON_CHEVRON_LEFT,
  ICON_COMPOSE,
  ICON_ELLIPSIS,
  ICON_LOCK,
  ICON_MARKUP,
  ICON_MIC,
  ICON_PAPERCLIP,
  ICON_SEARCH,
  ICON_SHARE,
  ICON_UNDO
} from '../core/icons.js';

const CARD_MENTION_RE =
  /(?:(?:le|la|l['’])\s*)?(?:as|asse|roi|dame|reine|valet|10|dix|[2-9]|deux|trois|quatre|cinq|six|sept|huit|neuf)\s+(?:de|d['’])\s*(?:cœur|coeur|chœur|choeur|carreau|carreaux|pique|trèfle|trefle|trèfles)/gi;

export function findLastCardMention(text) {
  CARD_MENTION_RE.lastIndex = 0;
  let match;
  let last = null;
  while ((match = CARD_MENTION_RE.exec(text)) !== null) {
    last = {
      start: match.index,
      end: match.index + match[0].length,
      text: match[0]
    };
  }
  return last;
}

export function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function splitNotePreview(text) {
  const clean = String(text || '').trim();
  if (!clean) return { title: 'Nouvelle note', snippet: "Pas d'autre texte" };
  const lines = clean.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2) {
    return { title: lines[0], snippet: lines.slice(1).join(' ') };
  }
  const single = lines[0];
  const colonIdx = single.indexOf(':');
  if (colonIdx > 0 && colonIdx < 32) {
    return {
      title: single.slice(0, colonIdx).trim(),
      snippet: single.slice(colonIdx + 1).trim() || "Pas d'autre texte"
    };
  }
  return { title: single, snippet: "Pas d'autre texte" };
}

export function renderNotesListView({ statusBarHTML, homeIndicatorHTML, liveNoteText }) {
  const preview = splitNotePreview(liveNoteText);
  return `
    <div class="notes-screen">
      ${statusBarHTML()}
      <div class="notes-topbar">
        <button class="notes-pill-btn" id="notesBack" type="button" aria-label="Retour">${ICON_CHEVRON_LEFT}</button>
        <button class="notes-pill-btn" id="notesMenu" type="button" aria-label="Options">${ICON_ELLIPSIS}</button>
      </div>
      <h1 class="notes-title">Notes</h1>
      <div class="notes-count">248 notes</div>
      <div class="notes-scroll">
        <div class="notes-section-label">7 jours précédents</div>
        <div class="notes-group">
          <div class="note-row" id="openMagicNote">
            <div class="note-row-title">${escapeHTML(preview.title)}</div>
            <div class="note-row-meta">aujourd'hui &nbsp; ${escapeHTML(preview.snippet)}</div>
          </div>
          <div class="note-row">
            <div class="note-row-title">francoise hardy - comment te di...</div>
            <div class="note-row-meta">vendredi &nbsp; x</div>
          </div>
          <div class="note-row">
            <div class="note-row-title note-row-locked">${ICON_LOCK}<span>Rêves</span></div>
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
            <div class="note-row-title">VIZTA</div>
            <div class="note-row-meta">24/11/2026 &nbsp; Skatos qui donne tout po...</div>
          </div>
        </div>

        <div class="notes-section-label">Novembre</div>
        <div class="notes-group">
          <div class="note-row">
            <div class="note-row-title">Hello Henri,</div>
            <div class="note-row-meta">09/11/2026 &nbsp; Merci pour ton message.</div>
          </div>
          <div class="note-row">
            <div class="note-row-title">Paradoxe de la tolérance (karl p...</div>
            <div class="note-row-meta">08/11/2026 &nbsp; "une société tolérante en...</div>
          </div>
        </div>
      </div>

      <div class="notes-bottom-bar">
        <div class="notes-search">
          <span class="notes-search-left">${ICON_SEARCH}<span>Recherche</span></span>
          <span class="notes-search-mic">${ICON_MIC}</span>
        </div>
        <button class="notes-pill-btn notes-compose-btn" id="notesNew" type="button" aria-label="Nouvelle note">${ICON_COMPOSE}</button>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}

/**
 * Exact iOS 26 Note Editor chrome matching IMG_1494.PNG:
 * - Top: circular Back (<), circular Undo, fused Liquid Glass pill (Share + •••)
 * - Bottom: fused 3-tool Liquid Glass pill (Checklist, Paperclip, Markup) + circular Compose
 */
export function renderNoteEditorView({ statusBarHTML, homeIndicatorHTML, liveNoteText, isEditing }) {
  const hasText = Boolean(String(liveNoteText || '').trim());
  return `
    <div class="notes-screen note-editor-screen">
      ${statusBarHTML()}
      <div class="notes-topbar notes-editor-topbar">
        <button class="notes-pill-btn notes-glass-circle" id="noteEditorBack" type="button" aria-label="Notes">${ICON_CHEVRON_LEFT}</button>
        <div class="notes-editor-right">
          <button class="notes-pill-btn notes-glass-circle" id="noteUndoBtn" type="button" aria-label="Annuler">${ICON_UNDO}</button>
          <div class="notes-glass-capsule">
            <button class="notes-capsule-btn ${hasText ? '' : 'is-dim'}" id="noteShareBtn" type="button" aria-label="Partager">${ICON_SHARE}</button>
            <button class="notes-capsule-btn" id="noteMenuBtn" type="button" aria-label="Plus">${ICON_ELLIPSIS}</button>
          </div>
          <button class="notes-done-btn ${isEditing ? '' : 'hidden'}" id="noteDoneBtn" type="button">OK</button>
        </div>
      </div>

      <div
        class="note-editor"
        id="noteEditorField"
        contenteditable="true"
        spellcheck="false"
        autocorrect="off"
        autocapitalize="sentences"
      >${escapeHTML(liveNoteText)}</div>

      <div class="notes-editor-bottom">
        <div class="notes-glass-capsule notes-tools-capsule">
          <button class="notes-capsule-btn" id="noteToolChecklist" type="button" aria-label="Liste">${ICON_CHECKLIST}</button>
          <button class="notes-capsule-btn" id="noteToolAttach" type="button" aria-label="Pièce jointe">${ICON_PAPERCLIP}</button>
          <button class="notes-capsule-btn" id="noteToolMarkup" type="button" aria-label="Annoter">${ICON_MARKUP}</button>
        </div>
        <button class="notes-pill-btn notes-glass-circle ${hasText ? '' : 'is-dim'}" id="noteEditorNew" type="button" aria-label="Nouvelle note">${ICON_COMPOSE}</button>
      </div>
      ${homeIndicatorHTML()}
    </div>
  `;
}
