import { SPELLS, BALANCE } from './config.js';
import { spawnEnemy, damageBoss } from './enemies.js';
import { guarding } from './inquisitor_squad.js';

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
  if(r.awaitCourt||r.commander?.entry||r.commander?.over||r.trinity?.entry)return false;
  const sp = SPELL_MAP[id];
  if (!sp) return false;

  const freeAll = forceFree || game.settings.cheats.freeCastAll;
  const noCd = freeAll || game.settings.cheats.noCooldown;

  // Boss Khóa Phép (trừ khi bật Cheat Free Cast)
  if (!freeAll && (r.timers.spellLock > 0||r.trinity?.locked(id))) {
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

  if(r.trinity&&!forceFree){
    const uses=r.trinity.spellUses;
    uses.set(id,(uses.get(id)||0)+1);
  }
  executeSpell(game, sp, false, id === 'dragon' && game.dragonControl && !forceFree);

  // Thẻ Vang Vọng Cổ Ngữ (25% tự kích hoạt lại sau 1.1s)
  if (!forceFree && game.hasCard('spell_echo') && Math.random() < 0.25) {
    r.hazards.push({ type: 'echo', spellId: sp.id, delay: 1.1, life: 0.05 });
    game.vfx.floatText(game.w / 2, game.h * 0.23, '✨ VANG VỌNG!', '#e879f9', 14);
  }

  game.ui.updateHUD();
  return true;
}

export function executeSpell(game, sp, isEcho = false, guided = false) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
  const slowMult = 1 + game.cardCount('bitter_wind') * 0.35;
  game.castAnim = 0.55;
  game.sfx.spell();
  game.vibrate([20, 30, 35]);
  const lightning = sp.id === 'lightning';
  const color = lightning
    ? game.vfx.startLightning(game.w / 2 + 22, game.groundY - 62, r.enemies.length + Number(!!r.boss), isEcho)
    : sp.color;
  game.vfx.floatText(
    game.w / 2,
    game.h * (isEcho ? 0.24 : 0.28),
    `${isEcho ? '⟲ ' : '✦ '}${sp.name.toUpperCase()}!`,
    color,
    18
  );
  if (!lightning) game.vfx.addFlash(sp.color, 0.22);

  switch (sp.id) {
    case 'hourglass':
      r.timers.slow = Math.max(r.timers.slow, 5.0 * slowMult);
      game.vfx.startHourglass(r.timers);
      game.vfx.ring(game.w / 2, game.h * 0.4, 210, '#4dd0e1', 0.45);
      break;

    case 'lightning':
      if(court?.active){
        game.vfx.strike(court.x,court.x,court.y,true);
        court.magic(game);
      }
      if(r.verdict?.active){
        game.vfx.strike(r.verdict.x,r.verdict.x,r.verdict.y,true);
        r.verdict.magic(game);
      }
      if (r.purifier?.active) {
        game.vfx.strike(r.purifier.x, r.purifier.x, r.purifier.y, true);
        r.purifier.magic(game);
      }
      game.sfx.thunder();
      game.vfx.addHitStop(0.055);
      game.vfx.addShake(12);
      [...r.enemies].forEach((en) => {
        game.vfx.strike(en.x + (Math.random() - 0.5) * 30, en.x, en.y);
        en.balloons = [];
        game.dropEnemy(en, true);
      });
      if (r.boss) {
        game.vfx.strike(r.boss.x, r.boss.x, r.boss.y, true);
        damageBoss(game, 1);
      }
      break;

    case 'fire':
      r.fireWall = Math.min(4, r.fireWall + 1);
      game.vfx.burst(game.w / 2, game.groundY, '#ff6b4a', 20, 140);
      break;

    case 'frog':
      r.enemies.forEach((en) => {
        if (en.kind === 'knight' || en.kind === 'elite') {
          // A repeat cast must not restart a frog's takeoff.
          if (!en.frog) en.frog = { age: 0 };
          en.balloons = [];
          game.vfx.burst(en.x, en.y, '#4ade80', 10, 90);
        }
      });
      break;

    case 'dragon': {
      const fury = game.hasCard('dragon_fury');
      const dur = guided ? (fury ? 6.2 : 5) : (fury ? 5.6 : 4.4);
      r.hazards.push({
        type: 'dragon',
        t: 0,
        dur,
        x: guided ? game.w / 2 + 22 : -24,
        y: guided ? game.groundY - 62 : game.groundY * 0.18,
        angle: guided ? -Math.PI / 2 : 0,
        ...(guided ? { guided: true, target: null, speed: 0 } : {}),
        bossHitCd: 0,
        maxSegs: fury ? 26 : 19,
        trail: [],
        life: dur
      });
      game.vfx.addShake(9);
      break;
    }

    case 'nuke':
      court?.magic(game);
      r.verdict?.magic(game);
      r.purifier?.magic(game);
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
      if(court)court.freeze=Math.max(court.freeze,2*slowMult);
      if(r.verdict?.active && !guarding(r))r.verdict.freeze=Math.max(r.verdict.freeze,2*slowMult);
      if (r.purifier?.active && !r.purifier.cores.canUse('guard')) {
        r.purifier.freeze = Math.max(r.purifier.freeze, 2 * slowMult);
      }
      r.timers.blizzard = 4.0 * slowMult;
      game.vfx.blizzardDuration = r.timers.blizzard;
      r.enemies.forEach((en) => {
        en.frozen = Math.max(en.frozen, 4.0 * slowMult);
        game.vfx.iceShells.add(en);
        game.vfx.burst(en.x, en.y, '#80e5ff', 8, 70);
      });
      break;

    case 'illusion':
      r.timers.illusion = 5.0;
      game.vfx.ring(game.w / 2, game.groundY * 0.5, 220, '#e879f9', 0.4);
      break;

    case 'tornado':
      if(court)court.freeze=Math.max(court.freeze,1.2);
      if(r.verdict?.active && !guarding(r))r.verdict.enter('jam',1.2);
      if (r.purifier?.active && !r.purifier.cores.canUse('guard')) {
        r.purifier.enter('stunned', 1.2);
      }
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

function steerDragon(game, hz, dt) {
  if (hz.t >= 5 - 1e-9) {
    hz.t = Math.max(5, hz.t);
    hz.target = null;
  }
  const r = game.run;
  const court = r.commander ?? r.trinity;
  let goal = hz.target;
  if (!goal) {
    for (const en of r.enemies) {
      if (en.kind !== 'knight' && en.kind !== 'elite') continue;
      if (!goal || en.y > goal.y) goal = en;
    }
    goal ||= (court?.active&&court)||(r.verdict?.drones.size && r.verdict) || (r.purifier?.active && r.purifier) || r.boss || {
      x: game.w * (0.5 + 0.32 * Math.cos(hz.t * 2.7)),
      y: game.groundY * (0.46 + 0.28 * Math.sin(hz.t * 2.7))
    };
  }
  const dx = Math.max(24, Math.min(game.w - 24, goal.x)) - hz.x;
  const dy = Math.max(24, Math.min(game.groundY - 14, goal.y)) - hz.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) { hz.speed = 0; return; }
  const delta = Math.atan2(dy, dx) - hz.angle;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const step = Math.max(-dt * 12, Math.min(dt * 12, turn));
  hz.angle = Math.atan2(Math.sin(hz.angle + step), Math.cos(hz.angle + step));
  const speed = Math.min(620, distance * 11);
  hz.speed += (speed - hz.speed) * (1 - Math.exp(-14 * dt));
  const move = Math.min(distance, hz.speed * dt) * Math.max(0, Math.cos(turn - step));
  hz.x += Math.cos(hz.angle) * move;
  hz.y += Math.sin(hz.angle) * move;
}

export function updateHazards(game, dt) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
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
      if (hz.guided) {
        steerDragon(game, hz, dt);
        if (hz.life < 1e-9) hz.life = 0;
      } else {
        const p = Math.min(1, hz.t / hz.dur);
        const prevX = hz.x, prevY = hz.y;
        const sweep = Math.cos(p * Math.PI * 3);
        hz.x = game.w * 0.5 - sweep * (game.w * 0.56);
        const baseY = game.groundY * (0.18 + p * 0.62);
        hz.y = baseY + Math.sin(hz.t * 8.5) * 26;
        hz.angle = Math.atan2(hz.y - prevY, hz.x - prevX);
      }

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
      if(hz.bossHitCd<=0&&court?.active&&checkPts.some(pt=>court.near(pt.x,pt.y,46))){
        hz.bossHitCd=.45;
        court.magic(game,game.hasCard('dragon_fury')?2:1);
      }
      if (r.verdict?.drones.size && hz.bossHitCd <= 0 &&
          checkPts.some(pt=>Math.hypot(pt.x-r.verdict.x,pt.y-r.verdict.y)<46)){
        hz.bossHitCd=1.1;
        r.verdict.magic(game,game.hasCard('dragon_fury')?2:1);
      }
      if (r.purifier?.active && hz.bossHitCd <= 0 &&
          checkPts.some(pt => Math.hypot(pt.x - r.purifier.x, pt.y - r.purifier.y) < 46)) {
        hz.bossHitCd = 1.1;
        r.purifier.magic(game, game.hasCard('dragon_fury') ? 2 : 1);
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
      game.vfx.burst(hz.x, hz.y, '#ff924c', 1, 50, 1);
      if (court?.near(hz.x,hz.y,46)||[r.purifier,r.verdict].some(p=>p?.active && Math.hypot(p.x-hz.x,p.y-hz.y)<46)) {
        game.vfx.meteorImpact(hz.x, hz.y);
        game.explodeRadius(hz.x, hz.y, 76, 'spell');
        hz.life = 0;
      } else if (r.boss && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) < 52) {
        game.vfx.meteorImpact(hz.x, hz.y);
        damageBoss(game, 1);
        hz.life = 0;
      } else {
        for (const en of [...r.enemies]) {
          if (Math.hypot(en.x - hz.x, en.y - hz.y) < 46) {
            game.vfx.meteorImpact(hz.x, hz.y);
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
      releaseVoidSparks(game.vfx, hz.x, hz.y);
      game.explodeRadius(hz.x, hz.y, 135, 'spell');
    }

    if (hz.life <= 0) r.hazards.splice(i, 1);
  }
}

// Keep the long flame behind symbols. Local +X points back along the flight path.
function drawMeteorTrail(ctx, hz) {
  const phase = hz.vx + hz.life * 27;
  const length = 52 + 7 * Math.sin(phase);
  const bend = 3 * Math.sin(phase * 0.6);
  ctx.save();
  ctx.translate(hz.x, hz.y);
  ctx.rotate(Math.atan2(-hz.vy, -hz.vx));

  function flame(len, width, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -width);
    ctx.lineTo(len * 0.65, -width * 0.54);
    ctx.lineTo(len * 0.48, -width * 0.18);
    ctx.lineTo(len, bend);
    ctx.lineTo(len * 0.4, width * 0.36);
    ctx.lineTo(len * 0.73, width * 0.58);
    ctx.lineTo(0, width);
    ctx.closePath();
    ctx.fill();
  }
  flame(length, 11, 'rgba(179, 34, 21, 0.8)');
  flame(length * 0.69, 8, '#ff621a');
  flame(length * 0.41, 5, '#ffdf69');

  const heat = ctx.createRadialGradient(0, 0, 8, 0, 0, 17);
  heat.addColorStop(0, '#ffb12e');
  heat.addColorStop(0.48, 'rgba(255, 89, 12, 0.65)');
  heat.addColorStop(1, 'rgba(255, 61, 0, 0)');
  ctx.fillStyle = heat;
  ctx.fillRect(-17, -17, 34, 34);
  ctx.restore();
}

function drawMeteor(game, ctx, hz) {
  const sprite = game.sprites.ext.meteor_01;
  if (sprite) {
    // Derive spin from velocity without consuming gameplay randomness.
    const spin = (Math.floor(hz.vx) % 2 ? 1 : -1) * (2 + Math.abs(hz.vy) % 2);
    game.sprites.draw(ctx, sprite, hz.x, hz.y, 26, { rot: hz.vx + spin * hz.life });
  } else {
    ctx.fillStyle = '#ff924c'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2); ctx.fill();
  }
}

// Use the existing particle lifecycle without consuming gameplay randomness.
function releaseVoidSparks(vfx, x, y) {
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, speed = 165 + (i % 5) * 37;
    const life = 0.24 + (i % 4) * 0.055;
    vfx.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      g: 0, size: 2 + i % 3, glow: true, color: i % 3 ? '#ad69ff' : '#dcefff',
      life, maxLife: life
    });
  }
}

let voidArm;
function drawVoidDisk(ctx, sprites, angle) {
  ctx.save();
  ctx.scale(1, 0.52);
  ctx.rotate(angle);
  if (sprites.ext.blackhole_ring) {
    sprites.draw(ctx, sprites.ext.blackhole_ring, 0, 0, 152);
  } else {
    if (!voidArm) {
      voidArm = new Path2D();
      voidArm.moveTo(-69, 0);
      voidArm.bezierCurveTo(-48, -56, 43, -44, 35, 4);
      voidArm.bezierCurveTo(30, 32, -12, 35, -18, 9);
      voidArm.bezierCurveTo(-3, 28, 35, 6, 18, -13);
      voidArm.bezierCurveTo(-1, -33, -45, -29, -69, 0);
    }
    const plasma = ctx.createRadialGradient(0, 0, 19, 0, 0, 70);
    plasma.addColorStop(0, '#fff4ff');
    plasma.addColorStop(0.26, '#e6acff');
    plasma.addColorStop(0.54, '#9745ff');
    plasma.addColorStop(1, 'rgba(78, 44, 226, 0.25)');
    ctx.fillStyle = plasma;
    ctx.strokeStyle = '#bf8cff';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.fill(voidArm);
      ctx.stroke(voidArm);
      ctx.rotate(Math.PI * 2 / 3);
    }
  }
  ctx.restore();
}

function drawBlackHole(ctx, sprites, hz) {
  const age = 4 - hz.life;
  const collapse = Math.max(0, 1 - hz.life / 0.48);
  const scale = (0.35 + 0.65 * Math.min(1, age / 0.18)) * (1 - 0.86 * collapse ** 2);
  const angle = age * 2.1 + collapse ** 2 * 2.6;
  ctx.save();
  ctx.translate(hz.x, hz.y);
  ctx.rotate(-0.29);
  ctx.scale(scale, scale);
  const halo = ctx.createRadialGradient(0, 0, 16, 0, 0, 84);
  halo.addColorStop(0, '#41117d');
  halo.addColorStop(0.52, 'rgba(34, 7, 86, 0.76)');
  halo.addColorStop(1, 'rgba(21, 2, 54, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-84, -84, 168, 168);
  drawVoidDisk(ctx, sprites, angle);

  for (let i = 0; i < 36; i++) {
    const t = (age * (0.5 + i % 4 * 0.1) + i * 0.618) % 1;
    const radius = 94 - 75 * t;
    const a = i * 2.4 + angle + 3 * t * t;
    const size = i % 4 === 0 ? 3 : 2;
    ctx.globalAlpha = Math.min(1, t * 6);
    ctx.fillStyle = i % 3 ? '#ddadff' : '#9ebcff';
    ctx.fillRect(Math.cos(a) * radius, Math.sin(a) * radius * 0.66, size, size);
  }
  ctx.globalAlpha = 1;
  const rim = ctx.createRadialGradient(0, 0, 16, 0, 0, 28);
  rim.addColorStop(0, '#fffaff');
  rim.addColorStop(0.26, '#d28aff');
  rim.addColorStop(1, 'rgba(159, 54, 255, 0)');
  ctx.fillStyle = rim;
  ctx.fillRect(-28, -28, 56, 56);
  ctx.fillStyle = '#070218';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  // Near edge crosses the core to give the disk depth.
  ctx.beginPath();
  ctx.moveTo(-53, 1);
  ctx.quadraticCurveTo(0, 16, 53, 1);
  ctx.quadraticCurveTo(0, 9, -53, 1);
  ctx.fillStyle = '#ffeaff';
  ctx.fill();
  ctx.restore();
}

// Wind ribbons rise along a bent funnel. Use hazard time only, including for debris.
function drawTornado(ctx, hz) {
  const t = 1.6 - hz.life;
  const opacity = Math.min(1, hz.life / 0.26);
  const bend = u => 13 * u * Math.sin(t * 6 + u * 4);
  const radius = u => 5 + 62 * u * u;
  ctx.save();
  ctx.translate(hz.x, hz.y + 38);
  ctx.scale(0.55 + 0.45 * Math.min(1, t / 0.15), 1);
  ctx.globalAlpha = opacity;
  const haze = ctx.createRadialGradient(0, -84, 0, 0, -84, 96);
  haze.addColorStop(0, '#49ffdc66');
  haze.addColorStop(1, '#38bfff00');
  ctx.fillStyle = haze;
  ctx.fillRect(-96, -180, 192, 192);

  // Dark inner eye and a luminous lip.
  ctx.beginPath();
  ctx.ellipse(bend(1), -128, 65, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#103b60bc';
  ctx.fill();
  ctx.strokeStyle = '#8affed';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i < 10; i++) {
    const u = (i + (t * 4) % 1) / 10;
    const r = radius(u);
    const y = -128 * u;
    const phase = 13 * t - 8 * u;
    ctx.save();
    ctx.translate(bend(u), y);
    ctx.rotate(-0.11 + 0.08 * Math.sin(phase));
    ctx.globalAlpha = opacity * Math.min(1, (1 - u) * 13, u * 15);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.bezierCurveTo(-r, r * 0.33, r, r * 0.33, r, 0);
    ctx.quadraticCurveTo(r * 0.72, 22 + r * 0.2, -r * 0.78, 14);
    ctx.closePath();
    ctx.fillStyle = (i + Math.floor(t * 4)) % 2 ? '#168cadb0' : '#39dabe99';
    ctx.fill();
    ctx.strokeStyle = '#83ffe1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.24, 0, 0, Math.PI);
    ctx.stroke();
    // Clip the rotating glint to the front half of each band.
    const a = (phase + Math.PI * 4) % Math.PI;
    ctx.strokeStyle = '#ecffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 1, r, r * 0.24, 0, Math.max(0, a - 0.75), Math.min(Math.PI, a + 0.35));
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 36; i++) {
    const u = (i * 0.618 + t * (0.85 + i % 4 * 0.17)) % 1;
    const a = t * 12 + i * 2.4;
    const r = radius(u) + 8 + i % 6 * 4;
    const x = bend(u) + r * Math.cos(a);
    const y = -150 * u + r * 0.2 * Math.sin(a);
    ctx.globalAlpha = opacity * Math.min(1, (1 - u) * 6);
    ctx.fillStyle = i % 3 ? '#d4fff9' : '#a5ed71';
    ctx.fillRect(Math.round(x), Math.round(y), i % 3 ? 2 : 5, 2);
  }
  ctx.restore();
}

export function drawHazardsUnder(game, ctx) {
  const r = game.run;
  for (const hz of r.hazards) {
    if (hz.delay && hz.delay > 0) continue;
    if (hz.type === 'blackhole') {
      drawBlackHole(ctx, game.sprites, hz);
    } else if (hz.type === 'tornado') {
      drawTornado(ctx, hz);
    } else if (hz.type === 'meteor') {
      drawMeteorTrail(ctx, hz);
    } else if (hz.type === 'firepatch') {
      ctx.fillStyle = 'rgba(255, 107, 74, 0.78)';
      ctx.fillRect(hz.x - 24, hz.y, 48, 8);
    }
  }
}

function drawBossFog(game, ctx, hz) {
  const boss = game.run.boss;
  if (!boss) return;
  const t = hz.duration - hz.life;
  const phase = t % 1.5;
  // A clear reading window every cycle, then a short fade into dense fog.
  const density = Math.max(0, Math.min(1, (phase - 0.4) / 0.15, (1.5 - phase) / 0.15));
  const fade = Math.min(1, hz.life * 4);
  const w = game.w, h = game.groundY;
  const wave = t * 2.2 + hz.phase;
  const width = Math.min(260, w * 0.57);
  // Keep the roaming bank out of the boss's telegraph and reading window.
  const driftY = h * (hz.altitude + 0.13 * Math.cos(wave * 0.7));
  const below = boss.y < h * 0.55;
  const bankY = below ? Math.max(boss.y + 132, driftY) : Math.min(boss.y - 136, driftY);
  const bankFade = Math.min(1, Math.abs(boss.y - h * 0.55) / 28);
  drawShadowCloud(ctx, w / 2 + (w - width) * 0.5 * Math.sin(wave),
    bankY, width, 92, t, fade * bankFade * (0.32 + 0.65 * density));

  const span = boss.combo.length * 30 + 30;
  drawShadowCloud(ctx, boss.x, boss.y + 44, span, 52, t, fade * (0.12 + 0.88 * density));
  // A violet glint marks the current slot without disclosing its stroke.
  const x = boss.x + (boss.comboIdx - (boss.combo.length - 1) / 2) * 30;
  ctx.save();
  ctx.globalAlpha = density * fade;
  ctx.translate(x, boss.y + 44);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#b77aff'; ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#fff1ff'; ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
}

function drawShadowCloud(ctx, x, y, width, height, t, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = opacity;
  const ink = ctx.createLinearGradient(0, -height * 0.65, 0, height * 0.65);
  ink.addColorStop(0, '#834cb1');
  ink.addColorStop(0.35, '#301750');
  ink.addColorStop(0.65, '#150e2c');
  ink.addColorStop(1, '#583479');
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height * 0.36, width, height * 0.72, height * 0.34);
  for (let i = 0; i < 9; i++) {
    const cx = (i - 4) * width / 10;
    const cy = Math.sin(t * 3 + i * 2) * height * 0.09;
    const ry = height * (0.48 + 0.09 * Math.cos(t * 2 + i * 4));
    const rx = width * 0.105;
    ctx.moveTo(cx + rx, cy);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = '#c898ff';
  for (let i = 0; i < 14; i++) {
    const p = (i * 0.618 + t * 0.31) % 1;
    ctx.globalAlpha = opacity * Math.sin(p * Math.PI);
    ctx.fillRect((p - 0.5) * width, (i % 2 ? 1 : -1) * height * (0.38 + 0.18 * Math.sin(i + t)), 3, 2);
  }
  ctx.restore();
}

export function drawHazardsOver(game, ctx) {
  const r = game.run;
  for (const hz of r.hazards) {
    if (hz.delay && hz.delay > 0) continue;
    if (hz.type === 'dragon') {
      drawSerpentDragon(game, ctx, hz);
    } else if (hz.type === 'meteor') {
      drawMeteor(game, ctx, hz);
    } else if (hz.type === 'fireball') {
      ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 6, 0, Math.PI * 2); ctx.fill();
    } else if (hz.bossFog) {
      drawBossFog(game, ctx, hz);
    } else if (hz.type === 'fog') {
      ctx.fillStyle = 'rgba(20, 14, 38, 0.88)';
      ctx.beginPath(); ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 24); ctx.fill();
      ctx.fillStyle = '#a78bfa'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('☁ MÂY MÙ ☁', hz.x + hz.w / 2, hz.y + hz.h / 2 + 4);
    }
  }
}

// Dựng thân từ các điểm hiển thị riêng, không đổi trail dùng cho va chạm.
function drawDragonBody(ctx, hz) {
  const spine = [];
  let distance = 0;
  for (const p of hz.trail) {
    const prev = spine[spine.length - 1];
    if (prev) distance += Math.hypot(p.x - prev.x, p.y - prev.y);
    spine.push({ x: p.x, y: p.y, distance });
  }
  const last = spine[spine.length - 1];
  if (!last) return;
  const gap = Math.hypot(hz.x - last.x, hz.y - last.y);
  if (gap > 1) {
    distance += gap;
    spine.push({ x: hz.x, y: hz.y, distance });
  }
  if (distance < 8) return;

  // Pháp tuyến theo đường bay. Thu nhỏ về đuôi và khớp với thân trong PNG.
  for (let i = 0; i < spine.length; i++) {
    const p = spine[i];
    const a = spine[i - 1] || p, b = spine[i + 1] || p;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const radius = Math.min(11, 1 + 12 * p.distance / distance, 3 + (distance - p.distance) * 0.24);
    p.nx = -Math.sin(angle) * radius;
    p.ny = Math.cos(angle) * radius;
  }

  // Nối hai mép bằng đường cong bậc hai để các lớp màu uốn theo sống lưng.
  function band(width, color) {
    ctx.beginPath();
    for (const side of [width, -width]) {
      const step = side > 0 ? 1 : -1;
      let i = step > 0 ? 0 : spine.length - 1;
      let x = spine[i].x + spine[i].nx * side;
      let y = spine[i].y + spine[i].ny * side;
      ctx.lineTo(x, y);
      for (i += step; i >= 0 && i < spine.length; i += step) {
        const p = spine[i];
        const nextX = p.x + p.nx * side, nextY = p.y + p.ny * side;
        ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
        x = nextX; y = nextY;
      }
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  band(1.55, 'rgba(255, 87, 16, 0.26)');
  ctx.globalCompositeOperation = 'source-over';
  band(1.12, '#49132b');
  band(0.96, '#ac2135');
  band(0.73, '#da3127');
  band(0.39, '#ff781e');

  // Vảy chồng lớp và gai lửa thu nhỏ theo độ rộng của thân.
  for (let i = 1; i < spine.length - 1; i++) {
    const { x, y, nx, ny, distance: d } = spine[i];
    if (distance - d < 20) continue;
    ctx.save();
    ctx.transform(ny, -nx, nx, ny, x, y);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0.34, 0.55 * side);
      ctx.lineTo(-1.05, 1.42 * side);
      ctx.lineTo(-0.52, 0.62 * side);
      ctx.lineTo(-0.95, 0.26 * side);
      ctx.lineTo(-0.12, 0.05 * side);
      ctx.closePath();
      ctx.fillStyle = '#b51e2d';
      ctx.fill();
      ctx.strokeStyle = '#60132a'; ctx.lineWidth = 0.11; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.22, 0.55 * side);
      ctx.lineTo(-0.95, 1.33 * side);
      ctx.lineTo(-0.26, 0.56 * side);
      ctx.fillStyle = '#ff9230'; ctx.fill();
    }
    ctx.restore();
  }
  band(0.22, '#ff771c');
  band(0.1, '#ffe475');
  ctx.restore();
}

function drawSerpentDragon(game, ctx, hz) {
  ctx.save();
  if (hz.guided) ctx.globalAlpha *= Math.min(1, hz.life / 0.24);
  drawDragonBody(ctx, hz);

  const facingLeft = Math.abs(hz.angle) > Math.PI / 2;
  game.sprites.draw(ctx, game.sprites.ext.dragon_head || game.sprites.getEntity('dragon'), hz.x, hz.y, BALANCE.dragonHeadH, {
    rot: hz.angle,
    scaleY: facingLeft ? -1 : 1
  });
  ctx.restore();
  if (!hz.guided || hz.t >= 5) return;
  ctx.save();
  const cx = game.w / 2;
  ctx.fillStyle = '#1b0e21ed';
  ctx.fillRect(cx - 84, 79, 168, 24);
  ctx.fillStyle = '#ff8424';
  ctx.fillRect(cx - 84, 100, 168 * (1 - hz.t / 5), 3);
  ctx.fillStyle = '#ffdf89';
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText((hz.target ? 'ĐANG DẪN RỒNG' : 'LƯỚT ĐỂ DẪN RỒNG') + ' · ' + (Math.ceil((5 - hz.t) * 10) / 10).toFixed(1) + 's', cx, 94);
  if (hz.target) {
    ctx.strokeStyle = '#ffce56';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hz.target.x, hz.target.y, 14, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillRect(hz.target.x - 3, hz.target.y - 3, 6, 6);
  }
  ctx.restore();
}
