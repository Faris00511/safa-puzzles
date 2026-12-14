// Tactile Web Audio synthesizer — zero external audio dependencies
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration = 0.08, type = 'sine', gain = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(520, 0.045, 'triangle', 0.05);
  }

  correct() {
    this._tone(587.33, 0.08, 'triangle', 0.07, 0);
    this._tone(880, 0.13, 'triangle', 0.075, 0.065);
  }

  wrong() {
    this._tone(210, 0.14, 'sawtooth', 0.055, 0);
    this._tone(165, 0.18, 'sawtooth', 0.05, 0.08);
  }

  tick() {
    this._tone(740, 0.03, 'sine', 0.035);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.18, 'triangle', 0.08, i * 0.09);
    });
  }
}

export const sound = new SoundEngine();
