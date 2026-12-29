import { createPose, positionPose, drawPose } from './animation.js';

export const actions = {
  idle: ['Lơ lửng', 4],
  aim: ['Ngắm bắn', 2.4],
  fire: ['Bắn plasma', 2.2],
  guard: ['Dựng khiên', 2.8],
  hit: ['Trúng đòn', 1.1],
  overload: ['Quá tải', 2.4],
  break: ['Vỡ giáp', 2],
  fall: ['Rơi tự do', 2.4]
};

const folder = new URL('../assets/enemies/inquisitor/purifier/', import.meta.url);
async function json(path) {
  const response = await fetch(new URL(path, folder));
  if (!response.ok) throw new Error(path);
  return response.json();
}
async function image(path) {
  const img = new Image();
  img.src = new URL(path, folder).href;
  await img.decode();
  return img;
}

// Share decoded atlases. Each puppet owns its transforms and core selection.
let assets;
export async function loadPurifier() {
  assets ??= Promise.all([json('parts/purifier_rig.json'), json('equipment/equipment_rig.json'),
    image('parts/purifier_atlas.png'), image('equipment/equipment_atlas.png'), image('equipment/core_states.png')]);
  const [base, gear, body, kit, cores] = await assets;
  const layer = (part, atlas, img) => ({ ...part, clip: { image: img, width: atlas.width,
    height: atlas.height, columns: atlas.columns, first: part.first, count: 1, fps: 1 } });
  const parts = [{ id: 'root' }, ...base.parts.map(p => layer(p, base, body)), ...base.sockets,
    ...gear.parts.map(p => layer(p, gear, kit)), ...gear.sockets];
  const pose = createPose({ parts });
  const order = new Map(gear.drawOrder.map(id => [id, pose.get(id)]));
  for (const id of ['chestCore', 'coreLeft', 'coreRight']) {
    const n = pose.get(id);
    n.variants = { normal: n.part };
    for (const key of ['cracked', 'overload']) {
      const alt = gear.cores[key][id === 'chestCore' ? 0 : 1];
      n.variants[key] = layer({ ...n.part, ...alt }, gear.cores, cores);
    }
  }
  return { pose, order, height: base.designHeight };
}

const clamp = x => Math.max(0, Math.min(1, x));
function ramp(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

// Absolute time makes replay and scrubbing independent of frame rate.
export function drawPurifier(ctx, puppet, action, time, x, y, height, joints = false, cores = null, duel = false, brace = 0) {
  if (cores && !cores.defeated && !cores.canUse(action)) action = 'idle';
  const { pose, order } = puppet;
  const get = id => pose.get(id);
  const t = time, scale = height / puppet.height;
  const fire = action === 'fire', guard = action === 'guard', fall = action === 'fall';
  const broken = action === 'break' || fall;
  const recoil = fire && t >= 1.2 ? Math.exp(-12 * (t - 1.2)) : 0;
  const aim = fire || action === 'aim' ? ramp(t / 0.55) * ramp((actions[action][1] - t) / 0.5) : 0;
  const block = guard ? ramp(t / 0.5) * ramp((2.8 - t) / 0.45) : 0;
  const charge = fire ? ramp((t - 0.42) / 0.76) * (t < 1.2 ? 1 : recoil) : 0;
  const impact = action === 'hit' || broken ? t - 0.23 : -1;
  const hit = impact < 0 ? 0 : Math.exp(-6 * impact) * Math.sin(impact * 26);
  const heat = action === 'overload' ? ramp(t * 2) * ramp((2.4 - t) * 2) : 0;
  const drop = fall ? clamp((t - 0.62) / 1.16) ** 2 : 0;
  const phase = t * Math.PI * 0.5;
  for (const n of pose.values()) {
    const hp = cores?.hp[n.part.id];
    if (n.variants) n.part = n.variants[hp === 1 || (broken && impact >= 0) ? 'cracked' : heat > 0.35 ? 'overload' : 'normal'];
    n.clip = n.part.clip;
    n.angle = n.part.angle || 0;
    n.x = n.y = 0;
    n.scaleX = n.part.scaleX ?? 1;
    n.scaleY = n.part.scaleY ?? 1;
    n.hidden = hp === 0;
  }
  const root = get('root');
  root.y = Math.sin(phase * 2) * 6 - hit * 13 - recoil * 6 + drop * 485;
  root.x = hit * 13 + heat * Math.sin(t * 82) * 2;
  root.angle = Math.sin(phase) * 0.026 + hit * 0.19 + drop * 3.7;
  get('helmet').angle = 0.085 * Math.sin(phase) - aim * 0.13 + 0.12 * block;
  get('helmet').x = 3 * Math.sin(phase) - 4 * aim;
  get('helmet').y = 3 * aim + 2 * Math.cos(phase * 2);
  get('cape').angle = 0.07 * Math.sin(phase * 3) - 0.1 * hit;
  get('cape').scaleX *= 1 + 0.06 * Math.sin(phase * 4);
  get('tabard').angle = 0.08 * Math.cos(phase * 3);
  for (const [side, sign] of [['Left', -1], ['Right', 1]]) {
    get('leg' + side).angle = -sign * (0.045 + drop * 0.36) + Math.sin(phase * 2 + sign * 0.5) * 0.055;
    get('leg' + side).y = sign * Math.cos(phase * 2) * 4;
    const jet = get('jet' + side);
    jet.scaleY *= (1 + 0.19 * Math.sin(phase * 26 + sign) + heat * 0.5) * (fall ? 1 - ramp(impact * 4) : 1);
    jet.hidden = jet.scaleY < 0.03;
    get('pod' + side).y = 3 * Math.sin(phase * 24 + sign);
    get('shoulder' + side).y = 2 * Math.sin(phase * 2 + sign);
  }
  get('armLeft').angle = (duel ? 0.06 : 0.27) * aim + recoil * 0.09 - hit * 0.18;
  get('pistol').angle += aim * (duel ? -0.14 : 0.24) + recoil * 0.11;
  get('armRight').angle = block * 0.49 + hit * 0.17;
  get('armRight').y = -24 * block;
  get('shield').angle = -0.49 * block;
  if(brace){
    get('armLeft').y+=45*brace;
    get('pistol').angle-=.5*brace;
    root.y+=19*brace;
  }
  if (cores?.hp.coreLeft === 0) {
    get('pistol').angle -= 0.36;
    get('armLeft').angle = -0.08;
  }
  if (cores?.hp.coreRight === 0) {
    get('armRight').angle = -0.16;
    get('shield').y = 58;
    get('shield').angle = 0.18;
  }
  if (broken && impact >= 0) {
    for (const id of ['shoulderRight', 'shield', ...(fall ? ['podLeft','podRight'] : [])]) {
      const n = get(id), side = id === 'podLeft' ? -1 : 1;
      const a = Math.max(0, impact - (id === 'shield' ? 0.12 : 0));
      n.x += side * a * (n.parent.part.id === 'root' ? 100 : 280);
      n.y += a * (450 * a - 134) / n.parent.scaleY;
      n.angle += side * a * 4;
      n.hidden = a > 0.85;
    }
  }
  positionPose(pose, x, y, scale, 0);
  drawPose(ctx, order);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const at = (id, paint) => {
    const n = get(id);
    if (!n.visible) return;
    ctx.save();
    ctx.translate((n.worldX - x) / scale, (n.worldY - y) / scale);
    paint(n);
    ctx.restore();
  };
  for (const id of ['chestCore', 'coreLeft', 'coreRight']) {
    at(id, () => glow(ctx, id === 'chestCore' ? 40 : 24, heat ? '#ff581a' : '#a2ff2c',
      broken ? 0.08 : 0.3 + heat * 0.4 + Math.sin(phase * 4) * 0.13));
  }
  if (block) at('shield', () => drawField(ctx, block, t));
  if (aim && !duel) at('muzzle', n => {
    // The barrel runs from the energy chamber to the bore, offset from the hand.
    ctx.rotate(Math.atan2(-139 * n.b + 194 * n.d, -139 * n.a + 194 * n.c));
    ctx.fillStyle = 'rgba(169,255,65,' + aim * 0.65 + ')';
    ctx.fillRect(0, -1, 700, 2);
    if (charge) glow(ctx, 46 * charge, '#adff39', charge);
    if (fire && t >= 1.2 && t < 1.55) {
      ctx.fillStyle = '#dcff91';
      ctx.fillRect(0, -5 * recoil, 700, 10 * recoil);
      ctx.translate((t - 1.2) * 1450, 0);
      glow(ctx, 33, '#b6ff25', 1);
      ctx.fillStyle = '#fff'; ctx.fillRect(-20, -4, 32, 8);
    }
  });
  if (impact >= 0 && impact < 0.5) at('chestCore', () => {
    glow(ctx, 84, '#ff813c', Math.exp(-14 * impact));
    ctx.globalAlpha = 1 - impact * 2;
    for (let i = 1; i <= 20; i++) {
      const a = i * 2.4, d = 16 + impact * (120 + i * 12);
      ctx.fillStyle = i % 2 ? '#ff9232' : '#fff6b3';
      ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d + impact ** 2 * 210, 5, 3);
    }
  });
  if (joints) for (const id of pose.keys()) at(id, () => {
    ctx.fillStyle = '#32f9ff'; ctx.fillRect(-3,-3,6,6);
  });
  ctx.restore();
}

function glow(ctx, radius, color, intensity) {
  const g = ctx.createRadialGradient(0,0,0,0,0,radius);
  g.addColorStop(0, color); g.addColorStop(1, color + '00');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = intensity;
  ctx.fillStyle = g;
  ctx.fillRect(-radius,-radius,radius * 2,radius * 2);
  ctx.restore();
}

function drawField(ctx, block, t) {
  ctx.scale(block, block);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.lineTo(Math.sin(a) * 135, -Math.cos(a) * 144);
  }
  ctx.closePath();
  ctx.fillStyle = '#87ff312e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#caff71'; ctx.stroke();
  ctx.clip();
  ctx.lineWidth = 1; ctx.strokeStyle = '#daffab65';
  for (let i = -4; i <= 4; i++) for (let j = -6; j <= 6; j++) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3;
      ctx.lineTo(i * 31.18 + (j % 2) * 15.59 + Math.sin(a) * 18, j * 27 - Math.cos(a) * 18);
    }
    ctx.closePath(); ctx.stroke();
  }
  ctx.fillStyle = '#d5ff9777';
  ctx.fillRect(-140, 144 - (t * 210) % 288, 280, 4);
}
