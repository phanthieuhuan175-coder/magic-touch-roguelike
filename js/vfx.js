export class VFXSystem {
  constructor() {
    this.particles = [];
    this.beams = [];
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

  burst(x, y, color, count = 12, speed = 130) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 25,
        g: 220,
        size: 2 + Math.floor(Math.random() * 3),
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        glow: Math.random() < 0.65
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

  beam(x1, y1, x2, y2, color, jagged = false, life = 0.24) {
    this.beams.push({ x1, y1, x2, y2, color, jagged, life, maxLife: life });
  }

  floatText(x, y, text, color = '#ffffff', size = 13) {
    this.texts.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  update(dt) {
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
