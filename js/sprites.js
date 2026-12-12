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

// Pháp sư 20x24 có mũ cong, áo choàng 3 sắc độ, râu dài & gậy pha lê (trạng thái đứng & niệm phép)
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

// Hiệp sĩ 16x15 có giáp bóng, mào đỏ, kiếm & khiên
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

const FROG_ROWS = [
  '.OO....OO.',
  'OGWO..OGWO',
  'OGGGGGGGGO',
  'OGLLLLLLGO',
  '.OGGGGGGO.',
  'OGG.OO.GGO'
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

export class SpriteBank {
  constructor() {
    this.wizards = {};
    this.knight = buildSprite(KNIGHT_ROWS, {
      O: '#111827', R: '#ef4444', M: '#94a3b8', L: '#cbd5e1',
      D: '#1e293b', G: '#fbbf24', W: '#e2e8f0', S: '#64748b'
    }, 2);
    this.eliteKnight = buildSprite(KNIGHT_ROWS, {
      O: '#140c24', R: '#c084fc', M: '#eab308', L: '#fef08a',
      D: '#1e1b4b', G: '#38bdf8', W: '#f8fafc', S: '#9333ea'
    }, 2);
    this.chest = buildSprite(CHEST_ROWS, { O: '#1c1208', G: '#e0a538', W: '#7c4724', Y: '#fef08a' }, 2);
    this.potion = buildSprite(POTION_ROWS, { O: '#0f172a', C: '#c28b5a', G: '#cbd5e1', P: '#38bdf8', W: '#e0f2fe' }, 2);
    this.frog = buildSprite(FROG_ROWS, { O: '#0f291a', G: '#4ade80', W: '#ffffff', L: '#bbf7d0' }, 2);
    this.dragon = buildSprite(DRAGON_ROWS, { O: '#2b0a0a', R: '#ef4444', Y: '#fde047' }, 4);
    this.boss = buildSprite(BOSS_ROWS, { O: '#090414', P: '#7e22ce', G: '#f59e0b', D: '#1e1b4b', R: '#f43f5e', E: '#fde047' }, 4);
  }

  getWizard(wiz, casting = false) {
    const key = `${wiz.id}_${casting ? 'cast' : 'idle'}`;
    if (!this.wizards[key]) {
      const crystal = wiz.id === 'pyro' ? '#ff924c' : (wiz.id === 'chrono' ? '#67e8f9' : (wiz.id === 'chaos' ? '#e879f9' : '#60a5fa'));
      this.wizards[key] = buildSprite(
        casting ? WIZ_CAST : WIZ_IDLE,
        {
          O: '#0b1020',
          H: wiz.palette.hat,
          R: wiz.palette.robe,
          L: lightenHex(wiz.palette.robe, 40),
          T: wiz.palette.trim,
          S: '#f1c29b',
          K: '#0f172a',
          B: '#cbd5e1',
          W: '#f8fafc',
          D: '#1e293b',
          G: crystal,
          C: '#ffffff'
        },
        2.5
      );
    }
    return this.wizards[key];
  }
}

export function drawBalloonSymbol(ctx, recognizer, symId, cx, cy, r, color = '#ffffff') {
  const pts = recognizer.getPreviewPoints(symId);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.3, r * 0.19);
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 3;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = cx + ((p.x - 50) / 50) * (r * 0.58);
    const y = cy + ((p.y - 50) / 50) * (r * 0.58);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}
