function buildSprite(rows, palette, scale = 2) {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      const col = palette[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }
  return c;
}

const WIZ_IDLE = [
  '........OO..........',
  '.......OLLO.........',
  '......OHHHO.........',
  '.....OHHHHHO........',
  '.....OHHHHLHO.......',
  '....OHHHHHHHHO......',
  '...OTTTTTTTTTTO.....',
  '..OOHHHHHHHHHHOO..G.',
  '.O..OSSSSSSSO..O.GCG',
  '....OSKSSSKSO....GCG',
  '....OSSBBBSSO.....G.',
  '....OBBWWWBBO.....W.',
  '...OBBWWWWWBBO....W.',
  '..OORRRWWWRRRO...OW.',
  '.OORLLRRRRRLLRO..OW.',
  '.ORLLRRRRRRRRLRO.OW.',
  '.ORLROTTTTTTORLO.OW.',
  '.ORROORRRRRROORO.OW.',
  '.ORO.ORLRRRLO.OO.OW.',
  '..O..ORLRRRLO....OW.',
  '.....ORRRRRRO....OW.',
  '....ORRO..ORRO...OW.',
  '....ODDO..ODDO...OW.',
  '....OOOO..OOOO....O.'
];

const WIZ_CAST = [
  '........OO........G.',
  '.......OLLO......GCG',
  '......OHHHO.....GCCG',
  '.....OHHHHHO.....GCG',
  '.....OHHHHLHO.....G.',
  '....OHHHHHHHHO....W.',
  '...OTTTTTTTTTTO...W.',
  '..OOHHHHHHHHHHOO..W.',
  '.O..OSSSSSSSO..O.OW.',
  '....OSKSSSKSO....OW.',
  '....OSSBBBSSO....OW.',
  '....OBBWWWBBO...OOW.',
  '...OBBWWWWWBBO.OROW.',
  '..OORRRWWWRRROORRO..',
  '.OORLLRRRRRLLRROO...',
  '.ORLLRRRRRRRRLRO....',
  '.ORLROTTTTTTORLO....',
  '.ORROORRRRRROORO....',
  '.ORO.ORLRRRLO.O.....',
  '..O..ORLRRRLO.......',
  '.....ORRRRRRO.......',
  '....ORRO..ORRO......',
  '....ODDO..ODDO......',
  '....OOOO..OOOO......'
];

const KNIGHT_ROWS = [
  '......OOOO......',
  '.....ORRRRO.....',
  '....OMMMMMMO....',
  '...OMLLMMMMMO...',
  '...OMDDGGDDMO...',
  '....OMMMMMMO....',
  '.O..OMMMMMMO.OO.',
  '.WOOMMLLLLMMOSSO',
  '..WOMMLLLLMMOSSO',
  '...OOMMMMMMOOSSO',
  '....OMRRRRMO.OO.',
  '....OMMMMMMO....',
  '....OMM..MMO....',
  '...ODDO..ODDO...',
  '...OOOO..OOOO...'
];

const CHEST_ROWS = [
  '.OOOOOOOOOOOO.',
  'OGGGGGGGGGGGGO',
  'OGWWWWWWWWWWGO',
  'OGWWGGGGGGWWGO',
  'OGGGGYYYYGGGGO',
  'OGWWGGGGGGWWGO',
  'OGWWWWWWWWWWGO',
  'OGGGGGGGGGGGGO',
  '.OOOOOOOOOOOO.'
];

const POTION_ROWS = [
  '...OOOOO...',
  '...OCCCO...',
  '....OGO....',
  '..OOGGGOO..',
  '.OGPPPPPGO.',
  '.OGPWWPPGO.',
  '.OGPPPPPGO.',
  '.OGPPPPPGO.',
  '..OOGGGOO..',
  '....OOO....'
];

const UNICORN_ROWS = [
  '..................Y.',
  '......OO.........YG.',
  '......OWO.......YGO.',
  '.....OOWWOOOO..YGO..',
  '....OPPWSWPPPOYGO...',
  '...OPPPWWWWPPPGO....',
  '..OPPLSWWWWWWPPO....',
  '.OPPLLSWWWWWWWWO....',
  '.OPLLCSWWWWOOWWWO...',
  'OOLLCSSWWWWCOWWWWO..',
  '.OLCCSWWWWWWWWWWWWO.',
  'OLCCLSWWWWPPWWWSSSSO',
  'OCCLLSWWWWWWSSSSSOSO',
  '.OLPPSWWWSSOOSSSSSO.',
  'OLPPSWWWSO...OOOOO..',
  'OPPLSWWWSO..........',
  '.OLCSWWWSO..........',
  '.OCSSWWSSSO.........',
  '..OOSSSSSSO.........',
  '....OOOOOOO.........'
];

const FROG_ROWS = [
  '....OOOO....OOOO....',
  '...OLLLGO..OLLLGO...',
  '..OLWWWLGOOGLWWWGO..',
  '..OGWWOOGGGGOOWWGO..',
  '..OGWOOOGLLGOOOWGO..',
  '..OGGWWGGGGGGWWGGO..',
  '.OLGGGGGSGGSGGGGGSO.',
  '.OGPPGGGGGGGGGPPGSO.',
  '..OSGGSOOOOOOSGGSO..',
  '.OOOSGLLLLLLLLGSOOO.',
  'OLGGSGGYYYYYYGGSGGGO',
  'OGGSSOGYWWWWYGOSSGGO',
  'OSSSOGGYYYYYYGGOSSSO',
  '.OOOOGGSYYYYSGGOOOO.',
  '..OGGGSOOOOOOSGGGO..',
  '..OOOOO......OOOOO..'
];

const DRAGON_ROWS = [
  '......OOOO........',
  '.....ORRRRO...OO..',
  '...OORRRRRROOOOO..',
  '..ORRYRRRRRROOO...',
  '.ORRRRRRRRRRO.....',
  '..OORRRRRROO......',
  '....ORR..ORR......'
];

const BOSS_ROWS = [
  '.....OOOOOOOO.....',
  '...OOPPPPPPPPOO...',
  '..OPPGGGGGGGGPPO..',
  '.OPGGDDDDDDDDGGPO.',
  '.OPGDREE..EERDGPO.',
  '.OPGGDDDDDDDDGGPO.',
  '..OPPPGGGGGGPPPO..',
  '...OOPPPPPPPPOO...',
  '..OPPP.PPPP.PPPO..',
  '.OPP...PPPP...PPO.'
];

function lightenHex(hex, amt = 38) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, (num >> 16) + amt);
  const g = Math.min(255, ((num >> 8) & 0xff) + amt);
  const b = Math.min(255, (num & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}

// Ánh xạ 8 ký hiệu thường -> file màu bóng bay riêng (Hướng A)
const BALLOON_COLOR_MAP = {
  h: 'balloon_blue',
  v: 'balloon_green',
  V: 'balloon_orange',
  caret: 'balloon_pink',
  gt: 'balloon_cyan',
  lt: 'balloon_lime',
  Z: 'balloon_purple',
  O: 'balloon_yellow'
};

const EXTERNAL_ASSETS = [
  // Pháp sư
  'wiz_apprentice_idle', 'wiz_apprentice_cast',
  'wiz_pyro_idle', 'wiz_pyro_cast',
  'wiz_chrono_idle', 'wiz_chrono_cast',
  'wiz_chaos_idle', 'wiz_chaos_cast',
  // Thực thể & quái
  'knight', 'elite_knight', 'chest', 'potion', 'frog', 'dragon', 'boss', 'meteor_01',
  'blackhole_ring', 'dragon_head',
  // Pháo đài & lửa
  'tower', 'tower_right', 'wall_top', 'wall_body',
  'flame', 'flame_1', 'flame_2', 'flame_3',
  // Bóng bay (Hướng A: 8 màu + 6 đặc biệt)
  'balloon_blue', 'balloon_green', 'balloon_orange', 'balloon_pink',
  'balloon_cyan', 'balloon_lime', 'balloon_purple', 'balloon_yellow',
  'balloon_ice', 'balloon_ice_cracked', 'balloon_bomb',
  'balloon_trap', 'balloon_chameleon', 'balloon_petrified',
  // Hình nền
  'bg_eclipse', 'bg_bloodmoon', 'bg_california', 'bg_doomsday'
];

export class SpriteBank {
  constructor() {
    this.wizards = {};
    this.ext = {}; // Lưu ảnh PNG ngoài tải thành công

    // Sprite pixel dự phòng
    this.fallback = {
      knight: buildSprite(KNIGHT_ROWS, { O: '#111827', R: '#ef4444', M: '#94a3b8', L: '#cbd5e1', D: '#1e293b', G: '#fbbf24', W: '#e2e8f0', S: '#64748b' }, 2),
      elite_knight: buildSprite(KNIGHT_ROWS, { O: '#140c24', R: '#c084fc', M: '#eab308', L: '#fef08a', D: '#1e1b4b', G: '#38bdf8', W: '#f8fafc', S: '#9333ea' }, 2),
      chest: buildSprite(CHEST_ROWS, { O: '#1c1208', G: '#e0a538', W: '#7c4724', Y: '#fef08a' }, 2),
      potion: buildSprite(POTION_ROWS, { O: '#0f172a', C: '#c28b5a', G: '#cbd5e1', P: '#38bdf8', W: '#e0f2fe' }, 2),
      unicorn: buildSprite(UNICORN_ROWS, {
        O: '#241637', W: '#fff9fc', S: '#c4bcff', P: '#ff76bd',
        L: '#9156e6', C: '#4cf3ff', Y: '#fff6a4', G: '#ffa633'
      }),
      frog: buildSprite(FROG_ROWS, {
        O: '#102335', G: '#51dc62', W: '#fffef2', L: '#c3ff78',
        S: '#138368', Y: '#ffe98c', P: '#ff9976'
      }, 2),
      dragon: buildSprite(DRAGON_ROWS, { O: '#2b0a0a', R: '#ef4444', Y: '#fde047' }, 4),
      boss: buildSprite(BOSS_ROWS, { O: '#090414', P: '#7e22ce', G: '#f59e0b', D: '#1e1b4b', R: '#f43f5e', E: '#fde047' }, 4)
    };

    this.preloadExternal();
  }

  preloadExternal() {
    for (const key of EXTERNAL_ASSETS) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) this.ext[key] = img;
      };
      img.src = `./assets/${key}.png`;
    }
  }

  getEntity(key) {
    return this.ext[key] || this.fallback[key];
  }

  // Trả về ảnh bóng bay PNG nếu đã có file, ngược lại trả null để fallback Canvas cũ
  getBalloon(symId, type = 'normal', hp = 1, petrified = false) {
    if (petrified) return this.ext.balloon_petrified || null;
    if (type === 'trap') return this.ext.balloon_trap || null;
    if (type === 'bomb') return this.ext.balloon_bomb || null;
    if (type === 'chameleon') return this.ext.balloon_chameleon || null;
    if (type === 'ice') {
      if (hp <= 1 && this.ext.balloon_ice_cracked) return this.ext.balloon_ice_cracked;
      return this.ext.balloon_ice || null;
    }
    const key = BALLOON_COLOR_MAP[symId];
    return (key && this.ext[key]) || null;
  }

  getWizard(wiz, casting = false) {
    const castKey = `wiz_${wiz.id}_cast`;
    const idleKey = `wiz_${wiz.id}_idle`;
    if (casting && this.ext[castKey]) return this.ext[castKey];
    if (this.ext[idleKey]) return this.ext[idleKey];

    const key = `${wiz.id}_${casting ? 'cast' : 'idle'}`;
    if (!this.wizards[key]) {
      const crystal = wiz.id === 'pyro' ? '#ff924c' : (wiz.id === 'chrono' ? '#67e8f9' : (wiz.id === 'chaos' ? '#e879f9' : '#60a5fa'));
      this.wizards[key] = buildSprite(
        casting ? WIZ_CAST : WIZ_IDLE,
        {
          O: '#0b1020', H: wiz.palette.hat, R: wiz.palette.robe,
          L: lightenHex(wiz.palette.robe, 40), T: wiz.palette.trim,
          S: '#f1c29b', K: '#0f172a', B: '#cbd5e1', W: '#f8fafc',
          D: '#1e293b', G: crystal, C: '#ffffff'
        },
        2.5
      );
    }
    return this.wizards[key];
  }

  // Vẽ sprite đơn (PNG ngoài hoặc Canvas pixel) hỗ trợ xoay góc, alpha, blend mode
  draw(ctx, source, cx, cy, targetH, opts = {}) {
    if (!source) return false;
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    if (!sw || !sh) return false;

    const scaleX = opts.scaleX ?? 1;
    const scaleY = opts.scaleY ?? 1;
    const drawH = targetH;
    const drawW = (sw / sh) * drawH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.composite) ctx.globalCompositeOperation = opts.composite;
    ctx.translate(cx, cy);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(scaleX, scaleY);
    if (opts.anchor === 'bottom') {
      ctx.drawImage(source, -drawW / 2, -drawH, drawW, drawH);
    } else {
      ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();
    return true;
  }

  // Cắt và vẽ 1 frame từ Sprite Sheet ngang (đón đầu cho phép thuật Đợt 2 & 3)
  drawSheet(ctx, source, frameIdx, frameCount, cx, cy, targetH, opts = {}) {
    if (!source || frameCount < 1) return false;
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    if (!sw || !sh) return false;

    const fw = sw / frameCount;
    const fh = sh;
    const idx = ((Math.floor(frameIdx) % frameCount) + frameCount) % frameCount;
    const sx = idx * fw;

    const scaleX = opts.scaleX ?? 1;
    const scaleY = opts.scaleY ?? 1;
    const drawH = targetH;
    const drawW = (fw / fh) * drawH;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.composite) ctx.globalCompositeOperation = opts.composite;
    ctx.translate(cx, cy);
    if (opts.rot) ctx.rotate(opts.rot);
    ctx.scale(scaleX, scaleY);
    if (opts.anchor === 'bottom') {
      ctx.drawImage(source, sx, 0, fw, fh, -drawW / 2, -drawH, drawW, drawH);
    } else {
      ctx.drawImage(source, sx, 0, fw, fh, -drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();
    return true;
  }

  // Lát lặp sprite ngang (hoặc cả ngang + dọc) cắt gọn trong khung (x, y, w, h)
  drawTiled(ctx, source, x, y, w, h, opts = {}) {
    if (!source || w <= 0 || h <= 0) return false;
    const sw = source.naturalWidth || source.width;
    const sh = source.naturalHeight || source.height;
    if (!sw || !sh) return false;

    const tileH = opts.tileH || h;
    const tileW = opts.tileW || (sw / sh) * tileH;
    const repeatY = Boolean(opts.repeatY);
    const offX = opts.offsetX || 0;
    const offY = opts.offsetY || 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const startY = repeatY ? y + (offY % tileH) - (offY > 0 ? tileH : 0) : y;
    const endY = repeatY ? y + h : y + 1;
    const startX = x + (offX % tileW) - (offX > 0 ? tileW : 0);
    const endX = x + w;

    for (let ty = startY; ty < endY; ty += tileH) {
      for (let tx = startX; tx < endX; tx += tileW) {
        ctx.drawImage(source, Math.floor(tx), Math.floor(ty), Math.ceil(tileW), Math.ceil(tileH));
      }
    }
    ctx.restore();
    return true;
  }

  getFlame(time) {
    const frames = [this.ext.flame_1, this.ext.flame_2, this.ext.flame_3].filter(Boolean);
    if (frames.length > 0) {
      return frames[Math.floor(time * 9) % frames.length];
    }
    return this.ext.flame || null;
  }

  drawCover(ctx, img, w, h) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return false;
    const ir = img.naturalWidth / img.naturalHeight;
    const cr = w / h;
    let dw = w, dh = h, dx = 0, dy = 0;
    if (ir > cr) {
      dh = h;
      dw = h * ir;
      dx = (w - dw) / 2;
    } else {
      dw = w;
      dh = w / ir;
      dy = (h - dh) / 2;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }
}

export function drawBalloonSymbol(ctx, recognizer, symId, cx, cy, r, color = '#ffffff', outlineColor = null) {
  const pts = recognizer.getPreviewPoints(symId);
  const baseWidth = Math.max(2.3, r * 0.19);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = cx + ((p.x - 50) / 50) * (r * 0.58);
    const y = cy + ((p.y - 50) / 50) * (r * 0.58);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });

  if (outlineColor) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = baseWidth + 2.8;
    ctx.stroke();
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 3;
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = baseWidth;
  ctx.stroke();
  ctx.restore();
}
