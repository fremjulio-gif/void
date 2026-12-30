// Monochrome Apple SF-Symbols-style inline SVGs (zero emojis in UI chrome)

export const ICON_FACEID_LOCK = `<svg width="15" height="22" viewBox="0 0 16 23" aria-hidden="true">
  <path d="M3.9 11V6.1a4.1 4.1 0 0 1 8.2 0V11" fill="none" stroke="currentColor" stroke-width="2.1"/>
  <rect x="0.5" y="9.6" width="15" height="12.6" rx="3" fill="currentColor"/>
</svg>`;

// Traced on the real lock screen
export const ICON_TORCH = `<svg width="13.4" height="32" viewBox="0 0 160 384" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
  <path d="M22 0h116q22 0 22 22v18H0V22Q0 0 22 0z"/>
  <path d="M0 58h160v30c0 16-10 24-18 36-10 14-14 22-14 36v200q0 24-24 24H56q-24 0-24-24V160c0-14-4-22-14-36C10 112 0 104 0 88zM80.5 148c-15.500 0-28.5 13-28.5 28.5v51c0 15.500 13 28.5 28.5 28.5s28.5-13 28.5-28.5v-51c0-15.500-13-28.5-28.5-28.5zM80 209a20 20 0 1 1 0 40a20 20 0 1 1 0-40z"/>
</svg>`;

export const ICON_CAMERA = `<svg width="30.8" height="25.8" viewBox="0 0 26 22" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
  <path d="M9.4 2.2c.35-.45.9-.7 1.48-.7h4.24c.58 0 1.13.25 1.48.7L18 4h3.5A3.5 3.5 0 0 1 25 7.5v10a3.5 3.5 0 0 1-3.5 3.5h-17A3.5 3.5 0 0 1 1 17.5v-10A3.5 3.5 0 0 1 4.5 4H8zM13 6.950a5.250 5.250 0 1 0 0 10.500a5.250 5.250 0 1 0 0-10.500zM13 8.750a3.450 3.450 0 1 1 0 6.900a3.450 3.450 0 1 1 0-6.900zM21.200 6.850a1.270 1.270 0 1 0 0 2.540a1.270 1.270 0 1 0 0-2.540z"/>
</svg>`;

export const ICON_AIRDROP = (() => {
  // Three rings open at the bottom, as on the iOS AirDrop sheet
  const arc = (r) => {
    const at = (deg) => [22 + r * Math.cos((deg * Math.PI) / 180), 22 + r * Math.sin((deg * Math.PI) / 180)];
    const [x1, y1] = at(128);
    const [x2, y2] = at(52);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  return `<svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
  <path d="${arc(20.3)}${arc(13.8)}${arc(7.6)}" stroke="#4398f7" stroke-width="3" stroke-linecap="round"/>
  <circle cx="22" cy="22" r="3.4" fill="#4398f7"/>
</svg>`;
})();

export const ICON_DOC_FILE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 46 58" aria-hidden="true">
  <path d="M4 0h28l14 14v40a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z" fill="#f8f9fa"/>
  <path d="M32 0l14 14H36a4 4 0 0 1-4-4V0z" fill="#d1d5db"/>
  <rect x="8" y="20" width="30" height="22" rx="4" fill="#e5e7eb"/>
  <circle cx="16" cy="27" r="3" fill="#9ca3af"/>
  <path d="M10 40l8-9 6 6 5-5 7 8H10z" fill="#9ca3af"/>
  <text x="23" y="52" font-family="-apple-system, sans-serif" font-size="8.5" font-weight="700" fill="#6b7280" text-anchor="middle" letter-spacing="0.06em">PNG</text>
</svg>`;

export const ICON_PHONE_UP = `<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
  <path d="M9.6 4.7c-.6-.7-1.6-.9-2.4-.5L4.7 5.5c-1.1.6-1.7 1.8-1.4 3 1.8 8.3 8.4 14.9 16.7 16.7 1.2.3 2.4-.3 3-1.4l1.3-2.5c.4-.8.2-1.8-.5-2.4l-3.4-2.8c-.7-.6-1.8-.6-2.5.1l-1.4 1.3a.9.9 0 0 1-1.1.1c-2.5-1.5-4.5-3.5-6-6a.9.9 0 0 1 .1-1.1l1.3-1.4c.7-.7.7-1.8.1-2.5L9.6 4.7z" transform="translate(1 1) rotate(13 15 15)"/>
</svg>`;

export const ICON_PHONE_DOWN = `<svg width="30" height="11.5" viewBox="0 0 30 11.5" fill="currentColor" aria-hidden="true">
  <path d="M15 0C23.6 0 30 3.1 30 7.6c0 2.4-.9 3.9-2.6 3.7l-4.9-.8c-1.4-.3-1.9-1.1-1.8-2.6l.1-2.2C19 5.1 17 4.8 15 4.8s-4 .3-5.8.9l.1 2.2c.1 1.5-.4 2.3-1.8 2.6l-4.9.8C.9 11.5 0 10 0 7.6 0 3.1 6.4 0 15 0z"/>
</svg>`;

export const ICON_SPEAKER = `<svg width="35" height="26" viewBox="0 0 35 26" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
  <path d="M1.8 8H6l7-6.2c.8-.7 2-.1 2 1v20.4c0 1.1-1.2 1.7-2 1L6 18H1.8C.8 18 0 17.2 0 16.2V9.8C0 8.8.8 8 1.8 8z" fill="currentColor" stroke="none"/>
  <path d="M19.2 9.2a5.6 5.6 0 0 1 0 7.6M23.4 5.6a11 11 0 0 1 0 14.8M27.8 2.2a16.4 16.4 0 0 1 0 21.6" stroke-width="2"/>
</svg>`;

export const ICON_MIC_MUTE = `<svg width="22" height="27" viewBox="0 0 22 27" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <defs><mask id="micSlash" maskUnits="userSpaceOnUse" x="0" y="0" width="22" height="27"><rect width="22" height="27" fill="#fff" stroke="none"/><path d="M2 0.5 21.5 22" stroke="#000" stroke-width="3"/></mask></defs>
  <g mask="url(#micSlash)">
    <rect x="7" y="0.5" width="8" height="16" rx="4" fill="currentColor" stroke="none"/>
    <path d="M3 10.5V13a8 8 0 0 0 16 0v-2.5M11 21v4.5M6.5 25.8h9"/>
  </g>
  <path d="M1 2 20.5 23.5"/>
</svg>`;

export const ICON_KEYPAD = `<svg width="26" height="25.2" viewBox="0 0 26 25.2" fill="currentColor" aria-hidden="true">
  ${[3.4, 12.6, 21.8].map((y) => [3.4, 13, 22.6].map((x) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join('')).join('')}
</svg>`;

export const ICON_MORE = `<svg width="25" height="5.5" viewBox="0 0 25 5.5" fill="currentColor" aria-hidden="true">
  <circle cx="2.75" cy="2.75" r="2.75"/><circle cx="12.5" cy="2.75" r="2.75"/><circle cx="22.25" cy="2.75" r="2.75"/>
</svg>`;

// Greyed out with a question mark for a number that cannot be video called
export const ICON_VIDEO_UNKNOWN = `<svg width="31" height="21" viewBox="0 0 31 21" fill="currentColor" aria-hidden="true">
  <defs><mask id="videoAsk" maskUnits="userSpaceOnUse" x="0" y="0" width="31" height="21"><rect width="31" height="21" fill="#fff"/><text x="11" y="15.6" text-anchor="middle" font-family="-apple-system, system-ui" font-size="15" font-weight="700" fill="#000">?</text></mask></defs>
  <g mask="url(#videoAsk)"><rect width="22" height="21" rx="5"/><path d="M23.5 7 29 2.9c.8-.6 2-.1 2 .9v13.4c0 1-1.2 1.5-2 .9L23.5 14z"/></g>
</svg>`;

export const ICON_PERSON_ADD = `<svg width="24" height="22" viewBox="0 0 24 22" fill="currentColor" aria-hidden="true">
  <circle cx="9" cy="5.6" r="4.6"/><path d="M.8 20.4C1 15.2 4.5 12 9 12s8 3.2 8.2 8.4c0 .6-.4 1-1 1H1.8c-.6 0-1-.4-1-1z"/>
  <path d="M19.5 6v7M16 9.5h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export const ICON_HOLD = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
  <circle cx="11" cy="11" r="9.8"/><path d="M8.6 7.6v6.8M13.4 7.6v6.8"/>
</svg>`;

export const ICON_CONTACTS = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
  <circle cx="12" cy="12" r="9.2"/>
  <circle cx="12" cy="9.5" r="3" fill="currentColor" stroke="none"/>
  <path d="M6.8 18.2a6.4 6.4 0 0 1 10.4 0" fill="currentColor" stroke="none"/>
</svg>`;

export const ICON_MESSAGE = `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 3.5c-5 0-9 3.4-9 7.6 0 2.3 1.2 4.3 3.2 5.7-.2 1.2-.8 2.4-1.5 3.1 1.8-.2 3.5-.8 4.8-1.6.8.2 1.6.3 2.5.3 5 0 9-3.4 9-7.5S17 3.5 12 3.5z"/>
</svg>`;

export const ICON_ALARM = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="13" r="7.5"/>
  <polyline points="12 9 12 13 14.8 14.6"/>
  <line x1="4.5" y1="4.8" x2="7.5" y2="2.6"/>
  <line x1="19.5" y1="4.8" x2="16.5" y2="2.6"/>
</svg>`;

export const ICON_CHEVRON_LEFT = `<svg width="12" height="21" viewBox="0 0 12 21" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="3">
  <path d="M10.4 1.6L1.7 10.5l8.7 8.9"/>
</svg>`;

export const ICON_ELLIPSIS = `<svg width="22" height="4.7" viewBox="0 0 22 4.7" fill="currentColor" aria-hidden="true">
  <circle cx="2.35" cy="2.35" r="2.35"/>
  <circle cx="11" cy="2.35" r="2.35"/>
  <circle cx="19.65" cy="2.35" r="2.35"/>
</svg>`;

export const ICON_SEARCH = `<svg width="18.5" height="18.5" viewBox="23 30 222 222" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="114" cy="121" r="79" stroke-width="24"/>
  <path d="M176 183l52 52" stroke-width="32"/>
</svg>`;

export const ICON_MIC = `<svg width="13.6" height="20.2" viewBox="28 22 164 242" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="20">
  <rect x="77" y="32" width="66" height="136" rx="33"/>
  <path d="M42 112c0 58 29 92 68 92s68-34 68-92M110 204v48M58 253h104"/>
</svg>`;

export const ICON_COMPOSE = `<svg width="24.3" height="23.7" viewBox="17 27 292 285" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="24">
  <path d="M212 69H84c-30 0-55 25-55 55v121c0 30 25 55 55 55h128c30 0 55-25 55-55V118"/>
  <path d="M116 213l15-37 116-114 21 21-116 115z" fill="currentColor" stroke-width="8"/>
  <path d="M262 46l9-9c6-6 16-6 22 0s6 16 0 22l-9 9z" fill="currentColor" stroke-width="6"/>
</svg>`;

export const ICON_LOCK = `<svg width="12" height="14" viewBox="0 0 14 16" fill="currentColor" aria-hidden="true">
  <path d="M7 1a3.5 3.5 0 0 0-3.5 3.5V7H3a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 3 15h8a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11 7h-.5V4.5A3.5 3.5 0 0 0 7 1zm2 6H5V4.5a2 2 0 1 1 4 0V7z"/>
</svg>`;

// iOS 26 Note Editor Liquid Glass Chrome Icons (IMG_1494.PNG)
export const ICON_UNDO = `<svg width="23.6" height="22.5" viewBox="14 10 283 270" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="28">
  <path d="M112 25L29 107l83 83M31 108h162c51 0 90 32 90 79s-39 79-90 79h-42"/>
</svg>`;

export const ICON_SHARE = `<svg width="20.3" height="26" viewBox="70 20 244 312" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="22">
  <path d="M150 123h-24c-25 0-45 20-45 45v108c0 25 20 45 45 45h132c25 0 45-20 45-45V168c0-25-20-45-45-45h-24"/>
  <path d="M192 213V33M146 78l46-46 46 46"/>
</svg>`;

export const ICON_CHECKLIST = `<svg width="27" height="24.3" viewBox="0 8 324 292" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="22">
  <circle cx="62" cy="70" r="62" fill="currentColor" stroke="none"/>
  <path d="M35 73l20 24 33-52" stroke="#1f1f1f" stroke-width="15"/>
  <circle cx="62" cy="237" r="52" stroke-width="20"/>
  <path d="M171 70h141M171 237h141"/>
</svg>`;

export const ICON_PAPERCLIP = `<svg width="23" height="25.8" viewBox="14 17 276 309" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="23">
  <path d="M262 183L148 297c-28 28-70 28-97 1s-27-68 1-96L206 48c19-19 48-19 65-2 18 18 18 47-1 66L128 254c-10 10-25 10-34 1s-9-24 1-34l94-94"/>
</svg>`;

export const ICON_MARKUP = `<svg width="24.5" height="24.5" viewBox="8 9 294 294" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" stroke-width="20">
  <circle cx="155" cy="156" r="135" stroke-width="24"/>
  <path d="M155 88l27 78h-54z" fill="currentColor" stroke-width="10"/>
  <path d="M122 172h66M126 174l-28 98M184 174l28 98"/>
</svg>`;

export const ICON_LOC_ARROW = `<svg width="11.7" height="11.7" viewBox="0 0 14 14" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true">
  <path d="M13 1L1 6.2l5.1 1.7L7.8 13 13 1z"/>
</svg>`;

export const ICON_PERSON = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <circle cx="12" cy="8" r="5"/><path d="M2.5 22c.6-5 4.6-7.6 9.500-7.6s8.900 2.6 9.500 7.6z"/>
</svg>`;

export const ICON_CHECK = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="4 10.5 8.2 14.6 16 5.6"/>
</svg>`;

// Right side of the status bar, traced on the real capture: signal, wifi, battery, and on
// the lock screen the little handle under them
export const statusIcons = (battery, handle) => {
  const level = Math.max(0, Math.min(100, battery));
  const bars = [6.4, 8.4, 10.7, 13]
    .map((h, i) => `<rect x="${i * 5.35}" y="${13 - h}" width="3.35" height="${h}" rx="1.6"/>`)
    .join('');
  return `<svg class="status-icons" width="76" height="21" viewBox="0 0 76 21" fill="#fff" aria-hidden="true">
    ${bars}
    <g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round">
      <path d="M26 4.7a10.6 10.6 0 0 1 14.6 0" opacity="0.3"/>
      <path d="M29 8.7a6.4 6.4 0 0 1 8.6 0"/>
    </g>
    <path d="m33.3 13.4-2.3-2.5a3.4 3.4 0 0 1 4.6 0z" stroke="#fff" stroke-width="1" stroke-linejoin="round"/>
    <defs><clipPath id="battery"><rect x="48.3" width="23.7" height="13.6" rx="4.4"/></clipPath></defs>
    <rect x="48.3" width="23.7" height="13.6" rx="4.4" opacity="0.45"/>
    <rect x="48.3" width="${(23.7 * level) / 100}" height="13.6" clip-path="url(#battery)"/>
    <path d="M73.2 4.6c1.6.4 2.6 1.3 2.6 2.2s-1 1.8-2.6 2.2z" opacity="0.45"/>
    <text x="60.2" y="10.9" text-anchor="middle" font-family="-apple-system, system-ui" font-size="11.6" font-weight="700" fill="#000">${level}</text>
    ${handle ? '<rect x="9.3" y="18.2" width="53" height="2.4" rx="1.2" opacity="0.26"/>' : ''}
  </svg>`;
};

// Notes search and folder menu
export const ICON_CLOSE = `<svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
  <path d="M2 2l13 13M15 2 2 15"/>
</svg>`;
export const ICON_GALLERY = `<svg width="21" height="21" viewBox="0 0 21 21" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <rect x="1" y="1" width="8" height="8" rx="2"/><rect x="12" y="1" width="8" height="8" rx="2"/><rect x="1" y="12" width="8" height="8" rx="2"/><rect x="12" y="12" width="8" height="8" rx="2"/>
</svg>`;
export const ICON_SORT = `<svg width="21" height="21" viewBox="0 0 21 21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M6 17V4M2.5 7.5 6 4l3.5 3.5M15 4v13M11.5 13.5 15 17l3.5-3.5"/>
</svg>`;
export const ICON_CALENDAR = `<svg width="21" height="21" viewBox="0 0 21 21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
  <rect x="2" y="3.5" width="17" height="15" rx="3.5"/><path d="M2 8.5h17M6.5 2v3M14.5 2v3"/>
</svg>`;
