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
    this.transitionTimer = null;
    this.running = false;
    this.mode = 'voice-then-clap';
    this.stage = 'idle'; // 'idle' | 'voice' | 'clap'
    this.lastClapAt = 0;
    this.lastArmedAt = 0;
  }

  setStage(stage) {
    this.stage = stage;
    this.onStatusChange?.(stage);
  }

  markArmed() {
    this.lastArmedAt = Date.now();
  }

  async start({ mode = 'voice-then-clap' } = {}) {
    this.stop();
    this.running = true;
    this.mode = mode;

    if (mode === 'clap-only') {
      this.setStage('clap');
      await this.startClapDetector();
      return;
    }

    // Never run SpeechRecognition and getUserMedia simultaneously on iOS Safari
    this.setStage('voice');
    this.startSpeech();
  }

  async switchToClap() {
    if (!this.running) return;
    this.stopSpeech();
    clearTimeout(this.transitionTimer);
    this.transitionTimer = setTimeout(async () => {
      if (!this.running) return;
      this.setStage('clap');
      await this.startClapDetector();
    }, 400);
  }

  startSpeech() {
    this.stopSpeech();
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
            if (this.mode === 'voice-then-clap') {
              this.switchToClap();
              return;
            }
          }
        }
      };

      rec.onerror = (e) => {
        if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') {
          this.stop();
          this.setStage('denied');
        }
      };
      rec.onend = () => {
        if (this.running && this.stage === 'voice') {
          setTimeout(() => {
            if (!this.running || this.stage !== 'voice') return;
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

  stopSpeech() {
    if (!this.recognition) return;
    try {
      this.recognition.onend = null;
      this.recognition.onresult = null;
      this.recognition.stop();
    } catch {
      // ignore
    }
    this.recognition = null;
  }

  async startClapDetector() {
    this.stopClap();
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (!this.running) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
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
        if (!this.running || this.stage !== 'clap') return;
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const amp = Math.abs(data[i] - 128) / 128;
          if (amp > peak) peak = amp;
        }
        const now = Date.now();
        const threshold = this.getThreshold ? this.getThreshold() : 0.30;
        if (peak >= threshold && now - this.lastClapAt > 1400 && now - this.lastArmedAt > 1100) {
          this.lastClapAt = now;
          this.onClapDetected?.(peak);
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    } catch {
      // microphone denied or unavailable — report clean fallback state
      this.stopClap();
      this.setStage('denied');
    }
  }

  stopClap() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  stop() {
    this.running = false;
    clearTimeout(this.transitionTimer);
    this.stopSpeech();
    this.stopClap();
    this.setStage('idle');
  }
}
