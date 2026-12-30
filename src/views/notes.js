import {
  ICON_CHECK,
  ICON_CHECKLIST,
  ICON_CHEVRON_LEFT,
  ICON_COMPOSE,
  ICON_CALENDAR,
  ICON_CLOSE,
  ICON_ELLIPSIS,
  ICON_GALLERY,
  ICON_LOCK,
  ICON_MARKUP,
  ICON_MIC,
  ICON_PAPERCLIP,
  ICON_SEARCH,
  ICON_SORT,
  ICON_SHARE,
  ICON_UNDO
} from '../core/icons.js';
import { noteHTML } from '../core/notetext.js';

const CARD_MENTION_RE =
  /(?<![\p{L}\d])(?:(?:le|la|l['’])\s*)?(?:as|asse|roi|dame|reine|valet|10|dix|[2-9]|deux|trois|quatre|cinq|six|sept|huit|neuf)\s+(?:de|d['’])\s*(?:cœur|coeur|chœur|choeur|carreau|carreaux|pique|trèfle|trefle|trèfles)/giu;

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
  if (!clean) return { title: 'Nouvelle note', snippet: 'Pas d’autre texte' };
  const lines = clean.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2) {
    return { title: lines[0], snippet: lines.slice(1).join(' ') };
  }
  const single = lines[0];
  const colonIdx = single.indexOf(':');
  if (colonIdx > 0 && colonIdx < 32) {
    return {
      title: single.slice(0, colonIdx).trim(),
      snippet: single.slice(colonIdx + 1).trim() || 'Pas d’autre texte'
    };
  }
  return { title: single, snippet: 'Pas d’autre texte' };
}

// Ordinary notes around the magic one: each opens like a real note
export const FILLER_NOTES = [
  { id: 'fh', daysAgo: 2, title: 'francoise hardy - comment te dire adieu', snippet: 'x', body: 'francoise hardy - comment te dire adieu\nx' },
  { id: 'reves', daysAgo: 4, title: 'Rêves', snippet: 'Verrouillée', locked: true },
  { id: 'vide', daysAgo: 14, title: 'Nouvelle note', snippet: 'Pas d’autre texte', body: '' },
  { id: 'vizta', daysAgo: 26, title: 'VIZTA', snippet: 'Skatos qui donne tout pour le set', body: 'VIZTA\nSkatos qui donne tout pour le set' },
  { id: 'henri', daysAgo: 41, title: 'Hello Henri,', snippet: 'Merci pour ton message.', body: 'Hello Henri,\nMerci pour ton message.' },
  { id: 'popper', daysAgo: 42, title: 'Paradoxe de la tolérance (karl popper)', snippet: '“une société tolérante en...', body: 'Paradoxe de la tolérance (karl popper)\n“une société tolérante en...' },
  { id: 'courses', daysAgo: 60, title: 'Courses', snippet: 'café, pain, citrons', body: 'Courses\ncafé, pain, citrons' },
  { id: 'wifi', daysAgo: 69, title: 'Idées cadeaux', snippet: 'vinyle, carnet', body: 'Idées cadeaux\nvinyle, carnet' }
];

/** Section and date as Notes writes them, so the list never looks frozen in the past. */
function stamp(daysAgo, now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  const say = (options) => day.toLocaleDateString('fr-FR', options);
  if (daysAgo <= 7) return { section: '7 jours précédents', date: say({ weekday: 'long' }) };
  const date = say({ day: '2-digit', month: '2-digit', year: 'numeric' });
  if (daysAgo <= 30) return { section: '30 jours précédents', date };
  if (day.getFullYear() !== now.getFullYear()) return { section: String(day.getFullYear()), date };
  const month = say({ month: 'long' });
  return { section: month.charAt(0).toUpperCase() + month.slice(1), date };
}

function noteRow({ id, title, date, snippet, locked }) {
  return `
    <div class="note-row" data-note="${id}">
      ${locked ? `<span class="note-row-lock">${ICON_LOCK}</span>` : ''}
      <div class="note-row-title">${escapeHTML(title)}</div>
      <div class="note-row-meta">${escapeHTML(date)} &nbsp;${escapeHTML(snippet)}</div>
    </div>
  `;
}

// "Actions de dossier", with the entries named in Apple's guide
function folderMenu() {
  const item = (icon, label) => `<button type="button">${icon}<span>${label}</span></button>`;
  return `
    <div class="notes-menu" id="notesFolderMenu" hidden>
      ${item(ICON_GALLERY, 'Afficher sous forme de galerie')}
      ${item(ICON_SORT, 'Trier par')}
      ${item(ICON_CALENDAR, 'Grouper par date')}
      ${item(ICON_PAPERCLIP, 'Afficher les pièces jointes')}
    </div>
  `;
}

const plain = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

/** Live filtering, as typing in the search field does. */
export function bindNotesSearch(root, liveNoteText) {
  const screen = root.querySelector('.notes-screen');
  const input = root.querySelector('#notesQuery');
  const none = root.querySelector('#notesNone');
  if (!screen || !input) return;

  const rows = [...root.querySelectorAll('.note-row')].map((row) => {
    const note = FILLER_NOTES.find((n) => n.id === row.dataset.note);
    const body = row.dataset.note === 'magic' ? liveNoteText : note?.body;
    return { row, text: plain(`${row.querySelector('.note-row-title').textContent} ${note?.snippet || ''} ${body || ''}`) };
  });

  const filter = () => {
    const query = plain(input.value.trim());
    screen.classList.toggle('has-query', query !== '');
    rows.forEach(({ row, text }) => (row.hidden = query !== '' && !text.includes(query)));
    let found = false;
    root.querySelectorAll('.notes-group').forEach((group) => {
      const any = Boolean(group.querySelector('.note-row:not([hidden])'));
      group.hidden = !any;
      group.previousElementSibling.hidden = !any;
      found ||= any;
    });
    none.hidden = found;
  };

  const open = () => screen.classList.add('is-searching');
  // The whole field answers, the microphone included (the page never listens)
  root.querySelector('#notesSearch').addEventListener('click', () => {
    open();
    input.focus({ preventScroll: true });
  });
  input.addEventListener('focus', open);
  input.addEventListener('input', filter);
  root.querySelector('#notesSearchClose').addEventListener('click', () => {
    input.value = '';
    filter();
    input.blur();
    screen.classList.remove('is-searching');
  });
}

export function bindFolderMenu(root) {
  const screen = root.querySelector('.notes-screen');
  const menu = root.querySelector('#notesFolderMenu');
  const button = root.querySelector('#notesMenu');
  if (!screen || !menu || !button) return;
  button.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    if (menu.hidden) return;
    menu.animate(
      [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  });
  screen.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#notesFolderMenu, #notesMenu')) menu.hidden = true;
  });
  menu.addEventListener('click', (e) => {
    if (e.target.closest('button')) menu.hidden = true;
  });
}

export function renderNotesListView({ statusBarHTML, liveNoteText, noteTime }) {
  const preview = splitNotePreview(liveNoteText);
  const sections = [
    ['Aujourd’hui', [{ id: 'magic', title: preview.title, date: noteTime, snippet: preview.snippet }]]
  ];
  FILLER_NOTES.forEach((note) => {
    const { section: label, date } = stamp(note.daysAgo);
    let section = sections.find(([name]) => name === label);
    if (!section) sections.push((section = [label, []]));
    section[1].push({ ...note, date });
  });

  return `
    <div class="notes-screen">
      ${statusBarHTML()}
      <div class="notes-topbar">
        <button class="notes-pill-btn" id="notesBack" type="button" aria-label="Retour">${ICON_CHEVRON_LEFT}</button>
        <button class="notes-pill-btn" id="notesMenu" type="button" aria-label="Options">${ICON_ELLIPSIS}</button>
      </div>
      <div class="notes-scroll">
        <h1 class="notes-title">Notes</h1>
        <div class="notes-count">248 notes</div>
        <div class="notes-none" id="notesNone" hidden>Aucun résultat</div>
        ${sections
          .map(
            ([name, rows]) => `
              <div class="notes-section-label">${name}</div>
              <div class="notes-group">${rows.map(noteRow).join('')}</div>`
          )
          .join('')}
      </div>

      <div class="notes-bottom-bar">
        <div class="notes-search" id="notesSearch">
          <span class="notes-search-left">${ICON_SEARCH}<input id="notesQuery" type="text" inputmode="search" enterkeyhint="search" placeholder="Recherche" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Recherche"></span>
          <span class="notes-search-mic">${ICON_MIC}</span>
        </div>
        <button class="notes-pill-btn notes-compose-btn" id="notesNew" type="button" aria-label="Nouvelle note">${ICON_COMPOSE}</button>
        <button class="notes-pill-btn notes-compose-btn notes-search-close" id="notesSearchClose" type="button" aria-label="Fermer la recherche">${ICON_CLOSE}</button>
      </div>
      ${folderMenu()}
    </div>
  `;
}

/**
 * Exact iOS 26 Note Editor chrome matching IMG_1494.PNG:
 * - Top: circular Back (<), circular Undo, fused Liquid Glass pill (Share + •••)
 * - Bottom: fused 3-tool Liquid Glass pill (Checklist, Paperclip, Markup) + circular Compose
 */
export function renderNoteEditorView({ statusBarHTML, text }) {
  const hasText = Boolean(String(text || '').trim());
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
          <button class="notes-done-btn hidden" id="noteDoneBtn" type="button" aria-label="Terminé">${ICON_CHECK}</button>
        </div>
      </div>

      <div
        class="note-editor"
        id="noteEditorField"
        contenteditable="true"
        spellcheck="false"
        autocorrect="off"
        autocapitalize="sentences"
      >${noteHTML(text)}</div>

      <div class="notes-editor-bottom">
        <div class="notes-glass-capsule notes-tools-capsule">
          <button class="notes-capsule-btn" id="noteToolChecklist" type="button" aria-label="Liste">${ICON_CHECKLIST}</button>
          <button class="notes-capsule-btn" id="noteToolAttach" type="button" aria-label="Pièce jointe">${ICON_PAPERCLIP}</button>
          <button class="notes-capsule-btn" id="noteToolMarkup" type="button" aria-label="Annoter">${ICON_MARKUP}</button>
        </div>
        <button class="notes-pill-btn notes-glass-circle ${hasText ? '' : 'is-dim'}" id="noteEditorNew" type="button" aria-label="Nouvelle note">${ICON_COMPOSE}</button>
      </div>
    </div>
  `;
}
