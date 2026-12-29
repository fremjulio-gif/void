const CACHE_KEY = 'void_nantes_weather_v1';
const TTL_MS = 30 * 60 * 1000;

export const DEFAULT_WEATHER = {
  city: 'Nantes',
  temp: 13,
  high: 13,
  low: 9,
  label: 'Nuageux',
  icon: 'cloud',
  updatedAt: 0
};

const LAT = 47.2184;
const LON = -1.5536;

/** Is the sun above the horizon in Nantes? Computed on the phone, so it works offline. */
export function sunIsUp(date = new Date()) {
  const rad = Math.PI / 180;
  const d = date.getTime() / 86400000 - 10957.5; // days since 1 January 2000, noon UTC
  const anomaly = (357.529 + 0.98560028 * d) * rad;
  const lon =
    (280.459 + 0.98564736 * d + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const tilt = (23.439 - 0.00000036 * d) * rad;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(lon), Math.cos(lon));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(lon));
  const hourAngle = (((18.697374558 + 24.06570982441908 * d) % 24) * 15 + LON) * rad - ascension;
  const height = Math.asin(
    Math.sin(LAT * rad) * Math.sin(declination) +
      Math.cos(LAT * rad) * Math.cos(declination) * Math.cos(hourAngle)
  );
  return height > -0.833 * rad;
}

/** After sunset there is no sun to show: same sky, told as iOS tells a night. */
export function weatherView(w, now = new Date()) {
  const code = w.code ?? (w.label === 'Ensoleillé' ? 0 : undefined);
  if (code > 2 || code === undefined || sunIsUp(now)) return { label: w.label, icon: w.icon };
  return code === 2 ? { label: 'Nuageux', icon: 'cloud-moon' } : { label: 'Dégagé', icon: 'moon' };
}

function mapWmoCode(code) {
  if (code === 0) return { label: 'Ensoleillé', icon: 'sun' };
  if (code === 1 || code === 2) return { label: 'Éclaircies', icon: 'partly' };
  if (code === 3) return { label: 'Nuageux', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Brouillard', icon: 'cloud' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Pluie', icon: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Neige', icon: 'snow' };
  if (code >= 95) return { label: 'Orage', icon: 'storm' };
  return { label: 'Nuageux', icon: 'cloud' };
}

export function loadCachedWeather() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_WEATHER };
    return { ...DEFAULT_WEATHER, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_WEATHER };
  }
}

export async function refreshNantesWeather(onUpdate) {
  const cached = loadCachedWeather();
  if (cached.updatedAt && Date.now() - cached.updatedAt < TTL_MS) {
    return cached;
  }
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FParis&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) return cached;
    const data = await res.json();
    const mapped = mapWmoCode(data.current?.weather_code);
    const next = {
      city: 'Nantes',
      temp: Math.round(data.current?.temperature_2m ?? cached.temp),
      high: Math.round(data.daily?.temperature_2m_max?.[0] ?? cached.high),
      low: Math.round(data.daily?.temperature_2m_min?.[0] ?? cached.low),
      label: mapped.label,
      icon: mapped.icon,
      code: data.current?.weather_code,
      updatedAt: Date.now()
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    onUpdate?.(next);
    return next;
  } catch {
    return cached;
  }
}

const CLOUD = 'M7.2 16h11.6a4.4 4.4 0 0 0 .6-8.76A5.8 5.8 0 0 0 8.1 5.9 4.5 4.5 0 0 0 7.2 16z';

export function weatherGlyphSVG(icon) {
  if (icon === 'moon') {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M20.4 15.1A8.8 8.8 0 0 1 9.2 3.6a9 9 0 1 0 11.2 11.5z"/><path d="M15.6 2.4l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7zM20 8l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/></svg>`;
  }
  if (icon === 'cloud-moon') {
    return `<svg width="26" height="20" viewBox="0 0 28 21" fill="#fff"><path d="M26.6 7.6A5 5 0 0 1 20.2 1.3a5.6 5.6 0 0 0-3.6 4.2 7 7 0 0 1 4.6 2.9c1.1 0 2.1.3 3 .9a5.3 5.3 0 0 0 2.4-1.7z"/><path transform="translate(-1.5 3)" d="${CLOUD}"/></svg>`;
  }
  if (icon === 'partly') {
    return `<svg width="26" height="20" viewBox="0 0 28 21" fill="#fff"><circle cx="20" cy="7" r="3.6"/><g stroke="#fff" stroke-width="1.7" stroke-linecap="round"><path d="M20 .9v1M26.1 7h-1M24.3 2.7l-.7.7M15.7 2.7l.7.7M24.3 11.3l-.7-.7"/></g><path transform="translate(-1.5 3)" stroke="#1c1030" stroke-width="1.2" d="${CLOUD}"/></svg>`;
  }
  if (icon === 'sun') {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="12" r="5"/><g stroke="#fff" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="4.9" y2="19.1"/></g></svg>`;
  }
  if (icon === 'rain' || icon === 'storm') {
    return `<svg width="24" height="22" viewBox="0 0 26 24" fill="#fff"><path d="M7 15h11a4.5 4.5 0 0 0 .7-8.95A6 6 0 0 0 7.1 7.6 3.8 3.8 0 0 0 7 15z"/><g stroke="#fff" stroke-width="1.8" stroke-linecap="round"><line x1="9" y1="18" x2="8" y2="21"/><line x1="13.5" y1="18" x2="12.5" y2="21"/><line x1="18" y1="18" x2="17" y2="21"/></g></svg>`;
  }
  return `<svg width="24" height="18" viewBox="0 0 26 18" fill="#fff"><path d="${CLOUD}"/></svg>`;
}
