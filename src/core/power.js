/**
 * Power & Lifecycle resilience manager for iOS Safari PWA:
 * - Screen Wake Lock API (prevents 30s auto-lock in iOS Low Power Mode while armed)
 * - Automatic silent recovery when returning from background / screen wake
 */

export class PowerLifecycle {
  constructor({ onResume, onPause }) {
    this.onResume = onResume;
    this.onPause = onPause;
    this.sentinel = null;
    this.wantWakeLock = false;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (this.wantWakeLock) this.acquireWakeLock();
        this.onResume?.();
      } else {
        this.releaseWakeLockOnly();
        this.onPause?.();
      }
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        if (this.wantWakeLock) this.acquireWakeLock();
        this.onResume?.();
      }
    });
  }

  async setWakeLock(enabled) {
    this.wantWakeLock = Boolean(enabled);
    if (this.wantWakeLock) {
      await this.acquireWakeLock();
    } else {
      await this.releaseWakeLockOnly();
    }
  }

  async acquireWakeLock() {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    if (this.sentinel) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
    } catch {
      // Ignore if battery saver / browser blocks wakeLock
    }
  }

  async releaseWakeLockOnly() {
    if (!this.sentinel) return;
    try {
      await this.sentinel.release();
    } catch {
      // ignore
    }
    this.sentinel = null;
  }
}
