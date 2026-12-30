const STORAGE_KEY = 'void_magic_settings_v5';
const HOME_IMG_KEY = 'void_custom_homescreen_v1';

export const DEFAULT_SETTINGS = {
  rev: 3,
  activeTrick: 'passcode', // 'airdrop' | 'passcode' | 'call' | 'notes'
  armedCardId: 'KH', // Roi de Cœur par défaut pour tous les tours
  showArmDot: false,
  aodStandby: false, // Always-On Display dimmed lock screen (natural iOS standby)

  // Card appearance (Bicycle Poker 63×88 mm)
  cardBackColor: 'red', // 'red' | 'blue'
  cardStartSide: 'back', // 'back' (zéro spoil -> 1 tap révèle + gravité) | 'front'
  cardGravity: true,
  cardShakeChange: false, // Secousse magique : fausse carte -> secoue -> vraie carte
  decoyCardId: '3C', // 3 de Trèfle par défaut comme fausse carte avant secousse
  cardScalePct: 100, // 80 - 115

  // Accelerometer tap-on-table trigger (0 microphone, 0 iOS orange dot)
  motionThreshold: 1.35, // 0.5 - 3.5 m/s²
  motionStabilize: true, // ignore spikes unless the phone was lying still

  // Tour #8 — AirDrop Fantôme
  senderName: 'Inconnu',
  airdropThumbMode: 'blur', // 'blur' (zéro spoil sombre iOS) | 'doc' | 'card'
  backupDelaySec: 3,

  // Tour #9 — Le Code de Verrouillage
  unlockMode: 'homescreen', // 'homescreen' | 'card'
  passcodeLength: 6, // 6 | 4
  unlockOnAttempt: 2, // 1 | 2 | 3
  lastEnteredCode: '',

  // Tour #1 — Appel iOS 26 + Obturateur
  callerName: 'Numéro masqué',
  callDelaySec: 7,
  callAnswerStyle: 'slide', // 'slide' (locked iPhone) | 'buttons'
  callLineTemplate: 'Ne cherche plus… ta carte, c’est {card}.',

  // Tour #2 — La Note qui se Corrige
  noteText: 'Prédiction pour ce soir\nJe parie sur le Roi de Cœur.',
  noteStyle: 'retype', // 'retype' | 'strike'
  noteDelaySec: 3,
  noteStampAt: 0, // time shown next to the magic note

  // Display
  forceCustomStatusBar: false,
  carrier: 'Bouygues',
  battery: 81
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const saved = JSON.parse(raw);
    // Before rev 2 the shake trick was on without being asked for: the chosen card seemed ignored
    if (!saved.rev) saved.cardShakeChange = false;
    // Rev 3: the note is written as Notes shows it, a title then the sentence
    if ((saved.rev || 0) < 3 && typeof saved.noteText === 'string') {
      saved.noteText = saved.noteText.replace(/^(Prédiction pour ce soir) : je (parie sur [^\n]*)$/, '$1\nJe $2');
    }
    return { ...DEFAULT_SETTINGS, ...saved, rev: DEFAULT_SETTINGS.rev };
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
