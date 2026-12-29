import { frost } from '../core/frost.js';

const KEYS = [
  ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
  ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
  ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
  [null], ['0', ''], [null]
];

export function renderPasscodeView({ statusBarHTML, length }) {
  return `
    <div class="passcode-screen">
      ${statusBarHTML()}
      <div class="pc-stage">
        <div class="passcode-title">Saisissez le code</div>
        <div class="passcode-dots" id="passcodeDots">${'<span class="p-dot"></span>'.repeat(length)}</div>
        <div class="keypad">
          ${KEYS.map(([n, sub], i) =>
            n === null
              ? '<div></div>'
              : `<button class="key-btn" data-digit="${n}" type="button" style="${frost(46.5 + (i % 3) * 102, 262 + Math.floor(i / 3) * 94)}">
                   <span class="key-glass"></span><span class="key-num">${n}</span><span class="key-sub">${sub}</span>
                 </button>`
          ).join('')}
        </div>
        <button class="pc-foot left" id="passcodeUrgence" type="button">Urgence</button>
        <button class="pc-foot right" id="passcodeRightAction" type="button">Annuler</button>
      </div>
    </div>
  `;
}
