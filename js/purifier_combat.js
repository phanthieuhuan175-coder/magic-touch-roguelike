import { PurifierCores, coreSpecs } from './purifier_cores.js';

export const combatRules = {
  limit: 25, shield: 2, aim: 1.8, perfect: 0.25, dash: 3
};

const tactics = {
  easy:   { pace: 1.25, comboEvery: 3, strafe: .075 },
  normal: { pace: 1, comboEvery: 2, strafe: .12 },
  hard:   { pace: .8, comboEvery: 1, strafe: .16 }
};

// A self-contained sparring encounter. No dependencies on the run or wall clock.
export class PurifierFight {
  constructor(level = 'normal', chestSymbols) {
    this.tactic = tactics[level];
    this.guards = 0;
    this.side = 0;
    this.destination = 0;
    this.cores = new PurifierCores(chestSymbols);
    this.hp = 3;
    this.rage = 0;
    this.left = combatRules.limit;
    this.sequence = 0;
    this.next = 'shield';
    this.notice = '';
    this.noticeLeft = 0;
    this.enter('ready', 0);
  }

  get ended() { return this.phase === 'won' || this.phase === 'lost'; }
  get active() { return !this.ended && this.phase !== 'ready'; }
  get remaining() { return Math.max(0, this.duration - this.elapsed); }
  get perfect() { return this.phase === 'aim' && this.remaining <= combatRules.perfect + 1e-9; }
  get furious() { return this.cores.canUse('guard') !== this.cores.canUse('fire'); }
  get dive() {
    if (this.phase === 'dash' || this.phase === 'bash') return (this.elapsed / this.duration) ** 3;
    if (this.phase === 'won' || this.phase === 'lost') return this.entryDive;
    return (this.entryDive || 0) * Math.max(0, 1 - this.elapsed / .9) ** 2;
  }
  get combo() {
    return this.phase === 'shield' && !this.furious &&
      (this.guards % this.tactic.comboEvery === 0 || this.cores.hp.coreLeft === 1);
  }

  aim() {
    this.next = 'shield';
    this.enter('aim', combatRules.aim * this.tactic.pace * (this.furious ? .75 : 1));
  }

  dash() {
    this.enter('dash', combatRules.dash * this.tactic.pace);
  }

  enter(phase, duration) {
    this.entryDive = this.phase ? this.dive : 0;
    if (phase === 'idle' || phase === 'shot') {
      this.destination = this.side >= 0 ? -this.tactic.strafe : this.tactic.strafe;
    }
    if (phase === 'dash') this.destination = 0;
    this.phase = phase;
    this.elapsed = 0;
    this.duration = duration;
    this.sequence++;
  }

  start() {
    if (this.phase === 'ready') this.enter('idle', 0.9);
  }

  notify(message) {
    this.notice = message;
    this.noticeLeft = 1.15;
  }

  damage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.notify('Thành mất ' + amount + ' máu.');
    if (!this.hp) this.enter('lost', 0);
  }

  advance() {
    switch (this.phase) {
      case 'aim':
        this.damage(1);
        if (this.hp) this.enter('shot', 0.6);
        return;
      case 'dash':
        this.damage(2);
        if (this.hp) this.enter('recover', 0.9);
        return;
      case 'shield':
        if (this.combo) this.aim();
        else this.enter('idle', .72 * this.tactic.pace);
        return;
      case 'bash':
        this.damage(1);
        if (this.hp) this.enter('recover', .9);
        return;
      case 'shot':
        this.enter('idle', (this.furious ? .36 : .72) * this.tactic.pace);
        return;
    }
    if (!this.cores.locked) this.dash();
    else if (!this.cores.canUse('fire')) this.enter('bash', 2 * this.tactic.pace);
    else if (this.cores.canUse('guard') && this.next === 'shield') {
      this.next = 'aim';
      this.guards++;
      this.enter('shield', combatRules.shield * this.tactic.pace);
    } else {
      this.aim();
    }
  }

  update(dt) {
    while (this.active && dt > 0) {
      const step = Math.min(dt, this.remaining, this.left);
      this.side += (this.destination - this.side) * -Math.expm1(-7 * step);
      this.elapsed += step;
      this.left -= step;
      this.noticeLeft -= step;
      dt -= step;
      if (this.left <= 1e-9) this.enter('lost', 0);
      else if (this.remaining <= 1e-9) this.advance();
    }
  }

  // The stroke must begin during this particular warning, not a previous attack.
  strike(id, startedIn) {
    if (!this.active) return;
    if (id === 'gt' && this.phase === 'aim' && startedIn === this.sequence) {
      const perfect = this.perfect;
      const target = perfect ? this.cores.strike(this.cores.symbol(coreSpecs[0])) : null;
      this.rage = Math.min(100, this.rage + (perfect ? 50 : 20));
      this.notify(perfect ? 'PERFECT! Phản đạn · −1 lớp súng · +50 Nộ' : 'Ngắt bắn · +20 Nộ');
      this.enter(perfect ? 'reflect' : 'stunned', perfect ? 1.4 : 0.8);
      return target;
    }
    if (this.phase === 'shield' || this.phase === 'bash') {
      if (id === 'lt') {
        this.notify('Đã phá trường kháng phép.');
        this.enter('stunned', 1.4);
        return;
      }
      if (id !== this.cores.symbol(coreSpecs[2])) {
        this.notify('Khiên chặn đòn. Vẽ < hoặc đánh vai phải.');
        return;
      }
    }
    const target = this.cores.strike(id);
    if (!target) {
      this.notify('Nét chưa khớp. Xem ký hiệu trên lõi.');
      return;
    }
    this.rage = Math.min(100, this.rage + 10);
    const destroyed = this.cores.hp[target.id] === 0;
    if (target.id !== 'chestCore') {
      this.destination = (target.id === 'coreLeft' ? 1 : -1) * this.tactic.strafe;
    }
    this.notify(target.label + (destroyed ? ' đã tắt!' : ' đã nứt!') + '  +10 Nộ');
    if (this.cores.defeated) this.enter('won', 0);
    else if (destroyed && !this.cores.locked) this.dash();
    else if ((this.phase === 'aim' && !this.cores.canUse('fire')) ||
             (this.phase === 'shield' && !this.cores.canUse('guard'))) this.enter('stunned', 1);
    return target;
  }

  useRage() {
    if (!this.active || this.rage < 100) return;
    this.rage = 0;
    this.enter('stunned', 3);
    this.notify('Bùng Nộ! Choáng 3 giây.');
  }
}
