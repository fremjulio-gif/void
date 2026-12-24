import {
  drawPip,
  renderAceCenter,
  renderCardBackSVG,
  renderCourtCard,
  renderNumberPips
} from './bicycle-art.js';

export { renderCardBackSVG };

export const SUITS = [
  { code: 'H', name: 'Cœur', symbol: '♥', color: '#CF1420', file: 'coeur' },
  { code: 'D', name: 'Carreau', symbol: '♦', color: '#CF1420', file: 'carreau' },
  { code: 'S', name: 'Pique', symbol: '♠', color: '#111111', file: 'pique' },
  { code: 'C', name: 'Trèfle', symbol: '♣', color: '#111111', file: 'trefle' }
];

export const RANKS = [
  { code: 'A', label: 'A', name: 'As' },
  { code: '2', label: '2', name: '2' },
  { code: '3', label: '3', name: '3' },
  { code: '4', label: '4', name: '4' },
  { code: '5', label: '5', name: '5' },
  { code: '6', label: '6', name: '6' },
  { code: '7', label: '7', name: '7' },
  { code: '8', label: '8', name: '8' },
  { code: '9', label: '9', name: '9' },
  { code: '10', label: '10', name: '10' },
  { code: 'J', label: 'J', name: 'Valet' },
  { code: 'Q', label: 'Q', name: 'Dame' },
  { code: 'K', label: 'K', name: 'Roi' }
];

export const ALL_CARDS = SUITS.flatMap((suit) =>
  RANKS.map((rank) => ({
    id: `${rank.code}${suit.code}`,
    rankCode: rank.code,
    rankLabel: rank.label,
    rankName: rank.name,
    suitCode: suit.code,
    suitName: suit.name,
    symbol: suit.symbol,
    color: suit.color,
    label: `${rank.name} de ${suit.name}`,
    fileName: `${rank.code.toLowerCase()}_${suit.file}.png`
  }))
);

export function getCardById(id) {
  return ALL_CARDS.find((c) => c.id === id) || ALL_CARDS[12]; // Roi de Cœur (KH)
}

export function cardWithArticle(card) {
  const c = typeof card === 'string' ? getCardById(card) : card;
  if (c.rankCode === 'A') return `l'${c.label}`;
  if (c.rankCode === 'Q') return `la ${c.label}`;
  return `le ${c.label}`;
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/['’-]/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RANK_PATTERNS = [
  { code: '10', words: ['10', 'dix', 'dis'] },
  { code: 'A', words: ['as', 'asse', 'ace'] },
  { code: 'K', words: ['roi', 'roie', 'roua', 'king'] },
  { code: 'Q', words: ['dame', 'dam', 'reine', 'queen'] },
  { code: 'J', words: ['valet', 'vale', 'ballait', 'valait', 'jack'] },
  { code: '9', words: ['9', 'neuf', 'noeuf'] },
  { code: '8', words: ['8', 'huit', 'uite'] },
  { code: '7', words: ['7', 'sept', 'cet', 'set', 'cette'] },
  { code: '6', words: ['6', 'six', 'cis', 'sis'] },
  { code: '5', words: ['5', 'cinq', 'sain'] },
  { code: '4', words: ['4', 'quatre', 'kat'] },
  { code: '3', words: ['3', 'trois', 'troi'] },
  { code: '2', words: ['2', 'deux', 'deu'] }
];

const SUIT_PATTERNS = [
  { code: 'H', words: ['coeur', 'choeur', 'keur', 'heart'] },
  { code: 'D', words: ['carreau', 'caro', 'carreaux', 'diamond'] },
  { code: 'S', words: ['pique', 'pic', 'pike', 'spade'] },
  { code: 'C', words: ['trefle', 'trefles', 'tref', 'club'] }
];

const RANK_LOOKUP = new Map();
for (const r of RANK_PATTERNS) {
  for (const w of r.words) RANK_LOOKUP.set(w, r.code);
}

const SUIT_LOOKUP = new Map();
for (const s of SUIT_PATTERNS) {
  for (const w of s.words) SUIT_LOOKUP.set(w, s.code);
}

const ALL_RANK_ALT = RANK_PATTERNS.flatMap((r) => r.words).join('|');
const ALL_SUIT_ALT = SUIT_PATTERNS.flatMap((s) => s.words).join('|');
const STRICT_CARD_RE = new RegExp(`\\b(${ALL_RANK_ALT})\\s+(?:de|d)\\s+(${ALL_SUIT_ALT})\\b`, 'g');

export function parseCardFromSpeech(rawTranscript) {
  const text = normalize(rawTranscript);
  if (!text) return null;

  // 1. Prioritize exact "<rank> de|d <suit>" phrases (use the last match in stream)
  let match;
  let lastStrict = null;
  STRICT_CARD_RE.lastIndex = 0;
  while ((match = STRICT_CARD_RE.exec(text)) !== null) {
    const rCode = RANK_LOOKUP.get(match[1]);
    const sCode = SUIT_LOOKUP.get(match[2]);
    if (rCode && sCode) lastStrict = `${rCode}${sCode}`;
  }
  if (lastStrict) return getCardById(lastStrict);

  // 2. Loose fallback: distinct rank word (no bare "a") and suit word within 25 chars
  let best = null;
  for (const r of RANK_PATTERNS) {
    for (const rw of r.words) {
      const rRe = new RegExp(`\\b${rw}\\b`, 'g');
      let rm;
      while ((rm = rRe.exec(text)) !== null) {
        const rStart = rm.index;
        const rEnd = rm.index + rw.length;
        for (const s of SUIT_PATTERNS) {
          for (const sw of s.words) {
            const sRe = new RegExp(`\\b${sw}\\b`, 'g');
            let sm;
            while ((sm = sRe.exec(text)) !== null) {
              const sStart = sm.index;
              const sEnd = sm.index + sw.length;
              const gap =
                sStart >= rEnd ? sStart - rEnd : rStart >= sEnd ? rStart - sEnd : 0;
              if (gap <= 25) {
                // Avoid matching "cette" far from a suit without "de"
                if (rw === 'cette' && gap > 6) continue;
                const pos = Math.max(rEnd, sEnd);
                if (!best || pos > best.pos || (pos === best.pos && gap < best.gap)) {
                  best = { id: `${r.code}${s.code}`, gap, pos };
                }
              }
            }
          }
        }
      }
    }
  }

  return best ? getCardById(best.id) : null;
}

export function renderCardSVG(card) {
  const c = typeof card === 'string' ? getCardById(card) : card;
  const isFace = ['J', 'Q', 'K'].includes(c.rankCode);
  const isTen = c.rankCode === '10';

  const centerArtwork =
    c.rankCode === 'A'
      ? renderAceCenter(c.suitCode, c.color)
      : isFace
        ? renderCourtCard(c.rankCode, c.suitCode, c.color)
        : renderNumberPips(c.rankCode, c.suitCode, c.color);

  const cornerIndex = `
    <g fill="${c.color}">
      <text
        x="22"
        y="40"
        font-family="Georgia, 'Times New Roman', serif"
        font-size="${isTen ? 27 : 31}"
        font-weight="700"
        text-anchor="middle"
        letter-spacing="${isTen ? '-0.09em' : '-0.02em'}"
        transform="translate(22 40) scale(${isTen ? '0.78' : '0.84'}, 1.06) translate(-22 -40)"
      >${c.rankLabel}</text>
      ${drawPip(c.suitCode, 22, 57, 0.86, c.color, false)}
    </g>
  `;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 352" role="img" aria-label="${c.label}">
  <rect x="2" y="2" width="248" height="348" rx="14" fill="#fcfcfa" stroke="#d8d8d4" stroke-width="1.5"/>
  ${cornerIndex}
  <g transform="rotate(180 126 176)">${cornerIndex}</g>
  ${centerArtwork}
</svg>`.trim();
}

/**
 * Zero-bloat card renderer: mounts ONLY a single hardware-decoded WebP <img>.
 * Inline SVG fallback is injected lazily on error so zero unused SVG nodes pollute DOM/VRAM.
 */
if (typeof window !== 'undefined') {
  window.__voidCardFallback = (imgEl, id, isBack) => {
    const parent = imgEl?.parentElement;
    if (!parent) return;
    imgEl.remove();
    parent.innerHTML = isBack ? renderCardBackSVG(id) : renderCardSVG(id);
  };
}

export function renderCardFaceHTML(card) {
  const c = typeof card === 'string' ? getCardById(card) : card;
  return `
    <div class="card-art-layer">
      <img
        class="card-photo-override card-face-crop"
        src="./cards/${c.id}.webp"
        alt="${c.label}"
        decoding="async"
        fetchpriority="high"
        draggable="false"
        onerror="window.__voidCardFallback && window.__voidCardFallback(this,'${c.id}',false)"
      />
    </div>
  `.trim();
}

export function renderCardBackHTML(colorMode = 'red') {
  const mode = colorMode === 'blue' ? 'blue' : 'red';
  return `
    <div class="card-art-layer">
      <img
        class="card-photo-override"
        src="./cards/back_${mode}.webp"
        alt="Dos Bicycle ${mode === 'blue' ? 'bleu' : 'rouge'}"
        decoding="async"
        fetchpriority="high"
        draggable="false"
        onerror="window.__voidCardFallback && window.__voidCardFallback(this,'${mode}',true)"
      />
    </div>
  `.trim();
}
