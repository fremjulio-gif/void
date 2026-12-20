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

function normalize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RANK_PATTERNS = [
  { code: '10', words: ['10', 'dix', 'dis'] },
  { code: 'A', words: ['as', 'asse', 'ace', 'a'] },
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

export function parseCardFromSpeech(rawTranscript) {
  const text = normalize(rawTranscript);
  if (!text) return null;

  let suitCode = null;
  for (const s of SUIT_PATTERNS) {
    if (s.words.some((w) => new RegExp(`\\b${w}\\b`).test(text))) {
      suitCode = s.code;
      break;
    }
  }
  if (!suitCode) return null;

  let rankCode = null;
  for (const r of RANK_PATTERNS) {
    if (r.words.some((w) => new RegExp(`\\b${w}\\b`).test(text))) {
      rankCode = r.code;
      break;
    }
  }
  if (!rankCode) return null;

  return getCardById(`${rankCode}${suitCode}`);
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
