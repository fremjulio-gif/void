/**
 * The settings menu, disguised as an ordinary iOS display-settings page.
 *
 * Cipher for the performer (hold the page title to see it in clear):
 *   "Taille du texte" 1…13 pt  → card value A, 2…10, J, Q, K
 *   "Teinte" red/orange/blue/green → Cœur / Carreau / Pique / Trèfle
 *   "Balance des blancs" warm/cold → red / blue Bicycle back
 * A discreet "Réf." line under the tints spells out the chosen card.
 */
import './../styles/menu.css';
import { RANKS, getCardById } from '../core/cards.js';
import { ICON_CHECK, ICON_CHEVRON_LEFT } from '../core/icons.js';
import { escapeHTML } from './notes.js';

const TINTS = [
  ['H', '#ff453a', 'Rouge'],
  ['D', '#ff9f0a', 'Orange'],
  ['S', '#0a84ff', 'Bleu'],
  ['C', '#30d158', 'Vert']
];

const TITLES = { main: 'Affichage', voice: 'Message vocal', model: 'Modèle', decoy: 'Police secondaire' };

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

const select = (key, options, current, unit) => `
  <select class="ms-select" data-field="${key}">
    ${options.map((o) => `<option value="${o}" ${Number(current) === o ? 'selected' : ''}>${o} ${unit}</option>`).join('')}
  </select>`;

const row = (label, control, extra = '') => `<div class="ms-row ${extra}"><span>${label}</span>${control}</div>`;
const link = (label, page, value = '') =>
  `<button type="button" class="ms-row ms-link" data-page="${page}"><span>${label}</span><span class="ms-value">${value}<i class="ms-chevron"></i></span></button>`;
const action = (label, act) => `<button type="button" class="ms-row ms-action" data-act="${act}">${label}</button>`;

const group = (title, rows, footer = '') => `
  ${title ? `<h2 class="ms-head">${title}</h2>` : ''}
  <div class="ms-group">${rows.join('')}</div>
  ${footer ? `<p class="ms-foot">${footer}</p>` : ''}
`;

// U+FE0E keeps the suit as plain text instead of an emoji on iOS
const cardRef = (card) => `${card.rankLabel}${card.symbol}\uFE0E`;

function cardPicker(id, key) {
  const card = getCardById(id);
  const value = RANKS.findIndex((r) => r.code === card.rankCode) + 1;
  return group('Texte', [
    `<div class="ms-block">
       <div class="ms-block-head"><span>Taille du texte</span><span class="ms-value" data-out="${key}">${value} pt</span></div>
       <p class="ms-sample" data-sample="${key}" style="font-size:${11 + value * 0.5}px">Les apps compatibles ajusteront la taille du texte.</p>
       <div class="ms-steps" data-steps="${key}">
         <small>A</small>
         <div class="ms-track">
           ${RANKS.map(() => '<i></i>').join('')}
           <b style="left:${((value - 1) / 12) * 100}%"></b>
         </div>
         <big>A</big>
       </div>
     </div>`,
    row(
      'Teinte',
      `<div class="ms-tints">${TINTS.map(
        ([suit, color, name]) =>
          `<button type="button" class="${card.suitCode === suit ? 'on' : ''}" style="--tint:${color}" data-tint="${suit}" data-target="${key}" aria-label="${name}"></button>`
      ).join('')}</div>`
    )
  ], `Réf. <span data-ref="${key}">${cardRef(card)}</span>`);
}

export function createMenu(layer, api) {
  const { settings } = api;
  let root = null;
  let page = 'main';
  let peekTimer = null;

  const save = () => api.save();
  const usesCard = () =>
    settings.activeTrick === 'airdrop' ||
    settings.activeTrick === 'call' ||
    (settings.activeTrick === 'passcode' && settings.unlockMode === 'card');

  function trickGroup() {
    // The aces routine has nothing to set: its two cards are fixed
    if (settings.activeTrick === 'aces') return '';

    const sensorDelay = (label, key) => row(label, select(key, [1, 3, 5, 7, 10, 15, 25], settings[key], 's'));

    if (settings.activeTrick === 'passcode') {
      return group(
        'Verrouillage',
        [
          row('Ensuite', segmented('unlockMode', [['homescreen', 'Accueil'], ['card', 'Photo']], settings.unlockMode)),
          row('Longueur du code', segmented('passcodeLength', [[4, '4'], [6, '6']], settings.passcodeLength)),
          row('Essais', segmented('unlockOnAttempt', [[1, '1'], [2, '2'], [3, '3']], settings.unlockOnAttempt)),
          `<label class="ms-row ms-link"><span>Fond d'écran</span><span class="ms-value">${api.hasHomeImage() ? 'Photo' : 'Par défaut'}<i class="ms-chevron"></i></span><input type="file" accept="image/*" data-file="home" hidden /></label>`,
          ...(api.hasHomeImage() ? [action('Rétablir le fond d’écran', 'clear-home')] : []),
          action('Effacer l’historique', 'reset-code')
        ],
        settings.lastEnteredCode ? `Référence ${escapeHTML(settings.lastEnteredCode)}` : ''
      );
    }

    if (settings.activeTrick === 'airdrop') {
      return group('AirDrop', [
        row('Nom visible', `<input class="ms-input" data-text="senderName" value="${escapeHTML(settings.senderName)}" />`),
        row('Vignette', segmented('airdropThumbMode', [['blur', 'Flou'], ['doc', 'Fichier'], ['card', 'Image']], settings.airdropThumbMode)),
        row('Toujours activé', toggle('aodStandby', settings.aodStandby)),
        sensorDelay('Verrouillage auto', 'backupDelaySec')
      ]);
    }

    if (settings.activeTrick === 'call') {
      return group('Téléphone', [
        row('Nom affiché', `<input class="ms-input" data-text="callerName" value="${escapeHTML(settings.callerName)}" />`),
        row('Réponse', segmented('callAnswerStyle', [['slide', 'Glisser'], ['buttons', 'Toucher']], settings.callAnswerStyle)),
        row('Toujours activé', toggle('aodStandby', settings.aodStandby)),
        sensorDelay('Sonnerie après', 'callDelaySec'),
        link('Message vocal', 'voice')
      ]);
    }

    return group('Notes', [
      row('Correction auto', segmented('noteStyle', [['retype', 'Réécrire'], ['strike', 'Barrer']], settings.noteStyle)),
      row('Délai', select('noteDelaySec', [1, 2, 3, 5, 8], settings.noteDelaySec, 's')),
      link('Modèle', 'model')
    ]);
  }

  function mainPage() {
    const armed = getCardById(settings.armedCardId);
    const decoy = getCardById(settings.decoyCardId);
    const decoyValue = RANKS.findIndex((r) => r.code === decoy.rankCode) + 1;
    const decoyColor = TINTS.find(([s]) => s === decoy.suitCode)[1];

    return `
      ${cardPicker(armed.id, 'armedCardId')}
      ${group('Raccourci', [
        `<div class="ms-row">${segmented(
          'activeTrick',
          [['passcode', 'Code'], ['airdrop', 'AirDrop'], ['call', 'Téléphone'], ['notes', 'Notes'], ['aces', 'As']],
          settings.activeTrick
        )}</div>`
      ], settings.activeTrick === 'aces' ? 'Réf. A♠\uFE0E → A♣\uFE0E' : '')}
      ${trickGroup()}
      ${
        usesCard()
          ? group('Écran', [
              row('Balance des blancs', segmented('cardBackColor', [['red', 'Chaude'], ['blue', 'Froide']], settings.cardBackColor)),
              `<div class="ms-block">
                 <div class="ms-block-head"><span>Zoom</span><span class="ms-value" data-out="cardScalePct">${settings.cardScalePct} %</span></div>
                 <input class="ms-range" type="range" min="80" max="115" step="1" data-range="cardScalePct" value="${settings.cardScalePct}" />
               </div>`,
              row('Masquer l’aperçu', toggle('cardStartSide', settings.cardStartSide === 'back')),
              row('Effets de mouvement', toggle('cardGravity', settings.cardGravity)),
              row('Secouer pour actualiser', toggle('cardShakeChange', settings.cardShakeChange)),
              ...(settings.cardShakeChange
                ? [link('Police secondaire', 'decoy', `${decoyValue} pt <em style="background:${decoyColor}"></em>`)]
                : [])
            ])
          : ''
      }
      ${group('Toucher', [
        row('Toucher pour activer', toggle('motion', api.motionArmed())),
        `<div class="ms-block">
           <div class="ms-block-head"><span>Sensibilité</span></div>
           <input class="ms-range" type="range" min="0.5" max="3.5" step="0.1" data-range="sensitivity" value="${(4 - settings.motionThreshold).toFixed(1)}" />
         </div>`,
        row('Stabilisation', toggle('motionStabilize', settings.motionStabilize)),
        row('Pastille d’état', toggle('showArmDot', settings.showArmDot)),
        row('Barre d’état personnalisée', toggle('forceCustomStatusBar', settings.forceCustomStatusBar)),
        ...(['passcode', 'aces'].includes(settings.activeTrick) ? [] : [action('Aperçu', 'preview')])
      ])}
    `;
  }

  function subPage() {
    if (page === 'decoy') return cardPicker(settings.decoyCardId, 'decoyCardId');
    if (page === 'voice') {
      return group(
        '',
        [`<textarea class="ms-area" data-text="callLineTemplate" rows="4">${escapeHTML(settings.callLineTemplate)}</textarea>`],
        '{card} est remplacé automatiquement.'
      );
    }
    return group('', [`<textarea class="ms-area" data-text="noteText" rows="6">${escapeHTML(settings.noteText)}</textarea>`]);
  }

  function paint() {
    if (!root) return;
    const scroller = root.querySelector('.ms-scroll');
    const top = scroller.scrollTop;
    scroller.innerHTML = `
      <h1 class="ms-title" data-peek>${TITLES[page]}<span class="ms-peek"></span></h1>
      ${page === 'main' ? mainPage() : subPage()}
    `;
    scroller.scrollTop = top;
    root.querySelector('.ms-confirm').hidden = page !== 'main';
  }

  function goTo(next) {
    page = next;
    const scroller = root.querySelector('.ms-scroll');
    paint();
    scroller.scrollTop = 0;
    scroller.animate(
      [{ opacity: 0, transform: `translate3d(${next === 'main' ? -40 : 40}px, 0, 0)` }, { opacity: 1, transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  }

  function setCard(key, rankIndex, suit) {
    const current = getCardById(settings[key]);
    const rank = rankIndex === null ? current.rankCode : RANKS[rankIndex].code;
    const id = `${rank}${suit || current.suitCode}`;
    if (id === settings[key]) return false;
    settings[key] = id;
    save();
    api.cardsChanged();
    return true;
  }

  // Direct touch on the 13-step "text size" track; updates in place while the finger moves
  function bindSteps(e) {
    const steps = e.target.closest('[data-steps]');
    if (!steps) return;
    const key = steps.dataset.steps;
    const track = steps.querySelector('.ms-track');
    const pick = (clientX) => {
      const rect = track.getBoundingClientRect();
      const index = Math.round(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * 12);
      if (!setCard(key, index, null)) return;
      track.querySelector('b').style.left = `${(index / 12) * 100}%`;
      root.querySelector(`[data-out="${key}"]`).textContent = `${index + 1} pt`;
      root.querySelector(`[data-sample="${key}"]`).style.fontSize = `${11 + (index + 1) * 0.5}px`;
      root.querySelector(`[data-ref="${key}"]`).textContent = cardRef(getCardById(settings[key]));
    };
    e.preventDefault();
    steps.setPointerCapture(e.pointerId);
    pick(e.clientX);
    const move = (ev) => pick(ev.clientX);
    const stop = () => {
      steps.removeEventListener('pointermove', move);
      steps.removeEventListener('pointerup', stop);
      steps.removeEventListener('pointercancel', stop);
    };
    steps.addEventListener('pointermove', move);
    steps.addEventListener('pointerup', stop);
    steps.addEventListener('pointercancel', stop);
  }

  function showPeek(e) {
    const title = e.target.closest('[data-peek]');
    if (!title) return;
    peekTimer = setTimeout(() => {
      const id = page === 'decoy' ? settings.decoyCardId : settings.armedCardId;
      const bubble = title.querySelector('.ms-peek');
      bubble.textContent = `${getCardById(id).label} · dos ${settings.cardBackColor === 'blue' ? 'bleu' : 'rouge'}`;
      bubble.classList.add('show');
    }, 450);
  }

  function hidePeek() {
    clearTimeout(peekTimer);
    root?.querySelector('.ms-peek')?.classList.remove('show');
  }

  function onClick(e) {
    const el = e.target.closest('[data-act], [data-set], [data-toggle], [data-page], [data-tint]');
    if (!el) return;
    const { act, set, value, toggle: key, page: nextPage, tint, target } = el.dataset;

    if (act === 'back') {
      if (page !== 'main') goTo('main');
      else close(() => api.onClose());
    } else if (act === 'confirm') {
      close();
      api.onConfirm();
    } else if (act === 'preview') {
      close();
      api.onPreview();
    } else if (act === 'reset-code') {
      api.resetCode();
      paint();
    } else if (act === 'clear-home') {
      api.setHomeImage('');
      paint();
    } else if (nextPage) {
      goTo(nextPage);
    } else if (tint) {
      if (setCard(target, null, tint)) paint();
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
        <button type="button" class="ms-circle ms-confirm" data-act="confirm" aria-label="Terminé">${ICON_CHECK}</button>
      </div>
      <div class="ms-scroll"></div>
    `;
    layer.appendChild(root);
    paint();
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('pointerdown', bindSteps);
    root.addEventListener('pointerdown', showPeek);
    root.addEventListener('pointerup', hidePeek);
    root.addEventListener('pointercancel', hidePeek);
    root.animate(
      [{ opacity: 0, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    );
  }

  function close(then) {
    if (!root) return;
    hidePeek();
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
