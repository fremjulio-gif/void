/**
 * Accelerometer-based table-tap / knock detector (DeviceMotionEvent).
 * Requires ZERO microphone access, so iOS never displays the orange mic indicator.
 */

export class MotionTriggerEngine {
  constructor({ onTrigger, onStatusChange, getThreshold }) {
    this.onTrigger = onTrigger;
    this.onStatusChange = onStatusChange;
    this.getThreshold = getThreshold;

    this.running = false;
    this.handler = null;
    this.lastMagnitude = null;
    this.lastTriggerAt = 0;
    this.armedAt = 0;
  }

  static async requestPermissionIfNeeded() {
    if (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) {
      try {
        const res = await DeviceMotionEvent.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  async start() {
    this.stop();
    const granted = await MotionTriggerEngine.requestPermissionIfNeeded();
    if (!granted) {
      this.onStatusChange?.('denied');
      return false;
    }

    this.running = true;
    this.lastMagnitude = null;
    this.armedAt = Date.now();

    this.handler = (event) => {
      if (!this.running) return;
      // Prefer pure user acceleration (gravity removed); fall back to delta on gravity-included
      const lin = event.acceleration;
      let spike = 0;

      if (lin && lin.x !== null && lin.y !== null && lin.z !== null) {
        spike = Math.hypot(lin.x, lin.y, lin.z);
      } else if (event.accelerationIncludingGravity) {
        const g = event.accelerationIncludingGravity;
        const mag = Math.hypot(g.x || 0, g.y || 0, g.z || 0);
        if (this.lastMagnitude !== null) {
          spike = Math.abs(mag - this.lastMagnitude);
        }
        this.lastMagnitude = mag;
      }

      const now = Date.now();
      const threshold = this.getThreshold ? this.getThreshold() : 1.35;
      // 900ms grace period after arming so putting the phone down doesn't trigger immediately
      if (spike >= threshold && now - this.armedAt > 900 && now - this.lastTriggerAt > 1500) {
        this.lastTriggerAt = now;
        this.onTrigger?.(spike);
      }
    };

    window.addEventListener('devicemotion', this.handler);
    this.onStatusChange?.('armed');
    return true;
  }

  stop() {
    this.running = false;
    if (this.handler) {
      window.removeEventListener('devicemotion', this.handler);
      this.handler = null;
    }
    this.lastMagnitude = null;
    this.onStatusChange?.('idle');
  }
}
