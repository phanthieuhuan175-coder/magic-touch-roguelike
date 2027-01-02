import { RAGE_KANJI, getUltimateCombo } from './config.js';
import { damageBoss } from './enemies.js';

const KANJI_MAP = Object.fromEntries(RAGE_KANJI.map((k) => [k.id, k]));

function distToSegment(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-4) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

function extendRay(p1, p2, w, h) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const span = Math.max(w, h) * 1.4;
  return {
    a: { x: p1.x - ux * span * 0.2, y: p1.y - uy * span * 0.2 },
    b: { x: p1.x + ux * span, y: p1.y + uy * span }
  };
}

export function triggerUltimate(game, id1, id2) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
  const rm = r.rageMode;
  const combo = getUltimateCombo(id1, id2);
  const k1 = KANJI_MAP[id1];
  const k2 = KANJI_MAP[id2];

  rm.active = false;
  rm.strokes = [];
  rm.currentStroke = [];
  rm.commitTimer = 0;
  r.rage = 0;
  game.drawing = false;
  game.activePointer = null;

  if (!combo) return;

  game.castAnim = 0.65;
  game.sfx.ultimate();
  game.vibrate([30, 20, 65]);
  game.vfx.addHitStop(0.1);
  game.vfx.addShake(15);
  game.vfx.addFlash(combo.color, 0.45);
  game.vfx.ring(game.w / 2, game.h * 0.42, 230, combo.color, 0.48);
  game.vfx.burst(game.w / 2, game.h * 0.42, combo.color, 28, 210);

  r.ultBanner = {
    title: combo.name.toUpperCase(),
    pairText: `${k1.char} (${k1.name}) + ${k2.char} (${k2.name})`,
    desc: combo.desc,
    color: combo.color,
    timer: 2.2,
    maxTimer: 2.2
  };

  // Area ultimates interrupt the knight on cast. Aimed and delayed attacks
  // resolve below on their own impact frames.
  if (['malevolent_shrine', 'volcano_eruption', 'deep_forest', 'senbonzakura'].includes(combo.id)) {
    court?.magic(game, 2, true);
    r.purifier?.magic(game, 2, true);
    r.verdict?.magic(game, 2, true);
  }
  switch (combo.id) {
    // 1. 火 + 木: Sân Khấu Tử Thần (Jhin - 4 phát vuốt ngắm bắn xuyên 4 bóng)
    case 'jhin_stage':
      r.jhinStage = {
        shotsLeft: 4,
        timer: 9.0,
        curtain: 0,
        aimStart: null,
        aimEnd: null
      };
      break;

    // 2. 火 + 日: Thái Dương Hủy Diệt (Mặt trời thu nhỏ thiêu rụi + sóng xung kích đẩy lùi)
    case 'solar_flare':
      // Clear the center banner before the faster sun crosses it.
      r.ultBanner.timer = r.ultBanner.maxTimer = 0.65;
      r.ultimates.push({
        type: 'ult_sun',
        x: game.w / 2,
        y: 34,
        vy: 188,
        burnTick: 0,
        bossBurned: false,
        life: 6.5
      });
      break;

    // 3. 火 + 王: Phục Ma Hỏa Ngục (Lãnh Địa 4s, mưa trảm lửa phá giáp Băng & ngắt niệm Boss)
    case 'malevolent_shrine':
      r.ultimates.push({
        type: 'ult_shrine',
        slashTimer: 0.04,
        bossTicks: 0,
        slashes: [],
        life: 4.0
      });
      r.timers.bossGravity = 0;
      r.timers.spellLock = 0;
      if (r.boss) {
        r.boss.skillCd = Math.max(r.boss.skillCd, 6.0);
        r.boss.telegraph = false;
        game.vfx.floatText(r.boss.x, r.boss.y - 52, '⚔ NGẮT NIỆM CHÚ!', '#ef4444', 14);
      }
      break;

    // 4. 火 + 山: Hỏa Sơn Phun Trào (Núi lửa phun dung nham & đá nóng 2 chiều)
    case 'volcano_eruption':
      r.ultimates.push({
        type: 'ult_volcano',
        x: game.w / 2,
        y: game.groundY,
        erupted: 0,
        spawnCd: 0.05,
        bossHits: 0,
        boulders: [],
        life: 4.5
      });
      if (r.boss) damageBoss(game, 1);
      break;

    // 5. 木 + 日: Thụ Giới Giáng Đản (Dây leo trói quái + nở hoa chuyển hóa Vàng/Máu/Khiên)
    case 'deep_forest': {
      const vines = r.enemies.map((en) => {
        en.rooted = Math.max(en.rooted || 0, 4.5);
        return {
          en,
          sx: game.w / 2 + (en.x - game.w / 2) * 0.42,
          sy: game.groundY,
          tx: en.x,
          ty: en.y,
          bloom: 0
        };
      });
      r.ultimates.push({
        type: 'ult_forest',
        vines,
        popTimer: 0.4,
        poppedCount: 0,
        rewarded: false,
        life: 4.5
      });
      if (r.boss) damageBoss(game, 1);
      break;
    }

    // 6. 木 + 王: Thiên Bản Anh (Bão cánh hoa hồng-vàng truy đuổi gọt bóng, khắc chế Tắc Kè)
    case 'senbonzakura': {
      const petals = Array.from({ length: 92 }, () => ({
        x: Math.random() * game.w,
        y: 56 + Math.random() * (game.groundY - 110),
        vx: (Math.random() - 0.5) * 180,
        vy: (Math.random() - 0.5) * 180,
        ang: Math.random() * Math.PI * 2,
        gold: Math.random() < 0.35
      }));
      r.ultimates.push({
        type: 'ult_petals',
        petals,
        sliceTimer: 0.08,
        bossSlices: 0,
        life: 4.2
      });
      break;
    }

    // 7. 木 + 山: Cổ Thụ Hộ Thành (Golem 6s chắn tường, đấm bay quái & chặn sạch bẫy L)
    case 'ancient_golem':
      r.ultimates.push({
        type: 'ult_golem',
        x: game.w / 2,
        y: game.groundY - 24,
        punchTimer: 0.25,
        punchAnim: 0,
        punchDir: 1,
        bossPunched: false,
        life: 6.0
      });
      break;

    // 8. 日 + 王: Vương Khố Quang Tiễn (7 cổng vàng bắn quạt tên sáng, choáng & thổi bay Mây Mù)
    case 'gate_of_babylon': {
      r.hazards = r.hazards.filter((hz) => hz.type !== 'fog');
      const gates = [];
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const gx = 42 + t * (game.w - 84);
        const gy = 112 - Math.sin(t * Math.PI) * 36;
        const ang = Math.PI * 0.5 + (t - 0.5) * 0.58;
        gates.push({ x: gx, y: gy, ang });
      }
      r.ultimates.push({
        type: 'ult_babylon',
        gates,
        volley: 0,
        fireTimer: 0.38,
        arrows: [],
        life: 2.6
      });
      break;
    }

    // 9. 日 + 山: Nhật Thực Trọng Lực (Lõi nhật thực hút gom toàn bộ quái thành cầu rồi nén nổ)
    case 'eclipse_gravity':
      r.ultimates.push({
        type: 'ult_eclipse',
        x: game.w / 2,
        y: game.groundY * 0.42,
        pullTick: 0.25,
        detonated: false,
        life: 3.1
      });
      break;

    // 10. 王 + 山: Thiên Tinh Hóa Thạch (Thiên thạch Hoàng Kim hóa đá 5s, vẽ 1 nét vỡ vụn)
    case 'planet_befall':
      r.ultimates.push({
        type: 'ult_geo_meteor',
        x: game.w + 34,
        y: -42,
        tx: game.w / 2,
        ty: game.groundY * 0.43,
        impacted: false,
        life: 1.6
      });
      break;
  }
}

// ==================== XỬ LÝ VUỐT NGẮM BẮN CỦA JHIN (4 PHÁT) ====================
export function handleJhinPointerDown(game, pos) {
  const js = game.run?.jhinStage;
  if (!js || js.shotsLeft <= 0) return false;
  js.aimStart = { ...pos };
  js.aimEnd = { ...pos };
  return true;
}

export function handleJhinPointerMove(game, pos) {
  const js = game.run?.jhinStage;
  if (!js || !js.aimStart) return false;
  js.aimEnd = { ...pos };
  return true;
}

// Preview and release share the same ray, including quick-tap auto aim.
function stageAim(game, start, end) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
  // Chạm nhanh thay vì vuốt -> tự ngắm vào kẻ địch thấp nhất
  let p1 = start;
  let p2 = end;
  if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 16) {
    let lowest = null;
    for (const en of r.enemies) {
      if (en.balloons.length > 0 && (!lowest || en.y > lowest.y)) lowest = en;
    }
    p1 = { x: game.w / 2, y: game.groundY - 46 };
    p2 = lowest ? { x: lowest.x, y: lowest.y - 24 } : { x: game.w / 2, y: game.h * 0.35 };
    if(court?.active && (!lowest||court.y>lowest.y)){lowest=court;p2={x:lowest.x,y:lowest.y};}
    if(r.verdict?.active && (!lowest || r.verdict.y>lowest.y)){
      p2={x:r.verdict.x,y:r.verdict.y};
      lowest=r.verdict;
    }
    if (r.purifier?.active && (!lowest || r.purifier.y > lowest.y)) {
      p2 = { x: r.purifier.x, y: r.purifier.y };
    }
  }

  const ray = extendRay(p1, p2, game.w, game.h);
  // Tìm tối đa 4 bóng gần đường bắn nhất (xuyên 4 bóng/phát)
  const candidates = [];
  for (const en of r.enemies) {
    for (let i = 0; i < en.balloons.length; i++) {
      const b = en.balloons[i];
      const bp = { x: en.x + b.ox, y: en.y + b.oy };
      const d = distToSegment(bp, ray.a, ray.b);
      if (d <= 36) candidates.push({ en, idx: i, d, bp });
    }
  }
  candidates.sort((x, y) => x.d - y.d);
  const pierced = candidates.slice(0, 4);
  return { ray, pierced, fallback: p2 };
}

export function handleJhinPointerUp(game, pos) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
  const js = r?.jhinStage;
  if (!js || !js.aimStart) return false;

  const start = js.aimStart;
  const end = pos || js.aimEnd || start;
  js.aimStart = null;
  js.aimEnd = null;
  if (js.shotsLeft <= 0) return true;

  const { ray, pierced, fallback } = stageAim(game, start, end);
  const shotIndex = 5 - js.shotsLeft; // 1, 2, 3, 4
  const isFourth = shotIndex === 4;
  js.shotsLeft--;

  game.castAnim = 0.35;
  game.sfx.sniper(isFourth);
  game.vibrate(isFourth ? [35, 25, 70] : 16);
  game.vfx.beam(
    ray.a.x, ray.a.y, ray.b.x, ray.b.y,
    isFourth ? '#f43f5e' : '#e879f9',
    false,
    isFourth ? 0.45 : 0.28
  );

  let impactPos = pierced[0]?.bp || fallback;
  const byEnemy = new Map();
  for (const item of pierced) {
    if (!byEnemy.has(item.en)) byEnemy.set(item.en, []);
    byEnemy.get(item.en).push(item.idx);
  }
  for (const [en, idxs] of byEnemy.entries()) {
    idxs.sort((a, b) => b - a);
    for (const idx of idxs) {
      if (en.balloons[idx]) {
        if (en.balloons[idx].type === 'trap') {
          en.balloons.splice(idx, 1);
          if (en.kind === 'trap_orb' && en.balloons.length === 0) game.dropEnemy(en, true);
        } else {
          game.damageBalloon(en, idx, 2, 'ultimate');
        }
      }
    }
  }

  if(court?.active && distToSegment(court,ray.a,ray.b)<=42){
    impactPos={x:court.x,y:court.y};court.magic(game,isFourth?2:1,true);
  }
  if(r.verdict?.active && distToSegment(r.verdict,ray.a,ray.b)<=42){
    impactPos={x:r.verdict.x,y:r.verdict.y};
    r.verdict.magic(game,isFourth?2:1,true);
  }
  if (r.purifier?.active && distToSegment(r.purifier, ray.a, ray.b) <= 42) {
    impactPos = { x: r.purifier.x, y: r.purifier.y };
    r.purifier.magic(game, isFourth ? 2 : 1, true);
  }
  if (r.boss && distToSegment({ x: r.boss.x, y: r.boss.y }, ray.a, ray.b) <= 58) {
    impactPos = { x: r.boss.x, y: r.boss.y };
    damageBoss(game, isFourth ? 2 : 1);
  }

  if (isFourth) {
    // Phát thứ 4: Hit-stop + bung Bông Hoa Lửa Tím nổ lan toàn vùng!
    game.sfx.explode();
    game.vfx.addHitStop(0.14);
    game.vfx.addShake(16);
    game.vfx.addFlash('#d946ef', 0.48);
    game.vfx.ring(impactPos.x, impactPos.y, 220, '#e879f9', 0.52);
    game.vfx.ring(impactPos.x, impactPos.y, 135, '#fde047', 0.38);
    game.vfx.burst(impactPos.x, impactPos.y, '#e879f9', 38, 230);
    game.vfx.floatText(impactPos.x, impactPos.y - 18, '🌹 BỐN! HOA LỬA TÍM!', '#f0abfc', 17);

    r.ultimates.push({
      type: 'ult_jhin_lotus',
      x: impactPos.x,
      y: impactPos.y,
      r: 14,
      life: 0.9,
      maxLife: 0.9
    });

    for (const en of [...r.enemies]) {
      const d = Math.hypot(en.x - impactPos.x, en.y - impactPos.y);
      if (d <= 185) {
        en.balloons = [];
        game.dropEnemy(en, true);
      } else if (en.balloons.length > 0) {
        const bi = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bi !== -1) game.damageBalloon(en, bi, 2, 'ultimate');
      }
    }
    r.jhinStage = null;
  } else {
    game.vfx.floatText(impactPos.x, impactPos.y - 14, `✦ PHÁT ${shotIndex}/4`, '#fde047', 13);
  }

  return true;
}

// ==================== CẬP NHẬT 10 TUYỆT KỸ MỖI FRAME ====================
export function updateUltimates(game, dt) {
  const r = game.run;
  const court = r.commander ?? r.trinity;
  if (!r) return;

  if (r.jhinStage) {
    const js = r.jhinStage;
    js.timer -= dt;
    js.curtain = Math.min(1, js.curtain + dt * 4.5);
    if (js.timer <= 0 || js.shotsLeft <= 0) {
      r.jhinStage = null;
    }
  }

  for (let i = r.ultimates.length - 1; i >= 0; i--) {
    const u = r.ultimates[i];
    u.life -= dt;

    switch (u.type) {
      // Hiệu ứng bung Bông Hoa Lửa Tím (Phát 4 của Jhin)
      case 'ult_jhin_lotus':
        u.r += 190 * dt;
        break;

      // 2. Thái Dương Hủy Diệt
      case 'ult_sun': {
        u.y += u.vy * dt;
        u.burnTick -= dt;
        if (u.burnTick <= 0) {
          u.burnTick = 0.18;
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - u.x, en.y - u.y) <= 96 && en.balloons.length > 0) {
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) game.damageBalloon(en, bi, 2, 'ultimate');
              else { en.balloons = []; game.dropEnemy(en, true); }
            }
          }
          if (r.boss && !u.bossBurned && Math.hypot(r.boss.x - u.x, r.boss.y - u.y) <= 98) {
            u.bossBurned = true;
            damageBoss(game, 1);
          }
        }
        if (u.y >= game.groundY - 22) {
          game.sfx.explode();
          game.vfx.addHitStop(0.1);
          game.vfx.addShake(16);
          game.vfx.addFlash('#fb923c', 0.48);
          game.vfx.ring(u.x, game.groundY - 12, 265, '#fde047', 0.52);
          game.vfx.ring(u.x, game.groundY - 12, 185, '#f97316', 0.38);
          game.vfx.burst(u.x, game.groundY - 16, '#fb923c', 38, 235);
          game.explodeRadius(u.x, game.groundY - 24, 175, 'ultimate');
          game.pushAllEnemiesUp(230, '#fde047');
          court?.magic(game, 2, true);
          r.purifier?.magic(game, 2, true);
          r.verdict?.magic(game, 2, true);
          if (r.boss) damageBoss(game, 1);
          // Switch to a visual-only afterglow so the impact cannot trigger twice.
          u.type = 'ult_solar_wave';
          u.y = game.groundY - 16;
          u.life = u.maxLife = 0.62;
        }
        break;
      }

      // 3. Phục Ma Hỏa Ngục (Sukuna)
      case 'ult_shrine': {
        u.slashTimer -= dt;
        for (let k = u.slashes.length - 1; k >= 0; k--) {
          u.slashes[k].life -= dt;
          if (u.slashes[k].life <= 0) u.slashes.splice(k, 1);
        }
        if (u.slashTimer <= 0) {
          u.slashTimer = 0.12;
          const pool = r.enemies.filter((e) => e.balloons.length > 0);
          let hitPt = null;

          if (pool.length > 0) {
            const target = pool[Math.floor(Math.random() * pool.length)];
            const bIdx = target.balloons.findIndex((b) => b.type !== 'trap');
            hitPt = { x: target.x, y: target.y - 18 };
            if (bIdx !== -1) {
              game.damageBalloon(target, bIdx, 2, 'ultimate');
            } else {
              target.balloons = [];
              game.dropEnemy(target, true);
            }
          }

          // Tạo 2 nhát chém chéo (1 nhát cắt thẳng qua mục tiêu vừa trúng)
          for (let s = 0; s < 2; s++) {
            const cx = s === 0 && hitPt ? hitPt.x : 54 + Math.random() * (game.w - 108);
            const cy = s === 0 && hitPt ? hitPt.y : 68 + Math.random() * (game.groundY - 110);
            const ang = Math.random() * Math.PI;
            const len = 62 + Math.random() * 58;
            u.slashes.push({
              x1: cx - Math.cos(ang) * len,
              y1: cy - Math.sin(ang) * len,
              x2: cx + Math.cos(ang) * len,
              y2: cy + Math.sin(ang) * len,
              life: 0.24
            });
          }
          if (Math.random() < 0.45) game.sfx.slash();

          if (r.boss && u.bossTicks < 2 && Math.random() < 0.16) {
            u.bossTicks++;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 4. Hỏa Sơn Phun Trào (Ornn)
      case 'ult_volcano': {
        if (u.erupted < 14) {
          u.spawnCd -= dt;
          if (u.spawnCd <= 0) {
            u.spawnCd = 0.08;
            u.erupted++;
            u.boulders.push({
              x: u.x + (Math.random() - 0.5) * 30,
              y: u.y - 32,
              vx: (Math.random() - 0.5) * 145,
              vy: -440 - Math.random() * 125,
              phase: 'up',
              hitSet: new Set()
            });
          }
        }
        for (let k = u.boulders.length - 1; k >= 0; k--) {
          const b = u.boulders[k];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (Math.random() < 0.6) game.vfx.burst(b.x, b.y, '#f97316', 1, 45);

          if (b.phase === 'up') {
            for (const en of [...r.enemies]) {
              if (!b.hitSet.has(en) && Math.hypot(en.x - b.x, en.y - b.y) < 44 && en.balloons.length) {
                b.hitSet.add(en);
                const bi = en.balloons.findIndex((bl) => bl.type !== 'trap');
                if (bi !== -1) game.damageBalloon(en, bi, 2, 'ultimate');
              }
            }
            if (r.boss && u.bossHits < 2 && Math.hypot(r.boss.x - b.x, r.boss.y - b.y) < 54) {
              u.bossHits++;
              damageBoss(game, 1);
            }
            if (b.y <= 30) {
              b.phase = 'down';
              b.x = 64 + Math.random() * (game.w - 128);
              b.y = -20;
              b.vx = (Math.random() - 0.5) * 40;
              b.vy = 370 + Math.random() * 115;
            }
          } else {
            let exploded = b.y >= game.groundY - 12;
            if (!exploded) {
              for (const en of r.enemies) {
                if (Math.hypot(en.x - b.x, en.y - b.y) < 44 && en.balloons.length) {
                  exploded = true;
                  break;
                }
              }
            }
            if (!exploded && r.boss && Math.hypot(r.boss.x - b.x, r.boss.y - b.y) < 54) {
              exploded = true;
              if (u.bossHits < 2) {
                u.bossHits++;
                damageBoss(game, 1);
              }
            }
            if (exploded) {
              game.vfx.ring(b.x, b.y, 70, '#fb923c', 0.24);
              game.vfx.burst(b.x, b.y, '#f97316', 8, 110);
              game.explodeRadius(b.x, b.y, 70, 'ultimate');
              u.boulders.splice(k, 1);
            }
          }
        }
        break;
      }

      // 5. Thụ Giới Giáng Đản (Naruto / Zyra)
      case 'ult_forest': {
        u.popTimer -= dt;
        for (const v of u.vines) {
          v.bloom = Math.min(1, v.bloom + dt * 1.4);
          if (v.en && r.enemies.includes(v.en)) {
            v.tx = v.en.x;
            v.ty = v.en.y;
          }
        }
        if (u.popTimer <= 0 && u.life > 0.8) {
          u.popTimer = 0.4;
          for (const en of [...r.enemies]) {
            if (en.rooted > 0 && en.balloons.length > 0) {
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) {
                const bx = en.x + en.balloons[bi].ox;
                const by = en.y + en.balloons[bi].oy;
                if (game.damageBalloon(en, bi, 1, 'ultimate')) {
                  u.poppedCount++;
                  game.vfx.burst(bx, by, '#fde047', 6, 85);
                }
              }
            }
          }
        }
        if (u.life <= 0 && !u.rewarded) {
          u.rewarded = true;
          const bonusGold = Math.max(15, u.poppedCount * 4);
          game.addGold(bonusGold, game.w / 2, game.groundY - 46);
          if (u.poppedCount >= 4 && r.hp < r.maxHp) {
            r.hp++;
            game.vfx.floatText(game.w / 2, game.groundY - 68, '🌸 THỤ GIỚI NỞ HOA +1❤️!', '#4ade80', 14);
          } else {
            r.fireWall = Math.min(4, r.fireWall + 1);
            r.mana = Math.min(100, r.mana + 25);
            game.vfx.floatText(game.w / 2, game.groundY - 68, '🌸 +1 KHIÊN LỬA & +25 MANA!', '#84cc16', 13);
          }
        }
        break;
      }

      // 6. Thiên Bản Anh (Byakuya - Bleach)
      case 'ult_petals': {
        u.sliceTimer -= dt;
        const targets = r.enemies.filter((e) => e.balloons.length > 0);
        for (let p = 0; p < u.petals.length; p++) {
          const pt = u.petals[p];
          pt.ang += 6.5 * dt;
          if (targets.length > 0) {
            const t = targets[p % targets.length];
            const dx = t.x - pt.x;
            const dy = (t.y - 26) - pt.y;
            const d = Math.hypot(dx, dy) || 1;
            pt.vx += (dx / d) * 640 * dt;
            pt.vy += (dy / d) * 640 * dt;
            pt.vx *= 0.93;
            pt.vy *= 0.93;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }
        if (u.sliceTimer <= 0) {
          u.sliceTimer = 0.12;
          if (targets.length > 0) {
            // Ưu tiên gọt sạch Bóng Tắc Kè trước
            const chosen = targets.find((e) => e.balloons.some((b) => b.type === 'chameleon')) || targets[0];
            let bIdx = chosen.balloons.findIndex((b) => b.type === 'chameleon');
            if (bIdx === -1) bIdx = chosen.balloons.findIndex((b) => b.type !== 'trap');
            if (bIdx !== -1) {
              game.damageBalloon(chosen, bIdx, 2, 'ultimate');
            } else {
              chosen.balloons = [];
              game.dropEnemy(chosen, true);
            }
          }
          if (r.boss && u.bossSlices < 2 && Math.random() < 0.18) {
            u.bossSlices++;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 7. Cổ Thụ Hộ Thành (Maokai)
      case 'ult_golem': {
        if (u.punchAnim > 0) u.punchAnim = Math.max(0, u.punchAnim - dt * 2.6);
        // Xóa sạch Bóng Bẫy L trên toàn màn hình
        for (const en of [...r.enemies]) {
          for (let bi = en.balloons.length - 1; bi >= 0; bi--) {
            if (en.balloons[bi].type === 'trap') {
              game.vfx.burst(en.x + en.balloons[bi].ox, en.y + en.balloons[bi].oy, '#4ade80', 8, 95);
              en.balloons.splice(bi, 1);
            }
          }
          if (en.kind === 'trap_orb' && en.balloons.length === 0) {
            game.dropEnemy(en, true);
          }
        }

        u.punchTimer -= dt;
        const dangerEnemy = r.enemies.find((e) => e.y > game.groundY * 0.56 && e.kind !== 'chest' && e.kind !== 'potion');
        if (u.punchTimer <= 0 || dangerEnemy) {
          u.punchTimer = 0.9;
          u.punchAnim = 1.0;
          u.punchDir *= -1;
          const targets = r.enemies
            .filter((e) => e.kind !== 'chest' && e.kind !== 'potion')
            .sort((a, b) => b.y - a.y)
            .slice(0, 3);
          if (targets.length > 0) {
            game.sfx.explode();
            game.vfx.addShake(7);
            for (const en of targets) {
              game.vfx.burst(en.x, en.y, '#22c55e', 12, 130);
              en.y = Math.max(42, en.y - 190);
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) game.damageBalloon(en, bi, 1, 'ultimate');
            }
          }
          if(court?.active&&!u.trinityPunched){u.trinityPunched=true;court.magic(game,2,true);}
          if(r.verdict?.active && !u.verdictPunched){
            u.verdictPunched=true;
            r.verdict.magic(game,2,true);
          }
          if (r.purifier?.active && !u.bossPunched) {
            u.bossPunched = true;
            r.purifier.magic(game, 2, true);
          }
          if (r.boss && !u.bossPunched) {
            u.bossPunched = true;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 8. Vương Khố Quang Tiễn (Gilgamesh)
      case 'ult_babylon': {
        u.fireTimer -= dt;
        if (u.fireTimer <= 0 && u.volley < 2) {
          u.fireTimer = 0.52;
          u.volley++;
          court?.magic(game, 1, true);
          r.purifier?.magic(game, 1, true);
          r.verdict?.magic(game, 1, true);
          game.sfx.sniper(u.volley === 2);
          game.vfx.addShake(8);
          for (const g of u.gates) {
            const ex = g.x + Math.cos(g.ang) * (game.groundY + 50);
            const ey = g.y + Math.sin(g.ang) * (game.groundY + 50);
            u.arrows.push({ x1: g.x, y1: g.y, x2: ex, y2: ey, life: 0.36 });
            for (const en of [...r.enemies]) {
              if (distToSegment({ x: en.x, y: en.y }, { x: g.x, y: g.y }, { x: ex, y: ey }) < 36) {
                en.frozen = Math.max(en.frozen, 4.0);
                const bi = en.balloons.findIndex((b) => b.type !== 'trap');
                if (bi !== -1) game.damageBalloon(en, bi, 2, 'ultimate');
              }
            }
          }
          if (r.boss) damageBoss(game, 1);
        }
        for (let k = u.arrows.length - 1; k >= 0; k--) {
          u.arrows[k].life -= dt;
          if (u.arrows[k].life <= 0) u.arrows.splice(k, 1);
        }
        break;
      }

      // 9. Nhật Thực Trọng Lực (Pain / Orianna)
      case 'ult_eclipse': {
        u.pullTick -= dt;
        for (const en of r.enemies) {
          en.x += (u.x - en.x) * 3.8 * dt;
          en.y += (u.y - en.y) * 3.8 * dt;
        }
        if (u.pullTick <= 0 && u.life > 0.45) {
          u.pullTick = 0.32;
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - u.x, en.y - u.y) < 64 && en.balloons.length > 1) {
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) game.damageBalloon(en, bi, 1, 'ultimate');
            }
          }
        }
        if (u.life <= 0 && !u.detonated) {
          u.detonated = true;
          game.sfx.explode();
          game.vfx.addHitStop(0.12);
          game.vfx.addShake(18);
          game.vfx.addFlash('#a855f7', 0.52);
          game.vfx.ring(u.x, u.y, 235, '#fde047', 0.5);
          game.vfx.ring(u.x, u.y, 155, '#a855f7', 0.38);
          game.vfx.burst(u.x, u.y, '#fde047', 40, 245);
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - u.x, en.y - u.y) <= 145) {
              en.balloons = [];
              game.dropEnemy(en, true);
            }
          }
          court?.magic(game, 2, true);
          r.purifier?.magic(game, 2, true);
          r.verdict?.magic(game, 2, true);
          if (r.boss) damageBoss(game, 2);
        }
        break;
      }

      // 10. Thiên Tinh Hóa Thạch (Zhongli)
      case 'ult_geo_meteor': {
        const dx = u.tx - u.x;
        const dy = u.ty - u.y;
        const d = Math.hypot(dx, dy);
        if (!u.impacted && d > 18) {
          u.x += (dx / d) * 650 * dt;
          u.y += (dy / d) * 650 * dt;
          game.vfx.burst(u.x, u.y, '#eab308', 2, 75);
        } else if (!u.impacted) {
          u.impacted = true;
          u.life = 0.42;
          game.sfx.explode();
          game.vfx.addHitStop(0.13);
          game.vfx.addShake(18);
          game.vfx.addFlash('#eab308', 0.5);
          game.vfx.ring(u.tx, u.ty, 255, '#fde047', 0.52);
          game.vfx.burst(u.tx, u.ty, '#eab308', 36, 235);
          game.vfx.floatText(u.tx, u.ty - 24, '🗿 THIÊN ĐỘNG VẠN TƯỢNG!', '#fde047', 16);

          for (const en of r.enemies) {
            en.petrified = Math.max(en.petrified || 0, 5.0);
          }
          court?.magic(game, 2, true);
          r.purifier?.magic(game, 2, true);
          r.verdict?.magic(game, 2, true);
          if (r.boss) {
            r.boss.petrified = 4.0;
            damageBoss(game, 2);
          }
        }
        break;
      }
    }

    if (u.life <= 0) r.ultimates.splice(i, 1);
  }
}

// Cache the architecture at two logical pixels per texel. Only light, ash and cuts move.
let shrineSky;
function buildShrineSky(h) {
  const sky = document.createElement('canvas');
  sky.width = 180;
  sky.height = h;
  const c = sky.getContext('2d');
  const ink = '#130b1c', gold = '#ffb855', red = '#da3524';
  const box = (x, y, w, height, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, height);
  };
  const horizon = Math.round(h * 0.6);
  const moon = horizon - 49;
  const skyColor = c.createLinearGradient(0, 0, 0, h);
  skyColor.addColorStop(0, '#0e0719');
  skyColor.addColorStop(0.38, '#830f30');
  skyColor.addColorStop(0.62, '#ff521b');
  skyColor.addColorStop(1, '#190819');
  box(0, 0, 180, h, skyColor);
  const halo = c.createRadialGradient(90, moon, 38, 90, moon, 85);
  halo.addColorStop(0, '#ff6d13');
  halo.addColorStop(1, '#eb092000');
  box(0, 0, 180, h, halo);
  const disc = c.createLinearGradient(0, moon - 43, 0, moon + 43);
  disc.addColorStop(0, '#ffe38c');
  disc.addColorStop(0.46, '#ff8728');
  disc.addColorStop(1, '#ed2917');
  for (let i = -43; i <= 43; i++) {
    const r = Math.round(Math.sqrt(43 * 43 - i * i));
    box(90 - r, moon + i, 2 * r, 1, '#ffd574');
    if (r > 2) box(92 - r, moon + i, 2 * r - 4, 1, disc);
  }
  // Torn clouds and distant jagged ridges.
  for (let i = 0; i < 54; i++) {
    const x = i * 73 % 214 - 34, y = (i * 37) % (horizon - 8);
    box(x, y, 19 + i % 29, 1 + i % 3, '#43092770');
    box(x + 8, y - 1, 13, 1, '#530d2c70');
  }
  for (let x = 0; x < 180; x++) {
    const y = horizon - Math.abs(x - 90) * 0.44 + Math.sin(x * 0.16) * 10 + Math.sin(x * 1.8) * 3;
    box(x, y, 1, h, '#4d1026');
    box(x, y + 18 + Math.sin(x * 0.29) * 7, 1, h, '#240f24');
  }
  c.translate(90, horizon);
  // Stepped courtyard, glowing doorway and the slatted side chambers.
  box(-49, 0, 98, 50, ink);
  const portal = c.createLinearGradient(0, 3, 0, 49);
  portal.addColorStop(0, '#40061e');
  portal.addColorStop(0.75, '#ff3912');
  portal.addColorStop(1, '#ffdc6b');
  box(-14, 0, 28, 49, portal);
  for (let i = 0; i < 14; i++) {
    const w = 30 + 4 * i;
    box(-w, 49 + i * 4, w * 2, 4, ink);
    box(-w, 49 + i * 4, w * 2, 1, i < 6 ? '#ae2931' : '#51142a');
    box(-12 - i, 49 + i * 4, 24 + 2 * i, 1, i < 4 ? gold : red);
  }
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    for (let i = 0; i < 5; i++) {
      const x = 27 + i * 6, y = 43 + i * 11;
      box(x, y, 4, 15, ink);
      box(x, y, 1, 14, red);
      box(x - 1, y, 6, 1, gold);
      box(x + 1, y - 3, 2, 3, '#ff671c');
    }
    for (let x = 22; x < 46; x += 3) box(x, 16, 2, 21, '#c5281a');
    for (const y of [20, 29, 33]) box(21, y, 25, 2, ink);
    for (const x of [14, 32, 45]) {
      box(x, 6, 6, 43, '#680e23');
      box(x, 6, 2, 43, red);
      for (const y of [12, 42, 46]) box(x - 1, y, 8, 1, gold);
    }
    for (const x of [28, 53]) {
      const y = x === 28 ? 18 : 11;
      box(x, 0, 1, y + 15, ink);
      box(x - 3, y, 7, 10, red);
      box(x - 2, y + 1, 5, 8, gold);
      box(x - 1, y + 2, 3, 6, '#fff19d');
      box(x - 2, y + 4, 5, 1, '#f76717');
      box(x, y + 11, 1, 5, red);
    }
    // Curved eaves, tile seams and gilded tips on three roof tiers.
    for (const [w, base] of [[35, -31], [48, -13], [66, 7]]) {
      for (let x = 0; x <= w; x++) {
        const p = x / w;
        const y = base - Math.round(15 * (1 - p) ** 2 + 10 * p ** 8);
        box(x, y - 6, 1, 10, ink);
        box(x, y - 7, 1, 1, p > 0.86 ? gold : '#ff6137');
        box(x, y - 5, 1, 4, x % 4 ? '#321326' : '#662030');
        box(x, y, 1, 1, red);
        if (x % 4 === 0) box(x, y + 2, 1, 1, gold);
        if (p < 0.58) box(x, y + 4, 1, 13, x % 5 ? '#601127' : ink);
      }
      box(w - 1, base - 20, 2, 5, gold);
    }
    c.restore();
  }
  box(-1, -68, 3, 17, ink);
  for (const y of [-65, -61, -57]) box(-3, y, 7, 1, gold);
  return sky;
}

export function drawShrineSky(ctx, w, h, life) {
  const height = Math.ceil(h / 2);
  if (shrineSky?.height !== height) shrineSky = buildShrineSky(height);
  const t = 4 - life;
  const fade = Math.min(1, t * 5, life * 3);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = fade;
  ctx.drawImage(shrineSky, 0, 0, w, height * 2);
  ctx.translate(w / 2, Math.round(height * 0.6) * 2);
  // A suspended seal in the doorway, separate from the playable symbols.
  ctx.save();
  ctx.translate(0, 48 + Math.sin(t * 4) * 3);
  ctx.rotate(t * 0.8);
  ctx.strokeStyle = '#ffbd57';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0.1, 0.68);
    ctx.stroke();
    ctx.fillStyle = '#fff1a4';
    ctx.fillRect(17, -1, 6, 2);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(0, 48 + Math.sin(t * 4) * 3);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#350824'; ctx.fillRect(-10, -10, 20, 20);
  ctx.strokeStyle = '#ffda69'; ctx.lineWidth = 2; ctx.strokeRect(-10, -10, 20, 20);
  ctx.fillStyle = '#ff481b'; ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#fff396'; ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 34);
  glow.addColorStop(0, '#ff9a32aa');
  glow.addColorStop(1, '#ff350000');
  for (const x of [-106, -56, 0, 56, 106]) {
    ctx.save();
    ctx.translate(x, x === 0 ? 80 : Math.abs(x) === 56 ? 46 : 32);
    ctx.globalAlpha = fade * (0.78 + 0.2 * Math.sin(t * 9 + x));
    ctx.fillStyle = glow;
    ctx.fillRect(-34, -34, 68, 68);
    ctx.restore();
  }
  for (let i = 0; i < 95; i++) {
    const p = (i * 0.618 + t * (0.13 + i % 5 * 0.043)) % 1;
    ctx.globalAlpha = fade * Math.sin(p * Math.PI);
    ctx.fillStyle = i % 3 ? '#ff692c' : '#ffdb75';
    ctx.fillRect(Math.round(i * 137 % w - w / 2 + 10 * Math.sin(i + t * 4)),
      Math.round((0.4 - p) * h), 2, 2 + i % 5);
  }
  ctx.restore();
}

function drawShrineCut(ctx, sl) {
  const a = sl.life / 0.24;
  const dx = sl.x2 - sl.x1, dy = sl.y2 - sl.y1;
  const r = Math.hypot(dx, dy) / 2;
  ctx.save();
  ctx.translate(sl.x1 + dx / 2, sl.y1 + dy / 2);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.globalAlpha = Math.min(1, a * 1.6);
  ctx.scale(1, 0.25 + a * 0.75);
  for (const [width, color] of [[12, '#28051cbb'], [8, '#ff143a'], [3, '#fff5cc']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(0, -width - 3, r, 0);
    ctx.quadraticCurveTo(0, width - 3, -r, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#ffb752';
  for (let i = 1; i <= 8; i++) {
    ctx.fillRect(Math.cos(i * r) * r * 0.72, Math.sin(i * r) * (10 + 38 * (1 - a)), 5, 2);
  }
  ctx.restore();
}

function drawSolarFlare(ctx, u) {
  const t = (u.y - 34) / u.vy;
  const turn = Math.PI * 2;
  ctx.save();
  ctx.translate(u.x, u.y);
  const halo = ctx.createRadialGradient(0, 0, 36, 0, 0, 112);
  halo.addColorStop(0, '#fffa9c');
  halo.addColorStop(0.24, '#ff7a09c9');
  halo.addColorStop(0.72, '#ff361953');
  halo.addColorStop(1, '#ff420000');
  ctx.fillStyle = halo;
  ctx.fillRect(-112, -112, 224, 224);

  // Tongues of fire and rising cinders trail the moving sphere.
  const flame = ctx.createLinearGradient(0, -156, 0, -18);
  flame.addColorStop(0, '#ff301000');
  flame.addColorStop(0.65, '#ff510b9c');
  flame.addColorStop(1, '#ffef66');
  ctx.fillStyle = flame;
  for (let i = -4; i <= 4; i++) {
    const x = i * 11;
    const sway = 13 * Math.sin(t * 10 + i * 2);
    const top = -137 + 14 * Math.abs(i) + 24 * Math.sin(i * 6.9 + t * 14);
    ctx.beginPath();
    ctx.moveTo(x - 14, -15);
    ctx.quadraticCurveTo(x + sway, -68, x - sway, top);
    ctx.quadraticCurveTo(x + 22 + sway, -55, x + 13, -15);
    ctx.fill();
  }
  for (let i = 0; i < 34; i++) {
    const p = (i * 0.618 + t * (0.9 + i % 4 * 0.15)) % 1;
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = i % 2 ? '#ffb12b' : '#fffaa9';
    ctx.fillRect(Math.round(Math.sin(i * 4 + p) * (55 + p * 32)), -24 - Math.round(p * 151), 2, 3 + i % 6);
  }
  ctx.globalAlpha = 1;
  // Broken gold arc at the 96 px burn radius.
  ctx.save();
  ctx.rotate(t * 0.6);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(turn / 12);
    ctx.strokeStyle = '#ffd96fbd';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 96, 0.06, turn / 12 - 0.06); ctx.stroke();
    ctx.fillStyle = '#ffed94';
    ctx.beginPath(); ctx.moveTo(88, 0); ctx.lineTo(96, -3);
    ctx.lineTo(102, 0); ctx.lineTo(96, 3); ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 36; i++) {
    const a = i * turn / 36 + t * 0.48;
    const r = 60 + 9 * Math.sin(t * 9 + i * 7) + (i % 3 ? 0 : 14);
    ctx.fillStyle = i % 3 ? '#ff9c14' : '#ffef87';
    ctx.beginPath();
    ctx.moveTo(42 * Math.cos(a - 0.18), 42 * Math.sin(a - 0.18));
    ctx.quadraticCurveTo(60 * Math.cos(a), 60 * Math.sin(a), r * Math.cos(a + 0.13), r * Math.sin(a + 0.13));
    ctx.lineTo(44 * Math.cos(a + 0.09), 44 * Math.sin(a + 0.09));
    ctx.fill();
  }
  const core = ctx.createRadialGradient(-12, -13, 4, 0, 0, 49);
  core.addColorStop(0, '#ffffd2');
  core.addColorStop(0.46, '#ffdf39');
  core.addColorStop(0.83, '#ff6506');
  core.addColorStop(1, '#c62509');
  ctx.fillStyle = core;
  ctx.strokeStyle = '#fff5a1';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 49, 0, turn); ctx.fill(); ctx.stroke();
  ctx.clip();
  for (let i = 0; i < 58; i++) {
    const a = i * 2.4 + t * (0.6 + i % 3 * 0.2);
    const r = Math.sqrt(i / 58) * 48;
    ctx.strokeStyle = i % 3 ? '#fff892aa' : '#ff6a1288';
    ctx.lineWidth = 1 + i % 4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3 + i % 9, a + t * 2, a + t * 2 + 2.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSolarWave(ctx, u) {
  const p = 1 - u.life / u.maxLife;
  const radius = 175 * (1 - (1 - p) ** 3);
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.globalAlpha = 1 - p;
  const fire = ctx.createLinearGradient(0, 0, 0, -180);
  fire.addColorStop(0, '#fffbb2');
  fire.addColorStop(0.45, '#ff740abb');
  fire.addColorStop(1, '#ff340000');
  ctx.fillStyle = fire;
  for (let i = -9; i <= 9; i++) {
    const x = radius * i / 9;
    const h = (60 + 100 * Math.abs(Math.cos(i * 4))) * Math.sin(Math.PI * p);
    ctx.beginPath();
    ctx.moveTo(x - 24, 0); ctx.quadraticCurveTo(x, -h * 0.25, x * 1.28, -h);
    ctx.lineTo(x + 20, 0); ctx.fill();
  }
  ctx.strokeStyle = '#fff9b3';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 0, radius, radius * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ==================== RENDER LỚP DƯỚI ĐỊCH ====================
export function drawUltimatesUnder(game, ctx) {
  const r = game.run;
  if (!r) return;
  if (r.jhinStage) drawStageBackdrop(game, ctx, r.jhinStage);

  for (const u of r.ultimates) {
    if (u.type === 'ult_sun') {
      drawSolarFlare(ctx, u);
    } else if (u.type === 'ult_solar_wave') {
      drawSolarWave(ctx, u);
    } else if (u.type === 'ult_forest') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const v of u.vines) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(v.sx, v.sy);
        ctx.quadraticCurveTo((v.sx + v.tx) / 2 + 18, (v.sy + v.ty) / 2, v.tx, v.ty);
        ctx.stroke();
        if (v.bloom > 0.2) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(v.tx, v.ty - 14, 6.5 * v.bloom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (u.type === 'ult_eclipse') {
      ctx.save();
      const pulse = 1 + Math.sin(game.time * 14) * 0.08;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(u.x, u.y, 12, u.x, u.y, 78 * pulse);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
      g.addColorStop(0.45, 'rgba(168, 85, 247, 0.48)');
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(u.x, u.y, 78 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#090412';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(u.x, u.y, 22 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
}

// ==================== RENDER LỚP TRÊN ĐỊCH & UI JHIN ====================
export function drawUltimatesOver(game, ctx) {
  const r = game.run;
  if (!r) return;

  for (const u of r.ultimates) {
    switch (u.type) {
      case 'ult_jhin_lotus':
        drawStageLotus(ctx, u);
        break;

      case 'ult_shrine': {
        for (const sl of u.slashes) drawShrineCut(ctx, sl);
        break;
      }

      case 'ult_volcano': {
        ctx.save();
        // Cột dung nham phun trào khi đang còn đá bắn lên
        if (u.erupted < 14) {
          ctx.globalCompositeOperation = 'lighter';
          const lg = ctx.createLinearGradient(u.x, u.y - 36, u.x, 40);
          lg.addColorStop(0, 'rgba(249, 115, 22, 0.72)');
          lg.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = lg;
          ctx.fillRect(u.x - 14, 40, 28, u.y - 76);
          ctx.globalCompositeOperation = 'source-over';
        }
        // Thân núi lửa trồi lên từ tường thành
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.moveTo(u.x - 48, u.y);
        ctx.lineTo(u.x - 16, u.y - 38);
        ctx.lineTo(u.x + 16, u.y - 38);
        ctx.lineTo(u.x + 48, u.y);
        ctx.closePath();
        ctx.fill();

        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#f97316';
        ctx.fillRect(u.x - 13, u.y - 42, 26, 8);
        for (const b of u.boulders) {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'ult_petals': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of u.petals) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.ang);
          ctx.fillStyle = pt.gold ? '#fde047' : '#f472b6';
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.2, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        break;
      }

      case 'ult_golem': {
        const gx = u.x, gy = u.y;
        const swing = u.punchAnim * 26 * u.punchDir;
        ctx.save();
        ctx.fillStyle = '#3f2305';
        ctx.fillRect(gx - 28, gy - 44, 56, 48);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(gx - 20, gy - 46, 18, 0, Math.PI * 2);
        ctx.arc(gx + 20, gy - 46, 18, 0, Math.PI * 2);
        ctx.arc(gx, gy - 54, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(gx - 12, gy - 32, 6, 5);
        ctx.fillRect(gx + 6, gy - 32, 6, 5);
        ctx.fillStyle = '#5c341d';
        ctx.beginPath(); ctx.arc(gx - 42, gy - 20 - Math.max(0, -swing), 14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + 42, gy - 20 - Math.max(0, swing), 14, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }

      case 'ult_babylon': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const g of u.gates) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(g.x, g.y, 15, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.beginPath(); ctx.arc(g.x, g.y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath();
          ctx.arc(g.x, g.y, 8, game.time * 4, game.time * 4 + 4.4);
          ctx.stroke();
        }
        for (const ar of u.arrows) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 4.2;
          ctx.beginPath(); ctx.moveTo(ar.x1, ar.y1); ctx.lineTo(ar.x2, ar.y2); ctx.stroke();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ar.x1, ar.y1); ctx.lineTo(ar.x2, ar.y2); ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'ult_geo_meteor': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#eab308';
        ctx.beginPath(); ctx.arc(u.x, u.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.strokeRect(u.x - 24, u.y - 24, 48, 48);
        ctx.restore();
        break;
      }
    }
  }

  if (r.jhinStage) drawStageSight(game, ctx, r.jhinStage);
}

function drawStageBackdrop(game, ctx, stage) {
  const w = game.w, h = game.groundY, t = 9 - stage.timer;
  ctx.save();
  ctx.globalAlpha = stage.curtain;
  ctx.fillStyle = '#10072191';
  ctx.fillRect(0, 0, w, h);
  for (const side of [1, -1]) {
    ctx.save();
    if (side < 0) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    const focus = w * (0.63 + 0.15 * Math.sin(t * 1.4));
    const light = ctx.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, '#fff2b590');
    light.addColorStop(1, '#ff91dd05');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(23, 0); ctx.lineTo(37, 0);
    ctx.lineTo(focus + 98, h); ctx.lineTo(focus - 98, h);
    ctx.fill();
    for (let i = 0; i < 24; i++) {
      const p = (i * 0.618 + t * 0.09) % 1;
      ctx.fillStyle = i % 2 ? '#ffd9899c' : '#ff81d499';
      ctx.fillRect(30 + p * (focus - 30 + Math.sin(i * 7 + t) * 82), p * h, 2, 2);
    }
    ctx.scale(stage.curtain || 0.001, 1);
    const velvet = ctx.createLinearGradient(0, 0, 40, 0);
    for (const [i, c] of ['#300d30','#b92665','#460d37','#8d194c','#31092f','#cb3263','#4b082d'].entries()) {
      velvet.addColorStop(i / 6, c);
    }
    ctx.fillStyle = velvet;
    ctx.strokeStyle = '#ffcb76';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(45, 0);
    ctx.quadraticCurveTo(41, h * 0.46, 11, h * 0.64);
    ctx.quadraticCurveTo(15, h * 0.88, 34, h);
    ctx.lineTo(0, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffcf72';
    ctx.fillRect(0, h * 0.64 - 4, 17, 6);
    ctx.fillRect(14, h * 0.64, 2, 23);
    ctx.fillRect(12, h * 0.64 + 20, 6, 9);
    ctx.restore();
  }
  ctx.restore();
}

function drawStageSight(game, ctx, stage) {
  const last = stage.shotsLeft === 1;
  const color = last ? '#ff597d' : '#ef9aff';
  const boss = game.run.boss;
  ctx.save();
  // Keep the boss health bar and skill warnings readable on entry.
  ctx.translate(game.w / 2, boss && boss.y < 168 ? game.groundY - 104 : 72);
  ctx.fillStyle = '#1d0b25ef';
  ctx.strokeStyle = '#edbe72';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-111, -18, 222, 40, 9); ctx.fill(); ctx.stroke();
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff1ca';
  ctx.fillText(last ? 'HOA LỬA TÍM' : 'VUỐT NGẮM BẮN', -45, 3);
  ctx.fillStyle = stage.timer < 2 ? '#ff6076' : '#ffda8b';
  ctx.fillRect(-98, 13, 196 * stage.timer / 9, 3);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(26 + i * 21, -2);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = i === 3 ? '#ff727e' : '#f4b4ff';
    ctx.strokeRect(-5, -5, 10, 10);
    if (i >= 4 - stage.shotsLeft) {
      ctx.fillStyle = i === 3 ? '#ff305d' : '#cc5ef8';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3, 3, 3);
    }
    ctx.restore();
  }
  ctx.restore();
  if (!stage.aimStart || !stage.aimEnd) return;
  const { ray, pierced, fallback } = stageAim(game, stage.aimStart, stage.aimEnd);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, game.w, game.groundY);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(ray.a.x, ray.a.y); ctx.lineTo(ray.b.x, ray.b.y);
  ctx.lineWidth = 8; ctx.strokeStyle = color + '55'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffeed6';
  ctx.setLineDash([12, 6]); ctx.lineDashOffset = stage.timer * 40; ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = color;
  for (const { bp } of pierced) {
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 19, k * Math.PI / 2 - 0.43, k * Math.PI / 2 + 0.43);
      ctx.stroke();
    }
  }
  const bossHit = boss && distToSegment(boss, ray.a, ray.b) <= 58;
  const court = game.run.commander ?? game.run.trinity;
  const knight = court?.active ? court : game.run.verdict?.active && distToSegment(game.run.verdict,ray.a,ray.b)<=42 ? game.run.verdict : game.run.purifier;
  const knightHit = knight?.active && distToSegment(knight, ray.a, ray.b) <= 42;
  const center = bossHit ? boss : knightHit ? knight : pierced[0]?.bp;
  if (center) {
    ctx.beginPath();
    ctx.arc(center.x, center.y, bossHit || knightHit ? 46 : 22, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffe48a'; ctx.stroke();
  }
  if (last) {
    const hit = center || fallback;
    ctx.beginPath(); ctx.arc(hit.x, hit.y, 185, 0, Math.PI * 2);
    ctx.fillStyle = '#f0205018'; ctx.fill();
    ctx.strokeStyle = '#ff6689ad'; ctx.stroke();
  }
  ctx.restore();
}

function drawStageLotus(ctx, u) {
  const t = 1 - u.life / u.maxLife;
  const size = 1 - (1 - t) ** 4;
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.globalAlpha = Math.min(1, (1 - t) * 2);
  for (let layer = 0; layer < 3; layer++) {
    ctx.save();
    ctx.rotate(layer * 0.39 + t * (layer === 1 ? -0.85 : 0.65));
    const radius = (185 - layer * 51) * size + 1;
    const petal = ctx.createLinearGradient(0, 0, radius, 0);
    petal.addColorStop(0, '#fff5a9');
    petal.addColorStop(0.42, layer === 1 ? '#ff376cde' : '#d84affde');
    petal.addColorStop(1, '#55057455');
    ctx.fillStyle = petal;
    ctx.strokeStyle = layer === 1 ? '#ffbf94' : '#ffbcff';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(radius * 0.5, -radius * 0.4, radius * 0.7, -radius * 0.16, radius, 0);
      ctx.bezierCurveTo(radius * 0.7, radius * 0.16, radius * 0.5, radius * 0.4, 0, 0);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#fff7ce';
  ctx.beginPath(); ctx.arc(0, 0, 16 * size, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}


