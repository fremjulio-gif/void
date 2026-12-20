import { parseCardFromSpeech } from './cards.js';

export class MicEngine {
  constructor({ onCardDetected, onClapDetected, onStatusChange, getThreshold }) {
    this.onCardDetected = onCardDetected;
    this.onClapDetected = onClapDetected;
    this.onStatusChange = onStatusChange;
    this.getThreshold = getThreshold;

    this.recognition = null;
    this.stream = null;
    this.audioCtx = null;
    this.rafId = null;
    this.running = false;
    this.lastClapAt = 0;
    this.lastArmedAt = 0;
  }

  markArmed() {
    this.lastArmedAt = Date.now();
  }

  async start({ voice = true, clap = true } = {}) {
    if (this.running) return;
    this.running = true;
    this.onStatusChange?.('starting');

    if (voice) this.startSpeech();
    if (clap) await this.startClapDetector();
    this.onStatusChange?.('listening');
  }

  startSpeech() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = 'fr-FR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 2;

      rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || '';
          const card = parseCardFromSpeech(transcript);
          if (card) {
            this.markArmed();
            this.onCardDetected?.(card, transcript);
          }
        }
      };

      rec.onerror = () => {};
      rec.onend = () => {
        if (this.running) {
          setTimeout(() => {
            if (!this.running) return;
            try {
              rec.start();
            } catch {
              // ignore restart collision
            }
          }, 350);
        }
      };

      rec.start();
      this.recognition = rec;
    } catch {
      // Safari permission or unsupported
    }
  }

  async startClapDetector() {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      this.stream = stream;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextClass();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);
      const loop = () => {
        if (!this.running) return;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const amp = Math.abs(data[i] - 128) / 128;
          if (amp > peak) peak = amp;
        }
        const now = Date.now();
        const threshold = this.getThreshold ? this.getThreshold() : 0.32;
        if (peak >= threshold && now - this.lastClapAt > 1400 && now - this.lastArmedAt > 1200) {
          this.lastClapAt = now;
          this.onClapDetected?.(peak);
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    } catch {
      // microphone denied or unavailable
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.onStatusChange?.('idle');
  }
}
