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
      'https://api.open-meteo.com/v1/forecast?latitude=47.2184&longitude=-1.5536&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FParis&forecast_days=1';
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
      updatedAt: Date.now()
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    onUpdate?.(next);
    return next;
  } catch {
    return cached;
  }
}

export function weatherGlyphSVG(icon) {
  if (icon === 'sun') {
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="12" r="5"/><g stroke="#fff" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="4.9" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="19.1" y2="19.1"/><line x1="19.1" y1="4.9" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="4.9" y2="19.1"/></g></svg>`;
  }
  if (icon === 'rain' || icon === 'storm') {
    return `<svg width="24" height="22" viewBox="0 0 26 24" fill="#fff"><path d="M7 15h11a4.5 4.5 0 0 0 .7-8.95A6 6 0 0 0 7.1 7.6 3.8 3.8 0 0 0 7 15z"/><g stroke="#fff" stroke-width="1.8" stroke-linecap="round"><line x1="9" y1="18" x2="8" y2="21"/><line x1="13.5" y1="18" x2="12.5" y2="21"/><line x1="18" y1="18" x2="17" y2="21"/></g></svg>`;
  }
  return `<svg width="24" height="18" viewBox="0 0 26 18" fill="#fff"><path d="M7.2 16h11.6a4.4 4.4 0 0 0 .6-8.76A5.8 5.8 0 0 0 8.1 5.9 4.5 4.5 0 0 0 7.2 16z"/></svg>`;
}
