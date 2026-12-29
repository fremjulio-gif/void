/**
 * Settings menu, opened with a two-finger hold: an ordinary-looking iOS list in plain
 * words. Tapping a line starts it at once; its ⓘ holds that line's own settings.
 */
import './../styles/menu.css';
import { RANKS, SUITS, cardWithArticle, getCardById } from '../core/cards.js';
import { importSoundFile, previewSound, stopPreview } from '../core/audio.js';
import { removeSound, soundName } from '../core/sounds.js';
import { ICON_CHEVRON_LEFT } from '../core/icons.js';
import { escapeHTML, findLastCardMention } from './notes.js';

// [settings.activeTrick, name, what shows up on screen, has its own settings]
const MODES = [
  ['aces', 'As', 'Pique, puis trèfle en secouant', false],
  ['passcode', 'Code', 'Écran verrouillé et code', true],
  ['airdrop', 'AirDrop', 'Réception d’une image', true],
  ['call', 'Appel', 'Appel entrant', true],
  ['notes', 'Notes', 'Liste de notes', true]
];

const PAGES = {
  main: { title: 'Réglages' },
  passcode: { title: 'Code', parent: 'main' },
  airdrop: { title: 'AirDrop', parent: 'main' },
  call: { title: 'Appel', parent: 'main' },
  notes: { title: 'Notes', parent: 'main' },
  image: { title: 'Image', parent: 'main' },
  advanced: { title: 'Autres réglages', parent: 'main' },
  decoy: { title: 'Montrée d’abord', parent: 'image' },
  voice: { title: 'Phrase dite', parent: 'call' },
  model: { title: 'Texte de la note', parent: 'notes' }
};

const DELAYS = [1, 3, 5, 7, 10, 15, 25];

const segmented = (key, options, current) => `
  <div class="ms-seg">
    ${options
      .map(
        ([value, label]) =>
          `<button type="button" class="${String(current) === String(value) ? 'on' : ''}" data-set="${key}" data-value="${value}">${label}</button>`
      )
      .join('')}
  </div>`;

const toggle = (key, on) =>
  `<button type="button" class="ms-switch ${on ? 'on' : ''}" data-toggle="${key}" role="switch" aria-checked="${on}" aria-label="${key}"><i></i></button>`;

const select = (key, options, current) => `
  <select class="ms-select" data-field="${key}">
    ${options.map((o) => `<option value="${o}" ${Number(current) === o ? 'selected' : ''}>${o} s</option>`).join('')}
  </select>`;

const textInput = (key, value) => `<input class="ms-input" data-text="${key}" value="${escapeHTML(value)}" />`;

const range = (label, key, [min, max, step], value, out = '') => `
  <div class="ms-block">
    <div class="ms-block-head"><span>${label}</span>${out}</div>
    <input class="ms-range" type="range" min="${min}" max="${max}" step="${step}" data-range="${key}" value="${value}" />
  </div>`;

const row = (label, control) => `<div class="ms-row"><span>${label}</span>${control}</div>`;
const link = (label, page, value = '') =>
  `<button type="button" class="ms-row ms-link" data-page="${page}"><span>${label}</span><span class="ms-value">${value}<i class="ms-chevron"></i></span></button>`;
const action = (label, act, attrs = '') =>
  `<button type="button" class="ms-row ms-action" data-act="${act}" ${attrs}>${label}</button>`;

const group = (title, rows, footer = '') => `
  ${title ? `<h2 class="ms-head">${title}</h2>` : ''}
  <div class="ms-group">${rows.join('')}</div>
  ${footer ? `<p class="ms-foot">${footer}</p>` : ''}
`;

const startButton = (mode) => `<button type="button" class="ms-primary" data-run="${mode}">Lancer</button>`;
const tryWithoutSensor = (mode) => group('', [action('Essayer sans toucher la table', 'preview', `data-mode="${mode}"`)]);

// U+FE0E keeps the suit as plain text instead of an emoji on iOS
const shortName = (card) => `${card.rankLabel}${card.symbol}\uFE0E`;

export function createMenu(layer, api) {
  const { settings } = api;
  let root = null;
  let page = 'main';

  const save = () => api.save();

  function cardPage(key) {
    const card = getCardById(settings[key]);
    const choice = (kind, value, label, on, extra = '') =>
      `<button type="button" class="${on ? 'on' : ''} ${extra}" data-${kind}="${value}" data-target="${key}">${label}</button>`;
    const ranks = RANKS.map((r) => choice('rank', r.code, r.label, r.code === card.rankCode)).join('');
    const suits = SUITS.map((s) =>
      choice('suit', s.code, `${s.symbol}\uFE0E`, s.code === card.suitCode, s.code === 'H' || s.code === 'D' ? 'red' : '')
    ).join('');

    return `
      <div class="ms-picked">
        <img src="./cards/${card.id}.webp" alt="" />
        <span>${card.label}</span>
      </div>
      ${group('Valeur', [`<div class="ms-grid">${ranks}</div>`])}
      ${group('Couleur', [`<div class="ms-grid ms-suits">${suits}</div>`])}
    `;
  }

  function mainPage() {
    const lines = MODES.map(
      ([mode, name, hint, hasSettings]) => `
        <div class="ms-mode">
          <button type="button" class="ms-go" data-run="${mode}"><strong>${name}</strong><small>${hint}</small></button>
          ${hasSettings ? `<button type="button" class="ms-info" data-page="${mode}" aria-label="Régler ${name}"><i>i</i></button>` : ''}
        </div>`
    );

    return `
      ${group('Lancer', lines, 'Touche une ligne pour lancer, ⓘ pour la régler.')}
      ${group('', [link('Image', 'image', shortName(getCardById(settings.armedCardId)))], 'Pour Code, AirDrop, Appel et Notes.')}
      ${group('', [link('Autres réglages', 'advanced')])}
    `;
  }

  const torchHint = 'Un appui long sur la torche lance après ce délai, sans toucher la table.';

  let soundError = '';

  // A sound of the magician's own, kept on the phone
  const soundGroup = (key, label) => {
    const name = soundName(key);
    const shown = name.replace(/\.[^.]+$/, '');
    return group(
      '',
      [
        `<label class="ms-row ms-link"><span>${label}</span><span class="ms-value">${name ? escapeHTML(shown) : 'Imité'}<i class="ms-chevron"></i></span><input type="file" accept="audio/*,.m4a,.m4r,.mp3,.wav,.caf" data-file="sound" data-key="${key}" hidden /></label>`,
        ...(name ? [action('Écouter', 'play-sound', `data-key="${key}"`), action('Retirer ce son', 'clear-sound', `data-key="${key}"`)] : [])
      ],
      soundError || 'Importe le son depuis l’app Fichiers. Il reste sur ce téléphone.'
    );
  };

  // The note is corrected to the chosen card: if it names that card already, nothing would change
  function sameCardInNote() {
    const mention = findLastCardMention(settings.noteText);
    const chosen = cardWithArticle(getCardById(settings.armedCardId)).toLowerCase();
    return Boolean(mention) && chosen.endsWith(mention.text.toLowerCase().replace(/^(le|la|l['’])\s*/, ''));
  }

  const pages = {
    main: mainPage,
    image: () => {
      const card = getCardById(settings.armedCardId);
      const decoy = getCardById(settings.decoyCardId === card.id ? (card.id === '3C' ? '7S' : '3C') : settings.decoyCardId);
      return (
        cardPage('armedCardId') +
        group(
          'Secousse',
          [
            row('Montrer d’abord une autre carte', toggle('cardShakeChange', settings.cardShakeChange)),
            ...(settings.cardShakeChange ? [link('Cette autre carte', 'decoy', shortName(decoy))] : [])
          ],
          settings.cardShakeChange
            ? `On voit d’abord ${cardWithArticle(decoy)}, puis ${cardWithArticle(card)} quand tu secoues le téléphone.`
            : `On voit directement ${cardWithArticle(card)}.`
        )
      );
    },
    decoy: () => cardPage('decoyCardId'),

    passcode: () =>
      group(
        '',
        [
          row('Après le code', segmented('unlockMode', [['homescreen', 'Accueil'], ['card', 'Image']], settings.unlockMode)),
          row('Chiffres', segmented('passcodeLength', [[4, '4'], [6, '6']], settings.passcodeLength)),
          row('Code accepté au', segmented('unlockOnAttempt', [[1, '1er'], [2, '2e'], [3, '3e']], settings.unlockOnAttempt)),
          `<label class="ms-row ms-link"><span>Fond d’accueil</span><span class="ms-value">${api.hasHomeImage() ? 'Photo' : 'Par défaut'}<i class="ms-chevron"></i></span><input type="file" accept="image/*" data-file="home" hidden /></label>`,
          ...(api.hasHomeImage() ? [action('Rétablir le fond d’origine', 'clear-home')] : []),
          action('Effacer le dernier code', 'reset-code')
        ],
        settings.lastEnteredCode ? `Dernier code : ${escapeHTML(settings.lastEnteredCode)}` : ''
      ) + startButton('passcode'),

    airdrop: () =>
      group(
        '',
        [
          row('Expéditeur', textInput('senderName', settings.senderName)),
          row('Image reçue', segmented('airdropThumbMode', [['blur', 'Floue'], ['doc', 'Fichier'], ['card', 'Nette']], settings.airdropThumbMode)),
          row('Écran en veille', toggle('aodStandby', settings.aodStandby)),
          row('Délai avec la torche', select('backupDelaySec', DELAYS, settings.backupDelaySec))
        ],
        torchHint
      ) + soundGroup('airdrop', 'Son de réception') + tryWithoutSensor('airdrop') + startButton('airdrop'),

    call: () =>
      group(
        '',
        [
          row('Nom affiché', textInput('callerName', settings.callerName)),
          row('Pour répondre', segmented('callAnswerStyle', [['slide', 'Glisser'], ['buttons', 'Toucher']], settings.callAnswerStyle)),
          row('Écran en veille', toggle('aodStandby', settings.aodStandby)),
          row('Délai avec la torche', select('callDelaySec', DELAYS, settings.callDelaySec)),
          link('Phrase dite au téléphone', 'voice')
        ],
        torchHint
      ) + soundGroup('ring', 'Sonnerie') + tryWithoutSensor('call') + startButton('call'),

    notes: () =>
      group(
        '',
        [
          row('La note est', segmented('noteStyle', [['retype', 'Réécrite'], ['strike', 'Barrée']], settings.noteStyle)),
          row('Délai avec •••', select('noteDelaySec', [1, 2, 3, 5, 8], settings.noteDelaySec)),
          link('Texte de la note', 'model')
        ],
        sameCardInNote()
          ? `La note cite déjà ${cardWithArticle(getCardById(settings.armedCardId))} : la correction ne se verrait pas. Change le texte ou l’image.`
          : 'Un appui sur ••• dans la note la change après ce délai, sans toucher la table.'
      ) + tryWithoutSensor('notes') + startButton('notes'),

    advanced: () =>
      group(
        'Image',
        [
          row('Dos', segmented('cardBackColor', [['red', 'Rouge'], ['blue', 'Bleu']], settings.cardBackColor)),
          range('Taille', 'cardScalePct', [80, 115, 1], settings.cardScalePct, `<span class="ms-value" data-out="cardScalePct">${settings.cardScalePct} %</span>`),
          row('Montrer le dos d’abord', toggle('cardStartSide', settings.cardStartSide === 'back')),
          row('Glisse quand on incline', toggle('cardGravity', settings.cardGravity))
        ],
        'Pour « As », seuls « Dos » et « Taille » comptent.'
      ) +
      group('Capteur', [
        row('Capteur de tape actif', toggle('motion', api.motionArmed())),
        range('Sensibilité', 'sensitivity', [0.5, 3.5, 0.1], (4 - settings.motionThreshold).toFixed(1)),
        row('Seulement s’il est posé', toggle('motionStabilize', settings.motionStabilize)),
        row('Point témoin', toggle('showArmDot', settings.showArmDot))
      ]) +
      group(
        'Affichage',
        [row('Barre d’état dessinée', toggle('forceCustomStatusBar', settings.forceCustomStatusBar))],
        `Écran ${api.screenInfo()}`
      ),

    voice: () =>
      group(
        '',
        [`<textarea class="ms-area" data-text="callLineTemplate" rows="4">${escapeHTML(settings.callLineTemplate)}</textarea>`],
        '{card} est remplacé par le nom de l’image.'
      ),

    model: () => group('', [`<textarea class="ms-area" data-text="noteText" rows="6">${escapeHTML(settings.noteText)}</textarea>`])
  };

  function paint() {
    if (!root) return;
    const scroller = root.querySelector('.ms-scroll');
    const top = scroller.scrollTop;
    scroller.innerHTML = `<h1 class="ms-title">${PAGES[page].title}</h1>${pages[page]()}`;
    scroller.scrollTop = top;
  }

  function goTo(next, back = false) {
    page = next;
    soundError = '';
    stopPreview();
    const scroller = root.querySelector('.ms-scroll');
    paint();
    scroller.scrollTop = 0;
    scroller.animate(
      [{ opacity: 0, transform: `translate3d(${back ? -40 : 40}px, 0, 0)` }, { opacity: 1, transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  }

  function setCard(key, rank, suit) {
    const current = getCardById(settings[key]);
    const id = `${rank || current.rankCode}${suit || current.suitCode}`;
    if (id === settings[key]) return false;
    settings[key] = id;
    save();
    api.cardsChanged();
    return true;
  }

  function selectMode(mode) {
    settings.activeTrick = mode;
    save();
    api.cardsChanged();
  }

  function onClick(e) {
    const el = e.target.closest('[data-run], [data-act], [data-set], [data-toggle], [data-page], [data-rank], [data-suit]');
    if (!el) return;
    const { run, act, mode, set, value, toggle: key, page: nextPage, rank, suit, target } = el.dataset;

    if (run) {
      // Stay synchronous: iOS only grants motion access from the tap itself
      selectMode(run);
      close();
      api.onConfirm();
    } else if (act === 'back') {
      if (page !== 'main') goTo(PAGES[page].parent, true);
      else close(() => api.onClose());
    } else if (act === 'preview') {
      selectMode(mode);
      close();
      api.onPreview();
    } else if (act === 'reset-code') {
      api.resetCode();
      paint();
    } else if (act === 'play-sound') {
      previewSound(el.dataset.key);
    } else if (act === 'clear-sound') {
      stopPreview();
      removeSound(el.dataset.key).finally(paint);
    } else if (act === 'clear-home') {
      api.setHomeImage('');
      paint();
    } else if (nextPage) {
      goTo(nextPage);
    } else if (rank || suit) {
      if (setCard(target, rank, suit)) paint();
    } else if (set) {
      settings[set] = Number.isNaN(Number(value)) ? value : Number(value);
      save();
      api.cardsChanged();
      paint();
    } else if (key === 'motion') {
      api.toggleMotion();
    } else if (key === 'cardStartSide') {
      settings.cardStartSide = settings.cardStartSide === 'back' ? 'front' : 'back';
      save();
      paint();
    } else if (key) {
      settings[key] = !settings[key];
      save();
      paint();
    }
  }

  function onInput(e) {
    const el = e.target;
    if (el.dataset.text) {
      settings[el.dataset.text] = el.value;
      save();
      if (el.dataset.text === 'noteText') api.noteChanged();
    } else if (el.dataset.range === 'cardScalePct') {
      settings.cardScalePct = Number(el.value);
      root.querySelector('[data-out="cardScalePct"]').textContent = `${el.value} %`;
      save();
    } else if (el.dataset.range === 'sensitivity') {
      // Slider to the right = more sensitive = lower threshold
      settings.motionThreshold = Math.round((4 - Number(el.value)) * 10) / 10;
      save();
    }
  }

  function onChange(e) {
    const el = e.target;
    if (el.dataset.field) {
      settings[el.dataset.field] = Number(el.value);
      save();
    } else if (el.dataset.file === 'home' && el.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        api.setHomeImage(String(reader.result || ''));
        paint();
      };
      reader.readAsDataURL(el.files[0]);
    } else if (el.dataset.file === 'sound' && el.files?.[0]) {
      soundError = '';
      importSoundFile(el.dataset.key, el.files[0])
        .catch(() => {
          soundError = 'Ce fichier n’a pas pu être lu : essaie un fichier .m4a, .mp3 ou .wav.';
        })
        .finally(paint);
    }
  }

  function open() {
    if (root) return;
    page = 'main';
    root = document.createElement('div');
    root.className = 'ms';
    root.innerHTML = `
      <div class="ms-bar">
        <button type="button" class="ms-circle" data-act="back" aria-label="Retour">${ICON_CHEVRON_LEFT}</button>
      </div>
      <div class="ms-scroll"></div>
    `;
    layer.appendChild(root);
    paint();
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.animate(
      [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  }

  function close(then) {
    if (!root) return;
    stopPreview();
    const leaving = root;
    root = null;
    leaving.style.pointerEvents = 'none';
    leaving
      .animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.96)' }], {
        duration: 200,
        easing: 'ease-in',
        fill: 'forwards'
      })
      .finished.then(() => leaving.remove())
      .catch(() => leaving.remove());
    then?.();
  }

  return {
    open,
    close,
    isOpen: () => Boolean(root),
    refresh: paint
  };
}
