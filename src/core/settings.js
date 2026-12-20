const STORAGE_KEY = 'void_magic_settings_v2';
const HOME_IMG_KEY = 'void_custom_homescreen_v1';

export const DEFAULT_SETTINGS = {
  armedCardId: '7H', // 7 de Cœur (for 'card' unlock mode)
  unlockMode: 'homescreen', // 'homescreen' | 'card'
  passcodeLength: 6, // 6 or 4
  unlockOnAttempt: 2, // 1 | 2 | 3
  voiceEnabled: false, // optional mic arming for 'card' mode
  forceCustomStatusBar: false, // auto-hides in iOS standalone PWA
  carrier: 'Bouygues',
  battery: 81,
  lastEnteredCode: ''
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomHomeImage() {
  try {
    return localStorage.getItem(HOME_IMG_KEY) || '';
  } catch {
    return '';
  }
}

export function saveCustomHomeImage(dataUrl) {
  try {
    if (!dataUrl) localStorage.removeItem(HOME_IMG_KEY);
    else localStorage.setItem(HOME_IMG_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}
