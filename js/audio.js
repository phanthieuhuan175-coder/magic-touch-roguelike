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

  // Short, layered cues. No looping source survives a pause or a wave change.
  purifier(event) {
    switch (event) {
      case 'portal':
        this.tone(88, .48, 'triangle', .12, 440);
        this.tone(1380, .32, 'sine', .042, 345);
        break;
      case 'shield':
      case 'bash':
        this.tone(370, .31, 'sine', .09, 740);
        this.tone(555, .26, 'triangle', .06, 1110);
        if (event === 'bash') this.tone(82, .5, 'sawtooth', .045, 185);
        break;
      case 'aim':
        this.tone(230, .55, 'triangle', .085, 920);
        break;
      case 'shot':
        this.tone(1180, .21, 'sawtooth', .055, 75);
        this.tone(185, .28, 'triangle', .14, 45);
        break;
      case 'dash':
        this.tone(65, .58, 'sawtooth', .048, 230);
        this.tone(130, .45, 'triangle', .105, 460);
        break;
      case 'reflect':
        this.tone(880, .32, 'sine', .09, 1320);
        this.tone(1320, .22, 'triangle', .07, 1760);
        break;
      case 'break':
        this.tone(510, .14, 'square', .036, 95);
        break;
      case 'collapse':
        this.tone(720, .45, 'triangle', .085, 48);
        this.tone(98, .52, 'sawtooth', .05, 32);
        break;
    }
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
