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
  getCtx();
}

export function playAirDropChime() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [880, 1174.66, 1567.98]; // bright clean triad chime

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

let ringInterval = null;

export function startRingtone() {
  stopRingtone();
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
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
}

export function speakCardLine(cardLabel, onEnd) {
  if (!('speechSynthesis' in window)) {
    setTimeout(() => onEnd && onEnd(), 1400);
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(
    `Ne cherche plus... ta carte est le ${cardLabel}.`
  );
  utter.lang = 'fr-FR';
  utter.rate = 0.94;
  utter.pitch = 0.92;
  const voices = window.speechSynthesis.getVoices();
  const frVoice = voices.find((v) => v.lang.startsWith('fr'));
  if (frVoice) utter.voice = frVoice;
  utter.onend = () => onEnd && onEnd();
  utter.onerror = () => onEnd && onEnd();
  window.speechSynthesis.speak(utter);
}
