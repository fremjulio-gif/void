/**
 * High-precision Bicycle-inspired playing card artwork (offline vector SVGs).
 * - Exact Poker aspect ratio: 63 × 88 mm (viewBox 0 0 252 352)
 * - Classic Rider-style symmetrical ornate back (Red / Blue)
 * - Ornate Ace of Spades with filigree & Bicycle-style header
 * - Standard double-headed court cards (J / Q / K) in classic crimson/blue/gold/black
 * - Exact standard pip geometry for 2–10
 */

const SUIT_PATHS = {
  // Centered around (0, 0), roughly 24×24 bounding box
  H: 'M 0 11.4 C -2.2 8.2 -11.4 1.6 -11.4 -4.6 C -11.4 -8.8 -8.2 -11.4 -4.8 -11.4 C -2.4 -11.4 -0.7 -10.1 0 -8.2 C 0.7 -10.1 2.4 -11.4 4.8 -11.4 C 8.2 -11.4 11.4 -8.8 11.4 -4.6 C 11.4 1.6 2.2 8.2 0 11.4 Z',
  D: 'M 0 -11.8 C 2.1 -7.6 5.9 -3.2 10.2 0 C 5.9 3.2 2.1 7.6 0 11.8 C -2.1 7.6 -5.9 3.2 -10.2 0 C -5.9 -3.2 -2.1 -7.6 0 -11.8 Z',
  S: 'M 0 -11.8 C 2.2 -8.2 11.2 -1.9 11.2 4.2 C 11.2 7.8 8.4 10.1 5.4 10.1 C 3.4 10.1 1.9 9.1 1.2 7.4 C 1.3 9.4 2.4 10.9 4.5 11.7 L -4.5 11.7 C -2.4 10.9 -1.3 9.4 -1.2 7.4 C -1.9 9.1 -3.4 10.1 -5.4 10.1 C -8.4 10.1 -11.2 7.8 -11.2 4.2 C -11.2 -1.9 -2.2 -8.2 0 -11.8 Z',
  C: 'M 0 -11.5 C 3.5 -11.5 6.0 -8.9 6.0 -5.6 C 6.0 -4.1 5.5 -2.8 4.6 -1.8 C 5.5 -2.2 6.4 -2.4 7.4 -2.4 C 10.5 -2.4 12.6 0.1 12.6 3.2 C 12.6 6.4 10.1 8.8 6.8 8.8 C 4.5 8.8 2.5 7.5 1.6 5.6 C 1.8 8.4 2.7 10.5 4.8 11.7 L -4.8 11.7 C -2.7 10.5 -1.8 8.4 -1.6 5.6 C -2.5 7.5 -4.5 8.8 -6.8 8.8 C -10.1 8.8 -12.6 6.4 -12.6 3.2 C -12.6 0.1 -10.5 -2.4 -7.4 -2.4 C -6.4 -2.4 -5.5 -2.2 -4.6 -1.8 C -5.5 -2.8 -6.0 -4.1 -6.0 -5.6 C -6.0 -8.9 -3.5 -11.5 0 -11.5 Z'
};

export function suitPath(code) {
  return SUIT_PATHS[code] || SUIT_PATHS.S;
}

export function drawPip(code, x, y, scale, color, invert = false) {
  const rot = invert ? ' rotate(180)' : '';
  return `<path d="${suitPath(code)}" fill="${color}" transform="translate(${x} ${y})${rot} scale(${scale})"/>`;
}

// Standard Poker pip layout inside face field (x: 48..204, y: 54..298)
// Each entry: [x, y, inverted]
const PIP_LAYOUTS = {
  2: [
    [126, 68, false],
    [126, 284, true]
  ],
  3: [
    [126, 68, false],
    [126, 176, false],
    [126, 284, true]
  ],
  4: [
    [76, 68, false], [176, 68, false],
    [76, 284, true], [176, 284, true]
  ],
  5: [
    [76, 68, false], [176, 68, false],
    [126, 176, false],
    [76, 284, true], [176, 284, true]
  ],
  6: [
    [76, 68, false], [176, 68, false],
    [76, 176, false], [176, 176, false],
    [76, 284, true], [176, 284, true]
  ],
  7: [
    [76, 68, false], [176, 68, false],
    [126, 122, false],
    [76, 176, false], [176, 176, false],
    [76, 284, true], [176, 284, true]
  ],
  8: [
    [76, 68, false], [176, 68, false],
    [126, 122, false],
    [76, 176, false], [176, 176, false],
    [126, 230, true],
    [76, 284, true], [176, 284, true]
  ],
  9: [
    [76, 66, false], [176, 66, false],
    [76, 139, false], [176, 139, false],
    [126, 176, false],
    [76, 213, true], [176, 213, true],
    [76, 286, true], [176, 286, true]
  ],
  10: [
    [76, 66, false], [176, 66, false],
    [126, 103, false],
    [76, 139, false], [176, 139, false],
    [76, 213, true], [176, 213, true],
    [126, 249, true],
    [76, 286, true], [176, 286, true]
  ]
};

export function renderNumberPips(rankCode, suitCode, color) {
  const layout = PIP_LAYOUTS[rankCode];
  if (!layout) return '';
  const scale = rankCode === '9' || rankCode === '10' ? 1.56 : 1.72;
  return layout.map(([x, y, inv]) => drawPip(suitCode, x, y, scale, color, inv)).join('');
}

export function renderAceCenter(suitCode, color) {
  if (suitCode !== 'S') {
    return drawPip(suitCode, 126, 176, 3.6, color, false);
  }

  // Signature ornate Bicycle-style Ace of Spades
  return `
  <g transform="translate(126 176)">
    <!-- BICYCLE 808 Header -->
    <g fill="#1c2745" font-family="Georgia, 'Times New Roman', serif" text-anchor="middle">
      <text x="0" y="-94" font-size="22" font-weight="400" letter-spacing="0.06em" transform="scale(0.92, 1.05)">
        <tspan font-size="27">B</tspan>ICYCLE<tspan font-size="7" dy="-9">®</tspan>
      </text>
      <text x="0" y="-76" font-size="11.5" font-weight="700" letter-spacing="0.14em">808</text>
    </g>

    <!-- Main Spade silhouette -->
    <path d="M 0 -58 C 12 -39 54 -8 54 21 C 54 39 40 50 25 50 C 16 50 9 45 5.5 36 C 6.2 46 12 53 23 58 L -23 58 C -12 53 -6.2 46 -5.5 36 C -9 45 -16 50 -25 50 C -40 50 -54 39 -54 21 C -54 -8 -12 -39 0 -58 Z"
      fill="#111111"/>

    <!-- Ornate filigree ring & starfield inside spade -->
    <circle cx="0" cy="8" r="36" fill="none" stroke="#fcfcfa" stroke-width="1.3" stroke-dasharray="2.4 2.2"/>
    <circle cx="0" cy="8" r="29" fill="#18181b" stroke="#fcfcfa" stroke-width="1.1"/>
    <circle cx="0" cy="8" r="25" fill="none" stroke="#fcfcfa" stroke-width="0.9" stroke-dasharray="1.8 2.4"/>

    <!-- Classic central figure silhouette -->
    <g fill="#fcfcfa">
      <!-- halo/crown -->
      <circle cx="0" cy="-7" r="4.2"/>
      <path d="M -5.5 -10 L -3 -15 L 0 -11.5 L 3 -15 L 5.5 -10 Z"/>
      <!-- wings/drapery -->
      <path d="M -12 -4 C -7 -6 -3 -4 -2 1 L -15 8 C -17 3 -16 -2 -12 -4 Z" opacity="0.88"/>
      <path d="M 12 -4 C 7 -6 3 -4 2 1 L 15 8 C 17 3 16 -2 12 -4 Z" opacity="0.88"/>
      <!-- torso & robe -->
      <path d="M -6.5 -2 L 6.5 -2 L 9.5 19 L 13 28 L -13 28 L -9.5 19 Z"/>
      <!-- inner robe fold shading -->
      <path d="M 0 2 L 0 26 M -4.5 10 L -6 25 M 4.5 10 L 6 25" stroke="#18181b" stroke-width="1.1"/>
      <!-- pedestal -->
      <rect x="-15" y="28" width="30" height="3.2" rx="1"/>
      <!-- decorative dots -->
      <circle cx="-22" cy="-2" r="1.2"/><circle cx="22" cy="-2" r="1.2"/>
      <circle cx="-20" cy="14" r="1.2"/><circle cx="20" cy="14" r="1.2"/>
      <circle cx="0" cy="-21" r="1.2"/><circle cx="-11" cy="-16" r="1.1"/><circle cx="11" cy="-16" r="1.1"/>
    </g>

    <!-- Delicate outer scroll filigree -->
    <g fill="none" stroke="#fcfcfa" stroke-width="1.1" stroke-linecap="round">
      <path d="M -42 20 C -45 31 -35 42 -22 40"/>
      <path d="M 42 20 C 45 31 35 42 22 40"/>
      <path d="M -14 53 C -5 49 5 49 14 53"/>
      <path d="M -8 -36 C -2 -44 2 -44 8 -36"/>
    </g>

    <!-- Classic bottom caption -->
    <g fill="#222" font-family="Georgia, 'Times New Roman', serif" text-anchor="middle" letter-spacing="0.06em">
      <text x="0" y="79" font-size="4.8" font-weight="700">THE U.S. PLAYING CARD COMPANY</text>
      <text x="0" y="88" font-size="4.5" font-weight="600">MADE IN U.S.A.</text>
      <text x="0" y="96" font-size="4.0" opacity="0.7">RIDER BACK · 808</text>
    </g>
  </g>
  `;
}

// Single upper half of a symmetrical Bicycle-style court figure inside frame (x: 42..210, y: 46..306)
function renderCourtHalf(rankCode, suitCode, suitColor) {
  const red = '#c91b22';
  const blue = '#1e3a8a';
  const gold = '#e8c12a';
  const ink = '#14161a';
  const skin = '#f4ece3';

  if (rankCode === 'K') {
    return `
      <!-- Royal background tapestry -->
      <path d="M 44 176 L 44 114 L 78 96 L 126 102 L 174 96 L 208 114 L 208 176 Z" fill="${gold}" opacity="0.18"/>
      <!-- Sword / Scepter behind -->
      <g>
        <path d="M 59 54 L 67 54 L 68 128 L 58 128 Z" fill="#cfd6e0" stroke="${ink}" stroke-width="1.3"/>
        <path d="M 59 54 L 63 45 L 67 54 Z" fill="#e5e9f0" stroke="${ink}" stroke-width="1.2"/>
        <rect x="52" y="122" width="22" height="5" rx="2" fill="${gold}" stroke="${ink}" stroke-width="1.2"/>
      </g>
      <!-- Mantle & Crimson Robe -->
      <path d="M 50 176 C 52 132 76 116 126 116 C 176 116 200 132 202 176 Z" fill="${red}" stroke="${ink}" stroke-width="1.8"/>
      <!-- Blue royal shoulder sash -->
      <path d="M 60 176 C 64 140 86 122 114 122 L 106 176 Z" fill="${blue}" stroke="${ink}" stroke-width="1.5"/>
      <path d="M 192 176 C 188 140 166 122 138 122 L 146 176 Z" fill="${blue}" stroke="${ink}" stroke-width="1.5"/>
      <!-- Gold trim & diamond lattice -->
      <path d="M 78 176 L 116 124 L 154 176 M 98 176 L 126 136 L 156 176" fill="none" stroke="${gold}" stroke-width="3"/>
      <path d="M 78 176 L 116 124 L 154 176 M 98 176 L 126 136 L 156 176" fill="none" stroke="${ink}" stroke-width="1"/>
      <!-- Ermine collar band -->
      <path d="M 92 116 C 102 138 112 162 114 176 L 138 176 C 140 162 150 138 160 116 Z" fill="#fcfcfa" stroke="${ink}" stroke-width="1.6"/>
      <g fill="${ink}">
        <ellipse cx="105" cy="128" rx="1.6" ry="3.2"/><ellipse cx="118" cy="138" rx="1.6" ry="3.2"/>
        <ellipse cx="134" cy="138" rx="1.6" ry="3.2"/><ellipse cx="147" cy="128" rx="1.6" ry="3.2"/>
        <ellipse cx="122" cy="158" rx="1.6" ry="3.2"/><ellipse cx="131" cy="158" rx="1.6" ry="3.2"/>
      </g>
      <!-- Hair curls -->
      <path d="M 94 84 C 84 92 84 114 96 122 L 106 114 L 102 86 Z" fill="#d4d8df" stroke="${ink}" stroke-width="1.5"/>
      <path d="M 158 84 C 168 92 168 114 156 122 L 146 114 L 150 86 Z" fill="#d4d8df" stroke="${ink}" stroke-width="1.5"/>
      <!-- Face -->
      <path d="M 103 78 L 149 78 C 150 103 140 118 126 118 C 112 118 102 103 103 78 Z" fill="${skin}" stroke="${ink}" stroke-width="1.6"/>
      <!-- Beard & mustache -->
      <path d="M 104 102 C 107 116 116 122 126 122 C 136 122 145 116 148 102 C 141 108 134 106 126 108 C 118 106 111 108 104 102 Z" fill="#cfd6e0" stroke="${ink}" stroke-width="1.3"/>
      <path d="M 111 98 C 116 95 122 97 126 100 C 130 97 136 95 141 98" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Eyes & nose -->
      <ellipse cx="116" cy="89" rx="2.8" ry="1.8" fill="${ink}"/>
      <ellipse cx="136" cy="89" rx="2.8" ry="1.8" fill="${ink}"/>
      <path d="M 110 84 Q 116 81 122 84 M 130 84 Q 136 81 142 84" fill="none" stroke="${ink}" stroke-width="1.4"/>
      <path d="M 126 86 L 124 96 L 128 96" fill="none" stroke="${ink}" stroke-width="1.3"/>
      <!-- Royal Crown -->
      <path d="M 96 78 L 92 56 L 109 65 L 126 50 L 143 65 L 160 56 L 156 78 Z" fill="${gold}" stroke="${ink}" stroke-width="1.8"/>
      <path d="M 97 72 L 155 72 L 156 78 L 96 78 Z" fill="${red}" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="110" cy="75" r="2.2" fill="${gold}" stroke="${ink}" stroke-width="0.9"/>
      <circle cx="126" cy="75" r="2.5" fill="${blue}" stroke="${ink}" stroke-width="0.9"/>
      <circle cx="142" cy="75" r="2.2" fill="${gold}" stroke="${ink}" stroke-width="0.9"/>
      <circle cx="126" cy="50" r="2.8" fill="${red}" stroke="${ink}" stroke-width="1"/>
      <!-- Gloved hand holding hilt/suit -->
      <rect x="82" y="138" width="22" height="14" rx="6" fill="${skin}" stroke="${ink}" stroke-width="1.4"/>
      <path d="M 88 140 L 88 150 M 94 140 L 94 150" stroke="${ink}" stroke-width="1"/>
      <!-- Corner suit medallion inside frame -->
      ${drawPip(suitCode, 66, 76, 1.38, suitColor, false)}
    `;
  }

  if (rankCode === 'Q') {
    return `
      <!-- Soft gold royal backdrop -->
      <path d="M 46 176 L 46 118 L 126 106 L 206 118 L 206 176 Z" fill="${gold}" opacity="0.14"/>
      <!-- Gown & Crimson/Blue Cape -->
      <path d="M 52 176 C 56 132 82 116 126 116 C 170 116 196 132 200 176 Z" fill="${blue}" stroke="${ink}" stroke-width="1.8"/>
      <path d="M 74 176 C 78 138 96 122 126 122 C 156 122 174 138 178 176 Z" fill="${red}" stroke="${ink}" stroke-width="1.6"/>
      <!-- Ornate gold bodice -->
      <path d="M 102 126 L 126 146 L 150 126 L 158 176 L 94 176 Z" fill="${gold}" stroke="${ink}" stroke-width="1.5"/>
      <path d="M 108 144 L 144 144 M 114 158 L 138 158" stroke="${ink}" stroke-width="1.3"/>
      <!-- Flower scepter held by hand -->
      <g transform="translate(178 118)">
        <line x1="0" y1="54" x2="0" y2="-16" stroke="${ink}" stroke-width="2.2"/>
        <circle cx="0" cy="-22" r="9" fill="${red}" stroke="${ink}" stroke-width="1.3"/>
        <circle cx="0" cy="-22" r="4" fill="${gold}" stroke="${ink}" stroke-width="1"/>
        <path d="M 0 12 Q -10 4 -12 14 M 0 22 Q 10 14 12 24" fill="none" stroke="#1f7a3d" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <!-- Hair & Veil -->
      <path d="M 88 86 C 78 100 76 126 92 132 L 106 120 L 102 82 Z" fill="${gold}" stroke="${ink}" stroke-width="1.5"/>
      <path d="M 164 86 C 174 100 176 126 160 132 L 146 120 L 150 82 Z" fill="${gold}" stroke="${ink}" stroke-width="1.5"/>
      <!-- White royal veil band -->
      <path d="M 86 78 C 82 108 78 128 84 142 L 96 142 C 92 126 96 104 100 78 Z" fill="#fcfcfa" stroke="${ink}" stroke-width="1.3"/>
      <path d="M 166 78 C 170 108 174 128 168 142 L 156 142 C 160 126 156 104 152 78 Z" fill="#fcfcfa" stroke="${ink}" stroke-width="1.3"/>
      <!-- Face -->
      <path d="M 103 78 L 149 78 C 149 102 139 118 126 118 C 113 118 103 102 103 78 Z" fill="${skin}" stroke="${ink}" stroke-width="1.6"/>
      <!-- Necklace -->
      <path d="M 109 119 Q 126 128 143 119" fill="none" stroke="${ink}" stroke-width="1.4"/>
      <circle cx="126" cy="124" r="3" fill="${red}" stroke="${ink}" stroke-width="1"/>
      <!-- Eyes, brows & lips -->
      <ellipse cx="116" cy="91" rx="2.6" ry="1.8" fill="${ink}"/>
      <ellipse cx="136" cy="91" rx="2.6" ry="1.8" fill="${ink}"/>
      <path d="M 110 85 Q 116 82 122 85 M 130 85 Q 136 82 142 85" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <path d="M 126 88 L 124 98 L 128 98" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <path d="M 120 106 Q 126 110 132 106" fill="${red}" stroke="${ink}" stroke-width="1"/>
      <!-- Queen Crown -->
      <path d="M 98 78 L 96 58 L 111 66 L 126 52 L 141 66 L 156 58 L 154 78 Z" fill="${gold}" stroke="${ink}" stroke-width="1.7"/>
      <path d="M 98 72 L 154 72 L 154 78 L 98 78 Z" fill="${blue}" stroke="${ink}" stroke-width="1.3"/>
      <circle cx="126" cy="52" r="2.6" fill="${gold}" stroke="${ink}" stroke-width="1"/>
      <circle cx="126" cy="75" r="2.4" fill="${red}" stroke="${ink}" stroke-width="0.9"/>
      ${drawPip(suitCode, 66, 76, 1.38, suitColor, false)}
    `;
  }

  // Jack (J)
  return `
    <path d="M 46 176 L 46 122 L 126 110 L 206 122 L 206 176 Z" fill="${red}" opacity="0.1"/>
    <!-- Halberd / Spear -->
    <g>
      <line x1="62" y1="54" x2="62" y2="176" stroke="${ink}" stroke-width="2.6"/>
      <path d="M 62 50 L 76 68 L 62 84 Z" fill="#cfd6e0" stroke="${ink}" stroke-width="1.4"/>
      <path d="M 62 54 L 54 68 L 62 82 Z" fill="${gold}" stroke="${ink}" stroke-width="1.2"/>
    </g>
    <!-- Tunic -->
    <path d="M 54 176 C 58 134 84 118 126 118 C 168 118 194 134 198 176 Z" fill="${gold}" stroke="${ink}" stroke-width="1.8"/>
    <path d="M 76 176 L 86 124 L 126 124 L 136 176 Z" fill="${red}" stroke="${ink}" stroke-width="1.6"/>
    <path d="M 126 124 L 166 124 L 176 176 L 136 176 Z" fill="${blue}" stroke="${ink}" stroke-width="1.6"/>
    <!-- Geometric tunic band -->
    <path d="M 86 150 L 174 150" stroke="${gold}" stroke-width="6"/>
    <path d="M 86 147 L 174 147 M 86 153 L 174 153" stroke="${ink}" stroke-width="1.2"/>
    <!-- Collar -->
    <path d="M 102 118 L 126 134 L 150 118 Z" fill="#fcfcfa" stroke="${ink}" stroke-width="1.5"/>
    <!-- Pageboy Hair -->
    <path d="M 94 78 C 82 92 80 118 96 126 L 106 114 L 104 78 Z" fill="${gold}" stroke="${ink}" stroke-width="1.5"/>
    <path d="M 158 78 C 170 92 172 118 156 126 L 146 114 L 148 78 Z" fill="${gold}" stroke="${ink}" stroke-width="1.5"/>
    <!-- Face -->
    <path d="M 103 78 L 149 78 C 149 102 139 118 126 118 C 113 118 103 102 103 78 Z" fill="${skin}" stroke="${ink}" stroke-width="1.6"/>
    <ellipse cx="116" cy="91" rx="2.6" ry="1.8" fill="${ink}"/>
    <ellipse cx="136" cy="91" rx="2.6" ry="1.8" fill="${ink}"/>
    <path d="M 110 85 Q 116 82 122 85 M 130 85 Q 136 82 142 85" fill="none" stroke="${ink}" stroke-width="1.3"/>
    <path d="M 126 88 L 124 98 L 128 98" fill="none" stroke="${ink}" stroke-width="1.2"/>
    <path d="M 118 106 Q 126 109 134 106" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>
    <!-- Cap / Bonnet -->
    <path d="M 92 78 C 90 54 112 48 128 48 C 146 48 164 56 162 78 Z" fill="${red}" stroke="${ink}" stroke-width="1.8"/>
    <path d="M 92 72 L 162 72 L 162 79 L 92 79 Z" fill="${blue}" stroke="${ink}" stroke-width="1.4"/>
    <path d="M 140 50 Q 158 46 166 60 Q 156 62 146 58 Z" fill="#fcfcfa" stroke="${ink}" stroke-width="1.2"/>
    <circle cx="110" cy="75.5" r="2.2" fill="${gold}" stroke="${ink}" stroke-width="0.9"/>
    <circle cx="126" cy="75.5" r="2.2" fill="${gold}" stroke="${ink}" stroke-width="0.9"/>
    <circle cx="142" cy="75.5" r="2.2" fill="${gold}" stroke="${ink}" stroke-width="0.9"/>
    ${drawPip(suitCode, 66, 76, 1.38, suitColor, false)}
  `;
}

export function renderCourtCard(rankCode, suitCode, suitColor) {
  const half = renderCourtHalf(rankCode, suitCode, suitColor);
  return `
  <defs>
    <clipPath id="courtTopClip"><rect x="42" y="46" width="168" height="130"/></clipPath>
    <clipPath id="courtBotClip"><rect x="42" y="176" width="168" height="130"/></clipPath>
  </defs>
  <rect x="42" y="46" width="168" height="260" fill="#fcfcfa"/>
  <g clip-path="url(#courtTopClip)">${half}</g>
  <g clip-path="url(#courtBotClip)">
    <g transform="rotate(180 126 176)">${half}</g>
  </g>
  <!-- Center divider line like real Bicycle courts -->
  <line x1="42" y1="176" x2="210" y2="176" stroke="#1e2d6b" stroke-width="1.4"/>
  <!-- Outer Bicycle royal navy frame -->
  <rect x="42" y="46" width="168" height="260" fill="none" stroke="#1e2d6b" stroke-width="2.1"/>
  `;
}

function renderRiderScrollCorner() {
  return `
  <g fill="none" stroke="#fcfcfa" stroke-linecap="round">
    <path d="M 0 0 C 16 2 28 12 28 28 C 28 38 18 46 10 42 C 4 38 6 28 14 28 C 19 28 21 33 17 36" stroke-width="2.1"/>
    <path d="M 4 0 C 20 8 36 2 44 14 C 48 20 42 28 34 25 C 29 23 30 16 36 16" stroke-width="1.7"/>
    <path d="M 0 8 C 8 22 2 40 12 52 C 18 58 26 52 22 44 C 19 39 12 41 13 47" stroke-width="1.6"/>
    <circle cx="14" cy="14" r="3.4" fill="#fcfcfa" stroke="none"/>
    <circle cx="32" cy="8" r="2.1" fill="#fcfcfa" stroke="none"/>
    <circle cx="7" cy="36" r="2.0" fill="#fcfcfa" stroke="none"/>
  </g>`;
}

function renderMedallion(primary, dark) {
  // Stylized mirrored cherub/rider emblem inside oval medallion
  return `
  <ellipse cx="0" cy="0" rx="52" ry="58" fill="${dark}" stroke="#fcfcfa" stroke-width="2.6"/>
  <ellipse cx="0" cy="0" rx="47" ry="53" fill="${primary}" stroke="#fcfcfa" stroke-width="1.1" stroke-dasharray="3.2 2.2"/>
  <!-- Stylized horizon & waves -->
  <path d="M -42 -6 Q -20 -13 0 -6 T 42 -6 M -40 12 Q -18 5 0 12 T 40 12" fill="none" stroke="#fcfcfa" stroke-width="1.3" opacity="0.72"/>
  <!-- Stylized wheel & rider silhouette -->
  <g fill="#fcfcfa">
    <!-- front wheel vertical edge -->
    <ellipse cx="0" cy="24" rx="4.2" ry="23" fill="none" stroke="#fcfcfa" stroke-width="2.4"/>
    <line x1="0" y1="3" x2="0" y2="45" stroke="#fcfcfa" stroke-width="1.5"/>
    <!-- handlebar -->
    <path d="M -16 -2 Q 0 2 16 -2" fill="none" stroke="#fcfcfa" stroke-width="2.8" stroke-linecap="round"/>
    <!-- wings -->
    <path d="M -7 -26 C -20 -34 -34 -24 -26 -14 C -20 -12 -14 -16 -8 -20 Z"/>
    <path d="M 7 -26 C 20 -34 34 -24 26 -14 C 20 -12 14 -16 8 -20 Z"/>
    <!-- torso & legs -->
    <ellipse cx="0" cy="-16" rx="9" ry="12"/>
    <path d="M -8 -6 L -12 15 L -7 16 L -3 -2 Z"/>
    <path d="M 8 -6 L 12 15 L 7 16 L 3 -2 Z"/>
    <!-- head -->
    <circle cx="0" cy="-34" r="8.2"/>
    <path d="M -6 -40 Q 0 -46 6 -40" fill="none" stroke="#fcfcfa" stroke-width="1.8" stroke-linecap="round"/>
  </g>
  <g fill="${primary}" opacity="0.65">
    <circle cx="-2.5" cy="-34" r="1.2"/>
    <circle cx="2.5" cy="-34" r="1.2"/>
  </g>`;
}

/**
 * Classic Bicycle Rider Back SVG (Red or Blue)
 * viewBox 0 0 252 352 (63×88 mm Poker ratio)
 */
export function renderCardBackSVG(colorMode = 'red') {
  const isBlue = colorMode === 'blue';
  const primary = isBlue ? '#134a9e' : '#ba1422';
  const dark = isBlue ? '#0b2d66' : '#8a0d18';
  const accent = isBlue ? '#1d5ec4' : '#d62030';

  // Radial fan spokes for the center hourglass wheel motif
  const spokes = [];
  for (let a = -62; a <= 62; a += 11) {
    const rad = (a * Math.PI) / 180;
    const x1 = Math.cos(rad) * 58;
    const y1 = Math.sin(rad) * 32;
    spokes.push(`<line x1="0" y1="0" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"/>`);
    spokes.push(`<line x1="0" y1="0" x2="${(-x1).toFixed(1)}" y2="${y1.toFixed(1)}"/>`);
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 252 352" role="img" aria-label="Dos Bicycle ${isBlue ? 'bleu' : 'rouge'}">
  <defs>
    <pattern id="riderLattice-${colorMode}" width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="${primary}"/>
      <path d="M 4 0 L 8 4 L 4 8 L 0 4 Z" fill="none" stroke="#fcfcfa" stroke-width="0.65" opacity="0.52"/>
      <circle cx="4" cy="4" r="0.85" fill="#fcfcfa" opacity="0.6"/>
    </pattern>
    <clipPath id="riderInnerClip-${colorMode}">
      <rect x="20" y="20" width="212" height="312" rx="4"/>
    </clipPath>
  </defs>

  <!-- Crisp white Bicycle poker card stock & margin -->
  <rect x="2" y="2" width="248" height="348" rx="14" fill="#fcfcfa" stroke="#d8d8d4" stroke-width="1.5"/>

  <!-- Outer colored frame -->
  <rect x="16" y="16" width="220" height="320" rx="6" fill="${primary}"/>
  <rect x="19" y="19" width="214" height="314" rx="4" fill="none" stroke="#fcfcfa" stroke-width="1.8"/>

  <!-- Lattice background inside inner frame -->
  <g clip-path="url(#riderInnerClip-${colorMode})">
    <rect x="20" y="20" width="212" height="312" fill="url(#riderLattice-${colorMode})"/>

    <!-- Ornate side lace strips -->
    <rect x="24" y="24" width="204" height="304" rx="3" fill="none" stroke="#fcfcfa" stroke-width="1.3"/>
    <rect x="28" y="28" width="196" height="296" rx="3" fill="none" stroke="${dark}" stroke-width="2.2"/>
    <rect x="30" y="30" width="192" height="292" rx="2" fill="none" stroke="#fcfcfa" stroke-width="1.1"/>

    <!-- Top & bottom corner scroll flourishes -->
    <g transform="translate(28 28)">${renderRiderScrollCorner()}</g>
    <g transform="translate(224 28) scale(-1 1)">${renderRiderScrollCorner()}</g>
    <g transform="translate(28 324) scale(1 -1)">${renderRiderScrollCorner()}</g>
    <g transform="translate(224 324) scale(-1 -1)">${renderRiderScrollCorner()}</g>

    <!-- Side heart-leaf medallions -->
    <g transform="translate(46 176)" fill="${dark}" stroke="#fcfcfa" stroke-width="1.5">
      <path d="M 0 -16 C 12 -10 16 -4 16 0 C 16 4 12 10 0 16 C -12 10 -16 4 -16 0 C -16 -4 -12 -10 0 -16 Z"/>
      <circle cx="0" cy="0" r="4" fill="#fcfcfa" stroke="none"/>
    </g>
    <g transform="translate(206 176)" fill="${dark}" stroke="#fcfcfa" stroke-width="1.5">
      <path d="M 0 -16 C 12 -10 16 -4 16 0 C 16 4 12 10 0 16 C -12 10 -16 4 -16 0 C -16 -4 -12 -10 0 -16 Z"/>
      <circle cx="0" cy="0" r="4" fill="#fcfcfa" stroke="none"/>
    </g>

    <!-- Top & bottom center ornamental crests -->
    <g transform="translate(126 42)" fill="${dark}" stroke="#fcfcfa" stroke-width="1.5">
      <path d="M -28 -8 C -16 -14 -8 -6 0 -14 C 8 -6 16 -14 28 -8 C 18 2 10 6 0 10 C -10 6 -18 2 -28 -8 Z"/>
      <circle cx="0" cy="-2" r="3" fill="#fcfcfa" stroke="none"/>
    </g>
    <g transform="translate(126 310) scale(1 -1)" fill="${dark}" stroke="#fcfcfa" stroke-width="1.5">
      <path d="M -28 -8 C -16 -14 -8 -6 0 -14 C 8 -6 16 -14 28 -8 C 18 2 10 6 0 10 C -10 6 -18 2 -28 -8 Z"/>
      <circle cx="0" cy="-2" r="3" fill="#fcfcfa" stroke="none"/>
    </g>

    <!-- Central Bicycle sunburst fan -->
    <g transform="translate(126 176)">
      <ellipse cx="0" cy="0" rx="64" ry="44" fill="${dark}" stroke="#fcfcfa" stroke-width="2"/>
      <g stroke="#fcfcfa" stroke-width="1.15" opacity="0.82">${spokes.join('')}</g>
      <circle cx="0" cy="0" r="8" fill="${accent}" stroke="#fcfcfa" stroke-width="2"/>
      <circle cx="0" cy="0" r="3.2" fill="#fcfcfa"/>
      <!-- diagonal propeller blade -->
      <path d="M -22 18 Q -4 6 22 -18 Q 26 -14 18 -6 Q 0 10 -18 22 Z" fill="${primary}" stroke="#fcfcfa" stroke-width="1.5"/>
    </g>

    <!-- Upper & Lower Mirrored Rider Medallions -->
    <g transform="translate(126 108)">${renderMedallion(primary, dark)}</g>
    <g transform="translate(126 244) rotate(180)">${renderMedallion(primary, dark)}</g>

    <!-- Vertical side framing columns -->
    <g fill="none" stroke="#fcfcfa" stroke-width="1.2" opacity="0.88">
      <path d="M 38 78 C 46 88 34 98 44 108 C 52 116 36 128 46 138"/>
      <path d="M 214 78 C 206 88 218 98 208 108 C 200 116 216 128 206 138"/>
      <path d="M 38 274 C 46 264 34 254 44 244 C 52 236 36 224 46 214"/>
      <path d="M 214 274 C 206 264 218 254 208 244 C 200 236 216 224 206 214"/>
    </g>
  </g>
</svg>`.trim();
}
