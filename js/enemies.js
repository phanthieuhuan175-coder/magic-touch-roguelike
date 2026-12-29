import {
  REGULAR_SYMBOLS, TRAP_SYMBOL, ELITE_SKILLS, BOSS_SKILLS, BALANCE
} from './config.js';
import { drawBalloonSymbol } from './sprites.js';

const SYM_MAP = Object.fromEntries([...REGULAR_SYMBOLS, TRAP_SYMBOL].map((s) => [s.id, s]));
const ELITE_MAP = Object.fromEntries(ELITE_SKILLS.map((s) => [s.id, s]));
const BOSS_MAP = Object.fromEntries(BOSS_SKILLS.map((s) => [s.id, s]));

export function availableBalloonSymbols(game) {
  const w = game.run.wave;
  return REGULAR_SYMBOLS.filter((s) => {
    if (s.minWave > w) return false;
    if (game.hasCard('dark_pact') && (s.id === 'Z' || s.id === 'O')) return false;
    return true;
  }).map((s) => s.id);
}

export function pickRandomSym(game) {
  const pool = availableBalloonSymbols(game);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function makeBalloon(game, symId, type = 'normal') {
  const chamPeriod = game.hasRelic('rune_lens') ? 5.0 : 2.5;
  return {
    sym: symId,
    type,
    hp: type === 'ice' ? 2 : 1,
    chamTimer: chamPeriod,
    ox: 0,
    oy: 0
  };
}

export function spawnEnemy(game, forceKind = null) {
  const r = game.run;
  const w = r.wave;
  const x = 76 + Math.random() * (game.w - 152);

  let kind = forceKind || 'knight';
  if (!forceKind) {
    const roll = Math.random();
    if (roll < 0.08) kind = 'chest';
    else if (roll < 0.14) kind = 'potion';
    else if (r.nextElite || (w >= 3 && roll < 0.28)) kind = 'elite';
  }

  if (kind === 'trap_orb') {
    r.enemies.push({
      kind: 'trap_orb',
      x,
      y: 120 + Math.random() * 40,
      speed: 26 + Math.random() * 10,
      balloons: [makeBalloon(game, TRAP_SYMBOL.id, 'trap')],
      chilled: 0, frozen: 0, rooted: 0, petrified: 0, frog: 0, age: 0,
      bob: Math.random() * Math.PI * 2
    });
    return;
  }

  let count = 1;
  if (kind === 'knight' || kind === 'elite') {
    const maxB = Math.min(5, 1 + Math.floor(w / 2) + (kind === 'elite' ? 1 : 0));
    count = 1 + Math.floor(Math.random() * maxB);
    if (game.hasCard('dark_pact')) count = Math.min(6, count + 1);
  }

  const tinderChance = game.cardCount('tinder_spark') * 0.1;
  const noTrap = game.hasCard('demon_deal');

  const balloons = [];
  for (let i = 0; i < count; i++) {
    let type = 'normal';
    let sym = pickRandomSym(game);
    if (kind === 'knight' || kind === 'elite') {
      const tr = Math.random();
      if (w >= 2 && tr < (r.nextElite ? 0.24 : 0.13)) type = 'ice';
      else if ((w >= 2 && tr < 0.22) || Math.random() < tinderChance) type = 'bomb';
      else if (w >= 3 && tr < (r.nextElite ? 0.38 : 0.29)) type = 'chameleon';
      else if (!noTrap && w >= 3 && count >= 2 && i === count - 1 && tr < 0.34) {
        type = 'trap';
        sym = TRAP_SYMBOL.id;
      }
    }
    balloons.push(makeBalloon(game, sym, type));
  }

  const skill = kind === 'elite'
    ? ELITE_SKILLS[Math.floor(Math.random() * ELITE_SKILLS.length)].id
    : null;

  const baseSpeed = 28 + Math.min(44, w * 3.9) + Math.random() * 10;
  const slowStart = game.hasCard('permafrost') && Math.random() < 0.3 ? 4.0 : 0;

  r.enemies.push({
    kind,
    skill,
    skillTimer: 3.8,
    x,
    y: -38,
    speed: baseSpeed * (kind === 'elite' ? 1.1 : 1),
    balloons,
    chilled: slowStart,
    frozen: 0,
    rooted: 0,
    petrified: 0,
    frog: 0,
    age: 0,
    bob: Math.random() * Math.PI * 2
  });
}

export function spawnBoss(game) {
  const tier = Math.floor(game.run.wave / 5);
  const maxHp = 4 + tier;
  const shuffled = [...BOSS_SKILLS].sort(() => Math.random() - 0.5);
  const skills = shuffled.slice(0, 3).map((s) => s.id);

  game.run.boss = {
    x: game.w / 2,
    y: 112,
    dir: 1,
    hp: maxHp,
    maxHp,
    petrified: 0,
    skills,
    nextSlot: 0,
    skillCd: 3.6,
    telegraph: false,
    combo: generateBossCombo(game, 3 + Math.min(2, tier - 1)),
    comboIdx: 0
  };
}

export function generateBossCombo(game, len) {
  const pool = availableBalloonSymbols(game);
  const arr = Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)]);
  if (game.hasRelic('mirror_shard') && arr.length) arr[arr.length - 1] = 'h';
  return arr;
}

export function damageBoss(game, dmg) {
  const b = game.run.boss;
  if (!b) return;
  b.hp -= dmg;
  game.sfx.bossHit();
  game.vfx.addHitStop(0.06);
  game.vfx.addShake(12);
  game.vfx.burst(b.x, b.y, '#f59e0b', 24, 180);
  game.run.hazards = game.run.hazards.filter((hz) => hz.type !== 'fog');

  if (b.hp <= 0) {
    game.vfx.burst(b.x, b.y, '#c77dff', 38, 220);
    game.vfx.floatText(b.x, b.y, 'BOSS BỊ HẠ! +180🪙', '#fde047', 18);
    game.run.gold += 180;
    game.run.score += 600;
    game.run.boss = null;
    game.run.enemies = [];
    game.run.waveClearDelay = 0.9;
  } else {
    const push = BALANCE.bossPushback + (game.hasRelic('wind_chime') ? 15 : 0);
    b.y = Math.max(106, b.y - push);
    b.combo = generateBossCombo(game, Math.min(5, b.combo.length));
    b.comboIdx = 0;
  }
}

export function updateBoss(game, dt) {
  const r = game.run;
  const b = r.boss;
  if (!b) return;

  if (b.petrified > 0) {
    b.petrified = Math.max(0, b.petrified - dt);
    return;
  }

  const tier = Math.floor(r.wave / 5);
  b.x += b.dir * 38 * dt;
  if (b.x < 92 || b.x > game.w - 92) b.dir *= -1;

  let speed = BALANCE.bossBaseSpeed + tier * 1.6;
  if (r.timers.slow > 0) speed *= 0.35;
  if (game.hasRelic('wind_chime')) speed *= 0.8;
  b.y += speed * dt;

  b.skillCd -= dt;
  b.telegraph = b.skillCd <= 1.0;
  if (b.skillCd <= 0) {
    const skId = b.skills[b.nextSlot];
    triggerBossSkill(game, b, skId);
    b.nextSlot = (b.nextSlot + 1) % b.skills.length;
    b.skillCd = Math.max(3.1, 4.9 - tier * 0.2);
    b.telegraph = false;
  }

  if (b.y > game.groundY - 58) {
    b.y = 112;
    game.damageCastle();
  }
}

function triggerBossSkill(game, b, skId) {
  const r = game.run;
  const info = BOSS_MAP[skId];
  game.vfx.floatText(b.x, b.y - 44, `${info.icon} ${info.name.toUpperCase()}!`, info.color, 13);

  switch (skId) {
    case 'fog':
      r.hazards.push({
        type: 'fog', bossFog: true, life: 6, duration: 6,
        phase: Math.random() * Math.PI * 2, altitude: 0.42 + Math.random() * 0.22
      });
      break;
    case 'summon':
      spawnEnemy(game, Math.random() < 0.55 ? 'elite' : 'knight');
      if (Math.random() < 0.5) spawnEnemy(game, 'knight');
      break;
    case 'gravity':
      r.timers.bossGravity = 2.8;
      game.vfx.addFlash('#c084fc', 0.18);
      break;
    case 'trap_rain':
      if (!game.hasCard('demon_deal')) {
        spawnEnemy(game, 'trap_orb');
        spawnEnemy(game, 'trap_orb');
      }
      break;
    case 'shuffle':
      r.enemies.forEach((en) => {
        en.balloons.forEach((bl) => {
          if (bl.type !== 'trap') bl.sym = pickRandomSym(game);
        });
      });
      game.vfx.ring(b.x, b.y, 180, '#38bdf8', 0.35);
      break;
    case 'spell_lock':
      r.timers.spellLock = 3.2;
      break;
    case 'overload':
      if (b.combo.length < 6) {
        b.combo.push(pickRandomSym(game));
      }
      break;
  }
}

export function updateEnemies(game, dt) {
  const r = game.run;
  const globalSlow =
    (r.timers.slow > 0 ? 0.35 : 1) *
    (r.wizardId === 'chrono' ? 0.85 : 1) *
    (game.hasRelic('greedy_quill') ? 1.15 : 1) *
    (game.hasCard('demon_deal') ? 1.18 : 1) *
    (r.timers.bossGravity > 0 ? 1.85 : 1);

  const headwindLv = game.cardCount('headwind');
  const frostSlowVal = Math.max(0.45, 0.7 - game.cardCount('frost_nova') * 0.1);
  const chamPeriod = game.hasRelic('rune_lens') ? 5.0 : 2.5;
  const hasEclipse = Boolean(r.ultimates && r.ultimates.some((u) => u.type === 'ult_eclipse'));
  const hasPetals = Boolean(r.ultimates && r.ultimates.some((u) => u.type === 'ult_petals'));
  const hasGolem = Boolean(r.ultimates && r.ultimates.some((u) => u.type === 'ult_golem'));

  for (let i = r.enemies.length - 1; i >= 0; i--) {
    const en = r.enemies[i];
    en.age += dt;

    if (en.kind === 'chest' && game.hasCard('chest_tax') && en.age >= 2.5) {
      en.balloons = [];
      game.dropEnemy(en, false);
      continue;
    }

    if (en.frog) {
      en.frog.age += dt;
      if (en.frog.age >= FROG_TAKEOFF) en.y -= 260 * dt;
      if (en.y < -40) { r.enemies.splice(i, 1); r.score += 20; }
      continue;
    }

    if (en.chilled > 0) en.chilled = Math.max(0, en.chilled - dt);
    if (en.frozen > 0) {
      en.frozen = Math.max(0, en.frozen - dt);
      if (!en.frozen) game.vfx.shatterIce(en);
    }
    if (en.rooted > 0) en.rooted = Math.max(0, en.rooted - dt);
    if (en.petrified > 0) en.petrified = Math.max(0, en.petrified - dt);

    const immobilized = en.frozen > 0 || en.rooted > 0 || en.petrified > 0;

    if (en.kind === 'elite' && en.skill && !immobilized) {
      if (en.skill === 'inflator') {
        en.skillTimer -= dt;
        if (en.skillTimer <= 0 && en.balloons.length < 5) {
          en.skillTimer = 4.0;
          en.balloons.push(makeBalloon(game, pickRandomSym(game), 'normal'));
          game.vfx.burst(en.x, en.y - 36, '#f472b6', 6, 65);
        }
      } else if (en.skill === 'mana_leech') {
        r.mana = Math.max(0, r.mana - 4.0 * dt);
      }
    }

    for (const bl of en.balloons) {
      if (bl.type === 'chameleon' && en.petrified <= 0 && !hasPetals) {
        bl.chamTimer -= dt;
        if (bl.chamTimer <= 0) {
          bl.chamTimer = chamPeriod;
          bl.sym = pickRandomSym(game);
        }
      }
    }

    if (!hasEclipse) {
      if (game.hasRelic('magic_magnet') && en.balloons[0] && !immobilized) {
        const mySym = en.balloons[0].sym;
        for (const other of r.enemies) {
          if (other !== en && other.balloons[0]?.sym === mySym) {
            en.x += Math.sign(other.x - en.x) * 16 * dt;
            break;
          }
        }
      }
      if (game.hasCard('mini_singularity') && r.combo >= 5 && !immobilized) {
        en.x += (game.w / 2 - en.x) * 0.45 * dt;
      }

      const bh = r.hazards.find((h) => h.type === 'blackhole');
      if (bh) {
        en.x += (bh.x - en.x) * 2.2 * dt;
        en.y += (bh.y - en.y) * 2.2 * dt;
      } else if (!immobilized) {
        let spd = en.speed * globalSlow * (en.chilled > 0 ? frostSlowVal : 1);
        if (en.skill === 'berserk' && en.balloons.filter((b) => b.type !== 'trap').length === 1) {
          spd *= 1.65;
        }
        if (headwindLv > 0 && en.y > game.groundY * 0.5) {
          spd *= (1 - headwindLv * 0.2);
        }
        en.y += spd * dt;
        en.x += Math.sin(game.time * 1.8 + en.bob) * 10 * dt;
      }
    }
    en.x = Math.max(66, Math.min(game.w - 66, en.x));

    if (
      game.hasRelic('broken_hourglass') &&
      r.brokenHourglassCd <= 0 &&
      (en.kind === 'knight' || en.kind === 'elite') &&
      en.y > game.groundY * 0.8
    ) {
      r.brokenHourglassCd = 20;
      const mult = 1 + game.cardCount('bitter_wind') * 0.35;
      r.timers.slow = Math.max(r.timers.slow, 3.0 * mult);
      game.vfx.floatText(game.w / 2, game.groundY * 0.55, '⏳ ĐỒNG HỒ CÁT VỠ!', '#4dd0e1', 15);
    }

    if (r.timers.barrier > 0 && (en.kind === 'knight' || en.kind === 'elite') && en.y >= game.groundY * 0.78) {
      en.y -= 95;
      game.vfx.barrierHit(en.x);
      game.vfx.burst(en.x, game.groundY * 0.78, '#60a5fa', 10, 120);
      const bi = en.balloons.findIndex((b) => b.type !== 'trap');
      if (bi !== -1) game.damageBalloon(en, bi, 1, 'spell');
      continue;
    }

    // Golem Cổ Thụ chặn trực tiếp mọi quái xuống gần tường thành
    if (hasGolem && (en.kind === 'knight' || en.kind === 'elite') && en.y >= game.groundY - 54) {
      en.y = Math.max(42, en.y - 195);
      game.sfx.explode();
      game.vfx.burst(en.x, game.groundY - 46, '#22c55e', 14, 140);
      game.vfx.floatText(en.x, game.groundY - 62, '🌳 GOLEM ĐẤM BAY!', '#4ade80', 12);
      const bi = en.balloons.findIndex((b) => b.type !== 'trap');
      if (bi !== -1) game.damageBalloon(en, bi, 1, 'ultimate');
      continue;
    }

    if (en.y >= game.groundY - 14) {
      r.enemies.splice(i, 1);
      if (en.kind === 'chest' || en.kind === 'potion' || en.kind === 'trap_orb') continue;

      if (r.fireWall > 0) {
        r.fireWall--;
        game.vfx.fireWallHit(en.x, game.groundY);
        game.sfx.explode();
        game.vfx.burst(en.x, game.groundY, '#ff6b4a', 18, 150);
      } else if (game.settings.cheats.godMode) {
        game.vfx.burst(en.x, game.groundY, '#fde047', 12, 120);
        game.vfx.floatText(en.x, game.groundY - 22, 'GOD MODE', '#fde047', 11);
      } else {
        game.damageCastle();
      }
    }
  }
}

const FROG_TAKEOFF = 0.45;

// The animation follows the flight until the frog exits the screen.
function drawPolymorph(game, ctx, en) {
  const age = en.frog.age;
  const flight = Math.max(0, age - FROG_TAKEOFF);
  const phase = en.x * 0.1;
  ctx.save();
  ctx.translate(Math.round(en.x), Math.round(en.y));
  const glow = ctx.createRadialGradient(0, 0, 9, 0, 0, 37);
  glow.addColorStop(0, '#acff70bc');
  glow.addColorStop(1, '#25ec8a00');
  ctx.fillStyle = glow;
  ctx.fillRect(-37, -37, 74, 74);
  if (age < 0.36) {
    const p = age / 0.36;
    ctx.globalAlpha = 1 - p;
    for (let i = 0; i < 9; i++) {
      const a = phase + i * Math.PI * 2 / 9;
      const x = Math.round(Math.cos(a) * (10 + p * 31));
      const y = Math.round(Math.sin(a) * (9 + p * 23) - p * 9);
      const r = Math.round(12 - 8 * p);
      ctx.fillStyle = i % 2 ? '#a6fa68' : '#51dca8';
      ctx.fillRect(x - r, y - r + 3, r * 2, r * 2 - 6);
      ctx.fillRect(x - r + 3, y - r, r * 2 - 6, r * 2);
      ctx.fillStyle = '#efffba';
      ctx.fillRect(x - 3, y - r, 6, 3);
    }
  }
  for (let i = 0; i < 8; i++) {
    const p = (age * 2.8 + i / 8) % 1;
    const a = phase + i * 2.4 + age * 2;
    const x = Math.round(Math.cos(a) * (22 + p * 12));
    const y = Math.round(Math.sin(a) * 21 + Math.min(flight * 260, 55) * p);
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = i % 2 ? '#dfff87' : '#abfff1';
    ctx.fillRect(x - 3, y, 7, 2);
    ctx.fillRect(x, y - 3, 2, 8);
  }
  ctx.globalAlpha = 1;
  const crouch = Math.max(0, 1 - Math.abs(age - 0.39) / 0.09);
  const stretch = Math.max(0, 1 - Math.abs(age - 0.52) / 0.07);
  const scale = 1 + 0.18 * crouch - 0.12 * stretch;
  const drift = Math.sin(flight * 11) * Math.cos(phase);
  game.sprites.draw(ctx, game.sprites.getEntity('frog'), drift * 6, crouch * 4, 32, {
    scaleX: scale, scaleY: 1 / scale, rot: drift * 0.14
  });
  ctx.restore();
}

export function drawEnemy(game, ctx, en) {
  if (en.frog) {
    drawPolymorph(game, ctx, en);
    return;
  }

  if (en.skill === 'mana_leech' && en.frozen <= 0 && en.petrified <= 0 && en.rooted <= 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(en.x, en.y + 10);
    ctx.lineTo(game.w / 2, game.groundY - 40);
    ctx.stroke();
    ctx.restore();
  }

  const isHumanoid = en.kind === 'knight' || en.kind === 'elite';
  const baseLift = en.kind === 'trap_orb' ? 0 : (isHumanoid ? -44 : -30);
  const n = en.balloons.length;
  const spread = Math.min(28, n > 1 ? 56 / (n - 1) : 0);

  en.balloons.forEach((b, idx) => {
    b.ox = (idx - (n - 1) / 2) * spread;
    b.oy = baseLift - (idx % 2) * 11;
    const bx = en.x + b.ox;
    const by = en.y + b.oy;

    const effSym = game.effectiveSymbol(b);
    const blImg = game.sprites.getBalloon(effSym, b.type, b.hp, en.petrified > 0);
    const isTallSprite = Boolean(blImg && blImg.naturalHeight / blImg.naturalWidth >= 1.2);

    if (en.kind !== 'trap_orb') {
      ctx.strokeStyle = 'rgba(210, 228, 255, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(en.x, en.y - 12);
      ctx.quadraticCurveTo(
        (en.x + bx) / 2 + Math.sin(game.time * 4 + idx) * 3,
        (en.y + by) / 2,
        bx,
        by + (isTallSprite ? 17 : 15)
      );
      ctx.stroke();
    }

    const rad = 16;
    if (game.run.timers.illusion > 0 && b.type !== 'trap') {
      game.vfx.drawIllusionGlint(ctx, bx, by, game.run.timers.illusion);
    } else if (game.run.timers.kaleido > 0 && effSym !== b.sym) {
      game.vfx.drawKaleidoMark(ctx, bx, by, effSym, game.run.timers.kaleido);
    }

    if (blImg) {
      const targetH = isTallSprite ? 48 : 36;
      const drawY = isTallSprite ? by + targetH * 0.14 : by;
      let scale = 1;
      if (b.type === 'bomb') scale = 1 + Math.sin(game.time * 16) * 0.06;
      else if (b.type === 'chameleon' && b.chamTimer < 0.45) scale = 1 + Math.sin(game.time * 32) * 0.08;

      game.sprites.draw(ctx, blImg, bx, drawY, targetH, { scaleX: scale, scaleY: scale });

      // Vết nứt phụ cho Bóng Băng còn 1 máu (nếu chưa có ảnh balloon_ice_cracked.png)
      if (b.type === 'ice' && b.hp === 1 && !game.sprites.ext.balloon_ice_cracked) {
        ctx.save();
        ctx.strokeStyle = '#e0f7ff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 10, by - 9);
        ctx.lineTo(bx - 4, by - 3);
        ctx.lineTo(bx - 8, by + 3);
        ctx.moveTo(bx + 10, by - 6);
        ctx.lineTo(bx + 5, by);
        ctx.stroke();
        ctx.restore();
      }

      // Nháy cảnh báo đỏ nhẹ cho Bóng Bom
      if (b.type === 'bomb' && Math.sin(game.time * 16) > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 110, 80, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, rad + 1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ký hiệu nét trắng viền đen để đọc tức thì trên mọi sprite màu
      const symColor = b.type === 'trap' ? '#ff6b81' : '#ffffff';
      const symOutline = b.type === 'trap' ? '#24050f' : '#0b1020';
      drawBalloonSymbol(ctx, game.recognizer, effSym, bx, by, rad, symColor, symOutline);
    } else {
      // Fallback vẽ Canvas cũ khi chưa có file PNG
      let fill = SYM_MAP[effSym]?.color || '#64b5f6';
      if (en.petrified > 0) fill = '#ca8a04';
      else if (b.type === 'trap') fill = '#3b0d1f';
      else if (b.type === 'bomb') fill = Math.sin(game.time * 16) > 0 ? '#e63946' : '#8d1c26';
      else if (b.type === 'chameleon') fill = b.chamTimer < 0.5 ? '#ffffff' : `hsl(${(game.time * 140) % 360}, 70%, 55%)`;

      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.94, rad * 1.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.ellipse(bx - 5, by - 6, 4, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fill;
      ctx.fillRect(bx - 2, by + rad, 4, 3);

      if (en.petrified > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.96, rad * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (b.type === 'ice') {
        ctx.strokeStyle = b.hp === 2 ? '#e0f7ff' : '#38bdf8';
        ctx.lineWidth = b.hp === 2 ? 3 : 1.5;
        ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.96, rad * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (b.type === 'trap') {
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.96, rad * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
      }

      drawBalloonSymbol(ctx, game.recognizer, effSym, bx, by, rad, b.type === 'trap' ? '#ff4d6d' : '#0b1020');
    }
  });

  if (en.kind === 'trap_orb') return;

  if (en.kind === 'elite' && en.skill) {
    const sk = ELITE_MAP[en.skill];
    ctx.save();
    ctx.strokeStyle = sk.color;
    ctx.globalAlpha = 0.65 + Math.sin(game.time * 8) * 0.25;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(en.x, en.y, 29, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  const entKey = en.kind === 'elite' ? 'elite_knight' : (en.kind === 'chest' ? 'chest' : (en.kind === 'potion' ? 'potion' : 'knight'));
  const entH = en.kind === 'elite' ? BALANCE.eliteH : (isHumanoid ? BALANCE.knightH : BALANCE.itemH);
  if (en.kind === 'chest' && game.run.timers.midas > 0) {
    game.vfx.drawMidasChest(ctx, en, game.run.timers.midas);
  }
  if (isHumanoid) game.animation.drawKnight(ctx, en, entH);
  else game.sprites.draw(ctx, game.sprites.getEntity(entKey), en.x, en.y, entH);

  if (en.kind === 'elite' && en.skill) {
    const sk = ELITE_MAP[en.skill];
    ctx.font = '13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(sk.icon, en.x, en.y + entH / 2 + 10);
  }

  if (en.petrified > 0) {
    ctx.fillStyle = 'rgba(234, 179, 8, 0.45)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.fillRect(en.x - entH * 0.38, en.y - entH * 0.42, entH * 0.76, entH * 0.84);
    ctx.strokeRect(en.x - entH * 0.38, en.y - entH * 0.42, entH * 0.76, entH * 0.84);
  } else if (en.frozen > 0 && game.vfx.iceShells.has(en)) {
    game.vfx.drawIceShell(ctx, en, entH);
  } else if (en.frozen > 0 || en.chilled > 0) {
    ctx.fillStyle = en.frozen > 0 ? 'rgba(128, 229, 255, 0.45)' : 'rgba(128, 229, 255, 0.22)';
    ctx.fillRect(en.x - entH * 0.4, en.y - entH * 0.4, entH * 0.8, entH * 0.8);
  }

  if (en.rooted > 0) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(en.x, en.y + 8, 18, 0, Math.PI);
    ctx.stroke();
  }
}
export function drawBoss(game, ctx, b) {
  game.sprites.draw(ctx, game.sprites.getEntity('boss'), b.x, b.y, BALANCE.bossH);

  if (b.petrified > 0) {
    ctx.fillStyle = 'rgba(234, 179, 8, 0.38)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.fillRect(b.x - 36, b.y - 36, 72, 72);
    ctx.strokeRect(b.x - 36, b.y - 36, 72, 72);
  }

  const bw = 104;
  ctx.fillStyle = '#1e1b4b'; ctx.fillRect(b.x - bw / 2, b.y - 46, bw, 8);
  ctx.fillStyle = '#f43f5e'; ctx.fillRect(b.x - bw / 2 + 1, b.y - 45, (bw - 2) * (b.hp / b.maxHp), 6);

  b.skills.forEach((skId, idx) => {
    const sk = BOSS_MAP[skId];
    const sx = b.x + (idx - 1) * 26;
    const sy = b.y - 58;
    const warn = b.telegraph && idx === b.nextSlot;
    ctx.fillStyle = warn ? sk.color : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = warn ? '#ffffff' : sk.color;
    ctx.lineWidth = warn ? 2.5 : 1.2;
    ctx.beginPath(); ctx.arc(sx, sy, warn ? 11 + Math.sin(game.time * 24) * 2 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(sk.icon, sx, sy + 4);
  });

  const spacing = 30;
  const startX = b.x - ((b.combo.length - 1) * spacing) / 2;
  const cy = b.y + 44;
  b.combo.forEach((symId, i) => {
    const cx = startX + i * spacing;
    const done = i < b.comboIdx, active = i === b.comboIdx;
    ctx.fillStyle = done ? '#166534' : (active ? '#4c1d95' : '#0f172a');
    ctx.strokeStyle = active ? '#fde047' : '#475569';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawBalloonSymbol(ctx, game.recognizer, symId, cx, cy, 13, done ? '#86efac' : '#ffffff');
  });
}
