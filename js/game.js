import {
  REGULAR_SYMBOLS, TRAP_SYMBOL, SPELLS, WIZARDS,
  CARDS, RELICS, ENCHANTS, DEFAULT_SETTINGS
} from './config.js';
import { GestureRecognizer, drawGesturePreview } from './gestures.js';
import { SpriteBank, drawBalloonSymbol } from './sprites.js';
import { SoundEngine } from './audio.js';
import { VFXSystem } from './vfx.js';

const SAVE_META_KEY = 'mt_meta_v1';
const SAVE_RUN_KEY = 'mt_run_v1';
const SAVE_SET_KEY = 'mt_settings_v1';

const SPELL_MAP = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
const SYM_MAP = Object.fromEntries([...REGULAR_SYMBOLS, TRAP_SYMBOL].map((s) => [s.id, s]));
const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));

class ArcaneTouchGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.recognizer = new GestureRecognizer();
    this.sprites = new SpriteBank();
    this.sfx = new SoundEngine();
    this.vfx = new VFXSystem();

    this.meta = this.loadJSON(SAVE_META_KEY, {
      gold: 0,
      highScore: 0,
      unlockedWizards: ['apprentice'],
      selectedWizard: 'apprentice',
      equippedSpells: ['lightning', 'hourglass', 'fire']
    });
    this.settings = this.loadSettings();
    this.sfx.enabled = this.settings.sfx;

    this.state = 'TITLE'; // TITLE | PLAYING | MODAL | SETTINGS | GAMEOVER
    this.prevState = 'TITLE';
    this.w = 360;
    this.h = 640;
    this.groundY = 568;
    this.time = 0;

    // Trạng thái vẽ cảm ứng
    this.drawing = false;
    this.stroke = [];
    this.drawStart = 0;
    this.drawSlowTimer = 0;
    this.activePointer = null;

    this.run = null;
    this.bindUI();
    this.bindCanvas();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.renderTitleScreen();
    this.registerSW();

    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.tick(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : structuredClone(fallback);
    } catch {
      return structuredClone(fallback);
    }
  }

  loadSettings() {
    const s = this.loadJSON(SAVE_SET_KEY, DEFAULT_SETTINGS);
    s.cheats = { ...DEFAULT_SETTINGS.cheats, ...(s.cheats || {}) };
    return s;
  }

  saveMeta() {
    localStorage.setItem(SAVE_META_KEY, JSON.stringify(this.meta));
  }

  saveSettings() {
    localStorage.setItem(SAVE_SET_KEY, JSON.stringify(this.settings));
  }

  saveRunState() {
    if (!this.run) return;
    const snap = {
      wave: this.run.wave,
      score: this.run.score,
      gold: this.run.gold,
      hp: this.run.hp,
      maxHp: this.run.maxHp,
      mana: this.run.mana,
      wizardId: this.run.wizardId,
      equippedSpells: this.run.equippedSpells,
      cards: this.run.cards,
      relics: this.run.relics,
      enchants: this.run.enchants,
      cheated: this.run.cheated,
      nextElite: this.run.nextElite
    };
    localStorage.setItem(SAVE_RUN_KEY, JSON.stringify(snap));
  }

  clearRunSave() {
    localStorage.removeItem(SAVE_RUN_KEY);
  }

  vibrate(pattern) {
    if (this.settings.haptics && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = 360;
    this.h = Math.max(520, Math.min(820, Math.round(360 * (rect.height / Math.max(1, rect.width)))));
    this.groundY = this.h - 62;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  // ==================== UI & MENU ====================
  bindUI() {
    const $ = (id) => document.getElementById(id);
    $('btn-play').onclick = () => { this.sfx.unlock(); this.startNewRun(); };
    $('btn-continue').onclick = () => { this.sfx.unlock(); this.continueSavedRun(); };
    $('btn-settings').onclick = () => this.openSettings('general');
    $('btn-title-settings').onclick = () => this.openSettings('general');
    $('btn-close-settings').onclick = () => this.closeSettings();
    $('btn-grimoire').onclick = () => this.openGrimoire();
    $('btn-title-grimoire').onclick = () => this.openGrimoire();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => this.renderSettingsTab(btn.dataset.tab);
    });
  }

  renderTitleScreen() {
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('sub-hud').classList.add('hidden');
    document.getElementById('spell-bar').classList.add('hidden');
    document.getElementById('title-screen').classList.remove('hidden');

    document.getElementById('meta-gold').textContent = `🪙 ${this.meta.gold}`;
    document.getElementById('meta-best').textContent = `🏆 Kỷ lục: ${this.meta.highScore}`;

    const saved = localStorage.getItem(SAVE_RUN_KEY);
    document.getElementById('btn-continue').classList.toggle('hidden', !saved);

    // Pháp sư
    const wList = document.getElementById('wizard-list');
    wList.innerHTML = '';
    for (const w of WIZARDS) {
      const unlocked = this.meta.unlockedWizards.includes(w.id);
      const sel = this.meta.selectedWizard === w.id;
      const btn = document.createElement('button');
      btn.className = `wiz-card ${sel ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
      btn.innerHTML = `
        <div class="wiz-title"><span>${w.name}</span><span>${unlocked ? (sel ? '✓' : '') : `🪙${w.cost}`}</span></div>
        <div class="wiz-desc">${w.desc}</div>`;
      btn.onclick = () => {
        this.sfx.unlock();
        if (unlocked) {
          this.meta.selectedWizard = w.id;
          this.saveMeta();
          this.renderTitleScreen();
        } else if (this.meta.gold >= w.cost) {
          this.meta.gold -= w.cost;
          this.meta.unlockedWizards.push(w.id);
          this.meta.selectedWizard = w.id;
          this.sfx.coin();
          this.saveMeta();
          this.renderTitleScreen();
        } else {
          this.sfx.trap();
        }
      };
      wList.appendChild(btn);
    }

    // Chọn 3 phép trang bị
    document.getElementById('equip-count').textContent = this.meta.equippedSpells.length;
    const spGrid = document.getElementById('loadout-spells');
    spGrid.innerHTML = '';
    for (const sp of SPELLS) {
      const eq = this.meta.equippedSpells.includes(sp.id);
      const card = document.createElement('button');
      card.className = `sp-pick ${eq ? 'equipped' : ''}`;
      const cv = document.createElement('canvas');
      cv.width = 34; cv.height = 34;
      drawGesturePreview(cv, this.recognizer, sp.id, sp.color);
      card.appendChild(cv);
      const label = document.createElement('span');
      label.textContent = sp.name;
      card.appendChild(label);
      card.onclick = () => {
        if (eq) {
          if (this.meta.equippedSpells.length > 1) {
            this.meta.equippedSpells = this.meta.equippedSpells.filter((id) => id !== sp.id);
          }
        } else {
          if (this.meta.equippedSpells.length >= 3) this.meta.equippedSpells.shift();
          this.meta.equippedSpells.push(sp.id);
        }
        this.saveMeta();
        this.renderTitleScreen();
      };
      spGrid.appendChild(card);
    }
  }

  // ==================== KHỞI TẠO & CHẠY VÁN ====================
  createRunObject(base = null) {
    const wiz = WIZARDS.find((w) => w.id === (base?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
    const anyCheat = this.isAnyCheatActive();
    return {
      wave: base?.wave || 1,
      score: base?.score || 0,
      gold: base?.gold || 0,
      hp: base?.hp ?? wiz.hp,
      maxHp: base?.maxHp ?? wiz.hp,
      mana: base?.mana ?? 40,
      wizardId: wiz.id,
      equippedSpells: base?.equippedSpells || [...this.meta.equippedSpells],
      cards: base?.cards || [],
      relics: base?.relics || [],
      enchants: base?.enchants || {},
      cheated: Boolean(base?.cheated || anyCheat),
      nextElite: Boolean(base?.nextElite),

      combo: 0,
      streak: 0,
      missShieldUsed: false,
      kaleidoCount: 0,
      brokenHourglassCd: 0,
      chaosTimer: 10,

      enemies: [],
      falling: [],
      hazards: [], // meteors, fireballs, dragon, firePatches, fogs
      boss: null,
      cooldowns: {},
      timers: {
        slow: 0,
        gunhat: 0,
        gunhatShot: 0,
        unicorn: 0,
        illusion: 0,
        kaleido: 0,
        midas: 0,
        barrier: 0,
        blizzard: 0,
        stun: 0,
        blackhole: 0
      },
      fireWall: 0,
      waveSpawned: 0,
      waveQuota: 8,
      spawnTimer: 0.6,
      waveClearDelay: 0
    };
  }

  startNewRun() {
    this.run = this.createRunObject();
    this.setupWave(1);
    this.enterPlaying();
  }

  continueSavedRun() {
    try {
      const snap = JSON.parse(localStorage.getItem(SAVE_RUN_KEY));
      this.run = this.createRunObject(snap);
      this.setupWave(this.run.wave);
      this.enterPlaying();
    } catch {
      this.startNewRun();
    }
  }

  enterPlaying() {
    this.state = 'PLAYING';
    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('sub-hud').classList.remove('hidden');
    document.getElementById('spell-bar').classList.remove('hidden');
    this.rebuildSpellBar();
    this.updateHUD();
  }

  hasCard(id) { return this.run && this.run.cards.includes(id); }
  hasRelic(id) { return this.run && this.run.relics.includes(id); }

  isAnyCheatActive() {
    const c = this.settings.cheats;
    return c.noCooldown || c.freeCastAll || c.godMode || Math.abs(c.timeScale - 1) > 0.01;
  }

  markCheated() {
    if (this.run) this.run.cheated = true;
    this.updateHUD();
  }

  setupWave(num) {
    const r = this.run;
    r.wave = num;
    r.enemies = [];
    r.falling = [];
    r.hazards = [];
    r.boss = null;
    r.waveSpawned = 0;
    r.waveClearDelay = 0;
    r.spawnTimer = 0.6;
    if (r.wizardId === 'pyro' && r.fireWall < 1) r.fireWall = 1;

    const isBoss = num % 5 === 0;
    if (isBoss) {
      r.waveQuota = 999; // kết thúc khi hạ Boss
      this.spawnBoss();
    } else {
      r.waveQuota = 7 + num * 3 + (r.nextElite ? 5 : 0);
    }

    this.vfx.floatText(
      this.w / 2,
      this.h * 0.38,
      isBoss ? `⚠ BOSS WAVE ${num} ⚠` : (r.nextElite ? `★ ELITE WAVE ${num}` : `WAVE ${num}`),
      isBoss ? '#ff7eb6' : '#ffd54f',
      20
    );
    this.saveRunState();
    this.updateHUD();
  }

  // ==================== SPAWN ĐỊCH & BOSS ====================
  availableBalloonSymbols() {
    const w = this.run.wave;
    return REGULAR_SYMBOLS.filter((s) => {
      if (s.minWave > w) return false;
      if (this.hasCard('dark_pact') && (s.id === 'Z' || s.id === 'O')) return false;
      return true;
    }).map((s) => s.id);
  }

  pickRandomSym() {
    const pool = this.availableBalloonSymbols();
    return pool[Math.floor(Math.random() * pool.length)];
  }

  makeBalloon(symId, type = 'normal') {
    return {
      sym: symId,
      type, // normal | ice | bomb | chameleon | trap
      hp: type === 'ice' ? 2 : 1,
      chamTimer: 2.5,
      ox: 0,
      oy: 0
    };
  }

  spawnEnemy(forceKind = null) {
    const r = this.run;
    const w = r.wave;
    const x = 44 + Math.random() * (this.w - 88);

    // Xác suất Rương / Bình thuốc
    let kind = forceKind || 'knight';
    if (!forceKind) {
      const roll = Math.random();
      if (roll < 0.08) kind = 'chest';
      else if (roll < 0.14) kind = 'potion';
      else if (r.nextElite || (w >= 4 && roll < 0.28)) kind = 'elite';
    }

    let count = 1;
    if (kind === 'knight' || kind === 'elite') {
      const maxB = Math.min(5, 1 + Math.floor(w / 2) + (kind === 'elite' ? 1 : 0));
      count = 1 + Math.floor(Math.random() * maxB);
      if (this.hasCard('dark_pact')) count = Math.min(6, count + 1);
    }

    const balloons = [];
    for (let i = 0; i < count; i++) {
      let type = 'normal';
      let sym = this.pickRandomSym();
      if (kind === 'knight' || kind === 'elite') {
        const tr = Math.random();
        if (w >= 2 && tr < (r.nextElite ? 0.24 : 0.13)) type = 'ice';
        else if (w >= 2 && tr < 0.22) type = 'bomb';
        else if (w >= 3 && tr < (r.nextElite ? 0.38 : 0.29)) type = 'chameleon';
        else if (w >= 3 && count >= 2 && i === count - 1 && tr < 0.34) {
          type = 'trap';
          sym = TRAP_SYMBOL.id;
        }
      }
      balloons.push(this.makeBalloon(sym, type));
    }

    const baseSpeed = 30 + Math.min(46, w * 4.2) + Math.random() * 10;
    r.enemies.push({
      kind,
      x,
      y: -36,
      vx: (Math.random() - 0.5) * 10,
      speed: baseSpeed * (kind === 'elite' ? 1.12 : 1),
      balloons,
      chilled: 0,
      frozen: 0,
      frog: 0,
      bob: Math.random() * Math.PI * 2
    });
  }

  spawnBoss() {
    const r = this.run;
    const tier = Math.floor(r.wave / 5);
    const maxHp = 3 + tier;
    r.boss = {
      x: this.w / 2,
      y: 92,
      dir: 1,
      hp: maxHp,
      maxHp,
      combo: this.generateBossCombo(3 + Math.min(2, tier - 1)),
      comboIdx: 0,
      minionTimer: 3.2,
      fogTimer: 5.5
    };
  }

  generateBossCombo(len) {
    const pool = this.availableBalloonSymbols();
    const out = [];
    for (let i = 0; i < len; i++) out.push(pool[Math.floor(Math.random() * pool.length)]);
    return out;
  }

  // ==================== CẢM ỨNG VẼ NÉT ====================
  bindCanvas() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.w,
        y: ((e.clientY - rect.top) / rect.height) * this.h
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'PLAYING') return;
      this.sfx.unlock();
      if (this.run.timers.stun > 0) return;
      this.activePointer = e.pointerId;
      this.canvas.setPointerCapture(e.pointerId);
      this.drawing = true;
      this.drawStart = performance.now();
      this.drawSlowTimer = 0.6;
      this.stroke = [getPos(e)];
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.drawing || e.pointerId !== this.activePointer) return;
      const p = getPos(e);
      const last = this.stroke[this.stroke.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 4) {
        this.stroke.push(p);
      }
    });

    const endStroke = (e) => {
      if (!this.drawing || e.pointerId !== this.activePointer) return;
      this.drawing = false;
      this.activePointer = null;
      const dur = (performance.now() - this.drawStart) / 1000;
      this.processStroke(this.stroke, dur);
      this.stroke = [];
    };

    this.canvas.addEventListener('pointerup', endStroke);
    this.canvas.addEventListener('pointercancel', endStroke);
  }

  processStroke(pts, dur) {
    const r = this.run;
    if (!r || pts.length < 2) return;

    // Xây dựng tập ký hiệu hợp lệ để tối ưu độ chính xác
    const allowed = new Set(REGULAR_SYMBOLS.map((s) => s.id));
    if (r.enemies.some((en) => en.balloons.some((b) => b.type === 'trap'))) {
      allowed.add(TRAP_SYMBOL.id);
    }
    if (this.settings.cheats.freeCastAll) {
      SPELLS.forEach((s) => allowed.add(s.id));
    } else {
      r.equippedSpells.forEach((id) => allowed.add(id));
    }

    const res = this.recognizer.recognize(pts, allowed);
    if (!res) {
      this.onDrawMiss();
      return;
    }

    const id = res.id;

    // 1. Kiểm tra nếu là Phép thuật (15 phép)
    if (SPELL_MAP[id]) {
      const ok = this.tryCastSpell(id);
      if (!ok) this.vfx.floatText(this.w / 2, this.groundY - 45, 'Chưa đủ Mana / Đang CD', '#ff99a3', 12);
      return;
    }

    // 2. Kiểm tra Bẫy Đầu Lâu (L)
    if (id === TRAP_SYMBOL.id) {
      this.sfx.trap();
      this.vibrate([40, 30, 60]);
      r.timers.stun = 1.0;
      r.enemies.forEach((e) => { e.y += 28; });
      this.vfx.addShake(10);
      this.vfx.addFlash('#ff4d6d', 0.35);
      this.vfx.floatText(this.w / 2, this.h * 0.45, '☠ BẪY! KHÓA TAY 1s', '#ff6b81', 16);
      this.onDrawMiss(true);
      return;
    }

    // 3. Ký hiệu bóng thường & Boss Combo
    let hitSomething = false;

    // Kiểm tra Boss Spell Combo
    if (r.boss && r.boss.combo[r.boss.comboIdx] === id) {
      hitSomething = true;
      r.boss.comboIdx++;
      this.sfx.pop(r.combo + 3);
      this.vfx.beam(this.w / 2, this.groundY - 24, r.boss.x, r.boss.y, '#c77dff', true, 0.25);
      if (r.boss.comboIdx >= r.boss.combo.length) {
        this.damageBoss(1);
      }
    }

    // Phá toàn bộ bóng khớp ký hiệu (tính cả hiệu ứng Illusion/Kaleidoscope)
    const hitCount = this.popBySymbol(id);
    if (hitCount > 0) hitSomething = true;

    if (hitSomething) {
      r.combo += Math.max(1, hitCount);
      r.streak += Math.max(1, hitCount);
      r.missShieldUsed = false;

      // Yểm bùa từ Lò rèn ký hiệu
      this.triggerSymbolEnchant(id);

      // Thẻ Nét chí mạng (vẽ nhanh < 0.35s)
      if (this.hasCard('swift_pulse') && dur < 0.35) {
        this.pushAllEnemiesUp(24, '#a986f5');
      }
      // Thẻ Khô máu (50% đẩy lùi toàn màn hình)
      if (this.hasCard('glass_cannon') && Math.random() < 0.5) {
        this.pushAllEnemiesUp(32, '#ff6b81');
      }
      // Thẻ Hồi tường lửa sau 30 bóng liên tiếp
      if (this.hasCard('flame_streak') && r.streak >= 30) {
        r.streak = 0;
        r.fireWall = Math.min(2, r.fireWall + 1);
        this.vfx.floatText(this.w / 2, this.groundY - 35, '🔥 HỒI TƯỜNG LỬA!', '#ff924c', 14);
      }

      this.vibrate(hitCount >= 3 ? [14, 24, 18] : 10);
      this.updateHUD();
    } else {
      this.onDrawMiss();
    }
  }

  onDrawMiss(forceBreak = false) {
    const r = this.run;
    if (!forceBreak && this.hasCard('combo_ward') && !r.missShieldUsed) {
      r.missShieldUsed = true;
      this.vfx.floatText(this.w / 2, this.groundY - 40, '🛡 Giữ Combo', '#a986f5', 12);
      return;
    }
    r.combo = 0;
    r.streak = 0;
    this.updateHUD();
  }

  effectiveSymbol(balloon) {
    const r = this.run;
    if (balloon.type === 'trap') return balloon.sym;
    if (r.timers.illusion > 0) return 'h';
    if (r.timers.kaleido > 0 && !['h', 'v'].includes(balloon.sym)) {
      return balloon.sym.charCodeAt(0) % 2 === 0 ? 'h' : 'v';
    }
    return balloon.sym;
  }

  popBySymbol(symId) {
    const r = this.run;
    const dmg = this.hasCard('double_ink') ? 2 : 1;
    let popped = 0;
    const targets = [];

    for (const en of r.enemies) {
      if (en.frog > 0) continue;
      for (let i = en.balloons.length - 1; i >= 0; i--) {
        const b = en.balloons[i];
        if (b.type === 'trap') continue;
        if (this.effectiveSymbol(b) === symId) {
          targets.push({ en, idx: i });
        }
      }
    }

    for (const t of targets) {
      const b = t.en.balloons[t.idx];
      if (!b) continue;
      const bx = t.en.x + b.ox;
      const by = t.en.y + b.oy;
      this.vfx.beam(this.w / 2, this.groundY - 26, bx, by, SYM_MAP[symId]?.color || '#64b5f6', false, 0.18);
      if (this.damageBalloon(t.en, t.idx, dmg, true)) popped++;
    }

    if (popped > 1) {
      const bonus = popped * 15;
      r.score += bonus;
      this.vfx.floatText(this.w / 2, this.h * 0.42, `COMBO x${popped}!`, '#ffd54f', 16);
      this.vfx.addShake(Math.min(8, popped * 1.8));
    }
    return popped;
  }

  damageBalloon(en, idx, dmg = 1, allowChain = true) {
    const r = this.run;
    const b = en.balloons[idx];
    if (!b) return false;
    const bx = en.x + b.ox;
    const by = en.y + b.oy;
    b.hp -= dmg;

    if (b.hp > 0) {
      this.sfx.pop(0);
      this.vfx.burst(bx, by, '#93e5ff', 6, 80);
      return true;
    }

    // Nổ bóng!
    en.balloons.splice(idx, 1);
    this.sfx.pop(r.combo);
    const col = b.type === 'bomb' ? '#ff6b4a' : (b.type === 'ice' ? '#7dd3fc' : (SYM_MAP[b.sym]?.color || '#64b5f6'));
    this.vfx.burst(bx, by, col, 10, 120);

    // Điểm, Mana, Vàng Midas, Kính Vạn Hoa
    const mult = r.timers.unicorn > 0 && en.y < this.h * 0.55 ? 2 : 1;
    r.score += 10 * mult;
    const manaGain = (r.wizardId === 'chrono' ? 4.8 : 6) * (r.timers.midas > 0 ? 2 : 1);
    r.mana = Math.min(100, r.mana + manaGain);
    if (r.timers.midas > 0) {
      r.gold += 3 * mult;
      this.vfx.floatText(bx, by, `+${3 * mult}🪙`, '#facc15', 11);
    }

    // Cổ vật Kính Vạn Hoa
    if (this.hasRelic('kaleidoscope')) {
      r.kaleidoCount++;
      if (r.kaleidoCount >= 15) {
        r.kaleidoCount = 0;
        r.timers.kaleido = 4.0;
        this.vfx.floatText(this.w / 2, this.h * 0.35, '🔮 KÍNH VẠN HOA!', '#e879f9', 15);
      }
    }

    // Hiệu ứng đặc biệt theo loại bóng
    if (b.type === 'bomb') {
      this.sfx.explode();
      this.vfx.ring(bx, by, 95, '#ff7043', 0.32);
      this.vfx.addShake(8);
      this.explodeRadius(bx, by, 95, false);
    } else if (b.type === 'ice') {
      this.chillRadius(bx, by, 100);
    }

    // Hiệu ứng Blizzard vỡ dây chuyền
    if (en.frozen > 0 && allowChain) {
      this.chainPopNearest(bx, by, 1, '#80e5ff', true);
    }

    // Thẻ Hệ Băng
    if (this.hasCard('frost_nova')) {
      this.chillRadius(bx, by, 90);
      if (this.hasCard('shatter_ice') && en.chilled > 0 && allowChain) {
        this.chainPopNearest(bx, by, 1, '#63c5eb', false);
      }
    }

    // Thẻ Hệ Lôi
    if (allowChain && this.hasCard('chain_bolt') && Math.random() < 0.3) {
      const jumps = this.hasCard('storm_surge') ? 3 : 1;
      this.chainPopNearest(bx, by, jumps, '#ffe066', false, this.hasCard('storm_surge'));
    }

    // Kiểm tra địch hết bóng chưa (chỉ còn bóng bẫy cũng tính là rơi!)
    const nonTrapLeft = en.balloons.some((bl) => bl.type !== 'trap');
    if (!nonTrapLeft) {
      this.dropEnemy(en);
    }
    return true;
  }

  dropEnemy(en) {
    const r = this.run;
    const idx = r.enemies.indexOf(en);
    if (idx === -1) return;
    r.enemies.splice(idx, 1);

    const mult = r.timers.unicorn > 0 && en.y < this.h * 0.55 ? 2 : 1;
    if (en.kind === 'chest') {
      const g = (35 + r.wave * 6) * (this.hasRelic('greedy_quill') ? 2 : 1) * mult;
      r.gold += g;
      this.sfx.coin();
      this.vfx.burst(en.x, en.y, '#facc15', 16, 150);
      this.vfx.floatText(en.x, en.y, `+${g} 🪙`, '#fde047', 15);
      return;
    }
    if (en.kind === 'potion') {
      r.mana = Math.min(100, r.mana + 50);
      for (const k of Object.keys(r.cooldowns)) r.cooldowns[k] = Math.max(0, r.cooldowns[k] - 4);
      this.sfx.spell();
      this.vfx.burst(en.x, en.y, '#38bdf8', 16, 140);
      this.vfx.floatText(en.x, en.y, '+50 MANA', '#7dd3fc', 14);
      return;
    }

    const goldDrop = (en.kind === 'elite' ? 18 : 6) * mult;
    r.gold += goldDrop;
    r.score += (en.kind === 'elite' ? 60 : 25) * mult;
    r.falling.push({ x: en.x, y: en.y, vy: 20, rot: 0, kind: en.kind });
  }

  explodeRadius(cx, cy, radius, allowChain = false) {
    const list = [...this.run.enemies];
    for (const en of list) {
      if (Math.hypot(en.x - cx, en.y - cy) <= radius && en.balloons.length) {
        const i = en.balloons.findIndex((b) => b.type !== 'trap');
        if (i !== -1) this.damageBalloon(en, i, 2, allowChain);
      }
    }
  }

  chillRadius(cx, cy, radius) {
    for (const en of this.run.enemies) {
      if (Math.hypot(en.x - cx, en.y - cy) <= radius) en.chilled = Math.max(en.chilled, 3.0);
    }
  }

  chainPopNearest(ox, oy, count, color, onlyFrozen = false, preferLowest = false) {
    let lx = ox, ly = oy;
    for (let k = 0; k < count; k++) {
      let best = null;
      let bestMetric = Infinity;
      for (const en of this.run.enemies) {
        if (onlyFrozen && en.frozen <= 0) continue;
        const bIdx = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bIdx === -1) continue;
        const metric = preferLowest ? -en.y : Math.hypot(en.x - lx, en.y - ly);
        if (metric < bestMetric) {
          bestMetric = metric;
          best = { en, bIdx };
        }
      }
      if (!best) break;
      const tx = best.en.x, ty = best.en.y;
      this.vfx.beam(lx, ly, tx, ty, color, true, 0.25);
      this.damageBalloon(best.en, best.bIdx, 1, false);
      lx = tx; ly = ty;
    }
  }

  pushAllEnemiesUp(amount, color) {
    this.vfx.ring(this.w / 2, this.groundY, this.w * 0.9, color, 0.35);
    for (const en of this.run.enemies) en.y = Math.max(24, en.y - amount);
  }

  triggerSymbolEnchant(symId) {
    const ench = this.run.enchants[symId];
    if (!ench) return;
    if (ench === 'mana') {
      this.run.mana = Math.min(100, this.run.mana + 15);
    } else if (ench === 'zap') {
      this.chainPopNearest(this.w / 2, this.groundY - 20, 1, '#ffe066', false, true);
    } else if (ench === 'slow') {
      this.run.timers.slow = Math.max(this.run.timers.slow, 1.5);
    }
  }

  // ==================== 15 PHÉP THUẬT ====================
  tryCastSpell(id, forceFree = false) {
    const r = this.run;
    const sp = SPELL_MAP[id];
    if (!sp) return false;

    const freeAll = forceFree || this.settings.cheats.freeCastAll;
    const noCd = freeAll || this.settings.cheats.noCooldown;

    if (!freeAll) {
      if (!r.equippedSpells.includes(id)) return false;
      if (r.mana < sp.mana) return false;
      if (!noCd && (r.cooldowns[id] || 0) > 0) return false;
      r.mana -= sp.mana;
    }
    if (!noCd) r.cooldowns[id] = sp.cd;

    this.executeSpell(sp);
    this.updateHUD();
    return true;
  }

  executeSpell(sp) {
    const r = this.run;
    this.sfx.spell();
    this.vibrate([20, 30, 35]);
    this.vfx.floatText(this.w / 2, this.h * 0.3, `✦ ${sp.name.toUpperCase()}!`, sp.color, 18);
    this.vfx.addFlash(sp.color, 0.22);

    switch (sp.id) {
      case 'hourglass':
        r.timers.slow = Math.max(r.timers.slow, 5.0);
        this.vfx.ring(this.w / 2, this.h / 2, 220, '#4dd0e1', 0.45);
        break;

      case 'lightning': {
        this.sfx.thunder();
        this.vfx.addHitStop(0.055);
        this.vfx.addShake(12);
        const all = [...r.enemies];
        all.forEach((en) => {
          this.vfx.beam(en.x + (Math.random() - 0.5) * 30, 0, en.x, en.y, '#ffe066', true, 0.32);
          en.balloons = [];
          this.dropEnemy(en);
        });
        if (r.boss) this.damageBoss(1);
        break;
      }

      case 'fire':
        r.fireWall = Math.min(3, r.fireWall + 1);
        this.vfx.burst(this.w / 2, this.groundY, '#ff6b4a', 20, 140);
        break;

      case 'frog':
        r.enemies.forEach((en) => {
          if (en.kind === 'knight' || en.kind === 'elite') {
            en.frog = 1.1;
            en.balloons = [];
            this.vfx.burst(en.x, en.y, '#4ade80', 10, 90);
          }
        });
        break;

      case 'dragon':
        r.hazards.push({ type: 'dragon', x: -60, y: this.h * 0.46, vx: 290, life: 2.2 });
        this.vfx.addShake(7);
        break;

      case 'nuke': {
        this.sfx.explode();
        this.vfx.addHitStop(0.05);
        this.vfx.addShake(11);
        [...r.enemies].forEach((en) => {
          en.balloons = [];
          this.dropEnemy(en);
        });
        for (let i = 0; i < 12; i++) {
          r.hazards.push({
            type: 'fireball',
            x: 30 + Math.random() * (this.w - 60),
            y: this.groundY - 20,
            vx: (Math.random() - 0.5) * 90,
            vy: -240 - Math.random() * 140,
            life: 2.4
          });
        }
        break;
      }

      case 'gunhat':
        r.timers.gunhat = 6.0;
        r.timers.gunhatShot = 0.05;
        break;

      case 'unicorn':
        r.timers.unicorn = 8.0;
        break;

      case 'meteor':
        for (let i = 0; i < 9; i++) {
          r.hazards.push({
            type: 'meteor',
            delay: i * 0.28,
            x: this.w + 40,
            y: -40 + Math.random() * 160,
            vx: -230 - Math.random() * 80,
            vy: 260 + Math.random() * 80,
            life: 3.0
          });
        }
        break;

      case 'blackhole':
        r.timers.blackhole = 4.0;
        r.hazards.push({ type: 'blackhole', x: this.w / 2, y: this.h * 0.38, life: 4.0 });
        break;

      case 'blizzard':
        r.timers.blizzard = 4.0;
        r.enemies.forEach((en) => {
          en.frozen = 4.0;
          this.vfx.burst(en.x, en.y, '#80e5ff', 8, 70);
        });
        break;

      case 'illusion':
        r.timers.illusion = 5.0;
        this.vfx.ring(this.w / 2, this.h * 0.45, 240, '#e879f9', 0.4);
        break;

      case 'tornado':
        r.hazards = r.hazards.filter((hz) => hz.type !== 'fog');
        r.hazards.push({ type: 'tornado', x: this.w / 2, y: this.groundY, vy: -320, life: 1.6 });
        r.enemies.forEach((en) => {
          en.y = Math.max(24, en.y - 180);
          const i = en.balloons.findIndex((b) => b.type !== 'trap');
          if (i !== -1) this.damageBalloon(en, i, 1, false);
        });
        break;

      case 'barrier':
        r.timers.barrier = 7.0;
        break;

      case 'midas':
        r.timers.midas = 6.0;
        this.spawnEnemy('chest');
        this.spawnEnemy('chest');
        break;
    }
  }

  damageBoss(dmg) {
    const b = this.run.boss;
    if (!b) return;
    b.hp -= dmg;
    this.sfx.bossHit();
    this.vfx.addHitStop(0.06);
    this.vfx.addShake(12);
    this.vfx.burst(b.x, b.y, '#f59e0b', 24, 180);
    this.run.hazards = this.run.hazards.filter((hz) => hz.type !== 'fog');

    if (b.hp <= 0) {
      this.vfx.burst(b.x, b.y, '#c77dff', 36, 220);
      this.vfx.floatText(b.x, b.y, 'BOSS BỊ HẠ! +150🪙', '#fde047', 18);
      this.run.gold += 150;
      this.run.score += 500;
      this.run.boss = null;
      this.run.enemies = [];
      this.run.waveClearDelay = 0.9;
    } else {
      b.y = Math.max(82, b.y - 40);
      b.combo = this.generateBossCombo(b.combo.length);
      b.comboIdx = 0;
    }
  }

  // ==================== VÒNG LẶP CẬP NHẬT ====================
  tick(rawDt) {
    this.time += rawDt;
    if (this.state !== 'PLAYING' || !this.run) return;

    if (this.vfx.hitStop > 0) {
      this.vfx.hitStop -= rawDt;
      this.vfx.update(rawDt * 0.2);
      return;
    }

    const r = this.run;
    const cheatScale = this.settings.cheats.timeScale || 1;
    let drawScale = 1;
    if (this.drawing && this.settings.drawSlowMo && this.drawSlowTimer > 0) {
      this.drawSlowTimer -= rawDt;
      drawScale = 0.8;
    }
    const dt = rawDt * cheatScale * drawScale;

    this.vfx.update(rawDt);

    // Giảm hồi chiêu & timers
    for (const k of Object.keys(r.cooldowns)) {
      r.cooldowns[k] = Math.max(0, r.cooldowns[k] - rawDt);
    }
    for (const k of Object.keys(r.timers)) {
      if (r.timers[k] > 0) r.timers[k] = Math.max(0, r.timers[k] - dt);
    }
    if (r.brokenHourglassCd > 0) r.brokenHourglassCd = Math.max(0, r.brokenHourglassCd - rawDt);

    // Pháp sư Hỗn Loạn: tự tung phép ngẫu nhiên mỗi 10s
    if (r.wizardId === 'chaos') {
      r.chaosTimer -= dt;
      if (r.chaosTimer <= 0) {
        r.chaosTimer = 10;
        const rnd = SPELLS[Math.floor(Math.random() * SPELLS.length)];
        this.executeSpell(rnd);
      }
    }

    // Gun Hat tự bắn
    if (r.timers.gunhat > 0) {
      r.timers.gunhatShot -= dt;
      if (r.timers.gunhatShot <= 0) {
        r.timers.gunhatShot = 0.35;
        this.chainPopNearest(this.w / 2, this.groundY - 36, 1, '#ab87ff', false, true);
      }
    }

    // Spawn Wave
    if (!r.boss && r.waveSpawned < r.waveQuota) {
      r.spawnTimer -= dt;
      if (r.spawnTimer <= 0) {
        this.spawnEnemy();
        r.waveSpawned++;
        const interval = Math.max(0.55, 1.85 - r.wave * 0.09);
        r.spawnTimer = interval * (0.75 + Math.random() * 0.5);
      }
    }

    // Cập nhật Boss
    if (r.boss) {
      const b = r.boss;
      b.x += b.dir * 38 * dt;
      if (b.x < 56 || b.x > this.w - 56) b.dir *= -1;
      b.y += (r.timers.slow > 0 ? 3 : 8) * dt;
      b.minionTimer -= dt;
      if (b.minionTimer <= 0) {
        b.minionTimer = 3.6;
        this.spawnEnemy('knight');
      }
      b.fogTimer -= dt;
      if (b.fogTimer <= 0) {
        b.fogTimer = 7.5;
        r.hazards.push({ type: 'fog', x: 30 + Math.random() * (this.w - 160), y: 150 + Math.random() * 140, w: 140, h: 95, life: 4.5 });
      }
      if (b.y > this.groundY - 55) {
        b.y = 95;
        this.damageCastle();
      }
    }

    // Cập nhật kẻ địch & bóng
    const globalSlow = (r.timers.slow > 0 ? 0.35 : 1) * (r.wizardId === 'chrono' ? 0.85 : 1) * (this.hasRelic('greedy_quill') ? 1.15 : 1);

    for (let i = r.enemies.length - 1; i >= 0; i--) {
      const en = r.enemies[i];

      // Ếch bay ngược lên trời
      if (en.frog > 0) {
        en.frog -= dt;
        if (en.frog <= 0.65) en.y -= 260 * dt;
        if (en.y < -40) { r.enemies.splice(i, 1); r.score += 20; }
        continue;
      }

      if (en.chilled > 0) en.chilled = Math.max(0, en.chilled - dt);
      if (en.frozen > 0) en.frozen = Math.max(0, en.frozen - dt);

      // Bóng Tắc Kè tự đổi ký hiệu
      for (const bl of en.balloons) {
        if (bl.type === 'chameleon') {
          bl.chamTimer -= dt;
          if (bl.chamTimer <= 0) {
            bl.chamTimer = 2.5;
            bl.sym = this.pickRandomSym();
          }
        }
      }

      // Cổ vật Nam Châm Ma Thuật
      if (this.hasRelic('magic_magnet') && en.balloons[0]) {
        const mySym = en.balloons[0].sym;
        for (const other of r.enemies) {
          if (other !== en && other.balloons[0]?.sym === mySym) {
            en.x += Math.sign(other.x - en.x) * 14 * dt;
            break;
          }
        }
      }

      // Hố đen hút kẻ địch
      const bh = r.hazards.find((h) => h.type === 'blackhole');
      if (bh) {
        en.x += (bh.x - en.x) * 2.2 * dt;
        en.y += (bh.y - en.y) * 2.2 * dt;
      } else if (en.frozen <= 0) {
        const localSlow = en.chilled > 0 ? 0.7 : 1;
        en.y += en.speed * globalSlow * localSlow * dt;
        en.x += Math.sin(this.time * 1.8 + en.bob) * 12 * dt;
      }
      en.x = Math.max(30, Math.min(this.w - 30, en.x));

      // Cổ vật Đồng hồ cát vỡ (tự làm chậm khi địch qua 80% chiều cao)
      if (
        this.hasRelic('broken_hourglass') &&
        r.brokenHourglassCd <= 0 &&
        (en.kind === 'knight' || en.kind === 'elite') &&
        en.y > this.groundY * 0.8
      ) {
        r.brokenHourglassCd = 20;
        r.timers.slow = Math.max(r.timers.slow, 3.0);
        this.vfx.floatText(this.w / 2, this.h * 0.5, '⏳ ĐỒNG HỒ CÁT VỠ!', '#4dd0e1', 15);
      }

      // Khiên Cổ Ngữ (Arcane Barrier)
      if (r.timers.barrier > 0 && (en.kind === 'knight' || en.kind === 'elite') && en.y >= this.h * 0.72) {
        en.y -= 95;
        this.vfx.burst(en.x, this.h * 0.72, '#60a5fa', 10, 120);
        const bi = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bi !== -1) this.damageBalloon(en, bi, 1, false);
        continue;
      }

      // Địch chạm đất
      if (en.y >= this.groundY - 12) {
        r.enemies.splice(i, 1);
        if (en.kind === 'chest' || en.kind === 'potion') continue;

        if (r.fireWall > 0) {
          r.fireWall--;
          this.sfx.explode();
          this.vfx.burst(en.x, this.groundY, '#ff6b4a', 18, 150);
          this.vfx.floatText(en.x, this.groundY - 24, '🔥 TƯỜNG LỬA CHẶN!', '#ff924c', 13);
        } else if (this.settings.cheats.godMode) {
          this.vfx.burst(en.x, this.groundY, '#fde047', 12, 120);
          this.vfx.floatText(en.x, this.groundY - 22, 'GOD MODE', '#fde047', 11);
        } else {
          this.damageCastle();
        }
      }
    }

    // Kẻ địch đang rơi tự do (sau khi vỡ hết bóng)
    for (let i = r.falling.length - 1; i >= 0; i--) {
      const f = r.falling[i];
      f.vy += 560 * dt;
      f.y += f.vy * dt;
      f.rot += 9 * dt;
      if (f.y >= this.groundY) {
        r.falling.splice(i, 1);
        this.vfx.burst(f.x, this.groundY, '#94a3b8', 8, 80);
        // Thẻ Hệ Hỏa: nổ đốt bóng gần nhất
        if (this.hasCard('ember_fall')) {
          const cnt = this.hasCard('inferno_ground') ? 3 : 1;
          this.chainPopNearest(f.x, this.groundY, cnt, '#ff7043', false, true);
          if (this.hasCard('inferno_ground')) {
            r.hazards.push({ type: 'firepatch', x: f.x, y: this.groundY - 6, life: 3.0 });
          }
        }
      }
    }

    // Cập nhật Hazards (Rồng, Thiên thạch, Hố đen, Lốc xoáy, Cầu lửa, Vệt lửa, Mây Boss)
    for (let i = r.hazards.length - 1; i >= 0; i--) {
      const hz = r.hazards[i];
      if (hz.delay && hz.delay > 0) { hz.delay -= dt; continue; }
      hz.life -= dt;

      if (hz.type === 'dragon') {
        hz.x += hz.vx * dt;
        this.vfx.burst(hz.x - 20, hz.y, '#fb923c', 2, 60);
        for (const en of [...r.enemies]) {
          if (Math.abs(en.x - hz.x) < 48 && Math.abs(en.y - hz.y) < 110) {
            en.balloons = [];
            this.dropEnemy(en);
          }
        }
      } else if (hz.type === 'fireball') {
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        for (const en of [...r.enemies]) {
          if (Math.hypot(en.x - hz.x, en.y - hz.y) < 34 && en.balloons.length) {
            this.damageBalloon(en, 0, 2, false);
            hz.life = 0;
            break;
          }
        }
      } else if (hz.type === 'meteor') {
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
        this.vfx.burst(hz.x, hz.y, '#ff924c', 1, 50);
        if (r.boss && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) < 48) {
          this.damageBoss(1);
          hz.life = 0;
        } else {
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - hz.x, en.y - hz.y) < 42) {
              this.vfx.ring(hz.x, hz.y, 70, '#ff7043', 0.25);
              this.explodeRadius(hz.x, hz.y, 70, false);
              hz.life = 0;
              break;
            }
          }
        }
      } else if (hz.type === 'tornado') {
        hz.y += hz.vy * dt;
      } else if (hz.type === 'firepatch') {
        for (const en of [...r.enemies]) {
          if (Math.abs(en.x - hz.x) < 32 && en.y > this.groundY - 38) {
            en.balloons = [];
            this.dropEnemy(en);
          }
        }
      } else if (hz.type === 'blackhole' && hz.life <= 0) {
        this.sfx.explode();
        this.vfx.ring(hz.x, hz.y, 130, '#c77dff', 0.4);
        this.explodeRadius(hz.x, hz.y, 130, false);
      }

      if (hz.life <= 0) r.hazards.splice(i, 1);
    }

    // Kiểm tra hoàn thành Wave
    const doneSpawning = !r.boss && r.waveSpawned >= r.waveQuota;
    if (doneSpawning && r.enemies.length === 0 && r.falling.length === 0) {
      r.waveClearDelay += rawDt;
      if (r.waveClearDelay >= 0.65) {
        this.onWaveCleared();
      }
    }

    this.updateHUD();
  }

  damageCastle() {
    const r = this.run;
    r.hp--;
    r.combo = 0;
    r.streak = 0;
    this.sfx.hurt();
    this.vibrate([80, 40, 120]);
    this.vfx.addShake(14);
    this.vfx.addFlash('#ff4d6d', 0.45);
    this.pushAllEnemiesUp(75, '#ff4d6d');

    if (r.hp <= 0) {
      this.onGameOver();
    }
    this.updateHUD();
  }

  onWaveCleared() {
    const r = this.run;
    const wasBoss = r.wave % 5 === 0;
    const wasElite = r.nextElite;
    r.nextElite = false;

    if (wasBoss || wasElite) {
      this.openRelicModal(() => this.openCardDraft());
    } else {
      this.openCardDraft();
    }
  }

  proceedNextWave() {
    const r = this.run;
    const nextW = r.wave + 1;
    // Cứ sau Wave 2, 4, 7, 9... cho chọn Nhánh (Lò rèn / Tinh Anh / Cửa hàng)
    if (nextW % 5 !== 0 && (r.wave % 2 === 0)) {
      this.openNodeSelection(() => this.setupWave(nextW));
    } else {
      this.setupWave(nextW);
      this.enterPlaying();
    }
  }

  onGameOver() {
    this.state = 'GAMEOVER';
    const r = this.run;
    this.meta.gold += r.gold;
    let isNewBest = false;
    if (!r.cheated && r.score > this.meta.highScore) {
      this.meta.highScore = r.score;
      isNewBest = true;
    }
    this.saveMeta();
    this.clearRunSave();

    this.showModal(`
      <div class="modal-head"><h3>🏰 Tháp Đã Sụp Đổ</h3></div>
      <div class="meta-row">
        <span>Wave: <b>${r.wave}</b></span>
        <span>Điểm: <b>${r.score}</b></span>
        <span>🪙 +${r.gold}</span>
      </div>
      ${r.cheated ? '<div class="choice-desc" style="color:#ff8e99;margin-bottom:8px;">Chế độ Cheat đang bật — không lưu kỷ lục.</div>' : ''}
      ${isNewBest ? '<div class="choice-desc" style="color:#fde047;margin-bottom:8px;">🏆 Kỷ lục mới!</div>' : ''}
      <div class="title-actions">
        <button id="go-retry" class="btn btn-primary">↻ Chơi lại ngay</button>
        <button id="go-menu" class="btn btn-ghost">Về màn hình chính</button>
      </div>
    `);
    document.getElementById('go-retry').onclick = () => this.startNewRun();
    document.getElementById('go-menu').onclick = () => {
      document.getElementById('modal-overlay').classList.add('hidden');
      this.state = 'TITLE';
      this.renderTitleScreen();
    };
  }

  // ==================== ROGUELIKE MODALS ====================
  showModal(html) {
    this.state = 'MODAL';
    const box = document.getElementById('modal-box');
    box.innerHTML = html;
    document.getElementById('modal-overlay').classList.remove('hidden');
  }

  openCardDraft(onDone = null) {
    const r = this.run;
    const pool = CARDS.filter((c) => {
      if (r.cards.includes(c.id)) return false;
      if (c.req && !r.cards.includes(c.req)) return false;
      return true;
    });

    if (!pool.length) {
      if (onDone) onDone(); else this.proceedNextWave();
      return;
    }

    // Ưu tiên nhẹ thẻ Hỏa cho Hỏa Pháp Sư
    const weighted = [...pool];
    if (r.wizardId === 'pyro') {
      pool.filter((c) => c.cat === 'fire').forEach((c) => weighted.push(c));
    }

    const picks = [];
    while (picks.length < 3 && weighted.length) {
      const idx = Math.floor(Math.random() * weighted.length);
      const c = weighted.splice(idx, 1)[0];
      if (!picks.includes(c)) picks.push(c);
    }

    this.showModal(`
      <div class="modal-head"><h3>✨ Chọn 1 Thẻ Nâng Cấp</h3></div>
      <div class="choice-list" id="draft-list"></div>
    `);

    const list = document.getElementById('draft-list');
    picks.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = `choice-card ${c.cat}`;
      btn.innerHTML = `
        <div class="choice-top"><span>${c.name}</span><span class="choice-tag">${c.tag}</span></div>
        <div class="choice-desc">${c.desc}</div>`;
      btn.onclick = () => {
        r.cards.push(c.id);
        if (c.id === 'glass_cannon') { r.maxHp = 1; r.hp = 1; }
        this.sfx.coin();
        if (onDone) onDone(); else this.proceedNextWave();
      };
      list.appendChild(btn);
    });
  }

  openRelicModal(onDone = null) {
    const r = this.run;
    const avail = RELICS.filter((rl) => !r.relics.includes(rl.id));
    if (!avail.length) {
      if (onDone) onDone(); else this.enterPlaying();
      return;
    }
    const picks = avail.sort(() => Math.random() - 0.5).slice(0, 3);
    this.showModal(`
      <div class="modal-head"><h3>🏺 Chọn 1 Cổ Vật Hiếm</h3></div>
      <div class="choice-list" id="relic-pick-list"></div>
    `);
    const list = document.getElementById('relic-pick-list');
    picks.forEach((rl) => {
      const btn = document.createElement('button');
      btn.className = 'choice-card relic';
      btn.innerHTML = `
        <div class="choice-top"><span>${rl.icon} ${rl.name}</span><span class="choice-tag">Cổ vật</span></div>
        <div class="choice-desc">${rl.desc}</div>`;
      btn.onclick = () => {
        r.relics.push(rl.id);
        this.sfx.spell();
        if (onDone) onDone(); else this.enterPlaying();
      };
      list.appendChild(btn);
    });
  }

  openNodeSelection(nextWaveFn) {
    this.showModal(`
      <div class="modal-head"><h3>🧭 Chọn Nhánh Kế Tiếp</h3></div>
      <div class="choice-list">
        <button id="node-forge" class="choice-card ink">
          <div class="choice-top"><span>⚒️ Lò Rèn Ký Hiệu</span><span class="choice-tag">Yểm bùa</span></div>
          <div class="choice-desc">Chọn 1 ký hiệu bóng bay để gắn hiệu ứng nội tại vĩnh viễn trong ván.</div>
        </button>
        <button id="node-shop" class="choice-card relic">
          <div class="choice-top"><span>⛺ Trạm Nghỉ & Cửa Hàng</span><span class="choice-tag">🪙 ${this.run.gold}</span></div>
          <div class="choice-desc">Dùng vàng hồi máu lâu đài, mua thêm thẻ nâng cấp hoặc cổ vật.</div>
        </button>
        <button id="node-elite" class="choice-card risk">
          <div class="choice-top"><span>⚔️ Wave Tinh Anh (Elite)</span><span class="choice-tag">Thưởng Cổ vật</span></div>
          <div class="choice-desc">Địch đông và nhiều bóng đặc biệt hơn — vượt qua chắc chắn nhận 1 Cổ vật.</div>
        </button>
      </div>
    `);

    document.getElementById('node-forge').onclick = () => this.openForgeModal(nextWaveFn);
    document.getElementById('node-shop').onclick = () => this.openShopModal(nextWaveFn);
    document.getElementById('node-elite').onclick = () => {
      this.run.nextElite = true;
      nextWaveFn();
      this.enterPlaying();
    };
  }

  openForgeModal(nextWaveFn) {
    const syms = this.availableBalloonSymbols();
    const ench = ENCHANTS[Math.floor(Math.random() * ENCHANTS.length)];
    this.showModal(`
      <div class="modal-head"><h3>⚒️ Lò Rèn: ${ench.name}</h3></div>
      <div class="choice-desc" style="margin-bottom:8px;">${ench.desc}</div>
      <div class="loadout-grid" id="forge-syms"></div>
    `);
    const grid = document.getElementById('forge-syms');
    syms.forEach((sid) => {
      const s = SYM_MAP[sid];
      const btn = document.createElement('button');
      btn.className = 'sp-pick';
      const cv = document.createElement('canvas');
      cv.width = 36; cv.height = 36;
      drawGesturePreview(cv, this.recognizer, sid, s.color);
      btn.appendChild(cv);
      const sp = document.createElement('span');
      sp.textContent = s.name;
      btn.appendChild(sp);
      btn.onclick = () => {
        this.run.enchants[sid] = ench.id;
        this.sfx.spell();
        nextWaveFn();
        this.enterPlaying();
      };
      grid.appendChild(btn);
    });
  }

  openShopModal(nextWaveFn) {
    const r = this.run;
    const renderShop = () => {
      this.showModal(`
        <div class="modal-head"><h3>⛺ Cửa Hàng</h3><span class="pill gold">🪙 ${r.gold}</span></div>
        <div class="choice-list">
          <button id="shop-hp" class="choice-card fire">
            <div class="choice-top"><span>❤️ Hồi 1 Tim Lâu Đài</span><span class="choice-tag">🪙 60</span></div>
            <div class="choice-desc">Hiện tại: ${r.hp}/${r.maxHp} tim.</div>
          </button>
          <button id="shop-card" class="choice-card ink">
            <div class="choice-top"><span>✨ Mua 1 Lượt Chọn Thẻ</span><span class="choice-tag">🪙 80</span></div>
            <div class="choice-desc">Mở bảng chọn 1 trong 3 thẻ Roguelike.</div>
          </button>
          <button id="shop-relic" class="choice-card relic">
            <div class="choice-top"><span>🏺 Mua 1 Cổ Vật Hiếm</span><span class="choice-tag">🪙 120</span></div>
            <div class="choice-desc">Nhận 1 cổ vật chưa sở hữu.</div>
          </button>
          <button id="shop-leave" class="btn btn-primary">Tiếp tục Wave kế →</button>
        </div>
      `);

      document.getElementById('shop-hp').onclick = () => {
        if (r.gold >= 60 && r.hp < r.maxHp) { r.gold -= 60; r.hp++; this.sfx.coin(); renderShop(); }
        else this.sfx.trap();
      };
      document.getElementById('shop-card').onclick = () => {
        if (r.gold >= 80) { r.gold -= 80; this.sfx.coin(); this.openCardDraft(() => renderShop()); }
        else this.sfx.trap();
      };
      document.getElementById('shop-relic').onclick = () => {
        if (r.gold >= 120 && r.relics.length < RELICS.length) {
          r.gold -= 120; this.sfx.coin(); this.openRelicModal(() => renderShop());
        } else this.sfx.trap();
      };
      document.getElementById('shop-leave').onclick = () => { nextWaveFn(); this.enterPlaying(); };
    };
    renderShop();
  }

  // ==================== SÁCH PHÉP (GRIMOIRE) ====================
  openGrimoire() {
    this.prevState = this.state;
    this.showModal(`
      <div class="modal-head">
        <h3>📖 Sách Phép (15 Phép & Bẫy)</h3>
        <button id="grim-close" class="icon-btn">✕</button>
      </div>
      <div class="choice-desc" style="margin-bottom:8px;">Chấm trắng là điểm bắt đầu đặt tay vẽ 1 nét liền.</div>
      <div class="grimoire-grid" id="grim-grid"></div>
    `);
    document.getElementById('grim-close').onclick = () => {
      document.getElementById('modal-overlay').classList.add('hidden');
      this.state = this.prevState;
    };

    const grid = document.getElementById('grim-grid');
    const items = [
      ...SPELLS.map((s) => ({ id: s.id, name: `${s.name} (${s.sym})`, desc: `${s.group} • ${s.mana}M: ${s.desc}`, color: s.color })),
      { id: TRAP_SYMBOL.id, name: '☠ Bẫy Đầu Lâu (L)', desc: 'Cấm vẽ! Vẽ trúng bị choáng 1s.', color: TRAP_SYMBOL.color }
    ];
    for (const it of items) {
      const card = document.createElement('div');
      card.className = 'grim-item';
      const cv = document.createElement('canvas');
      cv.width = 40; cv.height = 40;
      drawGesturePreview(cv, this.recognizer, it.id, it.color);
      card.appendChild(cv);
      const meta = document.createElement('div');
      meta.className = 'grim-meta';
      meta.innerHTML = `<b>${it.name}</b>${it.desc}`;
      card.appendChild(meta);
      grid.appendChild(card);
    }
  }

  // ==================== SETTINGS, CHEAT MENU & DẠY NÉT ====================
  openSettings(tab = 'general') {
    if (this.state !== 'SETTINGS') this.prevState = this.state;
    this.state = 'SETTINGS';
    document.getElementById('settings-overlay').classList.remove('hidden');
    this.renderSettingsTab(tab);
  }

  closeSettings() {
    document.getElementById('settings-overlay').classList.add('hidden');
    this.state = this.prevState;
    if (this.state === 'PLAYING') {
      this.rebuildSpellBar();
      this.updateHUD();
    } else if (this.state === 'TITLE') {
      this.renderTitleScreen();
    }
  }

  renderSettingsTab(tab) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    const body = document.getElementById('settings-body');

    if (tab === 'general') {
      body.innerHTML = `
        <div class="set-row">
          <label>Âm thanh 8-bit<small>Bật/tắt hiệu ứng chiptune</small></label>
          <input type="checkbox" id="opt-sfx" ${this.settings.sfx ? 'checked' : ''} />
        </div>
        <div class="set-row">
          <label>Rung phản hồi (Haptics)<small>Rung nhẹ khi nổ combo & tung phép</small></label>
          <input type="checkbox" id="opt-haptics" ${this.settings.haptics ? 'checked' : ''} />
        </div>
        <div class="set-row">
          <label>Làm chậm nhẹ khi đang vẽ<small>Giảm tốc độ rơi xuống 80% lúc kéo tay</small></label>
          <input type="checkbox" id="opt-slowdraw" ${this.settings.drawSlowMo ? 'checked' : ''} />
        </div>
        ${this.run && this.prevState === 'PLAYING' ? '<button id="opt-quit-run" class="btn btn-danger" style="width:100%;margin-top:6px;">Lưu & Về màn hình chính</button>' : ''}
      `;
      document.getElementById('opt-sfx').onchange = (e) => {
        this.settings.sfx = e.target.checked;
        this.sfx.enabled = this.settings.sfx;
        this.saveSettings();
      };
      document.getElementById('opt-haptics').onchange = (e) => {
        this.settings.haptics = e.target.checked;
        this.saveSettings();
      };
      document.getElementById('opt-slowdraw').onchange = (e) => {
        this.settings.drawSlowMo = e.target.checked;
        this.saveSettings();
      };
      const quit = document.getElementById('opt-quit-run');
      if (quit) {
        quit.onclick = () => {
          this.saveRunState();
          document.getElementById('settings-overlay').classList.add('hidden');
          this.state = 'TITLE';
          this.renderTitleScreen();
        };
      }
    } else if (tab === 'cheat') {
      const c = this.settings.cheats;
      body.innerHTML = `
        <div class="set-row">
          <label>Không hồi chiêu Spell<small>No Cooldown cho mọi phép thuật</small></label>
          <input type="checkbox" id="ch-nocd" ${c.noCooldown ? 'checked' : ''} />
        </div>
        <div class="set-row">
          <label>Vẽ kích hoạt mọi Spell (Free Cast)<small>Vẽ bất kỳ 1 trong 15 phép không cần Mana/trang bị</small></label>
          <input type="checkbox" id="ch-freecast" ${c.freeCastAll ? 'checked' : ''} />
        </div>
        <div class="set-row">
          <label>Bất tử (God Mode)<small>Địch chạm đất tự bốc hơi, không mất tim</small></label>
          <input type="checkbox" id="ch-god" ${c.godMode ? 'checked' : ''} />
        </div>
        <div class="set-row">
          <label>Tốc độ game: <span id="ch-speed-val">${c.timeScale.toFixed(1)}x</span><small>0.5x (tập vẽ) → 2.5x (siêu tốc)</small></label>
          <input type="range" id="ch-speed" min="0.5" max="2.5" step="0.1" value="${c.timeScale}" />
        </div>
        <div class="cheat-grid">
          <button id="ch-draft" class="btn btn-ghost">✨ Chọn Thẻ ngay</button>
          <button id="ch-relic" class="btn btn-ghost">🏺 Chọn Cổ Vật</button>
          <button id="ch-w1" class="btn btn-ghost">⏩ Nhảy Wave +1</button>
          <button id="ch-boss" class="btn btn-amber">⚠ Gọi Boss ngay</button>
          <button id="ch-gold" class="btn btn-ghost" style="grid-column:span 2;">🪙 +500 Vàng (cả kho & ván)</button>
        </div>
      `;

      const onToggle = () => {
        if (this.isAnyCheatActive()) this.markCheated();
        this.saveSettings();
        this.rebuildSpellBar();
      };
      document.getElementById('ch-nocd').onchange = (e) => { c.noCooldown = e.target.checked; onToggle(); };
      document.getElementById('ch-freecast').onchange = (e) => { c.freeCastAll = e.target.checked; onToggle(); };
      document.getElementById('ch-god').onchange = (e) => { c.godMode = e.target.checked; onToggle(); };
      document.getElementById('ch-speed').oninput = (e) => {
        c.timeScale = parseFloat(e.target.value);
        document.getElementById('ch-speed-val').textContent = `${c.timeScale.toFixed(1)}x`;
        onToggle();
      };

      const requireRun = (fn) => {
        if (!this.run) { this.sfx.trap(); return; }
        this.markCheated();
        document.getElementById('settings-overlay').classList.add('hidden');
        fn();
      };
      document.getElementById('ch-draft').onclick = () => requireRun(() => this.openCardDraft(() => this.enterPlaying()));
      document.getElementById('ch-relic').onclick = () => requireRun(() => this.openRelicModal(() => this.enterPlaying()));
      document.getElementById('ch-w1').onclick = () => requireRun(() => { this.setupWave(this.run.wave + 1); this.enterPlaying(); });
      document.getElementById('ch-boss').onclick = () => requireRun(() => {
        const nextBoss = Math.ceil(this.run.wave / 5) * 5;
        this.setupWave(nextBoss === this.run.wave ? nextBoss + 5 : nextBoss);
        this.enterPlaying();
      });
      document.getElementById('ch-gold').onclick = () => {
        this.meta.gold += 500;
        this.saveMeta();
        if (this.run) { this.run.gold += 500; this.markCheated(); }
        this.sfx.coin();
      };
    } else if (tab === 'calibrate') {
      const allSyms = [
        ...REGULAR_SYMBOLS.map((s) => ({ id: s.id, label: `Bóng: ${s.name} (${s.label})`, color: s.color })),
        { id: TRAP_SYMBOL.id, label: `Bẫy: ${TRAP_SYMBOL.name} (L)`, color: TRAP_SYMBOL.color },
        ...SPELLS.map((s) => ({ id: s.id, label: `Phép: ${s.name} (${s.sym})`, color: s.color }))
      ];
      body.innerHTML = `
        <select id="cal-select" style="width:100%;padding:8px;border-radius:8px;background:#111c31;color:#fff;border:1px solid #2b446e;">
          ${allSyms.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
        </select>
        <div class="choice-desc" style="margin-top:6px;">Vẽ 1 nét theo thói quen tay bạn vào khung bên dưới để lưu mẫu mới:</div>
        <canvas id="cal-pad" class="calib-pad" width="320" height="170"></canvas>
        <div class="btn-row">
          <button id="cal-reset-one" class="btn btn-ghost">Khôi phục nét này</button>
          <button id="cal-reset-all" class="btn btn-danger">Khôi phục tất cả</button>
        </div>
        <div id="cal-status" class="choice-desc" style="margin-top:6px;text-align:center;"></div>
      `;

      const sel = document.getElementById('cal-select');
      const pad = document.getElementById('cal-pad');
      const pctx = pad.getContext('2d');
      const status = document.getElementById('cal-status');

      const showCurrent = () => {
        drawGesturePreview(pad, this.recognizer, sel.value, '#58a6ff');
      };
      sel.onchange = showCurrent;
      showCurrent();

      let pts = [];
      let down = false;
      const gp = (e) => {
        const rect = pad.getBoundingClientRect();
        return { x: ((e.clientX - rect.left) / rect.width) * pad.width, y: ((e.clientY - rect.top) / rect.height) * pad.height };
      };
      pad.onpointerdown = (e) => { down = true; pts = [gp(e)]; pad.setPointerCapture(e.pointerId); pctx.clearRect(0, 0, pad.width, pad.height); };
      pad.onpointermove = (e) => {
        if (!down) return;
        pts.push(gp(e));
        pctx.clearRect(0, 0, pad.width, pad.height);
        pctx.strokeStyle = '#e69d52'; pctx.lineWidth = 4; pctx.lineCap = 'round';
        pctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? pctx.moveTo(p.x, p.y) : pctx.lineTo(p.x, p.y)));
        pctx.stroke();
      };
      pad.onpointerup = () => {
        if (!down) return;
        down = false;
        if (pts.length >= 4) {
          this.recognizer.saveCustom(sel.value, pts);
          this.sfx.coin();
          status.textContent = '✓ Đã lưu mẫu nét vẽ tay của bạn!';
          showCurrent();
        }
      };

      document.getElementById('cal-reset-one').onclick = () => {
        this.recognizer.resetCustom(sel.value);
        status.textContent = 'Đã khôi phục mẫu mặc định cho ký hiệu này.';
        showCurrent();
      };
      document.getElementById('cal-reset-all').onclick = () => {
        this.recognizer.resetCustom(null);
        status.textContent = 'Đã khôi phục toàn bộ 24 nét vẽ mặc định.';
        showCurrent();
      };
    }
  }

  // ==================== HUD & SPELL BAR ====================
  rebuildSpellBar() {
    if (!this.run) return;
    const strip = document.getElementById('spell-strip');
    strip.innerHTML = '';
    const list = this.settings.cheats.freeCastAll
      ? SPELLS
      : this.run.equippedSpells.map((id) => SPELL_MAP[id]).filter(Boolean);

    for (const sp of list) {
      const pill = document.createElement('div');
      pill.className = 'spell-pill';
      pill.dataset.spellId = sp.id;
      const cv = document.createElement('canvas');
      cv.className = 'rune-cv';
      cv.width = 30; cv.height = 30;
      drawGesturePreview(cv, this.recognizer, sp.id, sp.color);
      pill.appendChild(cv);
      const info = document.createElement('div');
      info.className = 'sp-info';
      info.innerHTML = `<span class="sp-name">${sp.name}</span><span class="sp-cost">${sp.mana}M</span>`;
      pill.appendChild(info);
      strip.appendChild(pill);
    }
  }

  updateHUD() {
    const r = this.run;
    if (!r) return;
    document.getElementById('hud-hearts').textContent = '❤️'.repeat(Math.max(0, r.hp)) + '🖤'.repeat(Math.max(0, r.maxHp - r.hp));
    document.getElementById('hud-wave').textContent = r.boss ? `BOSS W${r.wave}` : `Wave ${r.wave}`;
    document.getElementById('hud-cheat-badge').classList.toggle('hidden', !r.cheated);
    document.getElementById('hud-score').textContent = r.score;
    document.getElementById('hud-combo').textContent = r.combo >= 2 ? `COMBO x${r.combo}` : '';
    document.getElementById('hud-gold').textContent = `🪙 ${r.gold}`;

    document.getElementById('mana-fill').style.width = `${Math.round(r.mana)}%`;
    document.getElementById('mana-label').textContent = `MANA ${Math.floor(r.mana)}/100`;

    const rb = document.getElementById('relic-bar');
    if (rb.childElementCount !== r.relics.length) {
      rb.innerHTML = r.relics.map((id) => `<span class="relic-chip" title="${RELIC_MAP[id].name}">${RELIC_MAP[id].icon}</span>`).join('');
    }

    // Cập nhật trạng thái sáng của Spell Bar
    const freeAll = this.settings.cheats.freeCastAll;
    const noCd = freeAll || this.settings.cheats.noCooldown;
    document.querySelectorAll('#spell-strip .spell-pill').forEach((el) => {
      const sp = SPELL_MAP[el.dataset.spellId];
      const cd = noCd ? 0 : (r.cooldowns[sp.id] || 0);
      const ready = freeAll || (r.mana >= sp.mana && cd <= 0);
      el.classList.toggle('free', freeAll);
      el.classList.toggle('ready', !freeAll && ready);
      const costEl = el.querySelector('.sp-cost');
      costEl.textContent = freeAll ? 'FREE' : (cd > 0 ? `${cd.toFixed(1)}s` : `${sp.mana}M`);
    });
  }

  // ==================== RENDER CANVAS ====================
  render() {
    const ctx = this.ctx;
    const w = this.w, h = this.h;
    const r = this.run;

    ctx.save();
    if (this.vfx.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.vfx.shake, (Math.random() - 0.5) * this.vfx.shake);
    }

    // 1. Nền trời động
    this.vfx.drawSky(ctx, w, h, r ? r.wave : 1, Boolean(r?.boss), this.time);

    // 2. Đường cầu vồng (Unicorn) & Khiên Cổ Ngữ (Barrier)
    if (r?.timers.unicorn > 0) {
      const y = h * 0.55;
      const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
      cols.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(0, y + i * 2, w, 2);
      });
      ctx.globalAlpha = 1;
    }

    if (r?.timers.barrier > 0) {
      const y = h * 0.72;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(w - 10, y); ctx.stroke();
      ctx.restore();
    }

    // 3. Tòa tháp pixel & Pháp sư
    this.drawTowerAndWizard(ctx);

    if (r) {
      // 4. Tường lửa chân tháp
      if (r.fireWall > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let x = 8; x < w; x += 14) {
          const fh = 12 + Math.sin(this.time * 12 + x) * 5;
          ctx.fillStyle = '#ff6b4a';
          ctx.fillRect(x, this.groundY - fh, 10, fh);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(x + 2, this.groundY - fh * 0.55, 6, fh * 0.55);
        }
        ctx.restore();
      }

      // 5. Hazards dưới địch (Hố đen, vệt lửa)
      for (const hz of r.hazards) {
        if (hz.delay && hz.delay > 0) continue;
        if (hz.type === 'blackhole') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#c77dff';
          ctx.lineWidth = 3;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, 14 + k * 12 + Math.sin(this.time * 8 + k) * 3, this.time * 4 + k, this.time * 4 + k + 4.2);
            ctx.stroke();
          }
          ctx.restore();
          ctx.fillStyle = '#090412';
          ctx.beginPath(); ctx.arc(hz.x, hz.y, 14, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'firepatch') {
          ctx.fillStyle = 'rgba(255, 107, 74, 0.75)';
          ctx.fillRect(hz.x - 24, hz.y, 48, 8);
        }
      }

      // 6. Kẻ địch & Chùm bóng bay
      for (const en of r.enemies) this.drawEnemy(ctx, en);

      // 7. Địch rơi tự do
      for (const f of r.falling) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        const spr = f.kind === 'elite' ? this.sprites.eliteKnight : this.sprites.knight;
        ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
        ctx.restore();
      }

      // 8. Boss & Chuỗi ký hiệu niệm chú
      if (r.boss) this.drawBoss(ctx, r.boss);

      // 9. Hazards trên địch (Rồng, Thiên thạch, Lốc xoáy, Cầu lửa, Mây Boss)
      for (const hz of r.hazards) {
        if (hz.delay && hz.delay > 0) continue;
        if (hz.type === 'dragon') {
          ctx.drawImage(this.sprites.dragon, hz.x - 28, hz.y - 14);
        } else if (hz.type === 'meteor') {
          ctx.fillStyle = '#ff924c';
          ctx.beginPath(); ctx.arc(hz.x, hz.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3b0';
          ctx.beginPath(); ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'fireball') {
          ctx.fillStyle = '#ff5252';
          ctx.beginPath(); ctx.arc(hz.x, hz.y, 6, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'tornado') {
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = 3;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.ellipse(hz.x, hz.y + k * 14, 48 - k * 9, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (hz.type === 'fog') {
          ctx.fillStyle = 'rgba(20, 14, 38, 0.88)';
          ctx.beginPath();
          ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 24);
          ctx.fill();
          ctx.fillStyle = '#a78bfa';
          ctx.font = '700 11px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('☁ MÂY MÙ ☁', hz.x + hz.w / 2, hz.y + hz.h / 2 + 4);
        }
      }
    }

    // 10. Hiệu ứng ánh sáng & hạt
    this.vfx.drawEffects(ctx, w, h);

    // 11. Vệt mực ma thuật phát sáng theo ngón tay
    if (this.drawing && this.stroke.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#64b5f6';
      ctx.shadowColor = '#58a6ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 7;
      ctx.beginPath();
      this.stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // 12. Hiệu ứng bị choáng (dính bẫy Đầu Lâu)
    if (r?.timers.stun > 0) {
      ctx.fillStyle = 'rgba(255, 77, 109, 0.22)';
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  drawTowerAndWizard(ctx) {
    const w = this.w, gy = this.groundY;
    // Tường thành pixel
    ctx.fillStyle = '#1b2842';
    ctx.fillRect(0, gy, w, this.h - gy);
    ctx.fillStyle = '#2b3f66';
    for (let x = 0; x < w; x += 28) {
      ctx.fillRect(x, gy - 8, 16, 8);
    }
    ctx.fillStyle = '#131d33';
    for (let x = 6; x < w; x += 36) {
      ctx.fillRect(x, gy + 12, 18, 10);
      ctx.fillRect(x + 18, gy + 28, 18, 10);
    }

    // Bệ đứng của Pháp sư
    ctx.fillStyle = '#334b78';
    ctx.fillRect(w / 2 - 34, gy - 12, 68, 12);

    const wizObj = WIZARDS.find((z) => z.id === (this.run?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
    const spr = this.sprites.getWizard(wizObj);
    const bob = Math.sin(this.time * 4) * 1.5;
    ctx.drawImage(spr, Math.round(w / 2 - spr.width / 2), Math.round(gy - 12 - spr.height + bob));

    // Khào sáng Gun Hat khi đang kích hoạt
    if (this.run?.timers.gunhat > 0) {
      ctx.strokeStyle = '#ab87ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, gy - 44, 18 + Math.sin(this.time * 14) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawEnemy(ctx, en) {
    if (en.frog > 0) {
      ctx.drawImage(this.sprites.frog, en.x - 10, en.y - 6);
      return;
    }

    // Sắp xếp chùm bóng bay phía trên đầu địch
    const n = en.balloons.length;
    const spread = Math.min(26, n > 1 ? 52 / (n - 1) : 0);
    en.balloons.forEach((b, idx) => {
      b.ox = (idx - (n - 1) / 2) * spread;
      b.oy = -28 - (idx % 2) * 10;
      const bx = en.x + b.ox;
      const by = en.y + b.oy;

      // Dây nối bóng
      ctx.strokeStyle = 'rgba(200,220,255,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(en.x, en.y - 4); ctx.lineTo(bx, by + 13); ctx.stroke();

      // Thân bóng
      const effSym = this.effectiveSymbol(b);
      let fill = SYM_MAP[effSym]?.color || '#64b5f6';
      if (b.type === 'trap') fill = '#3b0d1f';
      else if (b.type === 'bomb') fill = Math.sin(this.time * 16) > 0 ? '#e63946' : '#8d1c26';
      else if (b.type === 'chameleon') fill = b.chamTimer < 0.5 ? '#ffffff' : `hsl(${(this.time * 140) % 360}, 70%, 55%)`;

      const rad = 16;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();

      // Viền bóng Băng / Bẫy
      if (b.type === 'ice') {
        ctx.strokeStyle = b.hp === 2 ? '#e0f7ff' : '#38bdf8';
        ctx.lineWidth = b.hp === 2 ? 3 : 1.5;
        ctx.stroke();
      } else if (b.type === 'trap') {
        ctx.strokeStyle = '#ff4d6d';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Vẽ ký hiệu trên bóng
      drawBalloonSymbol(ctx, this.recognizer, effSym, bx, by, rad, b.type === 'trap' ? '#ff4d6d' : '#0b1020');
    });

    // Thân thực thể (Hiệp sĩ / Rương / Bình thuốc)
    let spr = this.sprites.knight;
    if (en.kind === 'elite') spr = this.sprites.eliteKnight;
    else if (en.kind === 'chest') spr = this.sprites.chest;
    else if (en.kind === 'potion') spr = this.sprites.potion;

    ctx.drawImage(spr, Math.round(en.x - spr.width / 2), Math.round(en.y - spr.height / 2));

    // Phủ băng nếu đang đóng băng / làm chậm
    if (en.frozen > 0 || en.chilled > 0) {
      ctx.fillStyle = en.frozen > 0 ? 'rgba(128, 229, 255, 0.5)' : 'rgba(128, 229, 255, 0.25)';
      ctx.fillRect(en.x - 14, en.y - 14, 28, 28);
    }
  }

  drawBoss(ctx, b) {
    const spr = this.sprites.boss;
    ctx.drawImage(spr, Math.round(b.x - spr.width / 2), Math.round(b.y - spr.height / 2));

    // Thanh HP Boss
    const bw = 96;
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(b.x - bw / 2, b.y - 34, bw, 8);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(b.x - bw / 2 + 1, b.y - 33, (bw - 2) * (b.hp / b.maxHp), 6);

    // Chuỗi Spell Combo cần vẽ liên tiếp
    const spacing = 30;
    const startX = b.x - ((b.combo.length - 1) * spacing) / 2;
    const cy = b.y + 34;
    b.combo.forEach((symId, i) => {
      const cx = startX + i * spacing;
      const done = i < b.comboIdx;
      const active = i === b.comboIdx;
      ctx.fillStyle = done ? '#166534' : (active ? '#4c1d95' : '#0f172a');
      ctx.strokeStyle = active ? '#fde047' : '#475569';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawBalloonSymbol(ctx, this.recognizer, symId, cx, cy, 13, done ? '#86efac' : '#ffffff');
    });
  }
}

new ArcaneTouchGame();