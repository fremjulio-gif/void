export const SUITS = [
  { code: 'H', name: 'Cœur', symbol: '♥', color: '#E11D48', file: 'coeur' },
  { code: 'D', name: 'Carreau', symbol: '♦', color: '#E11D48', file: 'carreau' },
  { code: 'S', name: 'Pique', symbol: '♠', color: '#111827', file: 'pique' },
  { code: 'C', name: 'Trèfle', symbol: '♣', color: '#111827', file: 'trefle' }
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
  { code: 'J', label: 'V', name: 'Valet' },
  { code: 'Q', label: 'D', name: 'Dame' },
  { code: 'K', label: 'R', name: 'Roi' }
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
  return ALL_CARDS.find((c) => c.id === id) || ALL_CARDS[6];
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
  const centerFontSize = isFace ? 96 : c.rankCode === 'A' ? 128 : 112;
  const centerLabel = isFace ? c.rankLabel : c.symbol;

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" role="img" aria-label="${c.label}">
  <defs>
    <linearGradient id="cardBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#f3f4f6"/>
    </linearGradient>
    <filter id="cardShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect x="6" y="6" width="288" height="408" rx="26" fill="url(#cardBg)" stroke="#e5e7eb" stroke-width="2"/>
  <g fill="${c.color}" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif">
    <text x="34" y="56" font-size="38" font-weight="700" text-anchor="middle">${c.rankLabel}</text>
    <text x="34" y="88" font-size="30" text-anchor="middle">${c.symbol}</text>
  </g>
  <g fill="${c.color}" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif" transform="rotate(180 150 210)">
    <text x="34" y="56" font-size="38" font-weight="700" text-anchor="middle">${c.rankLabel}</text>
    <text x="34" y="88" font-size="30" text-anchor="middle">${c.symbol}</text>
  </g>
  ${
    isFace
      ? `<rect x="68" y="82" width="164" height="256" rx="16" fill="none" stroke="${c.color}" stroke-opacity="0.18" stroke-width="2"/>
         <text x="150" y="205" font-size="44" text-anchor="middle" fill="${c.color}" font-family="-apple-system, sans-serif">${c.symbol}</text>
         <text x="150" y="275" font-size="${centerFontSize}" font-weight="700" text-anchor="middle" fill="${c.color}" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif">${centerLabel}</text>`
      : `<text x="150" y="246" font-size="${centerFontSize}" text-anchor="middle" fill="${c.color}" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif">${centerLabel}</text>`
  }
</svg>`.trim();
}
