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

const WIZARD_ROWS = [
  '......HH......',
  '.....HHHH.....',
  '....HHHHHH....',
  '...HHHHHHHH...',
  '..TTTTTTTTTT..',
  '.HHHHHHHHHHHH.',
  '....SSSSSS....',
  '...SKSKSSKS...',
  '....BBBBBB....',
  '...BRRRRRRB...',
  '..WRRRRRRRRW..',
  '..W.RRRRRR.W..',
  '....RTTTTT....',
  '....RRRRRR....',
  '...RRR..RRR...',
  '...DD....DD...'
];

const KNIGHT_ROWS = [
  '....MMMM....',
  '...MMMMMM...',
  '...MDDDDM...',
  '...MMEEMM...',
  '....MMMM....',
  '..SMMMMMMS..',
  '.SSMMMMMMSS.',
  '..MMRRRRMM..',
  '...MMMMMM...',
  '...MM..MM...',
  '..DD....DD..'
];

const CHEST_ROWS = [
  '.GGGGGGGGGG.',
  'GWWWWWWWWWWG',
  'GWWGGGGGGWWG',
  'GGGGYYYYGGGG',
  'GWWGGGGGGWWG',
  'GWWWWWWWWWWG',
  '.GGGGGGGGGG.'
];

const POTION_ROWS = [
  '...CCC...',
  '...CCC...',
  '....G....',
  '..GGGGG..',
  '.GPPPPMG.',
  '.GPPPPPG.',
  '.GPPPPPG.',
  '..GGGGG..'
];

const FROG_ROWS = [
  '.GG....GG.',
  'GWG....GWG',
  'GGGGGGGGGG',
  'GLLLLLLLLG',
  '.GGGGGGGG.',
  'GG..GG..GG'
];

const DRAGON_ROWS = [
  '.....RRR......',
  '....RRRRR..OO.',
  '..RRRRRRRROOO.',
  '.RRYRRRRRROO..',
  'RRRRRRRRRR....',
  '..RRRRRR......',
  '....RR..RR....'
];

const BOSS_ROWS = [
  '....PPPPPP....',
  '..PPPPPPPPPP..',
  '.PPGGGGGGGGPP.',
  'PPGGDDDDDDGGPP',
  'PPGDRE..ERDGPP',
  'PPGGDDDDDDGGPP',
  '.PPPGGGGGGPPP.',
  '..PPPPPPPPPP..',
  '.PPP.PPPP.PPP.',
  'PP...PPPP...PP'
];

export class SpriteBank {
  constructor() {
    this.wizards = {};
    this.knight = buildSprite(KNIGHT_ROWS, { M: '#9aa7bc', D: '#293244', E: '#ff5d73', S: '#cbd5e1', R: '#d9534f' }, 2);
    this.eliteKnight = buildSprite(KNIGHT_ROWS, { M: '#f0b858', D: '#241933', E: '#38bdf8', S: '#fde68a', R: '#9333ea' }, 2);
    this.chest = buildSprite(CHEST_ROWS, { G: '#d49a3a', W: '#6e4023', Y: '#fff08a' }, 2);
    this.potion = buildSprite(POTION_ROWS, { C: '#c28b5a', G: '#cbd5e1', P: '#38bdf8', M: '#e0f2fe' }, 2);
    this.frog = buildSprite(FROG_ROWS, { G: '#4ade80', W: '#ffffff', L: '#bbf7d0' }, 2);
    this.dragon = buildSprite(DRAGON_ROWS, { R: '#ef4444', O: '#fb923c', Y: '#fde047' }, 4);
    this.boss = buildSprite(BOSS_ROWS, { P: '#7e22ce', G: '#f59e0b', D: '#1e1b4b', R: '#f43f5e', E: '#fde047' }, 4);
  }

  getWizard(wiz) {
    if (!this.wizards[wiz.id]) {
      this.wizards[wiz.id] = buildSprite(
        WIZARD_ROWS,
        {
          H: wiz.palette.hat,
          R: wiz.palette.robe,
          T: wiz.palette.trim,
          S: '#f1c29b',
          K: '#1a202c',
          B: '#e2e8f0',
          W: '#fbbf24',
          D: '#1e293b'
        },
        3
      );
    }
    return this.wizards[wiz.id];
  }
}

// Vẽ ký hiệu rõ nét lên quả bóng bay (khớp 100% với mẫu vẽ)
export function drawBalloonSymbol(ctx, recognizer, symId, cx, cy, r, color = '#ffffff') {
  const pts = recognizer.getPreviewPoints(symId);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.4, r * 0.19);
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 3;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = cx + ((p.x - 50) / 50) * (r * 0.62);
    const y = cy + ((p.y - 50) / 50) * (r * 0.62);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}