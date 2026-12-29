const LIGHTNING_COLORS = ['#ffe066', '#52bcff', '#ff5363', '#46f39c'];
const STRIKE_LIFE = 0.32;
const BARRIER_RIPPLE = 0.42;

// Keep each strike anchored to its target while the corona and sparks fade.
function makeBolt(x1, x2, y2) {
  const spine = new Path2D(), forks = new Path2D();
  const steps = Math.max(4, Math.ceil(y2 / 20));
  const seed = x1 * 1.37 + y2;
  spine.moveTo(x1, 0);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const side = i % 2 ? 1 : -1;
    const x = x1 + (x2 - x1) * t + Math.sin(seed + i * 2.3) * 9 + Math.cos(seed * i) * 6;
    const y = y2 * t + Math.cos(seed + i * 4) * 6;
    spine.lineTo(x, y);
    if (i % 5 === 2 && y2 - y > 45) {
      forks.moveTo(x, y);
      forks.lineTo(x + side * 18, y + 13);
      forks.lineTo(x + side * 14, y + 19);
      forks.lineTo(x + side * 32, y + 37);
    }
  }
  spine.lineTo(x2, y2);
  return { spine, forks };
}

// In a dense cast, extend one shared trunk per column and fork to each target.
function groupedBolt(columns, x, y) {
  const key = Math.round(x / 44);
  let trunk = columns.get(key);
  const first = !trunk;
  if (first) {
    trunk = { path: new Path2D(), points: [key * 44] };
    trunk.path.moveTo(key * 44, 0);
    columns.set(key, trunk);
  }
  const join = Math.max(0, Math.floor((y - 18) / 16));
  while (trunk.points.length <= join) {
    const i = trunk.points.length;
    const px = key * 44 + Math.sin(key + i * 2.1) * 8 + Math.cos(i * 3.7) * 4;
    trunk.points.push(px);
    trunk.path.lineTo(px, i * 16);
  }
  const spine = first ? trunk.path : new Path2D();
  const start = trunk.points[join];
  spine.moveTo(start, join * 16);
  spine.lineTo((start + x) / 2 + Math.sin(y) * 6, (join * 16 + y) / 2);
  spine.lineTo(x, y);
  // Future extensions must resume at the lowest point on the trunk.
  if (first) spine.moveTo(start, join * 16);
  return { spine };
}

function drawBolt(ctx, b) {
  const a = b.life / b.maxLife;
  const { spine, forks } = b.paths;
  const width = b.crowded ? 0.7 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = b.color;
  ctx.globalAlpha = a * 0.55;
  ctx.lineWidth = 1.4;
  if (forks) ctx.stroke(forks);
  ctx.globalAlpha = a * 0.25;
  ctx.lineWidth = 12 * width;
  ctx.stroke(spine);
  ctx.globalAlpha = a;
  ctx.lineWidth = 5 * width;
  ctx.stroke(spine);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = a * a;
  ctx.lineWidth = 2 * width;
  ctx.stroke(spine);

  ctx.translate(b.x2, b.y2);
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.arc(0, 0, (5 + 26 * (1 - a)) * width, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  // Reuse the five random pairs of the original jagged beam. Boss hits
  // previously had no beam, so their sparks must be deterministic.
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4 + (b.boss ? 0.2 : Math.random() * 0.45);
    const size = b.boss ? 1 : 0.65 + Math.random() * 0.5;
    const d = (1 - a) * 34 * width;
    const end = d + 18 * size * a * width;
    ctx.moveTo(Math.cos(angle) * d, Math.sin(angle) * d);
    ctx.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = a * a;
  ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
}

export class VFXSystem {
  constructor() {
    this.fireHits = [];
    this.barrierHits = [];
    this.particles = [];
    this.iceShells = new WeakSet();
    this.blizzardDuration = 4;
    this.beams = [];
    this.lightningIndex = -1;
    this.lightning = null;
    this.rings = [];
    this.texts = [];
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.hitStop = 0;
    this.stars = Array.from({ length: 54 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.65,
      s: Math.random() < 0.25 ? 2 : 1,
      p: Math.random() * Math.PI * 2
    }));
  }

  // Relics and enchantments share timers.slow but do not cast Hourglass.
  startHourglass(timers) {
    this.hourglass = { timers, duration: timers.slow, left: timers.slow };
  }

  updateHourglass(timers, dt) {
    const clock = this.hourglass;
    if (!clock) return;
    clock.left = Math.min(timers.slow, clock.left - dt);
    if (clock.timers !== timers || clock.left <= 0) this.hourglass = null;
  }

  drawHourglass(ctx, w, h, timers) {
    const clock = this.hourglass;
    if (!clock || clock.timers !== timers) return;
    const t = clock.duration - clock.left;
    const fraction = clock.left / clock.duration;
    const fade = Math.min(1, clock.left * 3);
    const turn = Math.PI * 2;
    const radius = Math.min(112, w * 0.29, h * 0.22);
    ctx.save();
    ctx.translate(w / 2, h * 0.49);
    const scale = radius / 100 * (1 - 0.35 * Math.max(0, 1 - t * 3) ** 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade;
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 137);
    aura.addColorStop(0, '#091d4dbb');
    aura.addColorStop(0.7, '#10286391');
    aura.addColorStop(0.74, '#3de3ff61');
    aura.addColorStop(1, '#349bff00');
    ctx.fillStyle = aura;
    ctx.fillRect(-137, -137, 274, 274);

    // The arc and sand track the same remaining fraction, including Bitter Wind.
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#89efff99';
    for (const r of [82, 99, 106]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, turn);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 102, -turn / 4, turn * (fraction - 0.25));
    ctx.strokeStyle = '#7df9ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) {
        ctx.fillStyle = '#ffe598';
        ctx.fillRect(-1.5, -97, 3, 12);
        ctx.fillRect(-3, -94, 6, 4);
      } else {
        ctx.fillStyle = '#b5f8ffbb';
        ctx.fillRect(-1, -96, 2, 5);
      }
      ctx.rotate(turn / 60);
    }
    ctx.restore();
    ctx.save();
    ctx.rotate(-turn * fraction);
    ctx.fillStyle = '#fff2b7';
    ctx.fillRect(-1, -89, 2, 58);
    ctx.fillRect(-3, -82, 6, 6);
    ctx.fillRect(-3, -105, 6, 6);
    ctx.restore();

    // Pixel glass, brass caps and a narrow stream of falling sand.
    ctx.fillStyle = '#102452';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, turn);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffcf68';
      ctx.fillRect(-17, side * 21 - 2, 34, 4);
      ctx.fillStyle = '#fff8c2';
      ctx.fillRect(-14, side * 21 - 2, 28, 1);
      for (let j = 0; j < 9; j++) {
        const y = side * (2 + j * 2) - 1;
        const x = Math.min(12, 2 + j * 2);
        ctx.fillStyle = '#a6faff';
        ctx.fillRect(-x - 2, y, 2, 2);
        ctx.fillRect(x, y, 2, 2);
        if (side < 0 ? j < fraction * 9 : j >= fraction * 9) {
          ctx.fillStyle = '#ffd261';
          ctx.fillRect(-x, y, x * 2, 2);
        }
      }
    }
    ctx.fillStyle = '#fff5a6';
    ctx.fillRect(-1, 0, 2, 2 + Math.floor(t * 36) % 14);
    ctx.restore();
  }

  // Two small facets align with the temporary stroke, outside the symbol.
  drawKaleidoMark(ctx, x, y, symbol, remaining) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (symbol === 'v') ctx.rotate(Math.PI / 2);
    ctx.globalAlpha = Math.min(1, remaining * 5);
    const offset = 18 + Math.round(Math.sin(remaining * 6));
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * offset, 0);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#291945';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = symbol === 'v' ? '#78ffb2' : '#72dfff';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-2, -2, 3, 3);
      ctx.restore();
    }
    ctx.restore();
  }

  drawKaleidoscope(ctx, w, h, remaining) {
    const t = 4 - remaining;
    const turn = Math.PI * 2;
    const fade = Math.min(1, remaining * 4);
    const scale = Math.min(w * 0.28, h * 0.2, 120) / 100;
    ctx.save();
    ctx.translate(w / 2, h * 0.48);
    ctx.scale(scale, scale);
    ctx.globalAlpha = fade;
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 126);
    halo.addColorStop(0, '#26194fdb');
    halo.addColorStop(0.7, '#371262a8');
    halo.addColorStop(1, '#bc5aff00');
    ctx.fillStyle = halo;
    ctx.fillRect(-126, -126, 252, 252);
    const colors = ['#ff83de', '#ffba68', '#ffef88', '#69ffc5', '#63cdff', '#bc91ff'];
    // Mirrored triangular panes in two counter-rotating rings.
    for (let layer = 0; layer < 2; layer++) {
      ctx.save();
      ctx.rotate(layer ? -t * 0.46 : t * 0.27);
      const size = (layer ? 0.59 : 1) * (1 - 0.45 * Math.max(0, 1 - t * 3));
      ctx.scale(size, size);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(turn / 12);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(side * 17, -64);
          ctx.lineTo(0, -94);
          ctx.closePath();
          ctx.fillStyle = colors[(i + layer * 3) % colors.length];
          ctx.globalAlpha = fade * (side < 0 ? 0.52 : 0.23);
          ctx.fill();
          ctx.strokeStyle = '#ffedff';
          ctx.globalAlpha = fade * 0.48;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(0, 0, 99, -turn / 4, turn * (remaining / 4 - 0.25));
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffe8ae';
    ctx.stroke();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.fillStyle = '#a846db';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = '#ffc6ff';
    ctx.fillRect(-6, -6, 7, 7);
    ctx.restore();
  }

  drawIllusionGlint(ctx, x, y, remaining) {
    const t = 5 - remaining;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.globalAlpha = Math.min(1, remaining * 4);
    ctx.strokeStyle = '#ed96ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17 + 9 * Math.max(0, 1 - t * 3), -2.55, -0.59);
    ctx.stroke();
    const angle = -1.57 + 0.8 * Math.sin(t * 4 + x * 0.05);
    ctx.translate(Math.round(18 * Math.cos(angle)), Math.round(18 * Math.sin(angle)));
    ctx.fillStyle = '#fff1ff';
    ctx.fillRect(-3, -1, 7, 2);
    ctx.fillRect(-1, -4, 2, 8);
    ctx.restore();
  }

  drawIllusion(ctx, w, h, remaining) {
    const t = 5 - remaining;
    const fade = Math.min(1, remaining * 4);
    const turn = Math.PI * 2;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(w / 2 + side * (w / 2 - 28), h * 0.46 + 3 * Math.sin(t * 3));
      ctx.scale(-side, 1);
      ctx.globalAlpha = fade;
      const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 62);
      aura.addColorStop(0, '#dd68ffbf');
      aura.addColorStop(1, '#ad38ff00');
      ctx.fillStyle = aura;
      ctx.fillRect(-62, -62, 124, 124);
      // Mirrored shards fan out at cast, then hover near the frame.
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + t * 1.2;
        const r = 35 + (i % 3) * 9 + 100 * Math.max(0, 1 - t * 2);
        ctx.save();
        ctx.translate(r * Math.cos(a), 1.55 * r * Math.sin(a));
        ctx.rotate(a * 2);
        ctx.fillStyle = i % 2 ? '#f9adff' : '#afdeff';
        ctx.beginPath();
        ctx.moveTo(0, -6); ctx.lineTo(2, 1); ctx.lineTo(0, 5); ctx.lineTo(-2, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.scale(Math.min(1, 0.1 + t * 4), 1);
      const glass = ctx.createLinearGradient(-12, -24, 10, 24);
      glass.addColorStop(0, '#9afaff');
      glass.addColorStop(0.45, '#9359ed');
      glass.addColorStop(1, '#321454');
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 28, 0, 0, turn);
      ctx.strokeStyle = '#271237';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = '#ffc378';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = glass;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.rotate(0.48);
      const sweep = (t * 43) % 80 - 40;
      ctx.fillStyle = '#fffaff66';
      ctx.fillRect(sweep, -36, 5, 72);
      ctx.fillRect(sweep + 8, -36, 2, 72);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 28, 0, -turn / 4, turn * (remaining / 5 - 0.25));
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff5ff';
      ctx.stroke();
      for (const y of [-30, 30]) {
        ctx.save();
        ctx.translate(0, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ffda86'; ctx.fillRect(-5, -5, 10, 10);
        ctx.fillStyle = '#c535ed'; ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = '#fff'; ctx.fillRect(-2, -2, 2, 2);
        ctx.restore();
      }
      ctx.fillStyle = '#301242'; ctx.fillRect(-12, -4, 24, 8);
      ctx.fillStyle = '#fff'; ctx.fillRect(-10, -2, 20, 4);
      ctx.restore();
    }
  }

  drawUnicorn(ctx, sprites, w, y, remaining) {
    const t = 8 - remaining;
    ctx.save();
    ctx.translate(0, y);
    // The bright upper edge is the exact scoring threshold. Only the sparks drift.
    const glow = ctx.createLinearGradient(0, -90, 0, 18);
    glow.addColorStop(0, '#b23aff00');
    glow.addColorStop(0.78, '#ff6ed950');
    glow.addColorStop(0.84, '#fffaff88');
    glow.addColorStop(1, '#6832cd00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, -90, w, 108);
    ctx.fillStyle = '#fffce6';
    ctx.fillRect(0, 0, w, 1);
    const colors = ['#ff5eaa', '#ffab55', '#ffef73', '#50efa3', '#48c8ff', '#9862ff'];
    for (let i = 0; i < colors.length; i++) {
      ctx.fillStyle = colors[i];
      ctx.fillRect(0, 1 + i * 1.5, w, 1.5);
    }
    const x = (t * 0.7 % 1) * (w + 100) - 50;
    const shine = ctx.createLinearGradient(x - 50, 0, x + 50, 0);
    shine.addColorStop(0, '#ffffff00');
    shine.addColorStop(0.5, '#ffffffaf');
    shine.addColorStop(1, '#ffffff00');
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, w, 10);

    for (let i = 0; i < 26; i++) {
      const p = (i * 0.37 + t * (0.42 + i % 4 * 0.1)) % 1;
      const sx = Math.round(w * ((i * 0.618 + 0.1) % 1) + 7 * Math.sin(i + p * 5));
      const sy = -Math.round(p * (40 + i % 5 * 13));
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.fillStyle = i % 2 ? '#fffcd2' : '#ffb9f8';
      ctx.fillRect(sx, sy, 2, 2);
      if (i % 3 === 0) {
        ctx.fillRect(sx - 3, sy, 8, 1);
        ctx.fillRect(sx, sy - 4, 1, 10);
      }
    }
    ctx.globalAlpha = 1;
    const head = sprites.getEntity('unicorn');
    for (const dir of [1, -1]) {
      const cx = dir === 1 ? 22 : w - 22;
      sprites.draw(ctx, head, cx, -7 + Math.round(2 * Math.sin(t * 4)), 40, { scaleX: dir });
    }
    // The timer shrinks independently of the full-width bonus line.
    ctx.translate(w / 2, 0);
    ctx.fillStyle = '#271633';
    ctx.fillRect(-21, -23, 42, 23);
    ctx.fillStyle = '#ffdc77';
    ctx.fillRect(-19, -4, 38 * remaining / 8, 2);
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff4ac';
    ctx.fillText('×2', 0, -13);
    ctx.restore();
  }

  drawMidas(ctx, w, h, remaining) {
    const t = 6 - remaining;
    const fade = Math.min(1, t * 6, remaining * 2);
    ctx.save();
    ctx.globalAlpha = fade;
    const light = ctx.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, '#ffb52255');
    light.addColorStop(0.75, '#ffae1400');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);

    // Repeating pixel coins and flecks, independent of the loot RNG.
    for (let i = 0; i < 54; i++) {
      const phase = i * 2.4 + t * 5;
      const x = Math.round(w * ((i * 0.618 + 0.05) % 1) + 5 * Math.sin(phase));
      const y = Math.floor((i * 173 + t * (84 + i % 7 * 17)) % h);
      ctx.globalAlpha = fade * Math.min(1, (h - y) / 65);
      if (i % 3) {
        ctx.fillStyle = '#ffdb70';
        ctx.fillRect(x, y, 2, 2);
        if (Math.cos(phase) > 0.75) {
          ctx.fillStyle = '#fff6bd';
          ctx.fillRect(x - 2, y, 6, 1);
          ctx.fillRect(x, y - 3, 1, 8);
        }
        continue;
      }
      const r = 1 + Math.round(3 * Math.abs(Math.cos(phase)));
      ctx.fillStyle = '#663413';
      ctx.fillRect(x - r - 1, y - 3, 2 * r + 2, 7);
      ctx.fillRect(x - r + 1, y - 5, 2 * r, 11);
      ctx.fillStyle = '#ffad14';
      ctx.fillRect(x - r, y - 3, 2 * r, 6);
      ctx.fillRect(x - r + 1, y - 4, 2 * r - 1, 8);
      ctx.fillStyle = '#fff49a';
      ctx.fillRect(x - r + 1, y - 4, r, 2);
      if (r > 2) ctx.fillRect(x - 1, y - 2, 2, 5);
    }
    ctx.restore();
  }

  drawMidasChest(ctx, en, remaining) {
    ctx.save();
    ctx.translate(en.x, en.y);
    ctx.globalAlpha = Math.min(1, remaining * 3);
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 32);
    glow.addColorStop(0, '#ffda4cd9');
    glow.addColorStop(1, '#ffac0000');
    ctx.fillStyle = glow;
    ctx.fillRect(-32, -32, 64, 64);
    const end = -Math.PI / 2 + Math.PI * 2 * remaining / 6;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI / 2, end);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffdf62';
    ctx.stroke();
    ctx.translate(21 * Math.cos(end), 21 * Math.sin(end));
    ctx.fillStyle = '#fffac5';
    ctx.fillRect(-4, -1, 8, 2);
    ctx.fillRect(-1, -4, 2, 8);
    ctx.restore();
  }

  // Derive snow from the spell clock so drawing never advances gameplay RNG.
  drawBlizzard(ctx, w, h, remaining) {
    const t = Math.max(0, this.blizzardDuration - remaining);
    const fade = Math.min(1, remaining * 3);
    ctx.save();
    ctx.globalAlpha = fade;
    const mist = ctx.createLinearGradient(0, 0, 0, h);
    mist.addColorStop(0, '#55ceff50');
    mist.addColorStop(0.65, '#327bda26');
    mist.addColorStop(1, '#66eaff00');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, w, h);
    if (t < 0.7) {
      const x = (w + 300) * t / 0.7 - 150;
      const gust = ctx.createLinearGradient(x - 120, 0, x + 120, -60);
      gust.addColorStop(0, '#71dcff00');
      gust.addColorStop(0.55, '#bafaff55');
      gust.addColorStop(1, '#71dcff00');
      ctx.fillStyle = gust;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.fillStyle = ctx.strokeStyle = '#dcfcff';
    for (let i = 0; i < 96; i++) {
      const travel = t * (95 + i % 9 * 26);
      const x = Math.floor((i * 137.51 + travel * 1.55) % (w + 48)) - 24;
      const y = Math.floor((i * i * 17.3 + travel) % h);
      ctx.globalAlpha = fade * (0.32 + i % 5 * 0.13);
      if (i % 8 === 0) {
        ctx.fillRect(x - 3, y, 7, 1);
        ctx.fillRect(x, y - 3, 1, 7);
        ctx.fillRect(x - 1, y - 1, 3, 3);
      } else if (i % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 14, y + 9);
        ctx.stroke();
      } else {
        const s = 1 + i % 2;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.restore();
  }

  drawIceShell(ctx, en, height) {
    ctx.save();
    ctx.translate(Math.round(en.x), Math.round(en.y));
    ctx.scale(height / 54, height / 54);
    ctx.globalAlpha *= Math.min(1, 0.4 + en.frozen * 3);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#acfbff';
    ctx.fillStyle = '#42caff55';
    ctx.beginPath();
    ctx.moveTo(-17, 24);
    ctx.lineTo(-23, 6); ctx.lineTo(-17, -17);
    ctx.lineTo(-6, -23); ctx.lineTo(12, -21);
    ctx.lineTo(21, -9); ctx.lineTo(23, 13);
    ctx.lineTo(13, 26); ctx.closePath();
    ctx.fill(); ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#238be6aa';
      ctx.beginPath();
      ctx.moveTo(1, 25); ctx.lineTo(25, -8);
      ctx.lineTo(22, 17); ctx.lineTo(14, 25);
      ctx.fill();
      ctx.fillStyle = '#88efffce';
      ctx.beginPath();
      ctx.moveTo(6, 25); ctx.lineTo(25, -8);
      ctx.lineTo(14, 22); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#efffff';
    ctx.beginPath();
    ctx.moveTo(-19, -7); ctx.lineTo(-16, -16); ctx.lineTo(-6, -21);
    ctx.moveTo(-9, 24); ctx.lineTo(2, 10); ctx.lineTo(3, 22);
    if (en.frozen < 0.65) {
      ctx.moveTo(12, -21); ctx.lineTo(4, -9); ctx.lineTo(9, -5);
      ctx.lineTo(-4, 8); ctx.moveTo(4, -9); ctx.lineTo(-6, -6);
    }
    ctx.stroke();
    ctx.restore();
  }

  shatterIce(en) {
    if (!this.iceShells.delete(en)) return;
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + en.x;
      this.particles.push({
        x: en.x + 15 * Math.cos(a), y: en.y + 17 * Math.sin(a),
        vx: 85 * Math.cos(a), vy: 75 * Math.sin(a) - 46, g: 320,
        size: 2 + i % 3, color: i % 2 ? '#66ddff' : '#eaffff',
        life: 0.36, maxLife: 0.36, glow: true
      });
    }
  }

  addShake(amount) {
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  addFlash(color = '#ffffff', alpha = 0.35) {
    this.flashColor = color;
    this.flash = Math.max(this.flash, alpha);
  }

  addHitStop(sec = 0.045) {
    this.hitStop = Math.max(this.hitStop, sec);
  }

  burst(x, y, color, count = 12, speed = 130, minSize = 2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 25,
        g: 220,
        size: minSize + Math.floor(Math.random() * 3),
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        glow: Math.random() < 0.65
      });
    }
  }

  barrierHit(x) {
    this.barrierHits.push({ x, life: BARRIER_RIPPLE });
  }

  drawBarrier(ctx, w, y, remaining) {
    const left = 60, right = w - left;
    const elapsed = 7 - remaining;
    const fade = Math.min(1, remaining / 0.55);
    const pulse = 0.5 + 0.5 * Math.cos(elapsed * 5);
    ctx.save();
    ctx.translate(0, y);

    // The bright center stays at the collision height until the timer expires.
    const aura = ctx.createLinearGradient(0, -19, 0, 19);
    aura.addColorStop(0, 'rgba(19, 69, 255, 0)');
    aura.addColorStop(0.5, 'rgba(20, 94, 247, 0.74)');
    aura.addColorStop(1, 'rgba(19, 69, 255, 0)');
    ctx.globalAlpha = fade;
    ctx.fillStyle = aura;
    ctx.fillRect(left, -19, right - left, 38);

    const pitch = (right - left) / 15;
    const sweep = (elapsed * 110) % (right - left);
    for (let i = 0; i < 15; i++) {
      const x = left + (i + 0.5) * pitch;
      let light = Math.max(0, 1 - Math.abs(x - left - sweep) / 26) * 0.45;
      for (const hit of this.barrierHits) {
        const t = 1 - hit.life / BARRIER_RIPPLE;
        const delta = Math.abs(x - hit.x) - 110 * t;
        light = Math.max(light, (1 - t) * Math.max(0, 1 - Math.abs(delta) / 24));
      }
      const height = 11 * fade + light * 5;
      ctx.beginPath();
      ctx.moveTo(x, -height);
      ctx.lineTo(x + pitch / 2, -height / 2);
      ctx.lineTo(x + pitch / 2, height / 2);
      ctx.lineTo(x, height);
      ctx.lineTo(x - pitch / 2, height / 2);
      ctx.lineTo(x - pitch / 2, -height / 2);
      ctx.closePath();
      ctx.fillStyle = light > 0.5 ? '#ceffff' : '#318aff';
      ctx.globalAlpha = fade * (0.22 + light * 0.7);
      ctx.fill();
      ctx.strokeStyle = '#94f6ff';
      ctx.lineWidth = 1;
      ctx.globalAlpha = fade * (0.48 + light * 0.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1640af';
    ctx.fillRect(left, -2, right - left, 4);
    ctx.fillStyle = '#a8faff';
    ctx.fillRect(left, -1, right - left, 2);

    for (const hit of this.barrierHits) {
      const a = hit.life / BARRIER_RIPPLE;
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#e0ffff';
      ctx.lineWidth = 2 * a;
      ctx.beginPath();
      ctx.ellipse(hit.x, 0, 5 + 34 * (1 - a), 4 + 16 * (1 - a), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Faceted crystals at the tower edges.
    for (const x of [left, right]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.globalAlpha = 0.55 + 0.45 * fade;
      ctx.fillStyle = '#151634';
      ctx.fillRect(-10, -4, 20, 8);
      ctx.fillStyle = '#cc9455';
      ctx.fillRect(-9, -2, 18, 4);
      ctx.strokeStyle = '#101638';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#2449a8';
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(8, 0); ctx.lineTo(0, 15); ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = '#48bcff';
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(0, -15); ctx.lineTo(8, 0);
      ctx.fill();
      ctx.fillStyle = '#427aff';
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(8, 0); ctx.lineTo(0, 15);
      ctx.lineTo(3, 0); ctx.fill();
      ctx.fillStyle = '#a3f9ff';
      ctx.beginPath();
      ctx.moveTo(0, -12); ctx.lineTo(4, 0); ctx.lineTo(0, 11); ctx.lineTo(-4, 0);
      ctx.fill();
      ctx.globalAlpha *= 0.65 + 0.35 * pulse;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -6, 2, 7);
      ctx.fillRect(-4, -4, 6, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  fireWallHit(x, ground) {
    this.fireHits.push({ x, life: 0.36 });
    const label = this.texts.find(t => t.blocks && t.life > 0.2);
    if (label) {
      label.blocks++;
      label.x += (x - label.x) / label.blocks;
      label.text = `🔥 CHẶN ×${label.blocks}`;
      label.life = label.maxLife;
      label.y = ground - 82;
    } else {
      this.texts.push({
        x, y: ground - 82, text: '🔥 CHẶN!', color: '#ffbd56', size: 13,
        life: 0.8, maxLife: 0.8, blocks: 1
      });
    }
  }

  drawFireWall(ctx, w, ground, time, charges) {
    if (!charges && !this.fireHits.length) return;
    const frame = Math.floor(time * 14);
    const base = ground - 3;
    ctx.save();
    if (charges) {
      const glow = ctx.createLinearGradient(0, base - 48, 0, base + 24);
      glow.addColorStop(0, 'rgba(255, 78, 0, 0)');
      glow.addColorStop(0.64, 'rgba(255, 95, 12, 0.48)');
      glow.addColorStop(1, 'rgba(255, 78, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(60, base - 48, w - 120, 72);
    }

    // Build a stepped flame silhouette on a two-pixel grid. A hit can
    // still flare at its own position after the final charge is gone.
    for (let x = 66; x < w - 66; x += 2) {
      const wave = Math.sin(x * 0.16 + frame * 0.46);
      const tip = Math.sin(x * 0.39 + wave * 1.8 - frame * 0.32);
      let height = charges ? (9 + charges * 2 + 4 * wave + 10 * Math.max(0, tip)) : 0;
      let flare = 0;
      for (const hit of this.fireHits) {
        const proximity = Math.max(0, 1 - Math.abs(x - hit.x) / 27);
        flare = Math.max(flare, proximity * (44 + 12 * tip) * hit.life / 0.36);
      }
      height = 2 * Math.round((height + flare) / 2);
      if (height <= 0) continue;
      ctx.fillStyle = '#c82c1c';
      ctx.fillRect(x, base - height, 2, height);
      const orange = 2 * Math.floor(height * 0.4);
      ctx.fillStyle = '#ff6315';
      ctx.fillRect(x, base - orange, 2, orange);
      const gold = 2 * Math.max(0, Math.floor(height * 0.24 + wave));
      ctx.fillStyle = '#ffbe22';
      ctx.fillRect(x, base - gold, 2, gold);
      ctx.fillStyle = '#fff4a3';
      const core = 2 * Math.floor(gold / 4);
      ctx.fillRect(x, base - core, 2, core);
    }
    if (charges) {
      // Deterministic embers keep the gameplay random sequence intact.
      for (let i = 0; i < 16; i++) {
        const t = (time * (0.9 + i % 4 * 0.23) + i * 0.618) % 1;
        const x = 70 + (i * 83) % (w - 140) + Math.sin(t * 5 + i) * 4;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = i % 3 ? '#ffb528' : '#fff5b3';
        ctx.fillRect(Math.round(x), base - Math.round(12 + t * 44), 2, 3);
      }
    }
    ctx.restore();
  }

  drawFireCharges(ctx, cx, y, charges) {
    ctx.save();
    ctx.fillStyle = '#281320';
    ctx.fillRect(cx - 24, y - 5, 48, 10);
    for (let i = 0; i < 4; i++) {
      const x = cx - 18 + 12 * i;
      ctx.fillStyle = i < charges ? '#ff8b22' : '#714858';
      ctx.beginPath();
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y);
      ctx.fill();
      ctx.fillStyle = i < charges ? '#fff7a6' : '#281320';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.restore();
  }

  meteorImpact(x, y) {
    // Short-lived flash and fragments use the existing particle lifecycle.
    this.ring(x, y, 23, '#ffdf85', 0.14);
    this.particles.push({
      x: x - 5, y: y - 5, vx: 0, vy: 0, g: 0, size: 10,
      color: '#fff3ae', glow: true, life: 0.085, maxLife: 0.085
    });
    for (let i = 0; i < 16; i++) {
      const angle = i * 2.4 + x * 0.1;
      const rock = i % 3 === 0;
      const speed = rock ? 95 + i * 4 : 145 + (i % 5) * 23;
      const life = rock ? 0.35 : 0.12 + (i % 4) * 0.025;
      this.particles.push({
        x: x + Math.cos(angle) * 7, y: y + Math.sin(angle) * 7,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 48,
        g: 470, size: rock ? 5 : 7 - i % 4,
        color: rock ? '#842d1b' : (i % 2 ? '#ff701c' : '#ffe783'),
        glow: !rock, life, maxLife: life
      });
    }
  }

  ember(x, y, color = '#ff924c') {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      vx: (Math.random() - 0.5) * 18,
      vy: -28 - Math.random() * 36,
      g: -8,
      size: Math.random() < 0.5 ? 2 : 3,
      color,
      life: 0.6 + Math.random() * 0.6,
      maxLife: 1.2,
      glow: true
    });
  }

  ring(x, y, maxR, color, life = 0.35) {
    this.rings.push({ x, y, r: 6, maxR, color, life, maxLife: life });
  }

  startLightning(x, y, count, echo) {
    if (!echo || this.lightningIndex < 0) {
      this.lightningIndex = (this.lightningIndex + 1) % LIGHTNING_COLORS.length;
    }
    const color = LIGHTNING_COLORS[this.lightningIndex];
    this.lightning = { x, y, color, columns: count > 5 ? new Map() : null, life: STRIKE_LIFE };
    return color;
  }

  strike(x1, x2, y2, boss = false) {
    const { color, columns } = this.lightning;
    this.beams.push({
      x2, y2, color, crowded: !!columns, boss,
      paths: columns ? groupedBolt(columns, x2, y2) : makeBolt(x1, x2, y2),
      life: STRIKE_LIFE, maxLife: STRIKE_LIFE
    });
  }

  fireGunHat(x1, y1, x2, y2, color) {
    const shot = {
      x1, y1, x2, y2, color, life: 0.25, maxLife: 0.25,
      angle: Math.atan2(x2 - x1, y1 - y2), gunHat: true
    };
    this.beams.push(shot);
    this.hatShot = shot;
  }

  drawGunHat(ctx, x, y, remaining) {
    const shot = this.hatShot;
    const kick = Math.max(0, ((shot?.life || 0) - 0.14) / 0.11);
    ctx.save();
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
    glow.addColorStop(0, '#d295ffdf');
    glow.addColorStop(1, '#953dff00');
    ctx.fillStyle = glow;
    ctx.fillRect(-32, -32, 64, 64);
    // Winged mount stays level while the barrel pivots.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#25173e';
      ctx.fillRect(5, -5, 17, 9);
      ctx.fillStyle = '#e69431';
      ctx.fillRect(6, -3, 14, 6);
      ctx.fillStyle = '#fff4a8';
      ctx.fillRect(12, -5, 10, 3);
      ctx.fillRect(7, 3, 9, 2);
      ctx.restore();
    }
    ctx.strokeStyle = '#f8cbff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, -Math.PI / 2, Math.PI * (remaining / 3 - 0.5));
    ctx.stroke();
    ctx.rotate(shot?.angle || 0);
    ctx.save();
    ctx.translate(0, Math.round(kick * 4));
    ctx.fillStyle = '#1d1139';
    ctx.fillRect(-7, -24, 14, 24);
    ctx.fillStyle = '#8551d5';
    ctx.fillRect(-5, -22, 10, 20);
    ctx.fillStyle = '#e1bdff';
    ctx.fillRect(-3, -20, 3, 17);
    ctx.fillStyle = '#ffbd54';
    ctx.fillRect(-8, -23, 16, 5);
    ctx.fillRect(-6, -13, 12, 3);
    ctx.fillStyle = '#fff3a2';
    ctx.fillRect(-7, -23, 14, 2);
    ctx.restore();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#301553'; ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = '#ffda72'; ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#ae59ff'; ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3, 3, 3);
    ctx.restore();
  }

  drawGunShot(ctx, b) {
    const a = b.life / b.maxLife;
    const distance = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    ctx.save();
    ctx.translate(b.x1, b.y1);
    ctx.rotate(b.angle);
    const muzzle = Math.min(21, distance);
    ctx.globalAlpha = a * a;
    ctx.fillStyle = b.color;
    ctx.fillRect(-3, -distance, 6, distance - muzzle);
    ctx.fillStyle = '#fff3ff';
    ctx.fillRect(-1, -distance, 2, distance - muzzle);
    ctx.fillRect(-9 * a, -muzzle - 2, 18 * a, 4);
    ctx.fillRect(-3, -muzzle - 10 * a, 6, 14 * a);
    ctx.globalAlpha = a;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -distance, 5 + 18 * (1 - a), 0, Math.PI * 2);
    ctx.stroke();
    // Reuse the old jagged beam's five pairs of random offsets for impact sparks.
    for (let i = 0; i < 5; i++) {
      const angle = (i + Math.random()) * Math.PI * 2 / 5;
      const r = 6 + (1 - a) * (15 + Math.random() * 14);
      ctx.fillRect(r * Math.cos(angle), r * Math.sin(angle) - distance, 3, 3);
    }
    ctx.restore();
  }

  beam(x1, y1, x2, y2, color, jagged = false, life = 0.24) {
    this.beams.push({ x1, y1, x2, y2, color, jagged, life, maxLife: life });
  }

  floatText(x, y, text, color = '#ffffff', size = 13) {
    this.texts.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  update(dt) {
    for (let i = this.barrierHits.length - 1; i >= 0; i--) {
      if ((this.barrierHits[i].life -= dt) <= 0) this.barrierHits.splice(i, 1);
    }
    for (let i = this.fireHits.length - 1; i >= 0; i--) {
      if ((this.fireHits[i].life -= dt) <= 0) this.fireHits.splice(i, 1);
    }
    if (this.lightning) {
      this.lightning.life -= dt;
      if (this.lightning.life <= 0) this.lightning = null;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 42);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.9);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      r.r = r.maxR * (1 - r.life / r.maxLife);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  drawSky(ctx, w, h, groundY, wave, hasBoss, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    if (hasBoss) {
      grad.addColorStop(0, '#100821');
      grad.addColorStop(0.55, '#251442');
      grad.addColorStop(1, '#3b2459');
    } else if (wave <= 2) {
      grad.addColorStop(0, '#0a1329');
      grad.addColorStop(0.55, '#1b2b52');
      grad.addColorStop(1, '#3c3b6b');
    } else if (wave <= 4) {
      grad.addColorStop(0, '#081024');
      grad.addColorStop(0.6, '#132445');
      grad.addColorStop(1, '#263861');
    } else {
      grad.addColorStop(0, '#14091c');
      grad.addColorStop(0.55, '#2d1538');
      grad.addColorStop(1, '#452647');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Mặt trăng / Nhật thực
    const mx = w * 0.5, my = 128;
    ctx.save();
    if (wave >= 6 && !hasBoss) {
      ctx.fillStyle = '#e67e52';
      ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#14091c';
      ctx.beginPath(); ctx.arc(mx + 2, my - 1, 18, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = hasBoss ? 'rgba(199,125,255,0.22)' : 'rgba(215,232,255,0.16)';
      ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hasBoss ? 'rgba(220,170,255,0.45)' : 'rgba(225,238,255,0.75)';
      ctx.beginPath(); ctx.arc(mx, my, 16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Sao pixel nhấp nháy
    for (const st of this.stars) {
      const a = 0.25 + 0.7 * Math.abs(Math.sin(time * 1.4 + st.p));
      ctx.fillStyle = `rgba(210,230,255,${a.toFixed(2)})`;
      ctx.fillRect(Math.floor(st.x * w), Math.floor(st.y * groundY), st.s, st.s);
    }

    // Dãy núi mờ hậu cảnh
    ctx.fillStyle = hasBoss ? '#1c1233' : '#182442';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w * 0.18, groundY - 75);
    ctx.lineTo(w * 0.38, groundY - 38);
    ctx.lineTo(w * 0.62, groundY - 88);
    ctx.lineTo(w * 0.85, groundY - 45);
    ctx.lineTo(w, groundY - 70);
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();
  }

  drawEffects(ctx, w, h) {
    if (this.lightning) {
      const { x, y, life, color } = this.lightning;
      const a = life / STRIKE_LIFE;
      ctx.save();
      ctx.fillStyle = '#080e25';
      ctx.globalAlpha = 0.32 * a;
      ctx.fillRect(0, 0, w, h);
      ctx.translate(x, y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.moveTo(4, 0);
        ctx.lineTo((i % 2 ? 13 : 22) * a, 0);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const r of this.rings) {
      const a = r.life / r.maxLife;
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const b of this.beams) {
      if (b.gunHat) { this.drawGunShot(ctx, b); continue; }
      if (b.paths) { drawBolt(ctx, b); continue; }
      const a = b.life / b.maxLife;
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = b.jagged ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        const steps = 6;
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          const ox = (Math.random() - 0.5) * 26;
          const oy = (Math.random() - 0.5) * 16;
          ctx.lineTo(b.x1 + (b.x2 - b.x1) * t + ox, b.y1 + (b.y2 - b.y1) * t + oy);
        }
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }

    for (const p of this.particles) {
      if (!p.glow) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.restore();

    for (const p of this.particles) {
      if (p.glow) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.font = `900 ${t.size}px system-ui, sans-serif`;
      ctx.fillStyle = '#000';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flash;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }
}
