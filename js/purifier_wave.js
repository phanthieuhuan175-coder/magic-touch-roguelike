import { PurifierFight } from './purifier_combat.js';
import { onSquadKill } from './inquisitor_squad.js';
import { coreSpecs } from './purifier_cores.js';
import { drawPurifier } from './purifier.js';
import { drawBalloonSymbol } from './sprites.js';
import { drawGate, drawDamage, drawCollapse } from './purifier_fx.js';

// One slot in the normal spawn budget. Boss reinforcements never use this path.
export function spawnPurifier(game) {
  const r = game.run;
  if(game.verdictRig && r.wave%5===2 && (r.wave<17 || r.wave%10!==7))return false;
  if (!game.purifierRig || r.purifier || r.boss || r.wave < 4 || r.wave % 5 === 0 ||
      (!r.nextElite && r.wave % 5 !== 4 && !(r.wave>=17 && r.wave%10===7)) ||
      r.waveSpawned !== Math.floor(r.waveQuota / 2)) return false;
  const level = r.wave < 9 ? 'easy' : r.wave < 14 ? 'normal' : 'hard';
  r.purifier = new WavePurifier(game, level);
  game.sfx.purifier('portal');
  game.vfx.floatText(game.w / 2, game.groundY * .23, 'MK-I · Phá hai vai!', '#ffdc87', 15);
  return true;
}

// Keep the knight out of the balloon array: effects which delete or transform
// entire balloon clusters must never bypass the three protected cores.
class WavePurifier extends PurifierFight {
  enter(phase,duration){
    if(this.enraged){
      if(phase==='idle'||phase==='recover')duration*=.75;
      if(['aim','bash','dash'].includes(phase))duration*=.9;
    }
    super.enter(phase,duration);
  }
  constructor(game, level) {
    super(level, game.hasCard('dark_pact') ? ['V', 'h'] : undefined);
    this.left = Infinity; // Only the lab has a time limit.
    this.freeze = this.magicDelay = this.fall = this.pending = 0;
    this.lane = game.run.wave % 2 ? .65 : .35;
    this.hoverX = this.lane * game.w;
    this.scan = 0;
    this.age = 0;
    this.hitAge = 1;
    this.start();
    this.position(game);
  }

  position(game, dt = 0) {
    this.formation=(this.formation||0)+(Number(!!game.run.verdict?.active)-(this.formation||0))*-Math.expm1(-6*dt);
    const y = Math.max(124, game.groundY * (.36+.30*this.formation));
    // Prefer open space before descending balloons reach the glyphs.
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = .2;
      const preferred = game.w * (this.lane + this.side);
      let best = Infinity;
      for (let x = 62; x <= game.w - 62; x += 19) {
        let cost = Math.abs(preferred - x) + Math.abs(this.hoverX - x) * .45;
        for (const en of game.run.enemies) {
          for (const b of en.balloons) {
            const dy = en.y + b.oy - y;
            if (dy < -95 || dy > 54) continue;
            cost += Math.max(0, 62 - Math.abs(en.x + b.ox - x)) * 4;
          }
        }
        if (cost < best) { best = cost; this.goalX = x; }
      }
    }
    this.hoverX += (this.goalX - this.hoverX) * -Math.expm1(-7 * dt);
    this.x = this.hoverX + (game.w / 2 - this.hoverX) * this.dive;
    this.y = y + (game.groundY - 52 - y) * this.dive;
  }

  // The main castle has its own HP, relics and resurrection. Cap each attack
  // at one heart, including the repeated emergency dash.
  damage() { this.pending = true; }

  step(game, dt) {
    const r = game.run;
    if (this.ended) {
      this.fall += dt;
      if (this.fall >= 1.3) r.purifier = null;
      return;
    }
    this.magicDelay = Math.max(0, this.magicDelay - dt);
    const frozen = Math.min(dt, this.freeze);
    this.freeze -= frozen;
    const tick = (dt - frozen) * (r.timers.slow > 0 ? .35 : 1);
    this.age += tick;
    this.hitAge += dt;
    const before = this.sequence;
    this.update(tick);
    if (before !== this.sequence) game.sfx.purifier(this.phase);
    this.position(game, dt - frozen);
    if (!this.pending) return;
    this.pending = false;
    const melee = this.phase === 'recover';
    if (r.timers.barrier > 0) game.vfx.barrierHit(melee ? this.x : game.w / 2);
    else if (melee && r.ultimates.some(u => u.type === 'ult_golem')) {
      game.vfx.burst(this.x, this.y, '#64ff95', 12, 110);
    } else if (melee && r.fireWall > 0) {
      r.fireWall--;
      game.vfx.fireWallHit(this.x, game.groundY);
    } else if (!game.settings.cheats.godMode) game.damageCastle();
  }

  drawHit(game, id, sequence) {
    if (!this.active) return false;
    const counter = this.phase === 'aim' && id === 'gt' && this.sequence === sequence;
    const guard = (this.phase === 'shield' || this.phase === 'bash') && id === 'lt';
    const perfect = counter && this.perfect;
    const hit = this.strike(id, sequence);
    if (!hit && !counter && !guard) return false;
    game.addRage(perfect ? 25 : counter ? 10 : 5);
    if (perfect || counter || guard) {
      game.vfx.floatText(this.x, this.y - 52, perfect ? 'PERFECT +25' : 'Đã ngắt!', '#85faff', 13);
    }
    this.impact(game, hit);
    return true;
  }

  magic(game, power = 1, ultimate = false) {
    if (!this.active || (!ultimate && this.magicDelay > 0)) return;
    if (!ultimate) this.magicDelay = 1;
    if (!ultimate && (this.phase === 'shield' || this.phase === 'bash' || !this.cores.locked)) {
      game.vfx.floatText(this.x, this.y - 48, 'Kháng phép', '#caff70', 12);
      return;
    }
    if (ultimate) this.enter('stunned', 1.5);
    // Strip shield first. Only ultimates and hand-drawn symbols pierce the engine.
    let hit;
    for (let i = 0; i < power && this.active; i++) {
      const target = this.cores.canUse('guard') ? coreSpecs[2] :
        this.cores.canUse('fire') ? coreSpecs[0] : coreSpecs[1];
      if (!ultimate && target === coreSpecs[1]) break;
      hit = this.strike(this.cores.symbol(target));
    }
    this.impact(game, hit);
  }

  impact(game, hit) {
    const r = game.run;
    this.hitAge = 0;
    this.hitPart = hit?.id || 'chestCore';
    if (this.phase === 'reflect') game.sfx.purifier('reflect');
    if (hit && !this.cores.hp[hit.id] && !this.cores.defeated) {
      game.sfx.purifier(this.phase === 'dash' ? 'dash' : 'break');
      game.vfx.floatText(this.x, this.y + 48, this.cores.locked ? hit.label + ' đã tắt' : 'Lõi ngực mở!', '#ffe49b', 12);
    }
    game.sfx.pop(r.combo + 1);
    game.vfx.burst(this.x, this.y, '#ffd174', 9, 100);
    if (!this.cores.defeated) return;
    const mult = r.timers.unicorn > 0 && this.y < game.groundY * .62 ? 2 : 1;
    r.score += 150 * mult;
    game.addGold(35 * mult, this.x, this.y - 20);
    onSquadKill(game,'I');
    game.sfx.explode();
    game.sfx.purifier('collapse');
    game.vfx.ring(this.x, this.y, 80, '#ffb74d', .35);
    game.vfx.burst(this.x, this.y, '#ff883d', 28, 185);
    game.vfx.addShake(5);
  }
}

export function drawWavePurifier(game, ctx, p) {
  const { phase, elapsed, duration, x, y, cores } = p;
  const size = Math.min(96, Math.max(78, game.w * .24));
  const guard = phase === 'shield' || phase === 'bash';
  let action = 'idle', time = elapsed;
  if (guard) { action = 'guard'; time = .4 + 1.9 * elapsed / duration; }
  if (phase === 'aim') { action = 'fire'; time = elapsed / duration * 1.2; }
  if (phase === 'shot') { action = 'fire'; time += 1.2; }
  if (phase === 'dash') action = 'overload';
  if (phase === 'stunned' || phase === 'reflect') action = 'hit';
  if (p.ended) { action = 'fall'; time = p.fall * 1.5; }
  ctx.save();
  if (!p.ended && p.age < .86) drawGate(ctx, x, y, size, p.age);
  ctx.save();
  if (!p.ended && p.age < .24) {
    const reveal = size * p.age / .24;
    ctx.beginPath();
    ctx.rect(x - size, y - reveal, size * 2, reveal * 2);
    ctx.clip();
  }
  if (p.ended) ctx.globalAlpha *= Math.min(1, (1.3 - p.fall) * 2);
  drawPurifier(ctx, game.purifierRig, action, time, x, y + p.fall ** 2 * 75, size, false, cores, true);
  ctx.restore();
  if (p.ended) {
    drawCollapse(ctx, x, y, size, p.fall);
    ctx.restore();
    return;
  }
  drawDamage(ctx, game.purifierRig.pose, p);
  if (phase === 'aim' || phase === 'shot' || phase === 'reflect') {
    const n = game.purifierRig.pose.get(phase === 'reflect' ? 'coreLeft' : 'muzzle');
    ctx.save();
    if (phase !== 'aim') ctx.globalAlpha *= Math.max(0, 1 - elapsed * 2);
    else if (!p.perfect) ctx.setLineDash([5, 5]);
    ctx.strokeStyle = phase === 'reflect' ? '#5afaff' : p.perfect ? '#ffdb52' : '#ff435e';
    ctx.lineWidth = phase === 'aim' ? 2 : 6;
    ctx.beginPath(); ctx.moveTo(n.worldX, n.worldY);
    ctx.lineTo(game.w / 2, game.groundY - 32); ctx.stroke();
    ctx.restore();
  }
  for (const [i, spec] of coreSpecs.entries()) {
    const sym = cores.symbol(spec);
    if (!sym || (guard && i === 0)) continue;
    const sx = x + (i - 1) * 28, sy = y + (i === 1 ? 3 : -12);
    ctx.fillStyle = '#101423';
    ctx.strokeStyle = cores.hp[spec.id] === 1 ? '#ff9447' : '#bdff62';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 12, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    drawBalloonSymbol(ctx, game.recognizer, sym, sx, sy, 16, '#fff', '#08131e');
  }
  const hint = p.freeze > 0 ? 'Đóng băng' : phase === 'aim' ? (p.perfect ? '> PERFECT' : '> Ngắt bắn') :
    phase === 'bash' ? '< Húc khiên' : guard ? (p.combo ? '< Khiên → Pháo' : '< Phá khiên') :
    phase === 'dash' ? 'Phá động cơ' : p.furious || p.enraged ? 'Cuồng nộ' : '';
  if (hint) {
    ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center';
    const label = hint + (p.freeze <= 0 && ['aim','bash','dash'].includes(phase) ? ' ' + p.remaining.toFixed(1) : '');
    const width = ctx.measureText(label).width + 12;
    const cy = y - size / 2 - 8;
    const cx = Math.max(width / 2, Math.min(game.w - width / 2, x));
    ctx.fillStyle = '#101423ed'; ctx.fillRect(cx - width / 2, cy - 13, width, 18);
    ctx.fillStyle = p.freeze > 0 ? '#91efff' : p.perfect ? '#ffe56e' : guard ? '#cdff7c' : '#ff9898';
    ctx.fillText(label, cx, cy);
  }
  ctx.restore();
}

