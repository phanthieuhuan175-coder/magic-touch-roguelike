const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur = 0.1, type = 'square', gainVal = 0.08, endFreq = null) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  pop(combo = 0) {
    const freq = PENTATONIC[Math.min(combo, PENTATONIC.length - 1)];
    this.tone(freq, 0.09, 'triangle', 0.12, freq * 1.6);
  }

  spell() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.14, 'square', 0.07, f * 1.15), i * 35);
    });
  }

  ultimate() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.2, 'sawtooth', 0.09, f * 1.2), i * 45);
    });
  }

  sniper(fourth = false) {
    this.tone(fourth ? 1180 : 880, fourth ? 0.24 : 0.12, 'sawtooth', fourth ? 0.14 : 0.1, fourth ? 140 : 260);
  }

  slash() {
    this.tone(760, 0.07, 'sawtooth', 0.06, 190);
  }

  thunder() {
    this.tone(180, 0.35, 'sawtooth', 0.14, 42);
    setTimeout(() => this.tone(920, 0.09, 'square', 0.09, 240), 25);
  }

  explode() {
    this.tone(140, 0.25, 'sawtooth', 0.12, 35);
  }

  trap() {
    this.tone(210, 0.18, 'sawtooth', 0.12, 95);
    setTimeout(() => this.tone(140, 0.22, 'sawtooth', 0.12, 65), 110);
  }

  coin() {
    this.tone(987, 0.07, 'square', 0.07);
    setTimeout(() => this.tone(1318, 0.14, 'square', 0.07), 65);
  }

  hurt() {
    this.tone(160, 0.3, 'sawtooth', 0.14, 48);
  }

  bossHit() {
    this.tone(330, 0.12, 'square', 0.1, 660);
    setTimeout(() => this.tone(220, 0.28, 'sawtooth', 0.13, 55), 80);
  }
}
