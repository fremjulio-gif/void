import { cardWithArticle } from './cards.js';
import { decodeSounds, importSound, playImported } from './sounds.js';

let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  const ctx = getCtx();
  if (ctx) decodeSounds(ctx);
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
  }
}

/** Must run inside a tap: afterwards iOS allows speech started from a timer. */
export function primeSpeech() {
  if (!('speechSynthesis' in window)) return;
  const silent = new SpeechSynthesisUtterance(' ');
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

export function suspendAudio() {
  if (audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend().catch(() => {});
  }
}

export function importSoundFile(key, file) {
  const ctx = getCtx();
  return ctx ? importSound(ctx, key, file) : Promise.reject(new Error('no audio'));
}

/** The settings' "listen" button: the imported sound, once. */
let preview = null;
export function previewSound(key) {
  preview?.stop();
  const ctx = getCtx();
  preview = ctx ? playImported(ctx, key) : null;
}
export function stopPreview() {
  preview?.stop();
  preview = null;
}

export function playAirDropChime() {
  const ctx = getCtx();
  if (!ctx) return;
  if (playImported(ctx, 'airdrop')) return;
  const now = ctx.currentTime;
  const notes = [880, 1174.66, 1567.98];

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.065);
    gain.gain.setValueAtTime(0.0001, now + i * 0.065);
    gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.065 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.065);
    osc.stop(now + i * 0.065 + 0.6);
  });
}

export function playShutterClick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = i < bufferSize * 0.25 ? Math.exp(-i / 220) : Math.exp(-(i - bufferSize * 0.25) / 380);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2200, now);
  filter.Q.setValueAtTime(1.1, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.45, now);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

export function playKeyClick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1400, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.028);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

const TONES = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477],
  4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477],
  '*': [941, 1209], 0: [941, 1336], '#': [941, 1477]
};

/** The two notes of a telephone key, the standard every phone uses. */
export function playDialTone(key) {
  const ctx = getCtx();
  if (!ctx || !TONES[key]) return;
  const now = ctx.currentTime;
  TONES[key].forEach((freq) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.008);
    gain.gain.setValueAtTime(0.07, now + 0.14);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  });
}

export function playDeleteClick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(900, now);
  osc.frequency.exponentialRampToValueAtTime(240, now + 0.024);
  gain.gain.setValueAtTime(0.075, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

let ringInterval = null;
let ringSource = null;

export function startRingtone() {
  stopRingtone();
  const audio = getCtx();
  ringSource = audio ? playImported(audio, 'ring', { loop: true }) : null;
  if (ringSource) return;
  const playBurst = () => {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pattern = [
      { t: 0, f: 523.25 },
      { t: 0.14, f: 659.25 },
      { t: 0.28, f: 783.99 },
      { t: 0.42, f: 1046.5 },
      { t: 0.62, f: 783.99 },
      { t: 0.78, f: 659.25 }
    ];
    pattern.forEach(({ t, f }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.0001, now + t);
      gain.gain.exponentialRampToValueAtTime(0.14, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.24);
    });
  };
  playBurst();
  ringInterval = setInterval(playBurst, 2200);
}

export function stopRingtone() {
  ringSource?.stop();
  ringSource = null;
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
}

let lineNodes = null;

export function startPhoneLineAmbience() {
  stopPhoneLineAmbience();
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(300, now);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(1600, now);
  bandpass.Q.setValueAtTime(0.9, now);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(3400, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.016, now + 0.08);

  noise.connect(highpass);
  highpass.connect(bandpass);
  bandpass.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);

  // Faint cellular pickup click
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'sine';
  clickOsc.frequency.setValueAtTime(740, now);
  clickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.018);
  clickGain.gain.setValueAtTime(0.05, now);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
  clickOsc.connect(clickGain);
  clickGain.connect(ctx.destination);
  clickOsc.start(now);
  clickOsc.stop(now + 0.025);

  lineNodes = { noise, gain };
}

export function stopPhoneLineAmbience() {
  if (!lineNodes) return;
  try {
    const ctx = getCtx();
    if (ctx) {
      lineNodes.gain.gain.cancelScheduledValues(ctx.currentTime);
      lineNodes.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.02);
    }
    const n = lineNodes.noise;
    setTimeout(() => {
      try {
        n.stop();
      } catch {
        // already stopped
      }
    }, 90);
  } catch {
    // ignore
  }
  lineNodes = null;
}

export function playCallEndTone() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const beepLen = 0.14;
  const gap = 0.12;
  for (let i = 0; i < 3; i++) {
    const t = now + i * (beepLen + gap);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(425, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.012);
    gain.gain.setValueAtTime(0.11, t + beepLen - 0.015);
    gain.gain.linearRampToValueAtTime(0.0001, t + beepLen);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + beepLen + 0.01);
  }
}

function pickBestFrenchVoice(voices) {
  const frVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
  if (!frVoices.length) return null;
  const preferredNames = ['Thomas', 'Amélie', 'Amelie', 'Audrey', 'Aurélie', 'Aurelie'];
  for (const tier of ['premium', 'enhanced']) {
    const hit = frVoices.find(
      (v) =>
        v.name.toLowerCase().includes(tier) &&
        preferredNames.some((n) => v.name.includes(n))
    );
    if (hit) return hit;
    const anyTier = frVoices.find((v) => v.name.toLowerCase().includes(tier));
    if (anyTier) return anyTier;
  }
  const named = frVoices.find((v) => preferredNames.some((n) => v.name.includes(n)));
  if (named) return named;
  return frVoices.find((v) => v.lang.toLowerCase() === 'fr-fr') || frVoices[0];
}

export function speakCardLine(card, customTemplate, onEnd) {
  const phraseCard = cardWithArticle(card);
  const template =
    customTemplate && String(customTemplate).trim()
      ? String(customTemplate)
      : 'Ne cherche plus… ta carte, c’est {card}.';
  const text = template.replace(/\{card\}/gi, phraseCard);

  let finished = false;
  let safetyTimer = null;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(safetyTimer);
    stopPhoneLineAmbience();
    onEnd?.();
  };

  startPhoneLineAmbience();
  safetyTimer = setTimeout(finish, 3000 + text.length * 90);

  if (!('speechSynthesis' in window)) {
    clearTimeout(safetyTimer);
    safetyTimer = setTimeout(finish, 1800);
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'fr-FR';
    utter.rate = 0.94;
    utter.pitch = 0.92;
    const voice = pickBestFrenchVoice(window.speechSynthesis.getVoices());
    if (voice) utter.voice = voice;
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  } catch {
    finish();
  }
}
