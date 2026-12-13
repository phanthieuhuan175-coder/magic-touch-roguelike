import { RAGE_KANJI, getUltimateCombo } from './config.js';
import { damageBoss } from './enemies.js';

const KANJI_MAP = Object.fromEntries(RAGE_KANJI.map((k) => [k.id, k]));

// Helper: tìm điểm gần nhất từ điểm P đến đoạn thẳng AB
function distToSegment(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-4) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

// Helper: mở rộng tia ngắm bắn của Jhin ra toàn màn hình
function extendRay(p1, p2, w, h) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const span = Math.max(w, h) * 1.35;
  return {
    a: { x: p1.x - ux * span * 0.25, y: p1.y - uy * span * 0.25 },
    b: { x: p1.x + ux * span, y: p1.y + uy * span }
  };
}

export function triggerUltimate(game, id1, id2) {
  const r = game.run;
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
  game.vfx.addHitStop(0.11);
  game.vfx.addShake(15);
  game.vfx.addFlash(combo.color, 0.45);
  game.vfx.ring(game.w / 2, game.h * 0.42, 230, combo.color, 0.48);
  game.vfx.burst(game.w / 2, game.h * 0.42, combo.color, 28, 210);

  r.ultBanner = {
    title: combo.name.toUpperCase(),
    pairText: `${k1.char} (${k1.name}) + ${k2.char} (${k2.name})`,
    desc: combo.desc,
    color: combo.color,
    timer: 2.3,
    maxTimer: 2.3
  };

  switch (combo.id) {
    // 1. 火 + 木: Sân Khấu Tử Thần (Jhin - 4 phát bắn xuyên 4 bóng)
    case 'jhin_stage':
      r.jhinStage = {
        shotsLeft: 4,
        timer: 9.0,
        curtain: 0,
        aimStart: null,
        aimEnd: null,
        lotusBlossoms: []
      };
      break;

    // 2. 火 + 日: Thái Dương Hủy Diệt (Mặt trời rơi thiêu rụi + nổ sóng đẩy lùi)
    case 'solar_flare':
      r.hazards.push({
        type: 'ult_sun',
        x: game.w / 2,
        y: 36,
        vy: 96,
        burnTick: 0,
        life: 6.5
      });
      break;

    // 3. 火 + 王: Phục Ma Hỏa Ngục (Lãnh Địa 4s, mưa trảm lửa & ngắt niệm Boss)
    case 'malevolent_shrine':
      r.hazards.push({
        type: 'ult_shrine',
        slashTimer: 0.05,
        bossTicks: 0,
        slashes: [],
        life: 4.0
      });
      if (r.boss) {
        r.boss.skillCd = Math.max(r.boss.skillCd, 5.5);
        r.boss.telegraph = false;
        game.vfx.floatText(r.boss.x, r.boss.y - 52, '⚔ NGẮT NIỆM CHÚ!', '#ef4444', 14);
      }
      break;

    // 4. 火 + 山: Hỏa Sơn Phun Trào (Núi lửa phun đá nóng bay lên rồi rơi xuống)
    case 'volcano_eruption':
      r.hazards.push({
        type: 'ult_volcano',
        x: game.w / 2,
        y: game.groundY,
        erupted: 0,
        spawnCd: 0.06,
        boulders: [],
        life: 4.4
      });
      if (r.boss) damageBoss(game, 1);
      break;

    // 5. 木 + 日: Thụ Giới Giáng Đản (Dây leo trói quái + nở hoa chuyển hóa Vàng/Máu)
    case 'deep_forest': {
      const vines = [];
      for (const en of r.enemies) {
        en.rooted = Math.max(en.rooted || 0, 4.5);
        vines.push({
          sx: game.w / 2 + (en.x - game.w / 2) * 0.45,
          sy: game.groundY,
          tx: en.x,
          ty: en.y,
          bloom: 0
        });
      }
      r.hazards.push({
        type: 'ult_forest',
        vines,
        popTimer: 0.45,
        poppedCount: 0,
        rewarded: false,
        life: 4.5
      });
      if (r.boss) damageBoss(game, 1);
      break;
    }

    // 6. 木 + 王: Thiên Bản Anh (Bão cánh hoa hồng-vàng tự truy đuổi gọt bóng)
    case 'senbonzakura': {
      const petals = Array.from({ length: 85 }, () => ({
        x: Math.random() * game.w,
        y: 60 + Math.random() * (game.groundY - 120),
        vx: (Math.random() - 0.5) * 160,
        vy: (Math.random() - 0.5) * 160,
        ang: Math.random() * Math.PI * 2,
        gold: Math.random() < 0.35
      }));
      r.hazards.push({
        type: 'ult_petals',
        petals,
        sliceTimer: 0.1,
        bossSlices: 0,
        life: 4.2
      });
      break;
    }

    // 7. 木 + 山: Cổ Thụ Hộ Thành (Golem 6s chắn tường, đấm bay quái & chặn bẫy L)
    case 'ancient_golem':
      r.hazards.push({
        type: 'ult_golem',
        x: game.w / 2,
        y: game.groundY - 26,
        punchTimer: 0.25,
        punchAnim: 0,
        punchDir: 1,
        life: 6.0
      });
      break;

    // 8. 日 + 王: Vương Khố Quang Tiễn (7 cổng vàng bắn quạt 7 mũi tên + thổi bay Mây Mù)
    case 'gate_of_babylon': {
      // Thổi bay sạch Mây Mù / Hỏa Mù
      r.hazards = r.hazards.filter((hz) => hz.type !== 'fog');
      const gates = [];
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const gx = 46 + t * (game.w - 92);
        const gy = 108 + Math.sin(t * Math.PI) * -36;
        const ang = Math.PI * 0.5 + (t - 0.5) * 0.55;
        gates.push({ x: gx, y: gy, ang });
      }
      r.hazards.push({
        type: 'ult_babylon',
        gates,
        volley: 0,
        fireTimer: 0.45,
        arrows: [],
        life: 2.8
      });
      break;
    }

    // 9. 日 + 山: Nhật Thực Trọng Lực (Hút gom quái thành khối cầu rồi nén nổ)
    case 'eclipse_gravity':
      r.hazards.push({
        type: 'ult_eclipse',
        x: game.w / 2,
        y: game.groundY * 0.42,
        pullTick: 0,
        detonated: false,
        life: 3.3
      });
      break;

    // 10. 王 + 山: Thiên Tinh Hóa Thạch (Giáng thiên thạch hóa đá 5s, vẽ 1 nét vỡ vụn)
    case 'planet_befall':
      r.hazards.push({
        type: 'ult_geo_meteor',
        x: game.w + 30,
        y: -40,
        tx: game.w / 2,
        ty: game.groundY * 0.44,
        impacted: false,
        life: 1.5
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

export function handleJhinPointerUp(game, pos) {
  const r = game.run;
  const js = r?.jhinStage;
  if (!js || !js.aimStart) return false;

  const start = js.aimStart;
  const end = pos || js.aimEnd || start;
  js.aimStart = null;
  js.aimEnd = null;

  if (js.shotsLeft <= 0) return true;

  // Nếu người chơi chạm nhanh thay vì vuốt -> tự ngắm vào kẻ địch thấp nhất
  let p1 = start;
  let p2 = end;
  if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 16) {
    let lowest = null;
    for (const en of r.enemies) {
      if (en.balloons.length > 0 && (!lowest || en.y > lowest.y)) lowest = en;
    }
    p1 = { x: game.w / 2, y: game.groundY - 46 };
    p2 = lowest ? { x: lowest.x, y: lowest.y - 24 } : { x: game.w / 2, y: game.h * 0.35 };
  }

  const ray = extendRay(p1, p2, game.w, game.h);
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

  // Tìm tối đa 4 bóng nằm gần đường ngắm bắn nhất (xuyên 4 bóng/phát)
  const candidates = [];
  for (const en of r.enemies) {
    for (let i = 0; i < en.balloons.length; i++) {
      const b = en.balloons[i];
      const bp = { x: en.x + b.ox, y: en.y + b.oy };
      const d = distToSegment(bp, ray.a, ray.b);
      if (d <= 34) candidates.push({ en, idx: i, d, bp });
    }
  }
  candidates.sort((x, y) => x.d - y.d);
  const pierced = candidates.slice(0, 4);

  let impactPos = pierced[0]?.bp || p2;
  // Nhóm theo enemy & giảm index từ lớn xuống nhỏ để splice an toàn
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
          game.damageBalloon(en, idx, 2, 'spell');
        }
      }
    }
  }

  if (r.boss && distToSegment({ x: r.boss.x, y: r.boss.y }, ray.a, ray.b) <= 56) {
    impactPos = { x: r.boss.x, y: r.boss.y };
    damageBoss(game, isFourth ? 2 : 1);
  }

  if (isFourth) {
    // Phát thứ 4: Hit-stop + Bông Hoa Lửa Tím nổ lan toàn vùng!
    game.sfx.explode();
    game.vfx.addHitStop(0.13);
    game.vfx.addShake(16);
    game.vfx.addFlash('#d946ef', 0.45);
    game.vfx.ring(impactPos.x, impactPos.y, 210, '#e879f9', 0.48);
    game.vfx.ring(impactPos.x, impactPos.y, 130, '#fde047', 0.36);
    game.vfx.burst(impactPos.x, impactPos.y, '#e879f9', 36, 220);
    game.vfx.floatText(impactPos.x, impactPos.y - 18, '🌹 BỐN! HOA LỬA TÍM!', '#f0abfc', 17);

    js.lotusBlossoms.push({ x: impactPos.x, y: impactPos.y, r: 10, life: 0.85 });

    // Nổ lan toàn vùng: phá sạch bóng trong bán kính 175px và gọt 1 bóng mọi quái còn lại
    for (const en of [...r.enemies]) {
      const d = Math.hypot(en.x - impactPos.x, en.y - impactPos.y);
      if (d <= 175) {
        en.balloons = [];
        game.dropEnemy(en, true);
      } else if (en.balloons.length > 0) {
        const bi = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bi !== -1) game.damageBalloon(en, bi, 2, 'spell');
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
  if (!r) return;

  // Cập nhật Sân Khấu Tử Thần (Jhin)
  if (r.jhinStage) {
    const js = r.jhinStage;
    js.timer -= dt;
    js.curtain = Math.min(1, js.curtain + dt * 4.5);
    for (let i = js.lotusBlossoms.length - 1; i >= 0; i--) {
      js.lotusBlossoms[i].life -= dt;
      js.lotusBlossoms[i].r += 220 * dt;
      if (js.lotusBlossoms[i].life <= 0) js.lotusBlossoms.splice(i, 1);
    }
    if (js.timer <= 0 || js.shotsLeft <= 0) {
      r.jhinStage = null;
    }
  }

  for (let i = r.hazards.length - 1; i >= 0; i--) {
    const hz = r.hazards[i];
    if (!hz.type.startsWith('ult_')) continue;
    hz.life -= dt;

    switch (hz.type) {
      // 2. Thái Dương Hủy Diệt
      case 'ult_sun': {
        hz.y += hz.vy * dt;
        hz.burnTick -= dt;
        if (hz.burnTick <= 0) {
          hz.burnTick = 0.2;
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - hz.x, en.y - hz.y) <= 92) {
              if (en.balloons.length > 0) {
                const bi = en.balloons.findIndex((b) => b.type !== 'trap');
                if (bi !== -1) game.damageBalloon(en, bi, 2, 'spell');
                else { en.balloons = []; game.dropEnemy(en, true); }
              }
            }
          }
          if (r.boss && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) <= 95 && !hz.bossBurned) {
            hz.bossBurned = true;
            damageBoss(game, 1);
          }
        }
        // Chạm đất phát nổ sóng xung kích đẩy lùi toàn bộ quái
        if (hz.y >= game.groundY - 24) {
          game.sfx.explode();
          game.vfx.addHitStop(0.09);
          game.vfx.addShake(16);
          game.vfx.addFlash('#fb923c', 0.45);
          game.vfx.ring(hz.x, game.groundY - 12, 260, '#fde047', 0.5);
          game.vfx.ring(hz.x, game.groundY - 12, 180, '#f97316', 0.38);
          game.vfx.burst(hz.x, game.groundY - 16, '#fb923c', 36, 230);
          game.explodeRadius(hz.x, game.groundY - 24, 165, 'spell');
          game.pushAllEnemiesUp(220, '#fde047');
          if (r.boss) damageBoss(game, 1);
          hz.life = 0;
        }
        break;
      }

      // 3. Phục Ma Hỏa Ngục (Sukuna)
      case 'ult_shrine': {
        hz.slashTimer -= dt;
        for (let k = hz.slashes.length - 1; k >= 0; k--) {
          hz.slashes[k].life -= dt;
          if (hz.slashes[k].life <= 0) hz.slashes.splice(k, 1);
        }
        if (hz.slashTimer <= 0) {
          hz.slashTimer = 0.14;
          for (let s = 0; s < 2; s++) {
            const cx = 56 + Math.random() * (game.w - 112);
            const cy = 70 + Math.random() * (game.groundY - 110);
            const ang = Math.random() * Math.PI;
            const len = 65 + Math.random() * 55;
            hz.slashes.push({
              x1: cx - Math.cos(ang) * len,
              y1: cy - Math.sin(ang) * len,
              x2: cx + Math.cos(ang) * len,
              y2: cy + Math.sin(ang) * len,
              life: 0.26
            });
          }
          // Chém nát bóng thường & phá giáp tức thì Bóng Băng (2 dmg)
          const pool = r.enemies.filter((e) => e.balloons.length > 0);
          if (pool.length > 0) {
            const target = pool[Math.floor(Math.random() * pool.length)];
            const bIdx = target.balloons.findIndex((b) => b.type !== 'trap');
            if (bIdx !== -1) {
              game.damageBalloon(target, bIdx, 2, 'spell');
            } else {
              target.balloons = [];
              game.dropEnemy(target, true);
            }
          }
          if (r.boss && hz.bossTicks < 2 && Math.random() < 0.18) {
            hz.bossTicks++;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 4. Hỏa Sơn Phun Trào (Ornn)
      case 'ult_volcano': {
        if (hz.erupted < 14) {
          hz.spawnCd -= dt;
          if (hz.spawnCd <= 0) {
            hz.spawnCd = 0.08;
            hz.erupted++;
            hz.boulders.push({
              x: hz.x + (Math.random() - 0.5) * 32,
              y: hz.y - 28,
              vx: (Math.random() - 0.5) * 140,
              vy: -430 - Math.random() * 120,
              phase: 'up',
              hitSet: new Set()
            });
          }
        }
        for (let k = hz.boulders.length - 1; k >= 0; k--) {
          const b = hz.boulders[k];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (Math.random() < 0.6) game.vfx.burst(b.x, b.y, '#f97316', 1, 45);

          if (b.phase === 'up') {
            // Đập tan quái trên đường bay ngược lên trời
            for (const en of [...r.enemies]) {
              if (!b.hitSet.has(en) && Math.hypot(en.x - b.x, en.y - b.y) < 42 && en.balloons.length) {
                b.hitSet.add(en);
                const bi = en.balloons.findIndex((bl) => bl.type !== 'trap');
                if (bi !== -1) game.damageBalloon(en, bi, 2, 'spell');
              }
            }
            if (b.y <= 34) {
              b.phase = 'down';
              b.x = 68 + Math.random() * (game.w - 136);
              b.y = -20;
              b.vx = (Math.random() - 0.5) * 40;
              b.vy = 360 + Math.random() * 110;
            }
          } else {
            // Rơi xuống đập tan quái từ trên cao
            let exploded = false;
            for (const en of [...r.enemies]) {
              if (Math.hypot(en.x - b.x, en.y - b.y) < 44 && en.balloons.length) {
                exploded = true;
                break;
              }
            }
            if (exploded || b.y >= game.groundY - 12) {
              game.vfx.ring(b.x, b.y, 68, '#fb923c', 0.24);
              game.vfx.burst(b.x, b.y, '#f97316', 8, 110);
              game.explodeRadius(b.x, b.y, 68, 'spell');
              hz.boulders.splice(k, 1);
            }
          }
        }
        break;
      }

      // 5. Thụ Giới Giáng Đản (Naruto / Zyra)
      case 'ult_forest': {
        hz.popTimer -= dt;
        for (const v of hz.vines) v.bloom = Math.min(1, v.bloom + dt * 1.4);
        if (hz.popTimer <= 0 && hz.life > 1.0) {
          hz.popTimer = 0.42;
          for (const en of [...r.enemies]) {
            if (en.rooted > 0 && en.balloons.length > 0) {
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) {
                const bx = en.x + en.balloons[bi].ox;
                const by = en.y + en.balloons[bi].oy;
                if (game.damageBalloon(en, bi, 1, 'spell')) {
                  hz.poppedCount++;
                  game.vfx.burst(bx, by, '#fde047', 6, 85);
                }
              }
            }
          }
        }
        // Khi kết thúc: chuyển hóa số bóng phá được thành Vàng + hồi Máu/Khiên
        if (hz.life <= 0 && !hz.rewarded) {
          hz.rewarded = true;
          const bonusGold = Math.max(15, hz.poppedCount * 4);
          game.addGold(bonusGold, game.w / 2, game.groundY - 46);
          if (hz.poppedCount >= 6 && r.hp < r.maxHp) {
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
        hz.sliceTimer -= dt;
        const targets = r.enemies.filter((e) => e.balloons.length > 0);
        for (let p = 0; p < hz.petals.length; p++) {
          const pt = hz.petals[p];
          pt.ang += 6 * dt;
          if (targets.length > 0) {
            const t = targets[p % targets.length];
            const dx = t.x - pt.x;
            const dy = (t.y - 26) - pt.y;
            const d = Math.hypot(dx, dy) || 1;
            pt.vx += (dx / d) * 620 * dt;
            pt.vy += (dy / d) * 620 * dt;
            pt.vx *= 0.94;
            pt.vy *= 0.94;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }
        if (hz.sliceTimer <= 0) {
          hz.sliceTimer = 0.13;
          if (targets.length > 0) {
            // Ưu tiên gọt Bóng Tắc Kè trước!
            let chosen = targets.find((e) => e.balloons.some((b) => b.type === 'chameleon')) || targets[0];
            let bIdx = chosen.balloons.findIndex((b) => b.type === 'chameleon');
            if (bIdx === -1) bIdx = chosen.balloons.findIndex((b) => b.type !== 'trap');
            if (bIdx !== -1) {
              game.damageBalloon(chosen, bIdx, 2, 'spell');
            } else {
              chosen.balloons = [];
              game.dropEnemy(chosen, true);
            }
          }
          if (r.boss && hz.bossSlices < 2 && Math.random() < 0.2) {
            hz.bossSlices++;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 7. Cổ Thụ Hộ Thành (Maokai)
      case 'ult_golem': {
        if (hz.punchAnim > 0) hz.punchAnim = Math.max(0, hz.punchAnim - dt * 2.5);
        // Chặn sạch Bóng Bẫy L trên toàn màn hình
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
        hz.punchTimer -= dt;
        const lowEnemy = r.enemies.find((e) => e.y > game.groundY * 0.56 && e.kind !== 'chest' && e.kind !== 'potion');
        if (hz.punchTimer <= 0 || lowEnemy) {
          hz.punchTimer = 0.95;
          hz.punchAnim = 1.0;
          hz.punchDir *= -1;
          const targets = r.enemies
            .filter((e) => e.kind !== 'chest' && e.kind !== 'potion')
            .sort((a, b) => b.y - a.y)
            .slice(0, 3);
          if (targets.length > 0) {
            game.sfx.explode();
            game.vfx.addShake(7);
            for (const en of targets) {
              game.vfx.burst(en.x, en.y, '#22c55e', 12, 130);
              en.y = Math.max(42, en.y - 185);
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) game.damageBalloon(en, bi, 1, 'spell');
            }
          }
          if (r.boss && !hz.bossPunched) {
            hz.bossPunched = true;
            damageBoss(game, 1);
          }
        }
        break;
      }

      // 8. Vương Khố Quang Tiễn (Gilgamesh)
      case 'ult_babylon': {
        hz.fireTimer -= dt;
        if (hz.fireTimer <= 0 && hz.volley < 2) {
          hz.fireTimer = 0.55;
          hz.volley++;
          game.sfx.sniper(hz.volley === 2);
          game.vfx.addShake(8);
          for (const g of hz.gates) {
            const ex = g.x + Math.cos(g.ang) * (game.groundY + 40);
            const ey = g.y + Math.sin(g.ang) * (game.groundY + 40);
            hz.arrows.push({ x1: g.x, y1: g.y, x2: ex, y2: ey, life: 0.35 });
            for (const en of [...r.enemies]) {
              if (distToSegment({ x: en.x, y: en.y }, { x: g.x, y: g.y }, { x: ex, y: ey }) < 34) {
                en.frozen = Math.max(en.frozen, 4.0);
                const bi = en.balloons.findIndex((b) => b.type !== 'trap');
                if (bi !== -1) game.damageBalloon(en, bi, 2, 'spell');
              }
            }
          }
          if (r.boss) damageBoss(game, 1);
        }
        for (let k = hz.arrows.length - 1; k >= 0; k--) {
          hz.arrows[k].life -= dt;
          if (hz.arrows[k].life <= 0) hz.arrows.splice(k, 1);
        }
        break;
      }

      // 9. Nhật Thực Trọng Lực (Pain / Orianna)
      case 'ult_eclipse': {
        hz.pullTick -= dt;
        for (const en of r.enemies) {
          en.x += (hz.x - en.x) * 3.4 * dt;
          en.y += (hz.y - en.y) * 3.4 * dt;
        }
        if (hz.pullTick <= 0 && hz.life > 0.5) {
          hz.pullTick = 0.35;
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - hz.x, en.y - hz.y) < 62 && en.balloons.length > 1) {
              const bi = en.balloons.findIndex((b) => b.type !== 'trap');
              if (bi !== -1) game.damageBalloon(en, bi, 1, 'spell');
            }
          }
        }
        if (hz.life <= 0 && !hz.detonated) {
          hz.detonated = true;
          game.sfx.explode();
          game.vfx.addHitStop(0.11);
          game.vfx.addShake(18);
          game.vfx.addFlash('#a855f7', 0.5);
          game.vfx.ring(hz.x, hz.y, 220, '#fde047', 0.48);
          game.vfx.ring(hz.x, hz.y, 150, '#a855f7', 0.36);
          game.vfx.burst(hz.x, hz.y, '#fde047', 38, 240);
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - hz.x, en.y - hz.y) <= 135) {
              en.balloons = [];
              game.dropEnemy(en, true);
            }
          }
          if (r.boss) damageBoss(game, 2);
        }
        break;
      }

      // 10. Thiên Tinh Hóa Thạch (Zhongli)
      case 'ult_geo_meteor': {
        const dx = hz.tx - hz.x;
        const dy = hz.ty - hz.y;
        const d = Math.hypot(dx, dy);
        if (!hz.impacted && d > 18) {
          hz.x += (dx / d) * 640 * dt;
          hz.y += (dy / d) * 640 * dt;
          game.vfx.burst(hz.x, hz.y, '#eab308', 2, 70);
        } else if (!hz.impacted) {
          hz.impacted = true;
          hz.life = 0.45;
          game.sfx.explode();
          game.vfx.addHitStop(0.13);
          game.vfx.addShake(18);
          game.vfx.addFlash('#eab308', 0.5);
          game.vfx.ring(hz.tx, hz.ty, 250, '#fde047', 0.52);
          game.vfx.burst(hz.tx, hz.ty, '#eab308', 36, 230);
          game.vfx.floatText(hz.tx, hz.ty - 24, '🗿 THIÊN ĐỘNG VẠN TƯỢNG!', '#fde047', 16);

          for (const en of r.enemies) {
            en.petrified = Math.max(en.petrified || 0, 5.0);
          }
          if (r.boss) {
            r.boss.petrified = 4.0;
            damageBoss(game, 2);
          }
        }
        break;
      }
    }

    if (hz.life <= 0) r.hazards.splice(i, 1);
  }
}

// ==================== RENDER LỚP DƯỚI ĐỊCH ====================
export function drawUltimatesUnder(game, ctx) {
  const r = game.run;
  if (!r) return;

  for (const hz of r.hazards) {
    if (hz.type === 'ult_shrine') {
      // Lãnh Địa Phục Ma đỏ rực
      ctx.save();
      ctx.fillStyle = 'rgba(127, 29, 29, 0.28)';
      ctx.fillRect(0, 0, game.w, game.groundY);
      // Cổng Torii mờ phía sau
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.lineWidth = 6;
      const cx = game.w / 2, topY = game.groundY - 190;
      ctx.beginPath();
      ctx.moveTo(cx - 88, topY); ctx.lineTo(cx + 88, topY);
      ctx.moveTo(cx - 72, topY + 22); ctx.lineTo(cx + 72, topY + 22);
      ctx.moveTo(cx - 52, topY); ctx.lineTo(cx - 56, game.groundY);
      ctx.moveTo(cx + 52, topY); ctx.lineTo(cx + 56, game.groundY);
      ctx.stroke();
      ctx.restore();
    } else if (hz.type === 'ult_forest') {
      // Dây leo ánh sáng từ chân tháp quấn tới từng quái
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const v of hz.vines) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(v.sx, v.sy);
        ctx.quadraticCurveTo((v.sx + v.tx) / 2 + 18, (v.sy + v.ty) / 2, v.tx, v.ty);
        ctx.stroke();
        if (v.bloom > 0.2) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(v.tx, v.ty - 14, 6 * v.bloom, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (hz.type === 'ult_eclipse') {
      // Lõi Nhật Thực đen-vàng
      ctx.save();
      const pulse = 1 + Math.sin(game.time * 14) * 0.08;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(hz.x, hz.y, 12, hz.x, hz.y, 76 * pulse);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
      g.addColorStop(0.45, 'rgba(168, 85, 247, 0.45)');
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(hz.x, hz.y, 76 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#090412';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(hz.x, hz.y, 22 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
}

// ==================== RENDER LỚP TRÊN ĐỊCH & UI JHIN ====================
export function drawUltimatesOver(game, ctx) {
  const r = game.run;
  if (!r) return;

  for (const hz of r.hazards) {
    switch (hz.type) {
      case 'ult_sun': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(hz.x, hz.y, 6, hz.x, hz.y, 92);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, '#fde047');
        g.addColorStop(0.6, 'rgba(249, 115, 22, 0.55)');
        g.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, 92, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }

      case 'ult_shrine': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sl of hz.slashes) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(sl.x1, sl.y1); ctx.lineTo(sl.x2, sl.y2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(sl.x1, sl.y1); ctx.lineTo(sl.x2, sl.y2); ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'ult_volcano': {
        // Ngọn núi lửa trồi lên từ tường thành
        ctx.save();
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.moveTo(hz.x - 46, hz.y);
        ctx.lineTo(hz.x - 16, hz.y - 36);
        ctx.lineTo(hz.x + 16, hz.y - 36);
        ctx.lineTo(hz.x + 46, hz.y);
        ctx.closePath();
        ctx.fill();

        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#f97316';
        ctx.fillRect(hz.x - 12, hz.y - 40, 24, 8);
        for (const b of hz.boulders) {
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
        for (const pt of hz.petals) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.ang);
          ctx.fillStyle = pt.gold ? '#fde047' : '#f472b6';
          ctx.beginPath();
          ctx.ellipse(0, 0, 5, 2.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
        break;
      }

      case 'ult_golem': {
        // Golem Cổ Thụ khổng lồ chắn trước tường thành
        const gx = hz.x, gy = hz.y;
        const swing = hz.punchAnim * 24 * hz.punchDir;
        ctx.save();
        // Thân gỗ & tán lá rêu
        ctx.fillStyle = '#3f2305';
        ctx.fillRect(gx - 28, gy - 44, 56, 48);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(gx - 20, gy - 46, 18, 0, Math.PI * 2);
        ctx.arc(gx + 20, gy - 46, 18, 0, Math.PI * 2);
        ctx.arc(gx, gy - 54, 22, 0, Math.PI * 2);
        ctx.fill();
        // Mắt cổ ngữ phát sáng
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(gx - 12, gy - 32, 6, 5);
        ctx.fillRect(gx + 6, gy - 32, 6, 5);
        // Hai nắm đấm cành cây khổng lồ
        ctx.fillStyle = '#5c341d';
        ctx.beginPath(); ctx.arc(gx - 42, gy - 20 - Math.max(0, -swing), 14, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(gx + 42, gy - 20 - Math.max(0, swing), 14, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }

      case 'ult_babylon': {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const g of hz.gates) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(g.x, g.y, 14, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.beginPath(); ctx.arc(g.x, g.y, 11, 0, Math.PI * 2); ctx.fill();
        }
        for (const ar of hz.arrows) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 4;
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
        ctx.beginPath(); ctx.arc(hz.x, hz.y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.strokeRect(hz.x - 24, hz.y - 24, 48, 48);
        ctx.restore();
        break;
      }
    }
  }

  // Rèm sân khấu & đường ngắm bắn của Sân Khấu Tử Thần (Jhin)
  if (r.jhinStage) {
    const js = r.jhinStage;
    const cw = 34 * js.curtain;
    ctx.save();
    ctx.fillStyle = 'rgba(88, 28, 135, 0.85)';
    ctx.fillRect(0, 0, cw, game.groundY);
    ctx.fillRect(game.w - cw, 0, cw, game.groundY);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.strokeRect(cw - 2, 0, 2, game.groundY);
    ctx.strokeRect(game.w - cw, 0, 2, game.groundY);

    // Hiển thị 4 viên đạn trên bầu trời
    const bullets = Array.from({ length: 4 }, (_, idx) => (idx < js.shotsLeft ? (idx === 3 ? '④' : '◆') : '◇')).join(' ');
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = js.shotsLeft === 1 ? '#f43f5e' : '#f0abfc';
    ctx.fillText(`🎭 SÂN KHẤU TỬ THẦN: ${bullets} (Vuốt ngắm bắn)`, game.w / 2, 74);

    if (js.aimStart && js.aimEnd) {
      const ray = extendRay(js.aimStart, js.aimEnd, game.w, game.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = js.shotsLeft === 1 ? '#f43f5e' : '#e879f9';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ray.a.x, ray.a.y);
      ctx.lineTo(ray.b.x, ray.b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
