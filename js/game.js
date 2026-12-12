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
    this.groundY = 490;
    this.time = 0;
    this.castAnim = 0;
    this.emberTimer = 0;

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

    this.enterTitle();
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

  saveMeta() { localStorage.setItem(SAVE_META_KEY, JSON.stringify(this.meta)); }
  saveSettings() { localStorage.setItem(SAVE_SET_KEY, JSON.stringify(this.settings)); }

  saveRunState() {
    if (!this.run) return;
    const snap = {
      wave: this.run.wave, score: this.run.score, gold: this.run.gold,
      hp: this.run.hp, maxHp: this.run.maxHp, mana: this.run.mana,
      wizardId: this.run.wizardId, equippedSpells: this.run.equippedSpells,
      cards: this.run.cards, relics: this.run.relics, enchants: this.run.enchants,
      cheated: this.run.cheated, nextElite: this.run.nextElite
    };
    localStorage.setItem(SAVE_RUN_KEY, JSON.stringify(snap));
  }

  clearRunSave() { localStorage.removeItem(SAVE_RUN_KEY); }
  vibrate(p) { if (this.settings.haptics && navigator.vibrate) navigator.vibrate(p); }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = 360;
    this.h = Math.max(580, Math.min(860, Math.round(360 * (rect.height / Math.max(1, rect.width)))));
    this.groundY = this.h - 152; // Phần tường thành dưới chứa thanh phép & 3 nút menu
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  // ==================== DOCK & TITLE (1 MÀN HÌNH) ====================
  bindUI() {
    const $ = (id) => document.getElementById(id);
    $('btn-play').onclick = () => { this.sfx.unlock(); this.startNewRun(); };
    $('btn-continue').onclick = () => { this.sfx.unlock(); this.continueSavedRun(); };
    $('btn-dock-wizard').onclick = () => { this.sfx.unlock(); this.openWizardModal(); };
    $('btn-dock-spells').onclick = () => { this.sfx.unlock(); this.openSpellsModal(); };
    $('btn-dock-settings').onclick = () => { this.sfx.unlock(); this.openSettings('general'); };
    $('btn-close-settings').onclick = () => this.closeSettings();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => this.renderSettingsTab(btn.dataset.tab);
    });
  }

  enterTitle() {
    this.state = 'TITLE';
    this.run = null;
    document.getElementById('title-overlay').classList.remove('hidden');
    document.getElementById('hud-sub').classList.add('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('meta-best').textContent = `🏆 Kỷ lục: ${this.meta.highScore}`;
    document.getElementById('btn-continue').classList.toggle('hidden', !localStorage.getItem(SAVE_RUN_KEY));
    this.rebuildSpellBar();
    this.updateHUD();
  }

  // Popup 1: Pháp sư (ở Title: chọn/mua; trong trận: xem Build hiện tại)
  openWizardModal() {
    if (this.state !== 'MODAL') this.prevState = this.state;
    if (this.prevState === 'PLAYING' && this.run) {
      const wiz = WIZARDS.find((z) => z.id === this.run.wizardId) || WIZARDS[0];
      const cardsHtml = this.run.cards.length
        ? this.run.cards.map((id) => `<div class="choice-card ${CARD_MAP[id].cat}"><div class="choice-top"><span>${CARD_MAP[id].name}</span><span class="choice-tag">${CARD_MAP[id].tag}</span></div><div class="choice-desc">${CARD_MAP[id].desc}</div></div>`).join('')
        : '<div class="choice-desc">Chưa có thẻ nâng cấp nào trong ván này.</div>';
      const relicsHtml = this.run.relics.length
        ? this.run.relics.map((id) => `<div class="choice-card relic"><div class="choice-top"><span>${RELIC_MAP[id].icon} ${RELIC_MAP[id].name}</span></div><div class="choice-desc">${RELIC_MAP[id].desc}</div></div>`).join('')
        : '<div class="choice-desc">Chưa có cổ vật.</div>';

      this.showModal(`
        <div class="modal-head"><h3>🧙 ${wiz.name} (Build hiện tại)</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="choice-desc" style="margin-bottom:8px;">${wiz.desc}</div>
        <div class="choice-list">${relicsHtml}${cardsHtml}</div>
      `);
      document.getElementById('m-close').onclick = () => this.closeModal();
      return;
    }

    const renderWiz = () => {
      this.showModal(`
        <div class="modal-head"><h3>🧙 Chọn Pháp Sư</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="meta-row"><span>Vàng tích lũy</span><span>🪙 ${this.meta.gold}</span></div>
        <div class="choice-list" id="wiz-modal-list"></div>
      `);
      document.getElementById('m-close').onclick = () => this.closeModal();
      const list = document.getElementById('wiz-modal-list');
      WIZARDS.forEach((w) => {
        const unlocked = this.meta.unlockedWizards.includes(w.id);
        const sel = this.meta.selectedWizard === w.id;
        const btn = document.createElement('button');
        btn.className = `choice-card ${sel ? 'selected' : ''}`;
        btn.innerHTML = `
          <div class="choice-top">
            <span>${w.name}</span>
            <span class="choice-tag">${unlocked ? (sel ? 'Đang chọn ✓' : 'Chọn') : `Mở khóa 🪙${w.cost}`}</span>
          </div>
          <div class="choice-desc">${w.desc}</div>`;
        btn.onclick = () => {
          if (unlocked) {
            this.meta.selectedWizard = w.id;
            this.saveMeta();
            this.sfx.pop(3);
            renderWiz();
          } else if (this.meta.gold >= w.cost) {
            this.meta.gold -= w.cost;
            this.meta.unlockedWizards.push(w.id);
            this.meta.selectedWizard = w.id;
            this.saveMeta();
            this.sfx.coin();
            renderWiz();
          } else {
            this.sfx.trap();
          }
        };
        list.appendChild(btn);
      });
    };
    renderWiz();
  }

  // Popup 2: Phép thuật (Chọn 3 phép trang bị + xem hướng vẽ 15 phép & Bẫy)
  openSpellsModal() {
    if (this.state !== 'MODAL') this.prevState = this.state;
    const renderSp = () => {
      const eq = this.run ? this.run.equippedSpells : this.meta.equippedSpells;
      this.showModal(`
        <div class="modal-head"><h3>📖 15 Phép Thuật (${eq.length}/3)</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="choice-desc" style="margin-bottom:8px;">Chạm để trang bị tối đa 3 phép vào thanh phép. Chấm trắng là điểm đặt tay vẽ 1 nét.</div>
        <div class="loadout-grid" id="sp-modal-grid"></div>
        <div class="choice-card risk" style="margin-top:8px;">
          <div class="choice-top"><span>☠ Bẫy Đầu Lâu (L)</span><span class="choice-tag">Cấm vẽ</span></div>
          <div class="choice-desc">Tuyệt đối không vẽ ký hiệu L màu đỏ — vẽ trúng bị khóa tay 1 giây!</div>
        </div>
      `);
      document.getElementById('m-close').onclick = () => {
        this.rebuildSpellBar();
        this.closeModal();
      };
      const grid = document.getElementById('sp-modal-grid');
      SPELLS.forEach((sp) => {
        const isEq = eq.includes(sp.id);
        const btn = document.createElement('button');
        btn.className = `sp-pick ${isEq ? 'equipped' : ''}`;
        const cv = document.createElement('canvas');
        cv.width = 40; cv.height = 40;
        drawGesturePreview(cv, this.recognizer, sp.id, sp.color);
        btn.appendChild(cv);
        const nm = document.createElement('span');
        nm.textContent = `${sp.name} (${sp.sym})`;
        const ds = document.createElement('small');
        ds.textContent = `${sp.mana}M • ${sp.group}`;
        btn.appendChild(nm);
        btn.appendChild(ds);
        btn.title = sp.desc;
        btn.onclick = () => {
          if (isEq) {
            if (eq.length > 1) {
              const idx = eq.indexOf(sp.id);
              eq.splice(idx, 1);
            }
          } else {
            if (eq.length >= 3) eq.shift();
            eq.push(sp.id);
          }
          this.meta.equippedSpells = [...eq];
          this.saveMeta();
          this.sfx.pop(2);
          renderSp();
        };
        grid.appendChild(btn);
      });
    };
    renderSp();
  }

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    this.state = this.prevState;
    this.updateHUD();
  }

  // ==================== CHẠY VÁN ====================
  createRunObject(base = null) {
    const wiz = WIZARDS.find((w) => w.id === (base?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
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
      cheated: Boolean(base?.cheated || this.isAnyCheatActive()),
      nextElite: Boolean(base?.nextElite),

      combo: 0, streak: 0, missShieldUsed: false,
      kaleidoCount: 0, brokenHourglassCd: 0, chaosTimer: 10,

      enemies: [], falling: [], hazards: [], boss: null,
      cooldowns: {},
      timers: {
        slow: 0, gunhat: 0, gunhatShot: 0, unicorn: 0, illusion: 0,
        kaleido: 0, midas: 0, barrier: 0, blizzard: 0, stun: 0, blackhole: 0
      },
      fireWall: 0, waveSpawned: 0, waveQuota: 8, spawnTimer: 0.6, waveClearDelay: 0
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
    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('hud-sub').classList.remove('hidden');
    this.rebuildSpellBar();
    this.updateHUD();
  }

  hasCard(id) { return this.run && this.run.cards.includes(id); }
  hasRelic(id) { return this.run && this.run.relics.includes(id); }

  isAnyCheatActive() {
    const c = this.settings.cheats;
    return c.noCooldown || c.freeCastAll || c.godMode || Math.abs(c.timeScale - 1) > 0.01;
  }

  markCheated() { if (this.run) this.run.cheated = true; this.updateHUD(); }

  setupWave(num) {
    const r = this.run;
    r.wave = num;
    r.enemies = []; r.falling = []; r.hazards = []; r.boss = null;
    r.waveSpawned = 0; r.waveClearDelay = 0; r.spawnTimer = 0.6;
    if (r.wizardId === 'pyro' && r.fireWall < 1) r.fireWall = 1;

    const isBoss = num % 5 === 0;
    if (isBoss) { r.waveQuota = 999; this.spawnBoss(); }
    else { r.waveQuota = 7 + num * 3 + (r.nextElite ? 5 : 0); }

    this.vfx.floatText(
      this.w / 2, this.h * 0.34,
      isBoss ? `⚠ BOSS WAVE ${num} ⚠` : (r.nextElite ? `★ ELITE WAVE ${num}` : `WAVE ${num}`),
      isBoss ? '#ff7eb6' : '#ffd54f', 19
    );
    this.saveRunState();
    this.updateHUD();
  }

  // ==================== SPAWN ====================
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
    return { sym: symId, type, hp: type === 'ice' ? 2 : 1, chamTimer: 2.5, ox: 0, oy: 0 };
  }

  spawnEnemy(forceKind = null) {
    const r = this.run;
    const w = r.wave;
    // Rơi trong khoảng trời thoáng giữa 2 tòa tháp
    const x = 76 + Math.random() * (this.w - 152);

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
          type = 'trap'; sym = TRAP_SYMBOL.id;
        }
      }
      balloons.push(this.makeBalloon(sym, type));
    }

    const baseSpeed = 28 + Math.min(44, w * 4.0) + Math.random() * 10;
    r.enemies.push({
      kind, x, y: -32, speed: baseSpeed * (kind === 'elite' ? 1.12 : 1),
      balloons, chilled: 0, frozen: 0, frog: 0, bob: Math.random() * Math.PI * 2
    });
  }

  spawnBoss() {
    const tier = Math.floor(this.run.wave / 5);
    const maxHp = 3 + tier;
    this.run.boss = {
      x: this.w / 2, y: 118, dir: 1, hp: maxHp, maxHp,
      combo: this.generateBossCombo(3 + Math.min(2, tier - 1)),
      comboIdx: 0, minionTimer: 3.4, fogTimer: 5.5
    };
  }

  generateBossCombo(len) {
    const pool = this.availableBalloonSymbols();
    return Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)]);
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
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 4) this.stroke.push(p);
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

    const allowed = new Set(REGULAR_SYMBOLS.map((s) => s.id));
    if (r.enemies.some((en) => en.balloons.some((b) => b.type === 'trap'))) allowed.add(TRAP_SYMBOL.id);
    if (this.settings.cheats.freeCastAll) SPELLS.forEach((s) => allowed.add(s.id));
    else r.equippedSpells.forEach((id) => allowed.add(id));

    const res = this.recognizer.recognize(pts, allowed);
    if (!res) { this.onDrawMiss(); return; }

    const id = res.id;
    this.castAnim = 0.32;

    if (SPELL_MAP[id]) {
      const ok = this.tryCastSpell(id);
      if (!ok) this.vfx.floatText(this.w / 2, this.groundY - 52, 'Chưa đủ Mana / Đang CD', '#ff99a3', 12);
      return;
    }

    if (id === TRAP_SYMBOL.id) {
      this.sfx.trap();
      this.vibrate([40, 30, 60]);
      r.timers.stun = 1.0;
      r.enemies.forEach((e) => { e.y += 26; });
      this.vfx.addShake(10);
      this.vfx.addFlash('#ff4d6d', 0.35);
      this.vfx.floatText(this.w / 2, this.h * 0.42, '☠ BẪY! KHÓA TAY 1s', '#ff6b81', 16);
      this.onDrawMiss(true);
      return;
    }

    let hitSomething = false;
    if (r.boss && r.boss.combo[r.boss.comboIdx] === id) {
      hitSomething = true;
      r.boss.comboIdx++;
      this.sfx.pop(r.combo + 3);
      this.vfx.beam(this.w / 2 + 16, this.groundY - 46, r.boss.x, r.boss.y, '#c77dff', true, 0.25);
      if (r.boss.comboIdx >= r.boss.combo.length) this.damageBoss(1);
    }

    const hitCount = this.popBySymbol(id);
    if (hitCount > 0) hitSomething = true;

    if (hitSomething) {
      r.combo += Math.max(1, hitCount);
      r.streak += Math.max(1, hitCount);
      r.missShieldUsed = false;
      this.triggerSymbolEnchant(id);
      if (this.hasCard('swift_pulse') && dur < 0.35) this.pushAllEnemiesUp(24, '#a986f5');
      if (this.hasCard('glass_cannon') && Math.random() < 0.5) this.pushAllEnemiesUp(32, '#ff6b81');
      if (this.hasCard('flame_streak') && r.streak >= 30) {
        r.streak = 0; r.fireWall = Math.min(2, r.fireWall + 1);
        this.vfx.floatText(this.w / 2, this.groundY - 45, '🔥 HỒI TƯỜNG LỬA!', '#ff924c', 14);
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
      this.vfx.floatText(this.w / 2, this.groundY - 45, '🛡 Giữ Combo', '#a986f5', 12);
      return;
    }
    r.combo = 0; r.streak = 0;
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
        if (b.type !== 'trap' && this.effectiveSymbol(b) === symId) targets.push({ en, idx: i });
      }
    }

    for (const t of targets) {
      const b = t.en.balloons[t.idx];
      if (!b) continue;
      this.vfx.beam(this.w / 2 + 16, this.groundY - 46, t.en.x + b.ox, t.en.y + b.oy, SYM_MAP[symId]?.color || '#64b5f6', false, 0.18);
      if (this.damageBalloon(t.en, t.idx, dmg, true)) popped++;
    }

    if (popped > 1) {
      r.score += popped * 15;
      this.vfx.floatText(this.w / 2, this.h * 0.4, `COMBO x${popped}!`, '#ffd54f', 16);
      this.vfx.addShake(Math.min(8, popped * 1.8));
    }
    return popped;
  }

  damageBalloon(en, idx, dmg = 1, allowChain = true) {
    const r = this.run;
    const b = en.balloons[idx];
    if (!b) return false;
    const bx = en.x + b.ox, by = en.y + b.oy;
    b.hp -= dmg;

    if (b.hp > 0) {
      this.sfx.pop(0);
      this.vfx.burst(bx, by, '#93e5ff', 6, 80);
      return true;
    }

    en.balloons.splice(idx, 1);
    this.sfx.pop(r.combo);
    const col = b.type === 'bomb' ? '#ff6b4a' : (b.type === 'ice' ? '#7dd3fc' : (SYM_MAP[b.sym]?.color || '#64b5f6'));
    this.vfx.burst(bx, by, col, 11, 125);

    const mult = r.timers.unicorn > 0 && en.y < this.groundY * 0.62 ? 2 : 1;
    r.score += 10 * mult;
    r.mana = Math.min(100, r.mana + (r.wizardId === 'chrono' ? 4.8 : 6) * (r.timers.midas > 0 ? 2 : 1));
    if (r.timers.midas > 0) {
      r.gold += 3 * mult;
      this.vfx.floatText(bx, by, `+${3 * mult}🪙`, '#facc15', 11);
    }

    if (this.hasRelic('kaleidoscope')) {
      r.kaleidoCount++;
      if (r.kaleidoCount >= 15) {
        r.kaleidoCount = 0; r.timers.kaleido = 4.0;
        this.vfx.floatText(this.w / 2, this.h * 0.34, '🔮 KÍNH VẠN HOA!', '#e879f9', 15);
      }
    }

    if (b.type === 'bomb') {
      this.sfx.explode();
      this.vfx.ring(bx, by, 95, '#ff7043', 0.32);
      this.vfx.addShake(8);
      this.explodeRadius(bx, by, 95, false);
    } else if (b.type === 'ice') {
      this.chillRadius(bx, by, 100);
    }

    if (en.frozen > 0 && allowChain) this.chainPopNearest(bx, by, 1, '#80e5ff', true);
    if (this.hasCard('frost_nova')) {
      this.chillRadius(bx, by, 90);
      if (this.hasCard('shatter_ice') && en.chilled > 0 && allowChain) this.chainPopNearest(bx, by, 1, '#63c5eb', false);
    }
    if (allowChain && this.hasCard('chain_bolt') && Math.random() < 0.3) {
      this.chainPopNearest(bx, by, this.hasCard('storm_surge') ? 3 : 1, '#ffe066', false, this.hasCard('storm_surge'));
    }

    if (!en.balloons.some((bl) => bl.type !== 'trap')) this.dropEnemy(en);
    return true;
  }

  dropEnemy(en) {
    const r = this.run;
    const idx = r.enemies.indexOf(en);
    if (idx === -1) return;
    r.enemies.splice(idx, 1);

    const mult = r.timers.unicorn > 0 && en.y < this.groundY * 0.62 ? 2 : 1;
    if (en.kind === 'chest') {
      const g = (35 + r.wave * 6) * (this.hasRelic('greedy_quill') ? 2 : 1) * mult;
      r.gold += g; this.sfx.coin();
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

    r.gold += (en.kind === 'elite' ? 18 : 6) * mult;
    r.score += (en.kind === 'elite' ? 60 : 25) * mult;
    r.falling.push({ x: en.x, y: en.y, vy: 20, rot: 0, kind: en.kind });
  }

  explodeRadius(cx, cy, radius, allowChain = false) {
    for (const en of [...this.run.enemies]) {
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
      let best = null, bestMetric = Infinity;
      for (const en of this.run.enemies) {
        if (onlyFrozen && en.frozen <= 0) continue;
        const bIdx = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bIdx === -1) continue;
        const m = preferLowest ? -en.y : Math.hypot(en.x - lx, en.y - ly);
        if (m < bestMetric) { bestMetric = m; best = { en, bIdx }; }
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
    for (const en of this.run.enemies) en.y = Math.max(36, en.y - amount);
  }

  triggerSymbolEnchant(symId) {
    const ench = this.run.enchants[symId];
    if (ench === 'mana') this.run.mana = Math.min(100, this.run.mana + 15);
    else if (ench === 'zap') this.chainPopNearest(this.w / 2 + 16, this.groundY - 46, 1, '#ffe066', false, true);
    else if (ench === 'slow') this.run.timers.slow = Math.max(this.run.timers.slow, 1.5);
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
    this.castAnim = 0.55;
    this.sfx.spell();
    this.vibrate([20, 30, 35]);
    this.vfx.floatText(this.w / 2, this.h * 0.28, `✦ ${sp.name.toUpperCase()}!`, sp.color, 18);
    this.vfx.addFlash(sp.color, 0.22);

    switch (sp.id) {
      case 'hourglass':
        r.timers.slow = Math.max(r.timers.slow, 5.0);
        this.vfx.ring(this.w / 2, this.h * 0.4, 210, '#4dd0e1', 0.45);
        break;
      case 'lightning':
        this.sfx.thunder(); this.vfx.addHitStop(0.055); this.vfx.addShake(12);
        [...r.enemies].forEach((en) => {
          this.vfx.beam(en.x + (Math.random() - 0.5) * 30, 0, en.x, en.y, '#ffe066', true, 0.32);
          en.balloons = []; this.dropEnemy(en);
        });
        if (r.boss) this.damageBoss(1);
        break;
      case 'fire':
        r.fireWall = Math.min(3, r.fireWall + 1);
        this.vfx.burst(this.w / 2, this.groundY, '#ff6b4a', 20, 140);
        break;
      case 'frog':
        r.enemies.forEach((en) => {
          if (en.kind === 'knight' || en.kind === 'elite') {
            en.frog = 1.1; en.balloons = [];
            this.vfx.burst(en.x, en.y, '#4ade80', 10, 90);
          }
        });
        break;
      case 'dragon':
        r.hazards.push({ type: 'dragon', x: -60, y: this.groundY * 0.52, vx: 290, life: 2.2 });
        this.vfx.addShake(7);
        break;
      case 'nuke':
        this.sfx.explode(); this.vfx.addHitStop(0.05); this.vfx.addShake(11);
        [...r.enemies].forEach((en) => { en.balloons = []; this.dropEnemy(en); });
        for (let i = 0; i < 12; i++) {
          r.hazards.push({ type: 'fireball', x: 64 + Math.random() * (this.w - 128), y: this.groundY - 20, vx: (Math.random() - 0.5) * 80, vy: -240 - Math.random() * 140, life: 2.4 });
        }
        break;
      case 'gunhat':
        r.timers.gunhat = 6.0; r.timers.gunhatShot = 0.05;
        break;
      case 'unicorn':
        r.timers.unicorn = 8.0;
        break;
      case 'meteor':
        for (let i = 0; i < 9; i++) {
          r.hazards.push({ type: 'meteor', delay: i * 0.28, x: this.w + 40, y: -30 + Math.random() * 150, vx: -230 - Math.random() * 80, vy: 260 + Math.random() * 80, life: 3.0 });
        }
        break;
      case 'blackhole':
        r.timers.blackhole = 4.0;
        r.hazards.push({ type: 'blackhole', x: this.w / 2, y: this.groundY * 0.45, life: 4.0 });
        break;
      case 'blizzard':
        r.timers.blizzard = 4.0;
        r.enemies.forEach((en) => { en.frozen = 4.0; this.vfx.burst(en.x, en.y, '#80e5ff', 8, 70); });
        break;
      case 'illusion':
        r.timers.illusion = 5.0;
        this.vfx.ring(this.w / 2, this.groundY * 0.5, 220, '#e879f9', 0.4);
        break;
      case 'tornado':
        r.hazards = r.hazards.filter((hz) => hz.type !== 'fog');
        r.hazards.push({ type: 'tornado', x: this.w / 2, y: this.groundY, vy: -320, life: 1.6 });
        r.enemies.forEach((en) => {
          en.y = Math.max(36, en.y - 180);
          const i = en.balloons.findIndex((b) => b.type !== 'trap');
          if (i !== -1) this.damageBalloon(en, i, 1, false);
        });
        break;
      case 'barrier':
        r.timers.barrier = 7.0;
        break;
      case 'midas':
        r.timers.midas = 6.0;
        this.spawnEnemy('chest'); this.spawnEnemy('chest');
        break;
    }
  }

  damageBoss(dmg) {
    const b = this.run.boss;
    if (!b) return;
    b.hp -= dmg;
    this.sfx.bossHit(); this.vfx.addHitStop(0.06); this.vfx.addShake(12);
    this.vfx.burst(b.x, b.y, '#f59e0b', 24, 180);
    this.run.hazards = this.run.hazards.filter((hz) => hz.type !== 'fog');

    if (b.hp <= 0) {
      this.vfx.burst(b.x, b.y, '#c77dff', 36, 220);
      this.vfx.floatText(b.x, b.y, 'BOSS BỊ HẠ! +150🪙', '#fde047', 18);
      this.run.gold += 150; this.run.score += 500;
      this.run.boss = null; this.run.enemies = []; this.run.waveClearDelay = 0.9;
    } else {
      b.y = Math.max(110, b.y - 38);
      b.combo = this.generateBossCombo(b.combo.length);
      b.comboIdx = 0;
    }
  }

  // ==================== VÒNG LẶP CẬP NHẬT ====================
  tick(rawDt) {
    this.time += rawDt;
    if (this.castAnim > 0) this.castAnim = Math.max(0, this.castAnim - rawDt);

    // Tàn lửa bay từ 2 ngọn đuốc trên 2 tòa tháp (luôn chạy cả ở màn hình chờ)
    this.emberTimer -= rawDt;
    if (this.emberTimer <= 0) {
      this.emberTimer = 0.14;
      const topY = this.groundY - 198;
      this.vfx.ember(32, topY, Math.random() < 0.5 ? '#ff924c' : '#fde047');
      this.vfx.ember(this.w - 32, topY, Math.random() < 0.5 ? '#ff924c' : '#fde047');
    }

    if (this.state !== 'PLAYING' || !this.run) {
      this.vfx.update(rawDt);
      return;
    }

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

    for (const k of Object.keys(r.cooldowns)) r.cooldowns[k] = Math.max(0, r.cooldowns[k] - rawDt);
    for (const k of Object.keys(r.timers)) if (r.timers[k] > 0) r.timers[k] = Math.max(0, r.timers[k] - dt);
    if (r.brokenHourglassCd > 0) r.brokenHourglassCd = Math.max(0, r.brokenHourglassCd - rawDt);

    if (r.wizardId === 'chaos') {
      r.chaosTimer -= dt;
      if (r.chaosTimer <= 0) {
        r.chaosTimer = 10;
        this.executeSpell(SPELLS[Math.floor(Math.random() * SPELLS.length)]);
      }
    }

    if (r.timers.gunhat > 0) {
      r.timers.gunhatShot -= dt;
      if (r.timers.gunhatShot <= 0) {
        r.timers.gunhatShot = 0.35;
        this.chainPopNearest(this.w / 2, this.groundY - 52, 1, '#ab87ff', false, true);
      }
    }

    if (!r.boss && r.waveSpawned < r.waveQuota) {
      r.spawnTimer -= dt;
      if (r.spawnTimer <= 0) {
        this.spawnEnemy();
        r.waveSpawned++;
        r.spawnTimer = Math.max(0.55, 1.85 - r.wave * 0.09) * (0.75 + Math.random() * 0.5);
      }
    }

    if (r.boss) {
      const b = r.boss;
      b.x += b.dir * 34 * dt;
      if (b.x < 96 || b.x > this.w - 96) b.dir *= -1;
      b.y += (r.timers.slow > 0 ? 3 : 8) * dt;
      b.minionTimer -= dt;
      if (b.minionTimer <= 0) { b.minionTimer = 3.6; this.spawnEnemy('knight'); }
      b.fogTimer -= dt;
      if (b.fogTimer <= 0) {
        b.fogTimer = 7.5;
        r.hazards.push({ type: 'fog', x: 70 + Math.random() * (this.w - 220), y: 170 + Math.random() * 120, w: 135, h: 90, life: 4.5 });
      }
      if (b.y > this.groundY - 55) { b.y = 118; this.damageCastle(); }
    }

    const globalSlow = (r.timers.slow > 0 ? 0.35 : 1) * (r.wizardId === 'chrono' ? 0.85 : 1) * (this.hasRelic('greedy_quill') ? 1.15 : 1);

    for (let i = r.enemies.length - 1; i >= 0; i--) {
      const en = r.enemies[i];
      if (en.frog > 0) {
        en.frog -= dt;
        if (en.frog <= 0.65) en.y -= 260 * dt;
        if (en.y < -40) { r.enemies.splice(i, 1); r.score += 20; }
        continue;
      }

      if (en.chilled > 0) en.chilled = Math.max(0, en.chilled - dt);
      if (en.frozen > 0) en.frozen = Math.max(0, en.frozen - dt);

      for (const bl of en.balloons) {
        if (bl.type === 'chameleon') {
          bl.chamTimer -= dt;
          if (bl.chamTimer <= 0) { bl.chamTimer = 2.5; bl.sym = this.pickRandomSym(); }
        }
      }

      if (this.hasRelic('magic_magnet') && en.balloons[0]) {
        const mySym = en.balloons[0].sym;
        for (const other of r.enemies) {
          if (other !== en && other.balloons[0]?.sym === mySym) {
            en.x += Math.sign(other.x - en.x) * 14 * dt;
            break;
          }
        }
      }

      const bh = r.hazards.find((h) => h.type === 'blackhole');
      if (bh) {
        en.x += (bh.x - en.x) * 2.2 * dt;
        en.y += (bh.y - en.y) * 2.2 * dt;
      } else if (en.frozen <= 0) {
        en.y += en.speed * globalSlow * (en.chilled > 0 ? 0.7 : 1) * dt;
        en.x += Math.sin(this.time * 1.8 + en.bob) * 10 * dt;
      }
      en.x = Math.max(66, Math.min(this.w - 66, en.x));

      if (this.hasRelic('broken_hourglass') && r.brokenHourglassCd <= 0 && (en.kind === 'knight' || en.kind === 'elite') && en.y > this.groundY * 0.8) {
        r.brokenHourglassCd = 20;
        r.timers.slow = Math.max(r.timers.slow, 3.0);
        this.vfx.floatText(this.w / 2, this.groundY * 0.55, '⏳ ĐỒNG HỒ CÁT VỠ!', '#4dd0e1', 15);
      }

      if (r.timers.barrier > 0 && (en.kind === 'knight' || en.kind === 'elite') && en.y >= this.groundY * 0.78) {
        en.y -= 95;
        this.vfx.burst(en.x, this.groundY * 0.78, '#60a5fa', 10, 120);
        const bi = en.balloons.findIndex((b) => b.type !== 'trap');
        if (bi !== -1) this.damageBalloon(en, bi, 1, false);
        continue;
      }

      if (en.y >= this.groundY - 12) {
        r.enemies.splice(i, 1);
        if (en.kind === 'chest' || en.kind === 'potion') continue;
        if (r.fireWall > 0) {
          r.fireWall--; this.sfx.explode();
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

    for (let i = r.falling.length - 1; i >= 0; i--) {
      const f = r.falling[i];
      f.vy += 560 * dt; f.y += f.vy * dt; f.rot += 9 * dt;
      if (f.y >= this.groundY) {
        r.falling.splice(i, 1);
        this.vfx.burst(f.x, this.groundY, '#94a3b8', 8, 80);
        if (this.hasCard('ember_fall')) {
          this.chainPopNearest(f.x, this.groundY, this.hasCard('inferno_ground') ? 3 : 1, '#ff7043', false, true);
          if (this.hasCard('inferno_ground')) r.hazards.push({ type: 'firepatch', x: f.x, y: this.groundY - 6, life: 3.0 });
        }
      }
    }

    for (let i = r.hazards.length - 1; i >= 0; i--) {
      const hz = r.hazards[i];
      if (hz.delay && hz.delay > 0) { hz.delay -= dt; continue; }
      hz.life -= dt;

      if (hz.type === 'dragon') {
        hz.x += hz.vx * dt;
        this.vfx.burst(hz.x - 20, hz.y, '#fb923c', 2, 60);
        for (const en of [...r.enemies]) {
          if (Math.abs(en.x - hz.x) < 48 && Math.abs(en.y - hz.y) < 110) { en.balloons = []; this.dropEnemy(en); }
        }
      } else if (hz.type === 'fireball') {
        hz.x += hz.vx * dt; hz.y += hz.vy * dt;
        for (const en of [...r.enemies]) {
          if (Math.hypot(en.x - hz.x, en.y - hz.y) < 34 && en.balloons.length) {
            this.damageBalloon(en, 0, 2, false); hz.life = 0; break;
          }
        }
      } else if (hz.type === 'meteor') {
        hz.x += hz.vx * dt; hz.y += hz.vy * dt;
        this.vfx.burst(hz.x, hz.y, '#ff924c', 1, 50);
        if (r.boss && Math.hypot(r.boss.x - hz.x, r.boss.y - hz.y) < 48) {
          this.damageBoss(1); hz.life = 0;
        } else {
          for (const en of [...r.enemies]) {
            if (Math.hypot(en.x - hz.x, en.y - hz.y) < 42) {
              this.vfx.ring(hz.x, hz.y, 70, '#ff7043', 0.25);
              this.explodeRadius(hz.x, hz.y, 70, false); hz.life = 0; break;
            }
          }
        }
      } else if (hz.type === 'tornado') {
        hz.y += hz.vy * dt;
      } else if (hz.type === 'firepatch') {
        for (const en of [...r.enemies]) {
          if (Math.abs(en.x - hz.x) < 32 && en.y > this.groundY - 38) { en.balloons = []; this.dropEnemy(en); }
        }
      } else if (hz.type === 'blackhole' && hz.life <= 0) {
        this.sfx.explode(); this.vfx.ring(hz.x, hz.y, 130, '#c77dff', 0.4);
        this.explodeRadius(hz.x, hz.y, 130, false);
      }

      if (hz.life <= 0) r.hazards.splice(i, 1);
    }

    if (!r.boss && r.waveSpawned >= r.waveQuota && r.enemies.length === 0 && r.falling.length === 0) {
      r.waveClearDelay += rawDt;
      if (r.waveClearDelay >= 0.65) this.onWaveCleared();
    }

    this.updateHUD();
  }

  damageCastle() {
    const r = this.run;
    r.hp--; r.combo = 0; r.streak = 0;
    this.sfx.hurt(); this.vibrate([80, 40, 120]);
    this.vfx.addShake(14); this.vfx.addFlash('#ff4d6d', 0.45);
    this.pushAllEnemiesUp(75, '#ff4d6d');
    if (r.hp <= 0) this.onGameOver();
    this.updateHUD();
  }

  onWaveCleared() {
    const r = this.run;
    const rewardRelic = r.wave % 5 === 0 || r.nextElite;
    r.nextElite = false;
    if (rewardRelic) this.openRelicModal(() => this.openCardDraft());
    else this.openCardDraft();
  }

  proceedNextWave() {
    const nextW = this.run.wave + 1;
    if (nextW % 5 !== 0 && this.run.wave % 2 === 0) this.openNodeSelection(() => this.setupWave(nextW));
    else { this.setupWave(nextW); this.enterPlaying(); }
  }

  onGameOver() {
    this.state = 'GAMEOVER';
    const r = this.run;
    this.meta.gold += r.gold;
    let isNewBest = false;
    if (!r.cheated && r.score > this.meta.highScore) { this.meta.highScore = r.score; isNewBest = true; }
    this.saveMeta(); this.clearRunSave();

    this.showModal(`
      <div class="modal-head"><h3>🏰 Tháp Đã Sụp Đổ</h3></div>
      <div class="meta-row"><span>Wave ${r.wave}</span><span>Điểm: ${r.score}</span><span>🪙 +${r.gold}</span></div>
      ${r.cheated ? '<div class="choice-desc" style="color:#ff8e99;margin-bottom:8px;">Chế độ Cheat đang bật — không lưu kỷ lục.</div>' : ''}
      ${isNewBest ? '<div class="choice-desc" style="color:#fde047;margin-bottom:8px;">🏆 Kỷ lục mới!</div>' : ''}
      <div class="choice-list">
        <button id="go-retry" class="btn-pixel btn-primary">↻ CHƠI LẠI NGAY</button>
        <button id="go-menu" class="btn btn-ghost">Về màn hình chính</button>
      </div>
    `);
    document.getElementById('go-retry').onclick = () => this.startNewRun();
    document.getElementById('go-menu').onclick = () => this.enterTitle();
  }

  // ==================== ROGUELIKE MODALS ====================
  showModal(html) {
    this.state = 'MODAL';
    document.getElementById('modal-box').innerHTML = html;
    document.getElementById('modal-overlay').classList.remove('hidden');
  }

  openCardDraft(onDone = null) {
    const r = this.run;
    const pool = CARDS.filter((c) => !r.cards.includes(c.id) && (!c.req || r.cards.includes(c.req)));
    if (!pool.length) { if (onDone) onDone(); else this.proceedNextWave(); return; }

    const weighted = [...pool];
    if (r.wizardId === 'pyro') pool.filter((c) => c.cat === 'fire').forEach((c) => weighted.push(c));
    const picks = [];
    while (picks.length < 3 && weighted.length) {
      const c = weighted.splice(Math.floor(Math.random() * weighted.length), 1)[0];
      if (!picks.includes(c)) picks.push(c);
    }

    this.showModal(`<div class="modal-head"><h3>✨ Chọn 1 Thẻ Nâng Cấp</h3></div><div class="choice-list" id="draft-list"></div>`);
    const list = document.getElementById('draft-list');
    picks.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = `choice-card ${c.cat}`;
      btn.innerHTML = `<div class="choice-top"><span>${c.name}</span><span class="choice-tag">${c.tag}</span></div><div class="choice-desc">${c.desc}</div>`;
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
    if (!avail.length) { if (onDone) onDone(); else this.enterPlaying(); return; }

    this.showModal(`<div class="modal-head"><h3>🏺 Chọn 1 Cổ Vật Hiếm</h3></div><div class="choice-list" id="relic-pick-list"></div>`);
    const list = document.getElementById('relic-pick-list');
    avail.sort(() => Math.random() - 0.5).slice(0, 3).forEach((rl) => {
      const btn = document.createElement('button');
      btn.className = 'choice-card relic';
      btn.innerHTML = `<div class="choice-top"><span>${rl.icon} ${rl.name}</span><span class="choice-tag">Cổ vật</span></div><div class="choice-desc">${rl.desc}</div>`;
      btn.onclick = () => {
        r.relics.push(rl.id); this.sfx.spell();
        if (onDone) onDone(); else this.enterPlaying();
      };
      list.appendChild(btn);
    });
  }

  openNodeSelection(nextWaveFn) {
    this.showModal(`
      <div class="modal-head"><h3>🧭 Chọn Nhánh Kế Tiếp</h3></div>
      <div class="choice-list">
        <button id="node-forge" class="choice-card ink"><div class="choice-top"><span>⚒️ Lò Rèn Ký Hiệu</span><span class="choice-tag">Yểm bùa</span></div><div class="choice-desc">Yểm bùa nội tại vĩnh viễn lên 1 ký hiệu bóng bay.</div></button>
        <button id="node-shop" class="choice-card relic"><div class="choice-top"><span>⛺ Trạm Nghỉ & Cửa Hàng</span><span class="choice-tag">🪙 ${this.run.gold}</span></div><div class="choice-desc">Dùng vàng hồi tim, mua thẻ nâng cấp hoặc cổ vật.</div></button>
        <button id="node-elite" class="choice-card risk"><div class="choice-top"><span>⚔️ Wave Tinh Anh</span><span class="choice-tag">Thưởng Cổ vật</span></div><div class="choice-desc">Địch đông & nhiều bóng dị — vượt qua nhận 1 Cổ vật.</div></button>
      </div>
    `);
    document.getElementById('node-forge').onclick = () => this.openForgeModal(nextWaveFn);
    document.getElementById('node-shop').onclick = () => this.openShopModal(nextWaveFn);
    document.getElementById('node-elite').onclick = () => { this.run.nextElite = true; nextWaveFn(); this.enterPlaying(); };
  }

  openForgeModal(nextWaveFn) {
    const syms = this.availableBalloonSymbols();
    const ench = ENCHANTS[Math.floor(Math.random() * ENCHANTS.length)];
    this.showModal(`<div class="modal-head"><h3>⚒️ Lò Rèn: ${ench.name}</h3></div><div class="choice-desc" style="margin-bottom:8px;">${ench.desc}</div><div class="loadout-grid" id="forge-syms"></div>`);
    const grid = document.getElementById('forge-syms');
    syms.forEach((sid) => {
      const s = SYM_MAP[sid];
      const btn = document.createElement('button');
      btn.className = 'sp-pick';
      const cv = document.createElement('canvas'); cv.width = 36; cv.height = 36;
      drawGesturePreview(cv, this.recognizer, sid, s.color);
      btn.appendChild(cv);
      const sp = document.createElement('span'); sp.textContent = s.name;
      btn.appendChild(sp);
      btn.onclick = () => { this.run.enchants[sid] = ench.id; this.sfx.spell(); nextWaveFn(); this.enterPlaying(); };
      grid.appendChild(btn);
    });
  }

  openShopModal(nextWaveFn) {
    const r = this.run;
    const renderShop = () => {
      this.showModal(`
        <div class="modal-head"><h3>⛺ Cửa Hàng</h3><span class="pill">🪙 ${r.gold}</span></div>
        <div class="choice-list">
          <button id="shop-hp" class="choice-card fire"><div class="choice-top"><span>❤️ Hồi 1 Tim</span><span class="choice-tag">🪙 60</span></div><div class="choice-desc">Hiện tại: ${r.hp}/${r.maxHp} tim.</div></button>
          <button id="shop-card" class="choice-card ink"><div class="choice-top"><span>✨ Mua 1 Lượt Chọn Thẻ</span><span class="choice-tag">🪙 80</span></div><div class="choice-desc">Chọn 1 trong 3 thẻ Roguelike.</div></button>
          <button id="shop-relic" class="choice-card relic"><div class="choice-top"><span>🏺 Mua 1 Cổ Vật Hiếm</span><span class="choice-tag">🪙 120</span></div><div class="choice-desc">Nhận 1 cổ vật chưa sở hữu.</div></button>
          <button id="shop-leave" class="btn-pixel btn-primary">Tiếp tục Wave kế →</button>
        </div>
      `);
      document.getElementById('shop-hp').onclick = () => { if (r.gold >= 60 && r.hp < r.maxHp) { r.gold -= 60; r.hp++; this.sfx.coin(); renderShop(); } else this.sfx.trap(); };
      document.getElementById('shop-card').onclick = () => { if (r.gold >= 80) { r.gold -= 80; this.sfx.coin(); this.openCardDraft(() => renderShop()); } else this.sfx.trap(); };
      document.getElementById('shop-relic').onclick = () => { if (r.gold >= 120 && r.relics.length < RELICS.length) { r.gold -= 120; this.sfx.coin(); this.openRelicModal(() => renderShop()); } else this.sfx.trap(); };
      document.getElementById('shop-leave').onclick = () => { nextWaveFn(); this.enterPlaying(); };
    };
    renderShop();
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
    this.rebuildSpellBar();
    this.updateHUD();
  }

  renderSettingsTab(tab) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    const body = document.getElementById('settings-body');

    if (tab === 'general') {
      body.innerHTML = `
        <div class="set-row"><label>Âm thanh 8-bit<small>Bật/tắt hiệu ứng chiptune</small></label><input type="checkbox" id="opt-sfx" ${this.settings.sfx ? 'checked' : ''} /></div>
        <div class="set-row"><label>Rung phản hồi (Haptics)<small>Rung nhẹ khi nổ combo & tung phép</small></label><input type="checkbox" id="opt-haptics" ${this.settings.haptics ? 'checked' : ''} /></div>
        <div class="set-row"><label>Làm chậm nhẹ khi đang vẽ<small>Giảm tốc độ rơi xuống 80% lúc kéo tay</small></label><input type="checkbox" id="opt-slowdraw" ${this.settings.drawSlowMo ? 'checked' : ''} /></div>
        ${this.run && this.prevState === 'PLAYING' ? '<button id="opt-quit-run" class="btn btn-danger" style="width:100%;margin-top:6px;">Lưu & Về màn hình chờ</button>' : ''}
      `;
      document.getElementById('opt-sfx').onchange = (e) => { this.settings.sfx = e.target.checked; this.sfx.enabled = this.settings.sfx; this.saveSettings(); };
      document.getElementById('opt-haptics').onchange = (e) => { this.settings.haptics = e.target.checked; this.saveSettings(); };
      document.getElementById('opt-slowdraw').onchange = (e) => { this.settings.drawSlowMo = e.target.checked; this.saveSettings(); };
      const quit = document.getElementById('opt-quit-run');
      if (quit) quit.onclick = () => { this.saveRunState(); document.getElementById('settings-overlay').classList.add('hidden'); this.enterTitle(); };
    } else if (tab === 'cheat') {
      const c = this.settings.cheats;
      body.innerHTML = `
        <div class="set-row"><label>Không hồi chiêu Spell<small>No Cooldown cho mọi phép</small></label><input type="checkbox" id="ch-nocd" ${c.noCooldown ? 'checked' : ''} /></div>
        <div class="set-row"><label>Vẽ kích hoạt mọi Spell (Free Cast)<small>Vẽ bất kỳ 1 trong 15 phép không cần điều kiện</small></label><input type="checkbox" id="ch-freecast" ${c.freeCastAll ? 'checked' : ''} /></div>
        <div class="set-row"><label>Bất tử (God Mode)<small>Địch chạm đất tự bốc hơi, không mất tim</small></label><input type="checkbox" id="ch-god" ${c.godMode ? 'checked' : ''} /></div>
        <div class="set-row"><label>Tốc độ game: <span id="ch-speed-val">${c.timeScale.toFixed(1)}x</span><small>0.5x → 2.5x</small></label><input type="range" id="ch-speed" min="0.5" max="2.5" step="0.1" value="${c.timeScale}" /></div>
        <div class="cheat-grid">
          <button id="ch-draft" class="btn btn-ghost">✨ Chọn Thẻ ngay</button>
          <button id="ch-relic" class="btn btn-ghost">🏺 Chọn Cổ Vật</button>
          <button id="ch-w1" class="btn btn-ghost">⏩ Nhảy Wave +1</button>
          <button id="ch-boss" class="btn btn-amber">⚠ Gọi Boss ngay</button>
          <button id="ch-gold" class="btn btn-ghost" style="grid-column:span 2;">🪙 +500 Vàng (kho & ván)</button>
        </div>
      `;
      const onToggle = () => { if (this.isAnyCheatActive()) this.markCheated(); this.saveSettings(); this.rebuildSpellBar(); };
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
        this.meta.gold += 500; this.saveMeta();
        if (this.run) { this.run.gold += 500; this.markCheated(); }
        this.sfx.coin(); this.updateHUD();
      };
    } else if (tab === 'calibrate') {
      const allSyms = [
        ...REGULAR_SYMBOLS.map((s) => ({ id: s.id, label: `Bóng: ${s.name} (${s.label})` })),
        { id: TRAP_SYMBOL.id, label: `Bẫy: ${TRAP_SYMBOL.name} (L)` },
        ...SPELLS.map((s) => ({ id: s.id, label: `Phép: ${s.name} (${s.sym})` }))
      ];
      body.innerHTML = `
        <select id="cal-select" style="width:100%;padding:8px;border-radius:8px;background:#111c31;color:#fff;border:1px solid #2b446e;">
          ${allSyms.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
        </select>
        <div class="choice-desc" style="margin-top:6px;">Vẽ 1 nét theo tay bạn vào khung dưới để lưu mẫu:</div>
        <canvas id="cal-pad" class="calib-pad" width="320" height="165"></canvas>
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
      const showCurrent = () => drawGesturePreview(pad, this.recognizer, sel.value, '#58a6ff');
      sel.onchange = showCurrent; showCurrent();

      let pts = [], down = false;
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
        pctx.beginPath(); pts.forEach((p, i) => (i === 0 ? pctx.moveTo(p.x, p.y) : pctx.lineTo(p.x, p.y))); pctx.stroke();
      };
      pad.onpointerup = () => {
        if (!down) return; down = false;
        if (pts.length >= 4) { this.recognizer.saveCustom(sel.value, pts); this.sfx.coin(); status.textContent = '✓ Đã lưu mẫu vẽ tay!'; showCurrent(); }
      };
      document.getElementById('cal-reset-one').onclick = () => { this.recognizer.resetCustom(sel.value); status.textContent = 'Đã khôi phục nét này.'; showCurrent(); };
      document.getElementById('cal-reset-all').onclick = () => { this.recognizer.resetCustom(null); status.textContent = 'Đã khôi phục toàn bộ.'; showCurrent(); };
    }
  }

  // ==================== HUD & SPELL DOCK ====================
  rebuildSpellBar() {
    const strip = document.getElementById('spell-strip');
    strip.innerHTML = '';
    const eqIds = this.run ? this.run.equippedSpells : this.meta.equippedSpells;
    const list = this.settings.cheats.freeCastAll
      ? SPELLS
      : eqIds.map((id) => SPELL_MAP[id]).filter(Boolean);

    strip.classList.toggle('many', list.length > 4);
    for (const sp of list) {
      const tile = document.createElement('div');
      tile.className = 'spell-tile';
      tile.dataset.spellId = sp.id;
      const cv = document.createElement('canvas');
      cv.width = 34; cv.height = 34;
      drawGesturePreview(cv, this.recognizer, sp.id, sp.color);
      tile.appendChild(cv);
      tile.insertAdjacentHTML('beforeend', `<span class="sp-name">${sp.name}</span><span class="sp-cost">${sp.mana}M</span>`);
      strip.appendChild(tile);
    }
  }

  updateHUD() {
    const r = this.run;
    if (!r) {
      const wiz = WIZARDS.find((z) => z.id === this.meta.selectedWizard) || WIZARDS[0];
      document.getElementById('hud-hearts').textContent = '❤️'.repeat(wiz.hp);
      document.getElementById('hud-wave').textContent = 'SẴN SÀNG';
      document.getElementById('hud-score').textContent = `🏆 ${this.meta.highScore}`;
      document.getElementById('hud-gold').textContent = `🪙 ${this.meta.gold}`;
      document.getElementById('hud-cheat-badge').classList.toggle('hidden', !this.isAnyCheatActive());
      return;
    }

    document.getElementById('hud-hearts').textContent = '❤️'.repeat(Math.max(0, r.hp)) + '🖤'.repeat(Math.max(0, r.maxHp - r.hp));
    document.getElementById('hud-wave').textContent = r.boss ? `WAVE ${r.wave} • BOSS` : `WAVE ${r.wave}`;
    document.getElementById('hud-cheat-badge').classList.toggle('hidden', !r.cheated);
    document.getElementById('hud-score').textContent = `SCORE: ${r.score}`;
    document.getElementById('hud-gold').textContent = `🪙 ${r.gold}`;
    document.getElementById('hud-combo').textContent = r.combo >= 2 ? `COMBO x${r.combo}` : '';
    document.getElementById('mana-fill').style.width = `${Math.round(r.mana)}%`;
    document.getElementById('mana-label').textContent = `MANA: ${Math.floor(r.mana)}/100`;

    const rb = document.getElementById('relic-bar');
    if (rb.childElementCount !== r.relics.length) {
      rb.innerHTML = r.relics.map((id) => `<span class="relic-chip" title="${RELIC_MAP[id].name}">${RELIC_MAP[id].icon}</span>`).join('');
    }

    const freeAll = this.settings.cheats.freeCastAll;
    const noCd = freeAll || this.settings.cheats.noCooldown;
    document.querySelectorAll('#spell-strip .spell-tile').forEach((el) => {
      const sp = SPELL_MAP[el.dataset.spellId];
      const cd = noCd ? 0 : (r.cooldowns[sp.id] || 0);
      const ready = freeAll || (r.mana >= sp.mana && cd <= 0);
      el.classList.toggle('free', freeAll);
      el.classList.toggle('ready', !freeAll && ready);
      el.querySelector('.sp-cost').textContent = freeAll ? 'FREE' : (cd > 0 ? `${cd.toFixed(1)}s` : `${sp.mana}M`);
    });
  }

  // ==================== RENDER PHÁO ĐÀI 2 THÁP & ĐUỐC LỬA ====================
  render() {
    const ctx = this.ctx;
    const w = this.w, h = this.h, r = this.run;

    ctx.save();
    if (this.vfx.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.vfx.shake, (Math.random() - 0.5) * this.vfx.shake);
    }

    // 1. Bầu trời & núi hậu cảnh
    this.vfx.drawSky(ctx, w, h, this.groundY, r ? r.wave : 1, Boolean(r?.boss), this.time);

    // 2. Đường cầu vồng (Unicorn) & Khiên Cổ Ngữ (Barrier)
    if (r?.timers.unicorn > 0) {
      const y = this.groundY * 0.62;
      ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'].forEach((c, i) => {
        ctx.fillStyle = c; ctx.globalAlpha = 0.55; ctx.fillRect(60, y + i * 2, w - 120, 2);
      });
      ctx.globalAlpha = 1;
    }
    if (r?.timers.barrier > 0) {
      const y = this.groundY * 0.78;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(w - 60, y); ctx.stroke();
      ctx.restore();
    }

    // 3. Pháo đài 2 tòa tháp + Đuốc lửa + Pháp sư
    this.drawFortressAndWizard(ctx);

    if (r) {
      if (r.fireWall > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let x = 66; x < w - 66; x += 14) {
          const fh = 12 + Math.sin(this.time * 12 + x) * 5;
          ctx.fillStyle = '#ff6b4a'; ctx.fillRect(x, this.groundY - fh, 10, fh);
          ctx.fillStyle = '#fde047'; ctx.fillRect(x + 2, this.groundY - fh * 0.55, 6, fh * 0.55);
        }
        ctx.restore();
      }

      for (const hz of r.hazards) {
        if (hz.delay && hz.delay > 0) continue;
        if (hz.type === 'blackhole') {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 3;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, 14 + k * 12 + Math.sin(this.time * 8 + k) * 3, this.time * 4 + k, this.time * 4 + k + 4.2);
            ctx.stroke();
          }
          ctx.restore();
          ctx.fillStyle = '#090412'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 14, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'firepatch') {
          ctx.fillStyle = 'rgba(255, 107, 74, 0.75)'; ctx.fillRect(hz.x - 24, hz.y, 48, 8);
        }
      }

      for (const en of r.enemies) this.drawEnemy(ctx, en);

      for (const f of r.falling) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        const spr = f.kind === 'elite' ? this.sprites.eliteKnight : this.sprites.knight;
        ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
        ctx.restore();
      }

      if (r.boss) this.drawBoss(ctx, r.boss);

      for (const hz of r.hazards) {
        if (hz.delay && hz.delay > 0) continue;
        if (hz.type === 'dragon') ctx.drawImage(this.sprites.dragon, hz.x - 28, hz.y - 14);
        else if (hz.type === 'meteor') {
          ctx.fillStyle = '#ff924c'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'fireball') {
          ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 6, 0, Math.PI * 2); ctx.fill();
        } else if (hz.type === 'tornado') {
          ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 3;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath(); ctx.ellipse(hz.x, hz.y + k * 14, 48 - k * 9, 8, 0, 0, Math.PI * 2); ctx.stroke();
          }
        } else if (hz.type === 'fog') {
          ctx.fillStyle = 'rgba(20, 14, 38, 0.88)';
          ctx.beginPath(); ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 24); ctx.fill();
          ctx.fillStyle = '#a78bfa'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('☁ MÂY MÙ ☁', hz.x + hz.w / 2, hz.y + hz.h / 2 + 4);
        }
      }
    }

    // 4. Hiệu ứng hạt & tia phép
    this.vfx.drawEffects(ctx, w, h);

    // 5. Vệt mực ma thuật phát sáng theo ngón tay
    if (this.drawing && this.stroke.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#38bdf8'; ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 14; ctx.lineWidth = 7;
      ctx.beginPath(); this.stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }

    if (r?.timers.stun > 0) {
      ctx.fillStyle = 'rgba(255, 77, 109, 0.22)'; ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  drawBrazier(ctx, cx, baseY, big = true) {
    const fl = Math.sin(this.time * 16 + cx) * 2.5;
    const fl2 = Math.cos(this.time * 22 + cx) * 2;
    const scale = big ? 1 : 0.55;

    // Ánh sáng cam hắt ra xung quanh
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, baseY - 18 * scale, 2, cx, baseY - 14 * scale, (big ? 58 : 32) + fl);
    g.addColorStop(0, 'rgba(255, 165, 60, 0.45)');
    g.addColorStop(0.5, 'rgba(255, 95, 30, 0.16)');
    g.addColorStop(1, 'rgba(255, 95, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, baseY - 14 * scale, (big ? 58 : 32) + fl, 0, Math.PI * 2); ctx.fill();

    // Ngọn lửa nhiều lớp pixel
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(cx - 16 * scale, baseY - 10 * scale);
    ctx.quadraticCurveTo(cx - 12 * scale, baseY - (34 + fl) * scale, cx + fl2 * 0.5, baseY - (46 + fl) * scale);
    ctx.quadraticCurveTo(cx + 14 * scale, baseY - (32 - fl) * scale, cx + 16 * scale, baseY - 10 * scale);
    ctx.fill();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(cx - 11 * scale, baseY - 10 * scale);
    ctx.quadraticCurveTo(cx - 6 * scale, baseY - (28 - fl2) * scale, cx, baseY - (37 + fl) * scale);
    ctx.quadraticCurveTo(cx + 8 * scale, baseY - (26 + fl2) * scale, cx + 11 * scale, baseY - 10 * scale);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, baseY - 16 * scale, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Lư sắt (Brazier bowl)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 16 * scale, baseY - 12 * scale, 32 * scale, 6 * scale);
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 12 * scale, baseY - 6 * scale, 24 * scale, 4 * scale);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 5 * scale, baseY - 2 * scale, 10 * scale, 4 * scale);
  }

  drawSideTower(ctx, x, isLeft) {
    const tw = 64;
    const topY = this.groundY - 184;
    const h = this.h - topY;

    // Thân tháp đá
    ctx.fillStyle = '#25334d';
    ctx.fillRect(x, topY, tw, h);
    // Cạnh đổ bóng
    ctx.fillStyle = '#1a253b';
    ctx.fillRect(isLeft ? x : x + tw - 10, topY, 10, h);
    ctx.fillStyle = '#344769';
    ctx.fillRect(isLeft ? x + tw - 6 : x, topY, 6, h);

    // Gạch đá xen kẽ
    ctx.fillStyle = '#1c2840';
    for (let y = topY + 14; y < this.groundY; y += 16) {
      const off = ((y / 16) % 2) * 14;
      ctx.fillRect(x + 8 + off, y, 16, 7);
      ctx.fillRect(x + 34 - off * 0.5, y + 6, 14, 6);
    }

    // Đầu tháp có lỗ châu mai (Battlements)
    ctx.fillStyle = '#3a4e73';
    ctx.fillRect(x - 4, topY - 10, tw + 8, 12);
    for (let bx = x - 4; bx < x + tw; bx += 16) {
      ctx.fillStyle = '#48608a';
      ctx.fillRect(bx, topY - 18, 10, 8);
    }

    // Cửa sổ vòm tối phía trên
    const wx = x + tw / 2 - 7;
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(wx, topY + 34, 14, 22);
    ctx.beginPath(); ctx.arc(wx + 7, topY + 34, 7, Math.PI, 0); ctx.fill();

    // Cửa sổ sáng ánh đèn ấm ở giữa
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(wx, topY + 86, 14, 20);
    ctx.beginPath(); ctx.arc(wx + 7, topY + 86, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(wx + 4, topY + 89, 6, 14);

    // Cờ hiệu xanh treo bên mép trong
    const banX = isLeft ? x + tw - 18 : x + 4;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(banX, topY + 72, 14, 34);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(banX + 2, topY + 72, 2, 32);
    ctx.fillRect(banX + 10, topY + 72, 2, 32);

    // Cửa gỗ chân tháp
    const dx = isLeft ? x + tw - 24 : x + 4;
    ctx.fillStyle = '#5c341d';
    ctx.fillRect(dx, this.groundY - 34, 20, 34);
    ctx.beginPath(); ctx.arc(dx + 10, this.groundY - 34, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#2e180b'; ctx.lineWidth = 2;
    ctx.strokeRect(dx + 2, this.groundY - 32, 16, 30);

    // Lư đuốc lửa lớn trên đỉnh tháp
    this.drawBrazier(ctx, x + tw / 2, topY - 18, true);
  }

  drawFortressAndWizard(ctx) {
    const w = this.w, gy = this.groundY;

    // 2 Tòa tháp hai bên
    this.drawSideTower(ctx, 0, true);
    this.drawSideTower(ctx, w - 64, false);

    // Bệ cầu đá trung tâm & tường thành phía dưới (làm nền cho Spell Dock & 3 nút menu)
    ctx.fillStyle = '#2c3d5c';
    ctx.fillRect(58, gy - 8, w - 116, 12);
    ctx.fillStyle = '#1b2740';
    ctx.fillRect(0, gy + 4, w, this.h - gy);

    // Viền lỗ châu mai dọc mặt cầu
    for (let x = 62; x < w - 66; x += 22) {
      ctx.fillStyle = '#475f87';
      ctx.fillRect(x, gy - 6, 13, 8);
      ctx.fillStyle = '#111a2e';
      ctx.fillRect(x + 13, gy - 4, 9, 6);
    }

    // Chi tiết vòm đá dưới chân cầu
    ctx.fillStyle = '#131c30';
    ctx.beginPath();
    ctx.arc(w / 2, gy + 96, 62, Math.PI, 0);
    ctx.lineTo(w / 2 + 62, this.h);
    ctx.lineTo(w / 2 - 62, this.h);
    ctx.closePath();
    ctx.fill();

    // 2 Lư lửa nhỏ hai bên Pháp sư
    this.drawBrazier(ctx, 84, gy - 6, false);
    this.drawBrazier(ctx, w - 84, gy - 6, false);

    // Pháp sư đứng trên bệ cầu (có hoạt ảnh thở & vung gậy)
    const wizObj = WIZARDS.find((z) => z.id === (this.run?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
    const casting = this.drawing || this.castAnim > 0;
    const spr = this.sprites.getWizard(wizObj, casting);
    const bob = Math.sin(this.time * 3.8) * 1.4;
    const wx = Math.round(w / 2 - spr.width / 2);
    const wy = Math.round(gy - 6 - spr.height + bob);
    ctx.drawImage(spr, wx, wy);

    // Hào quang viên ngọc đầu gậy phép
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gx = wx + spr.width - 7;
    const gyStaff = casting ? wy + 8 : wy + 22;
    const rad = (casting ? 16 : 9) + Math.sin(this.time * 10) * 2;
    const glow = ctx.createRadialGradient(gx, gyStaff, 1, gx, gyStaff, rad);
    glow.addColorStop(0, 'rgba(180, 235, 255, 0.9)');
    glow.addColorStop(1, 'rgba(88, 166, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(gx, gyStaff, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (this.run?.timers.gunhat > 0) {
      ctx.strokeStyle = '#ab87ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w / 2, gy - 54, 18 + Math.sin(this.time * 14) * 3, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawEnemy(ctx, en) {
    if (en.frog > 0) { ctx.drawImage(this.sprites.frog, en.x - 10, en.y - 6); return; }

    const n = en.balloons.length;
    const spread = Math.min(26, n > 1 ? 52 / (n - 1) : 0);
    en.balloons.forEach((b, idx) => {
      b.ox = (idx - (n - 1) / 2) * spread;
      b.oy = -30 - (idx % 2) * 10;
      const bx = en.x + b.ox, by = en.y + b.oy;

      // Dây bóng uốn nhẹ
      ctx.strokeStyle = 'rgba(210, 228, 255, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(en.x, en.y - 8);
      ctx.quadraticCurveTo((en.x + bx) / 2 + Math.sin(this.time * 4 + idx) * 3, (en.y + by) / 2, bx, by + 15);
      ctx.stroke();

      const effSym = this.effectiveSymbol(b);
      let fill = SYM_MAP[effSym]?.color || '#64b5f6';
      if (b.type === 'trap') fill = '#3b0d1f';
      else if (b.type === 'bomb') fill = Math.sin(this.time * 16) > 0 ? '#e63946' : '#8d1c26';
      else if (b.type === 'chameleon') fill = b.chamTimer < 0.5 ? '#ffffff' : `hsl(${(this.time * 140) % 360}, 70%, 55%)`;

      const rad = 16;
      // Bóng bay căng tròn + điểm sáng bóng (glossy)
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.94, rad * 1.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.ellipse(bx - 5, by - 6, 4, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      // Nút buộc dưới đáy bóng
      ctx.fillStyle = fill;
      ctx.fillRect(bx - 2, by + rad, 4, 3);

      if (b.type === 'ice') {
        ctx.strokeStyle = b.hp === 2 ? '#e0f7ff' : '#38bdf8';
        ctx.lineWidth = b.hp === 2 ? 3 : 1.5;
        ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.96, rad * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (b.type === 'trap') {
        ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(bx, by, rad * 0.96, rad * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
      }

      drawBalloonSymbol(ctx, this.recognizer, effSym, bx, by, rad, b.type === 'trap' ? '#ff4d6d' : '#0b1020');
    });

    let spr = this.sprites.knight;
    if (en.kind === 'elite') spr = this.sprites.eliteKnight;
    else if (en.kind === 'chest') spr = this.sprites.chest;
    else if (en.kind === 'potion') spr = this.sprites.potion;
    ctx.drawImage(spr, Math.round(en.x - spr.width / 2), Math.round(en.y - spr.height / 2));

    if (en.frozen > 0 || en.chilled > 0) {
      ctx.fillStyle = en.frozen > 0 ? 'rgba(128, 229, 255, 0.5)' : 'rgba(128, 229, 255, 0.25)';
      ctx.fillRect(en.x - 16, en.y - 16, 32, 32);
    }
  }

  drawBoss(ctx, b) {
    const spr = this.sprites.boss;
    ctx.drawImage(spr, Math.round(b.x - spr.width / 2), Math.round(b.y - spr.height / 2));

    const bw = 96;
    ctx.fillStyle = '#1e1b4b'; ctx.fillRect(b.x - bw / 2, b.y - 34, bw, 8);
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(b.x - bw / 2 + 1, b.y - 33, (bw - 2) * (b.hp / b.maxHp), 6);

    const spacing = 30;
    const startX = b.x - ((b.combo.length - 1) * spacing) / 2;
    const cy = b.y + 34;
    b.combo.forEach((symId, i) => {
      const cx = startX + i * spacing;
      const done = i < b.comboIdx, active = i === b.comboIdx;
      ctx.fillStyle = done ? '#166534' : (active ? '#4c1d95' : '#0f172a');
      ctx.strokeStyle = active ? '#fde047' : '#475569';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawBalloonSymbol(ctx, this.recognizer, symId, cx, cy, 13, done ? '#86efac' : '#ffffff');
    });
  }
}

new ArcaneTouchGame();
