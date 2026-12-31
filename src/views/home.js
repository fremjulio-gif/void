import { ICON_LOC_ARROW } from '../core/icons.js';
import { alertText, weatherGlyphSVG, weatherView } from '../core/weather.js';
import { escapeHTML } from './notes.js';

const WEEKDAYS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

// The icon grid of the screenshots, in points on a 375×812 screen
const COL = [15.5, 105.1, 194.8, 284.4];
const ROW = [67.8, 157.2, 246.5, 335.7, 424.9, 514.2];
const at = (row, ...cols) => cols.map((col) => [COL[col], ROW[row]]);

// Icons that darken under the finger, page by page (Notes has its own button)
const TILES = [
  [...at(4, 0, 1, 2), ...at(5, 0, 1, 2, 3)],
  [...at(4, 0, 1, 2, 3), ...at(5, 0, 1, 2, 3)],
  [...at(2, 0, 1, 2, 3), ...at(3, 0, 1, 2, 3), ...at(4, 0, 1)]
];
const DOCK = COL.map((x) => [x, 721]);

// The App Library, past the last page: three icons and a cluster of small ones in each folder
const FOLDERS = [147, 337, 527, 717].flatMap((y) => [21, 195.3].map((x) => [x, y]));
const LIBRARY = FOLDERS.flatMap(([x, y]) => [
  [x + 11.8, y + 12.2],
  [x + 85.7, y + 12.2],
  [x + 11.8, y + 86.8]
]).filter(([, y]) => y < 800);

// The parts of the first page that fly in after the code, in points on a 375×812 screen
export const PIECES = [
  { box: [15, 66, 346, 166] }, // music
  { box: [15, 244.7, 166.7, 166.3] }, // photo
  { box: [194.3, 244.7, 166.7, 166.3], overlay: '.home-weather-overlay' },
  ...[15, 104.3, 194.3, 283.7].map((x) => ({ box: [x, 423.7, 77, 76.6] })),
  { box: [15, 512.7, 77, 77], overlay: '.home-cal-overlay' },
  { box: [104.3, 512.7, 77, 77] },
  { box: [194.3, 501.7, 88.4, 88] }, // with its badge
  { box: [283.7, 501.7, 88.3, 88] }, // with its badge
  { box: [163, 676, 49.4, 12], kind: 'dots' },
  { box: [7, 709, 361, 96.4], kind: 'dock' }
];

export function calendarHTML(date = new Date()) {
  return `
    <span class="home-cal-weekday">${WEEKDAYS[date.getDay()]}</span>
    <span class="home-cal-num">${date.getDate()}</span>
  `;
}

export function weatherHTML(w, now = new Date()) {
  const sky = weatherView(w, now);
  const alert = alertText(w.alerts, now);
  return `
    <div class="hw-city">${escapeHTML(w.city)} ${ICON_LOC_ARROW}</div>
    <div class="hw-temp">${w.temp}°</div>
    <div class="hw-bottom">
      <div class="hw-icon">${weatherGlyphSVG(sky.icon)}</div>
      ${
        alert
          ? `<div class="hw-alert">${escapeHTML(alert)}</div>`
          : `<div class="hw-cond">${escapeHTML(sky.label)}</div><div class="hw-hilo">↑ ${w.high}° ↓ ${w.low}°</div>`
      }
    </div>
  `;
}

const tile = ([x, y], kind = '') =>
  `<button class="home-tile ${kind}" type="button" tabindex="-1" aria-hidden="true" style="left:${(x / 375) * 100}%;top:${(y / 812) * 100}%"></button>`;

/**
 * Three pages over a still wallpaper and dock, then the App Library, as on the phone they are
 * copied from. The dock and the dots leave with the last page.
 * An imported picture replaces all of it with a single page.
 */
export function renderHomeView({ customImage, weather, page = 0 }) {
  if (customImage) {
    const image = `url('${customImage}')`;
    return `
      <div class="home-screen" style="background-image: ${image}">
        <div class="home-glass" aria-hidden="true"><div style="background-image: ${image}"></div></div>
        <div class="home-relock-zone" id="homeRelockZone"></div>
      </div>
    `;
  }

  const first = `
    <div class="home-weather-overlay" id="homeWeather">${weatherHTML(weather)}</div>
    <button class="home-notes-hotspot" id="homeNotesIcon" type="button" aria-label="Notes"></button>
    <div class="home-cal-overlay" id="homeCalendar">${calendarHTML()}</div>
  `;

  const inLibrary = page === TILES.length ? 1 : 0;

  return `
    <div class="home-screen" style="background-image: url('./home-wall.jpg')">
      <div class="home-library-wall" style="opacity: ${inLibrary}"></div>
      <div class="home-relock-zone" id="homeRelockZone"></div>
      <div class="home-pager" style="transform: translate3d(${page * -100}%, 0, 0)">
        ${TILES.map(
          (tiles, i) => `
            <div class="home-page" style="left: ${i * 100}%">
              <div class="home-layer home-layer-${i + 1}"></div>
              ${i === 0 ? first : ''}
              ${tiles.map((spot) => tile(spot)).join('')}
            </div>`
        ).join('')}
        <div class="home-page" style="left: ${TILES.length * 100}%">
          <div class="home-layer home-layer-library"></div>
          ${LIBRARY.map((spot) => tile(spot, 'small')).join('')}
        </div>
      </div>
      <div class="home-foot" style="transform: translate3d(${inLibrary * -100}%, 0, 0)">
        <div class="home-layer home-layer-dock"></div>
        ${DOCK.map((spot) => tile(spot)).join('')}
        <div class="home-dots" aria-hidden="true">
          ${TILES.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('')}
        </div>
      </div>
    </div>
  `;
}
