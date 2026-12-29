// Render-only state. Positions, damage and the lifetime of actors belong to the game.
export function frameIndex(clip, time) {
  const frame = Math.floor(Math.max(0, time) * clip.fps);
  return clip.loop === false ? Math.min(frame, clip.count - 1) : frame % clip.count;
}

// Each part is placed at its parent's pivot, in design pixels. Parts are ordered
// parent first. A part without an image is a socket (weapon, muzzle, etc.).
export function createPose(rig) {
  const pose = new Map();
  for (const part of rig.parts) {
    if (pose.has(part.id) || (part.parent && !pose.has(part.parent))) {
      throw new Error('Invalid rig hierarchy at ' + part.id);
    }
    pose.set(part.id, { part, parent: pose.get(part.parent), angle: 0, x: 0, y: 0,
      scaleX: 1, scaleY: 1, hidden: false, detached: false, clip: null, time: 0 });
  }
  return pose;
}

// Compose transforms in game coordinates, independent of camera shake and DPR.
export function positionPose(pose, x, y, scale, rotation = 0) {
  const cos = Math.cos(rotation) * scale, sin = Math.sin(rotation) * scale;
  for (const node of pose.values()) {
    const p = node.parent;
    const a = p?.a ?? cos, b = p?.b ?? sin, c = p?.c ?? -sin, d = p?.d ?? cos;
    const dx = (node.part.x ?? 0) + node.x, dy = (node.part.y ?? 0) + node.y;
    node.worldX = (p?.worldX ?? x) + a * dx + c * dy;
    node.worldY = (p?.worldY ?? y) + b * dx + d * dy;
    node.visible = !node.detached && !node.hidden && (!p || p.visible);
    const co = Math.cos(node.angle), si = Math.sin(node.angle);
    node.a = (a * co + c * si) * node.scaleX;
    node.b = (b * co + d * si) * node.scaleX;
    node.c = (c * co - a * si) * node.scaleY;
    node.d = (d * co - b * si) * node.scaleY;
  }
}

function drawNode(ctx, node, x, y) {
  const { part, clip } = node;
  const image = clip?.image ?? part.image;
  if (!image) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.transform(node.a, node.b, node.c, node.d, x, y);
  const left = -(part.pivotX ?? 0), top = -(part.pivotY ?? 0);
  if (clip) {
    const { width, height, columns = clip.count } = clip;
    const frame = (clip.first ?? 0) + frameIndex(clip, node.time);
    ctx.drawImage(image, frame % columns * width, Math.floor(frame / columns) * height,
      width, height, left, top, width, height);
  } else {
    ctx.drawImage(image, left, top);
  }
  ctx.restore();
}

export function drawPose(ctx, pose) {
  for (const node of pose.values()) {
    if (node.visible && !node.detached) drawNode(ctx, node, node.worldX, node.worldY);
  }
}

// Cut the existing 160 px artwork once, keeping an overlap under each shoulder.
function knightRig(image) {
  const canvas = () => {
    const layer = document.createElement('canvas');
    layer.width = layer.height = 160;
    return layer;
  };
  const body = canvas(), torso = body.getContext('2d');
  torso.drawImage(image, 0, 0);
  const parts = [{ id: 'root' }];
  for (const side of [-1, 1]) {
    const wing = canvas(), ctx = wing.getContext('2d');
    const path = new Path2D();
    const px = x => side < 0 ? x : 160 - x;
    path.moveTo(px(0), 26);
    path.lineTo(px(57), 26); path.lineTo(px(56), 57);
    path.lineTo(px(61), 65); path.lineTo(px(48), 79);
    path.lineTo(px(45), 95); path.lineTo(px(34), 103);
    path.lineTo(px(0), 103); path.closePath();
    ctx.clip(path);
    ctx.drawImage(image, 0, 0);
    torso.save();
    torso.clip(path);
    torso.clearRect(side < 0 ? 0 : 110, 0, 50, 160);
    torso.clearRect(side < 0 ? 0 : 103, 0, 57, 59);
    torso.restore();
    parts.push({ id: side < 0 ? 'leftWing' : 'rightWing', parent: 'root',
      image: wing, x: side * 26, y: -14, pivotX: px(54), pivotY: 66 });
  }
  parts.push({ id: 'body', parent: 'root', image: body, pivotX: 80, pivotY: 80 });
  return { parts };
}

export class CharacterAnimation {
  constructor(sprites) {
    this.sprites = sprites;
    this.rigs = new WeakMap();
    this.reset();
  }

  reset() {
    this.actors = new WeakMap();
    this.fragments = [];
    this.clock = 0;
  }

  bind(actor, rig) {
    const state = { pose: createPose(rig), time: 0, hitUntil: 0, name: null };
    this.actors.set(actor, state);
    this.play(actor, 'idle');
    return state;
  }

  // Repeated calls from a game state do not rewind its clip. Use restart for hits.
  play(actor, name, restart = false) {
    const state = this.actors.get(actor);
    if (!state || (state.name === name && !restart)) return;
    state.name = name;
    for (const node of state.pose.values()) {
      const clips = node.part.clips;
      if (!clips) continue;
      const clip = clips[name] ?? clips.idle;
      if (clip !== node.clip || restart) node.time = 0;
      node.clip = clip;
    }
  }

  knight(actor) {
    let state = this.actors.get(actor);
    if (state) return state;
    const key = actor.kind === 'elite' ? 'elite_knight' : 'knight';
    const image = this.sprites.ext[key];
    if (image?.naturalWidth !== 160 || image.naturalHeight !== 160) return null;
    if (!this.rigs.has(image)) this.rigs.set(image, knightRig(image));
    state = this.bind(actor, this.rigs.get(image));
    state.time = actor.bob || 0;
    return state;
  }

  hit(actor) {
    const state = this.actors.get(actor);
    if (state) {
      state.hitUntil = this.clock + 0.18;
      this.play(actor, 'hit', true);
    }
  }

  fall(actor, falling) {
    const state = this.actors.get(actor);
    if (state) {
      this.actors.set(falling, state);
      this.actors.delete(actor);
      this.play(falling, 'fall');
    }
  }

  breakPart(actor, id, vx, vy) {
    const node = this.actors.get(actor)?.pose.get(id);
    if (!node?.visible || node.detached || !(node.clip?.image || node.part.image)) return;
    node.detached = true;
    node.visible = false;
    if (this.fragments.length >= 32) this.fragments.shift();
    this.fragments.push({ node: { ...node, parent: null }, x: node.worldX, y: node.worldY, vx, vy, age: 0 });
  }

  update(dt, run) {
    this.clock += dt;
    for (const actor of run.enemies) this.advance(actor, dt);
    for (const actor of run.falling) this.advance(actor, dt);
    if (run.boss) this.advance(run.boss, dt);
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const f = this.fragments[i];
      f.age += dt;
      if (f.age >= 0.32) this.fragments.splice(i, 1);
    }
  }

  advance(actor, dt) {
    const state = this.actors.get(actor);
    if (!state || actor.frozen > 0 || actor.petrified > 0 || actor.frog) return;
    if (state.name === 'hit' && this.clock >= state.hitUntil) this.play(actor, 'idle');
    state.time += dt;
    for (const node of state.pose.values()) if (node.clip) node.time += dt;
  }

  drawFragments(ctx) {
    for (const { node, x, y, vx, vy, age } of this.fragments) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha *= 1 - age / 0.32;
      ctx.translate(x + vx * age, y + vy * age + 350 * age * age);
      ctx.rotate(Math.sign(vx) * age * 8);
      drawNode(ctx, node, 0, 0);
      ctx.restore();
    }
  }

  drawKnight(ctx, actor, height, falling = false) {
    const state = this.knight(actor);
    if (!state) {
      const key = actor.kind === 'elite' ? 'elite_knight' : 'knight';
      this.sprites.draw(ctx, this.sprites.getEntity(key), actor.x, actor.y, height, { rot: actor.rot || 0 });
      return;
    }
    const { pose, time } = state;
    const root = pose.get('root');
    const rigid = actor.frozen > 0 || actor.petrified > 0;
    const recoil = rigid || falling ? 0 : Math.max(0, (state.hitUntil - this.clock) / 0.18);
    const flap = Math.sin(time * (actor.kind === 'elite' ? 6 : 8));
    root.angle = 0.035 * Math.sin(time * 2.4) + recoil * 0.19;
    root.y = 3 * Math.sin(time * 3) - recoil * 9;
    for (const id of ['leftWing', 'rightWing']) {
      const wing = pose.get(id);
      wing.angle = (id === 'leftWing' ? -1 : 1) * (falling ? 0.65 : flap * 0.23 - recoil * 0.22);
      wing.scaleX = falling ? 0.65 : 0.94 + 0.09 * flap;
    }
    positionPose(pose, actor.x, actor.y, height / 160, actor.rot || 0);
    drawPose(ctx, pose);
  }
}
