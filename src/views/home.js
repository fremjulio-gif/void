import { ICON_LOC_ARROW } from '../core/icons.js';
import { weatherGlyphSVG } from '../core/weather.js';
import { escapeHTML } from './notes.js';

const WEEKDAYS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

// App tiles of public/home.jpg in points on a 375×812 screen (Notes has its own button)
const TILES = [
  ...[17, 106, 196].map((x) => [x, 426]),
  ...[17, 106, 196, 285].map((x) => [x, 515]),
  ...[16, 106, 195, 285].map((x) => [x, 722])
];

// The parts of public/home.jpg that fly in after the code, in points on a 375×812 screen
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

export function weatherHTML(w) {
  return `
    <div class="hw-city">${escapeHTML(w.city)} ${ICON_LOC_ARROW}</div>
    <div class="hw-temp">${w.temp}°</div>
    <div class="hw-bottom">
      <div class="hw-icon">${weatherGlyphSVG(w.icon)}</div>
      <div class="hw-cond">${escapeHTML(w.label)}</div>
      <div class="hw-hilo">↑ ${w.high}° &nbsp;↓ ${w.low}°</div>
    </div>
  `;
}

export function renderHomeView({ customImage, weather }) {
  const image = `url('${customImage || './home.jpg'}')`;
  const tile = ([x, y]) =>
    `<button class="home-tile" type="button" tabindex="-1" aria-hidden="true" style="left:${(x / 375) * 100}%;top:${(y / 812) * 100}%"></button>`;

  return `
    <div class="home-screen" style="background-image: ${image}">
      ${customImage ? `<div class="home-glass" aria-hidden="true"><div style="background-image: ${image}"></div></div>` : ''}
      <div class="home-relock-zone" id="homeRelockZone"></div>
      ${
        customImage
          ? ''
          : `<div class="home-weather-overlay" id="homeWeather">${weatherHTML(weather)}</div>
             <button class="home-notes-hotspot" id="homeNotesIcon" type="button" aria-label="Notes"></button>
             <div class="home-cal-overlay" id="homeCalendar">${calendarHTML()}</div>
             ${TILES.map(tile).join('')}`
      }
    </div>
  `;
}
