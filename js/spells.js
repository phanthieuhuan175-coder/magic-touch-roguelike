import { SPELLS, BALANCE } from './config.js';
import { spawnEnemy, damageBoss } from './enemies.js';

const SPELL_MAP = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

export function getSpellManaCost(game, sp) {
  const red = Math.min(0.45, game.cardCount('archmage') * 0.15);
  return Math.max(10, Math.round(sp.mana * (1 - red)));
}

export function getSpellCooldown(game, sp) {
  const mult = game.hasRelic('pocket_watch') ? 0.75 : 1;
  return sp.cd * mult;
}

export function tryCastSpell(game, id, forceFree = false) {
  const r = game.run;
  const sp = SPELL_MAP[id];
  if (!sp) return false;

  const freeAll = forceFree || game.settings.cheats.freeCastAll;
  const noCd = freeAll || game.settings.cheats.noCooldown;

  // Boss Khóa Phép (trừ khi bật Cheat Free Cast)
  if (!freeAll && r.timers.spellLock > 0) {
    game.vfx.floatText(game.w / 2, game.groundY - 52, '🔒 ĐANG BỊ KHÓA PHÉP!', '#f43f5e', 13);
    game.sfx.trap();
    return false;
  }

  const cost = getSpellManaCost(game, sp);
  if (!freeAll) {
    if (!r.equippedSpells.includes(id)) return false;
    if (r.mana < cost) return false;
    if (!noCd && (r.cooldowns[id] || 0) > 0) return false;
    r.mana -= cost;
  }
  if (!noCd) r.cooldowns[id] = getSpellCooldown(game, sp);

  // Thẻ Quá Tải Ma Lực (hồi lại một phần Mana)
  const ov = game.cardCount('overload');
  if (ov > 0 && !forceFree) {
    r.mana = Math.min(100, r.mana + ov * 15);
  }

  executeSpell(game, sp, false);

  // Thẻ Vang Vọng Cổ Ngữ (25% tự kích hoạt lại sau 1.1s)
  if (!forceFree && game.hasCard('spell_echo') && Math.random() < 0.25) {
    r.hazards.push({ type: 'echo', spellId: sp.id, delay: 1.1, life: 0.05 });
    game.vfx.floatText(game.w / 2, game.h * 0.23, '✨ VANG VỌNG!', '#e879f9', 14);
  }

  game.ui.updateHUD();
  return true;
}

export function executeSpell(game, sp, isEcho = false) {
  const r = game.run;
  const slowMult = 1 + game.cardCount('bitter_wind') * 0.35;
  game.castAnim = 0.55;
  game.sfx.spell();
  game.vibrate([20, 30, 35]);
  game.vfx.floatText(
    game.w / 2,
    game.h * (isEcho ? 0.24 : 0.28),
    `${isEcho ? '⟲ ' : '✦ '}${sp.name.toUpperCase()}!`,
    sp.color,
    18
  );
  game.vfx.addFlash(sp.color, 0.22);

  switch (sp.id) {
    case 'hourglass':
      r.timers.slow = Math.max(r.timers.slow, 5.0 * slowMult);
      game.vfx.ring(game.w / 2, game.h * 0.4, 210, '#4dd0e1', 0.45);
      break;

    case 'lightning':
      game.sfx.thunder();
      game.vfx.addHitStop(0.055);
      game.vfx.addShake(12);
      [...r.enemies].forEach((en) => {
        game.vfx.beam(en.x + (Math.random() - 0.5) * 30, 0, en.x, en.y, '#ffe066', true, 0.32);
        en.balloons = [];
        game.dropEnemy(en, true);
      });
      if (r.boss) damageBoss(game, 1);
      break;

    case 'fire':
      r.fireWall = Math.min(4, r.fireWall + 1);
      game.vfx.burst(game.w / 2, game.groundY, '#ff6b4a', 20, 140);
      break;

    case 'frog':
      r.enemies.forEach((en) => {
        if (en.kind === 'knight' || en.kind === 'elite') {
          en.frog = 1.1;
          en.balloons = [];
          game.vfx.burst(en.x, en.y, '#4ade80', 10, 90);
        }
      });
      break;

    case 'dragon': {
      // RỒNG KHỔNG LỒ UỐN LƯỢN 3 VÒNG QUA LẠI
      const fury = game.hasCard('dragon_fury');
      const dur = fury ? 5.6 : 4.4;
      r.hazards.push({
        type: 'dragon',
        t: 0,
        dur,
        x: -24,
        y: game.groundY * 0.18,
        angle: 0,
        bossHitCd: 0,
        maxSegs: fury ? 26 : 19,
        trail: [],
        life: dur
      });
      game.vfx.addShake(9);
      break;
    }

    case 'nuke':
      game.sfx.explode();
      game.vfx.addHitStop(0.05);
      game.vfx.addShake(11);
      [...r.enemies].forEach((en) => {
        en.balloons = [];
        game.dropEnemy(en, true);
      });
      for (let i = 0; i < 12; i++) {
        r.hazards.push({
          type: 'fireball',
          x: 64 + Math.random() * (game.w - 128),
          y: game.groundY - 20,
          vx: (Math.random() - 0.5) * 80,
          vy: -240 - Math.random() * 140,
          life: 2.4
        });
      }
      break;

    case 'gunhat':
      r.timers.gunhat = 6.0;
      r.timers.gunhatShot = 0.05;
      break;

    case 'unicorn':
      r.timers.unicorn = 8.0;
      break;

    case 'meteor':
      for (let i = 0; i < 9; i++) {
        r.hazards.push({
          type: 'meteor',
          delay: i * 0.28,
          x: game.w + 40,
          y: -30 + Math.random() * 150,
          vx: -230 - Math.random() * 80,
          vy: 260 + Math.random() * 80,
          life: 3.0
        });
      }
      break;

    case 'blackhole':
      r.timers.blackhole = 4.0;
      r.hazards.push({ type: 'blackhole', x: game.w / 2, y: game.groundY * 0.45, life: 4.0 });
      break;

    case 'blizzard':
      r.timers.blizzard = 4.0 * slowMult;
      r.enemies.forEach((en) => {
        en.frozen = Math.max(en.frozen, 4.0 * slowMult);
        game.vfx.burst(en.x, en.y, '#80e5ff', 8, 70);
      });
      break;

    case 'illusion':
      r.timers.illusion = 5.0;
      game.vfx.ring(game.w / 2, game.groundY * 0.5, 220, '#e879f9', 0.4);
      break;

    case 'tornado':
      r.hazards = r.hazards.filter((hz) => hz.type !== 'fog');
      r.hazards.push({ type: 'tornado', x: game.w / 2, y: game.groundY, vy: -320, life: 1.6 });
      r.enemies.forEach((en) => {
        en.y = Math.max(36, en.y - 180);
        const i = en.balloons.findIndex((b) => b.type !== 'trap');
        if (i !== -1) game.damageBalloon(en, i, 1, 'spell');
      });
      break;

    case 'barrier':
      r.timers.barrier = 7.0;
      break;

    case 'midas':
      r.timers.midas = 6.0;
      spawnEnemy(game, 'chest');
      spawnEnemy(game, 'chest');
      break;
  }
}

export function updateHazards(game, dt) {
  const r = game.run;
  for (let i = r.hazards.length - 1; i >= 0; i--) {
    const hz = r.hazards[i];
    if (hz.delay && hz.delay > 0) {
      hz.delay -= dt;
      continue;
    }
    hz.life -= dt;

    if (hz.type === 'echo') {
      const sp = SPELL_MAP[hz.spellId];
      if (sp) executeSpell(game, sp, true);
      r.hazards.splice(i, 1);
      continue;
    }

    if (hz.type === 'dragon') {
      hz.t += dt;
      if (hz.bossHitCd > 0) hz.bossHitCd -= dt;
      const p = Math.min(1, hz.t / hz.dur);
      const prevX = hz.x, prevY = hz.y;

      // 3 lượt lượn Trái→Phải→Trái→Phải kết hợp sóng sin mềm mại
      const sweep = Math.cos(p * Math.PI * 3);
      hz.x = game.w * 0.5 - sweep * (game.w * 0.56);
      const baseY = game.groundY * (0.18 + p * 0.62);
      hz.y = baseY + Math.sin(hz.t * 8.5) * 26;
      hz.angle = Math.atan2(hz.y - prevY, hz.x - prevX);

      // Lưu vết đốt thân đều khoảng cách để rồng dài & uốn lượn mượt
      const last = hz.trail[hz.trail.length - 1];
      if (!last || Math.hypot(hz.x - last.x, hz.y - last.y) >= 8) {
        hz.trail.push({ x: hz.x, y: hz.y });
        if (hz.trail.length > hz.maxSegs) hz.trail.shift();
      }
      if (Math.random() < 0.7) game.vfx.burst(hz.x, hz.y, Math.random() < 0.5 ? '#fb923c' : '#fde047', 1, 55);

      // Va chạm dọc theo đầu và thân rồng
      const checkPts = [{ x: hz.x, y: hz.y }];
      for (let k = hz.trail.length - 1; k >= 0; k -= 3) checkPts.push(hz.trail[k]);

      for (const en of [...r.enemies]) {
        if (checkPts.some((pt) => Math.hypot(en.x - pt.x, en.y - pt.y) < 46)) {
          en.balloons = [];
          game.dropEnemy(en, true);
        }
      }
      if (r.boss && hz.bossHitCd <= 0 && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) < 58) {
        hz.bossHitCd = 1.1;
        damageBoss(game, game.hasCard('dragon_fury') ? 2 : 1);
      }
    } else if (hz.type === 'fireball') {
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      for (const en of [...r.enemies]) {
        if (Math.hypot(en.x - hz.x, en.y - hz.y) < 38 && en.balloons.length) {
          game.damageBalloon(en, 0, 2, 'spell');
          hz.life = 0;
          break;
        }
      }
    } else if (hz.type === 'meteor') {
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      game.vfx.burst(hz.x, hz.y, '#ff924c', 1, 50);
      if (r.boss && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) < 52) {
        damageBoss(game, 1);
        hz.life = 0;
      } else {
        for (const en of [...r.enemies]) {
          if (Math.hypot(en.x - hz.x, en.y - hz.y) < 46) {
            game.vfx.ring(hz.x, hz.y, 76, '#ff7043', 0.25);
            game.explodeRadius(hz.x, hz.y, 76, 'spell');
            hz.life = 0;
            break;
          }
        }
      }
    } else if (hz.type === 'tornado') {
      hz.y += hz.vy * dt;
    } else if (hz.type === 'firepatch') {
      for (const en of [...r.enemies]) {
        if (Math.abs(en.x - hz.x) < 34 && en.y > game.groundY - 40) {
          en.balloons = [];
          game.dropEnemy(en, true);
        }
      }
    } else if (hz.type === 'blackhole' && hz.life <= 0) {
      game.sfx.explode();
      game.vfx.ring(hz.x, hz.y, 135, '#c77dff', 0.4);
      game.explodeRadius(hz.x, hz.y, 135, 'spell');
    }

    if (hz.life <= 0) r.hazards.splice(i, 1);
  }
}

export function drawHazardsUnder(game, ctx) {
  const r = game.run;
  for (const hz of r.hazards) {
    if (hz.delay && hz.delay > 0) continue;
    if (hz.type === 'blackhole') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, 14 + k * 12 + Math.sin(game.time * 8 + k) * 3, game.time * 4 + k, game.time * 4 + k + 4.2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#090412';
      ctx.beginPath(); ctx.arc(hz.x, hz.y, 14, 0, Math.PI * 2); ctx.fill();
    } else if (hz.type === 'firepatch') {
      ctx.fillStyle = 'rgba(255, 107, 74, 0.78)';
      ctx.fillRect(hz.x - 24, hz.y, 48, 8);
    }
  }
}

export function drawHazardsOver(game, ctx) {
  const r = game.run;
  for (const hz of r.hazards) {
    if (hz.delay && hz.delay > 0) continue;
    if (hz.type === 'dragon') {
      drawSerpentDragon(game, ctx, hz);
    } else if (hz.type === 'meteor') {
      ctx.fillStyle = '#ff924c'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2); ctx.fill();
    } else if (hz.type === 'fireball') {
      ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 6, 0, Math.PI * 2); ctx.fill();
    } else if (hz.type === 'tornado') {
      ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 3;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath(); ctx.ellipse(hz.x, hz.y + k * 14, 52 - k * 9, 8, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (hz.type === 'fog') {
      ctx.fillStyle = 'rgba(20, 14, 38, 0.88)';
      ctx.beginPath(); ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 24); ctx.fill();
      ctx.fillStyle = '#a78bfa'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('☁ MÂY MÙ ☁', hz.x + hz.w / 2, hz.y + hz.h / 2 + 4);
    }
  }
}

function drawSerpentDragon(game, ctx, hz) {
  const len = hz.trail.length;
  // 1. Vẽ thân & đuôi rồng lửa uốn lượn dọc theo mảng trail
  ctx.save();
  for (let i = 0; i < len; i++) {
    const pt = hz.trail[i];
    const ratio = (i + 1) / Math.max(1, len);
    const rad = 5 + ratio * 15;

    // Quầng lửa bên ngoài
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 110, 40, 0.55)' : 'rgba(253, 224, 71, 0.45)';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 1.35, 0, Math.PI * 2); ctx.fill();

    // Vảy thân rồng đỏ & sống lưng vàng
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath(); ctx.arc(pt.x, pt.y - rad * 0.25, rad * 0.58, 0, Math.PI * 2); ctx.fill();
    if (i % 2 === 0) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - rad - 3), 4, 5);
    }
  }
  ctx.restore();

  // 2. Vẽ đầu Rồng to phóng đại xoay theo hướng bay (tự lật khi quay ngược)
  const facingLeft = Math.abs(hz.angle) > Math.PI / 2;
  game.sprites.draw(ctx, game.sprites.getEntity('dragon'), hz.x, hz.y, BALANCE.dragonHeadH, {
    rot: hz.angle,
    scaleY: facingLeft ? -1 : 1
  });
}
