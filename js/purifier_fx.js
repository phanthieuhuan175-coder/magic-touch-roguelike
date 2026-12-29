const tau = 2 * Math.PI;

// Effects sample the encounter clock. Drawing a paused frame creates no particles.
export function drawGate(ctx, x, y, size, age) {
  const t = age / .86;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 90, size / 90);
  ctx.globalAlpha *= Math.min(1, (1 - t) * 3);
  const radius = 48 + 8 * Math.sin(Math.PI * t);
  ctx.fillStyle = '#071c28dc';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    ctx.strokeStyle = i % 3 ? '#8dda47' : '#fff5b5';
    ctx.lineWidth = i % 3 ? 2 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, a + t, a + t + .39);
    ctx.stroke();
    ctx.strokeStyle = '#6affc6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 5, a - t, a - t + .27);
    ctx.stroke();
    ctx.fillStyle = '#cbff7b';
    const d = radius + 4 + 14 * (1 - t);
    ctx.fillRect(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), 3, 3);
  }
  ctx.restore();
}

export function drawDamage(ctx, pose, p) {
  ctx.save();
  for (const id of ['coreLeft', 'coreRight', 'chestCore']) {
    const node = pose.get(id);
    const hp = p.cores.hp[id];
    if (p.hitAge < .22 && p.hitPart === id) {
      const t = p.hitAge / .22;
      ctx.strokeStyle = hp ? '#fff59c' : '#ff8637';
      ctx.lineWidth = 3 - 2 * t;
      ctx.beginPath();
      ctx.arc(node.worldX, node.worldY, 8 + 16 * t, 0, tau);
      ctx.stroke();
    }
    if (hp === 2 || p.freeze > 0) continue;
    const sign = id === 'coreLeft' ? -1 : 1;
    for (let i = 0; i < 7; i++) {
      const t = (p.age * (hp ? 2.2 : 1.6) + i / 7) % 1;
      const dx = sign * (3 + t * (9 + i % 3 * 4));
      const dy = (i % 3 - 1) * 4 - t * (hp ? 11 : 22);
      ctx.fillStyle = hp ? (i % 2 ? '#b6ff34' : '#e5ffba') :
        t > .68 ? '#797381a8' : t < .32 ? '#ffed83' : '#ff622a';
      const s = hp ? 2 : t > .68 ? 4 : 3;
      ctx.fillRect(Math.round(node.worldX + dx), Math.round(node.worldY + dy), s, s);
    }
  }
  ctx.restore();
}

export function drawCollapse(ctx, x, y, size, age) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 90, size / 90);
  if (age < .42) {
    const t = age / .42;
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(-34 * (1 - t), -2, 68 * (1 - t), 4);
    ctx.fillRect(-2, -26 * (1 - t), 4, 52 * (1 - t));
    ctx.strokeStyle = '#d9ff77';
    ctx.lineWidth = 4 * (1 - t);
    ctx.beginPath();
    ctx.arc(0, 0, 8 + 56 * t, 0, tau);
    ctx.stroke();
  }
  ctx.globalAlpha *= Math.max(0, Math.min(1, (1.1 - age) * 3));
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, d = (60 + i % 5 * 18) * age;
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d + age * (162 * age - 58));
    ctx.rotate(a + age * (i % 2 ? -7 : 9));
    ctx.fillStyle = '#180f25'; ctx.fillRect(-5, -3, 10, 6);
    ctx.fillStyle = '#80667b'; ctx.fillRect(-4, -2, 8, 4);
    ctx.fillStyle = i % 3 ? '#ffb54f' : '#bcff52'; ctx.fillRect(-4, -2, 8, 1);
    ctx.restore();
  }
  ctx.restore();
}
