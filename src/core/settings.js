const STORAGE_KEY = 'void_magic_settings_v1';

export const DEFAULT_SETTINGS = {
  activeTrick: 'airdrop', // 'airdrop' | 'passcode' | 'call' | 'notes'
  armedCardId: '7H', // backup default: 7 de Cœur
  carrier: 'Bouygues',
  battery: 81,
  senderName: 'Inconnu',
  passcodeLength: 6, // 6 or 4
  passcodeFakeFailOnce: true,
  clapThreshold: 0.32, // 0.12 - 0.7
  callDelayMs: 6000,
  voiceEnabled: true,
  clapEnabled: true,
  noteDraft: 'Prédiction de ce soir : je pense que tu vas choisir le 3 de Trèfle.'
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
