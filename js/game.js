import {resetLegacy,legacyHit,intercept,tickLegacy} from './legacy.js';
import {drawLegacy} from './legacy_fx.js';
import {Coronation,imperialWave,drawCoronation} from './coronation.js';
import {loadCommander} from './commander_rig.js';
import {
  REGULAR_SYMBOLS, TRAP_SYMBOL, SPELLS, WIZARDS, BALANCE, DEFAULT_SETTINGS, BACKGROUNDS,
  RAGE_KANJI, getUltimateCombo
} from './config.js';
import { GestureRecognizer, KanjiRecognizer } from './gestures.js';
import { SpriteBank } from './sprites.js';
import { CharacterAnimation } from './animation.js';
import { SoundEngine } from './audio.js';
import { VFXSystem } from './vfx.js';
import { tryCastSpell, executeSpell, updateHazards, drawHazardsUnder, drawHazardsOver } from './spells.js';
import {
  spawnEnemy, spawnBoss, damageBoss, updateBoss, updateEnemies,
  drawEnemy, drawBoss, pickRandomSym
} from './enemies.js';
import {
  triggerUltimate, updateUltimates, drawUltimatesUnder, drawUltimatesOver, drawShrineSky,
  handleJhinPointerDown, handleJhinPointerMove, handleJhinPointerUp
} from './ultimates.js';
import { UIController } from './ui.js';
import { loadPurifier } from './purifier.js';
import {loadBishop} from './bishop_rig.js';
import {BishopWave,formationFor,drawBishopWave} from './bishop_wave.js';
import {beginEntry,advanceEntry} from './trinity_scene.js';
import { loadVerdict } from './verdict_rig.js';
import { drawSquad } from './inquisitor_squad.js';
import { spawnVerdict, drawWaveVerdict } from './verdict_wave.js';
import { spawnPurifier, drawWavePurifier } from './purifier_wave.js';
import { coreSpecs, readCoreStroke } from './purifier_cores.js';

const SAVE_META_KEY = 'mt_meta_v1';
const SAVE_RUN_KEY = 'mt_run_v1';
const SAVE_SET_KEY = 'mt_settings_v1';

const SPELL_MAP = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
const SYM_MAP = Object.fromEntries([...REGULAR_SYMBOLS, TRAP_SYMBOL].map((s) => [s.id, s]));
const KANJI_MAP = Object.fromEntries(RAGE_KANJI.map((k) => [k.id, k]));

export class ArcaneTouchGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.recognizer = new GestureRecognizer();
    this.kanjiRecognizer = new KanjiRecognizer();
    this.sprites = new SpriteBank();
    this.animation = new CharacterAnimation(this.sprites);
    this.reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    loadCommander().then(rig=>{this.commanderRig=rig;}).catch(error=>console.warn('MK-IV unavailable',error));
    loadBishop().then(rig=>{this.bishopRig=rig;}).catch(error=>console.warn('MK-III unavailable',error));
    loadVerdict().then(rig=>{this.verdictRig=rig;})
      .catch(error=>console.warn('MK-II unavailable, using normal spawn',error));
    loadPurifier().then(puppet => { this.purifierRig = puppet; })
      .catch(error => console.warn('Purifier unavailable, using normal spawn', error));
    this.sfx = new SoundEngine();
    this.vfx = new VFXSystem();
    this.ui = new UIController(this);

    this.meta = this.loadJSON(SAVE_META_KEY, {
      gold: 0,
      highScore: 0,
      unlockedWizards: ['apprentice'],
      selectedWizard: 'apprentice',
      equippedSpells: ['lightning', 'hourglass', 'fire']
    });
    this.settings = this.loadSettings();
    this.sfx.enabled = this.settings.sfx;

    this.state = 'TITLE';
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
    this.dragonControl = true;

    this.lastTapTime = 0;
    this.lastTapPos = null;
    this.rageBtnRect = null;
    this.rageClearRect = null;
    this.rageCancelRect = null;

    this.run = null;
    this.ui.bindUI();
    this.bindCanvas();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.ui.enterTitle();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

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

  loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : structuredClone(fallback);
    } catch { return structuredClone(fallback); }
  }

  loadSettings() {
    const s = this.loadJSON(SAVE_SET_KEY, DEFAULT_SETTINGS);
    s.cheats = { ...DEFAULT_SETTINGS.cheats, ...(s.cheats || {}) };
    if (typeof s.kanjiCommitDelay !== 'number') s.kanjiCommitDelay = DEFAULT_SETTINGS.kanjiCommitDelay;
    return s;
  }

  saveMeta() { localStorage.setItem(SAVE_META_KEY, JSON.stringify(this.meta)); }
  saveSettings() { localStorage.setItem(SAVE_SET_KEY, JSON.stringify(this.settings)); }
  clearRunSave() { localStorage.removeItem(SAVE_RUN_KEY); }
  vibrate(p) { if (this.settings.haptics && navigator.vibrate) navigator.vibrate(p); }

  saveRunState() {
    if (!this.run) return;
    const r = this.run;
    const snap = {
      wave: r.wave, score: r.score, gold: r.gold, hp: r.hp, maxHp: r.maxHp,
      mana: r.mana, rage: r.rage, wizardId: r.wizardId, equippedSpells: r.equippedSpells,
      cards: r.cards, relics: r.relics, enchants: r.enchants,
      cheated: r.cheated, nextElite: r.nextElite, phoenixUsed: r.phoenixUsed,
      soulCount: r.soulCount, soulLastWave: r.soulLastWave
    };
    localStorage.setItem(SAVE_RUN_KEY, JSON.stringify(snap));
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = 360;
    this.h = Math.max(580, Math.min(860, Math.round(360 * (rect.height / Math.max(1, rect.width)))));
    this.groundY = this.h - 152;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  hasCard(id) { return Boolean(this.run && this.run.cards.includes(id)); }
  cardCount(id) { return this.run ? this.run.cards.filter((x) => x === id).length : 0; }
  hasRelic(id) { return Boolean(this.run && this.run.relics.includes(id)); }
  getMaxEquipSpells() { return this.hasRelic('forbidden_tome') ? 4 : 3; }

  isAnyCheatActive() {
    const c = this.settings.cheats;
    return c.noCooldown || c.freeCastAll || c.godMode || Math.abs(c.timeScale - 1) > 0.01;
  }

  markCheated() { if (this.run) this.run.cheated = true; this.ui.updateHUD(); }

  createRunObject(base = null) {
    const wiz = WIZARDS.find((w) => w.id === (base?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
    return {
      wave: base?.wave || 1, score: base?.score || 0, gold: base?.gold || 0,
      hp: base?.hp ?? wiz.hp, maxHp: base?.maxHp ?? wiz.hp, mana: base?.mana ?? 40,
      rage: base?.rage ?? 0,
      wizardId: wiz.id, equippedSpells: base?.equippedSpells || [...this.meta.equippedSpells],
      cards: base?.cards || [], relics: base?.relics || [], enchants: base?.enchants || {},
      cheated: Boolean(base?.cheated || this.isAnyCheatActive()),
      nextElite: Boolean(base?.nextElite),
      phoenixUsed: Boolean(base?.phoenixUsed),
      soulCount: base?.soulCount || 0,
      soulLastWave: base?.soulLastWave ?? -10,

      combo: 0, streak: 0, staticDraws: 0, missShieldUsed: false,
      kaleidoCount: 0, brokenHourglassCd: 0, chaosTimer: 10, updraftTimer: 12,

      rageMode: {
        active: false,
        timeLeft: 0,
        maxTime: BALANCE.rageSlowDuration,
        pool: [],
        selected: [],
        strokes: [],
        currentStroke: [],
        commitTimer: 0,
        statusText: '',
        statusColor: '#fde047',
        statusTimer: 0
      },
      ultBanner: null,
      jhinStage: null,
      ultimates: [],

      enemies: [], falling: [], hazards: [], boss: null,
      cooldowns: {},
      timers: {
        slow: 0, gunhat: 0, gunhatShot: 0, unicorn: 0, illusion: 0,
        kaleido: 0, midas: 0, barrier: 0, blizzard: 0, stun: 0,
        blackhole: 0, bossGravity: 0, spellLock: 0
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
    } catch { this.startNewRun(); }
  }

  enterPlaying() {
    this.state = 'PLAYING';
    document.getElementById('title-overlay').classList.add('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('hud-sub').classList.remove('hidden');
    this.ui.rebuildSpellBar();
    this.ui.updateHUD();
  }

  setupWave(num) {
    const r = this.run;
    this.animation.reset();
    r.wave = num;
    resetLegacy(r);
    r.purifier = null;
    r.verdict = null;
    r.squad = null;
    r.trinity=null;
    r.commander=null;
    r.awaitCourt=imperialWave(num);
    r.formation=r.awaitCourt?null:formationFor(num,r.nextElite);
    r.rigWait=0;
    r.enemies = []; r.falling = []; r.hazards = []; r.ultimates = []; r.boss = null;
    r.waveSpawned = 0; r.waveClearDelay = 0; r.spawnTimer = 0.6;
    r.timers.bossGravity = 0; r.timers.spellLock = 0;
    r.rageMode.active = false;
    r.rageMode.strokes = [];
    r.rageMode.currentStroke = [];
    r.jhinStage = null;

    const startWall = (r.wizardId === 'pyro' ? 1 : 0) + this.cardCount('pyro_wall');
    if (startWall > 0) r.fireWall = Math.max(r.fireWall, startWall);

    if (this.hasRelic('ancient_hat')) {
      r.hazards.push({ type: 'echo', spellId: SPELLS[Math.floor(Math.random() * SPELLS.length)].id, delay: 0.9, life: 0.05 });
    }

    const isBoss = num % 5 === 0;
    if (isBoss) { r.waveQuota = 0; if(!r.awaitCourt&&!r.formation)spawnBoss(this); }
    else { r.waveQuota = 7 + num * 3 + (r.nextElite ? 5 : 0); }

    if(!r.awaitCourt&&!r.formation)this.vfx.floatText(
      this.w / 2, this.h * 0.34,
      isBoss ? `⚠ BOSS WAVE ${num} ⚠` : (r.nextElite ? `★ ELITE WAVE ${num}` : `WAVE ${num}`),
      isBoss ? '#ff7eb6' : '#ffd54f', 19
    );
    // Cổ vật Ấn Cuồng Nộ: Wave Boss đầy 100% Nộ, Wave thường +20% Nộ
    if (this.hasRelic('rage_seal')) {
      if (isBoss) {
        r.rage = 100;
        this.vfx.floatText(this.w / 2, this.groundY - 64, '🔥 ẤN CUỒNG NỘ: FULL NỘ!', '#fde047', 14);
      } else {
        this.addRage(20, true);
      }
    }
    this.saveRunState();
    this.ui.updateHUD();
  }

  // ==================== HỆ THỐNG THANH NỘ & HÁN TỰ ($P) ====================
  addRage(amount, silent = false) {
    const r = this.run;
    if (!r || r.rageMode.active) return;
    const prev = r.rage;
    r.rage = Math.min(100, r.rage + amount);
    if (!silent && prev < 100 && r.rage >= 100) {
      this.sfx.spell();
      this.vibrate([18, 25, 25]);
      this.vfx.addFlash('#f97316', 0.28);
      this.vfx.floatText(this.w / 2, this.groundY - 64, '🔥 NỘ ĐẦY! NHẤN ĐÚP HOẶC CHẠM ẤN!', '#fde047', 13);
    }
  }

  get guidedDragon() {
    return this.run?.hazards.find(h => h.guided && h.t < 5);
  }

  activateRageMode() {
    const r = this.run;
    if (!r || r.rage < 100 || r.rageMode.active || this.guidedDragon) return;

    const shuffled = [...RAGE_KANJI].sort(() => Math.random() - 0.5);
    const pickCount = this.hasCard('kanji_insight') ? 4 : 3;
    const slowBonus = this.hasRelic('blood_ink') ? 2.0 : 0;

    const rm = r.rageMode;
    rm.active = true;
    rm.maxTime = BALANCE.rageSlowDuration + slowBonus;
    rm.timeLeft = rm.maxTime;
    rm.pool = shuffled.slice(0, pickCount).map((k) => k.id);
    rm.selected = [];
    rm.strokes = [];
    rm.currentStroke = [];
    rm.commitTimer = 0;
    rm.statusText = `Vẽ Hán tự thứ 1 trong ${pickCount} chữ trên!`;
    rm.statusColor = '#fde047';
    rm.statusTimer = 2.0;

    this.drawing = false;
    this.stroke = [];
    this.activePointer = null;
    this.sfx.spell();
    this.vibrate([22, 20, 35]);
    this.vfx.addFlash('#f97316', 0.35);
    this.vfx.ring(this.w / 2, this.groundY - 40, 220, '#fb923c', 0.4);
  }

  cancelRageMode(refund = null, reason = 'Đã hủy Nộ') {
    const r = this.run;
    if (!r || !r.rageMode.active) return;
    const finalRefund = refund ?? (this.hasRelic('blood_ink') ? 55 : BALANCE.rageRefundFail);
    r.rageMode.active = false;
    r.rageMode.strokes = [];
    r.rageMode.currentStroke = [];
    r.rageMode.commitTimer = 0;
    r.rage = Math.min(100, finalRefund);
    this.drawing = false;
    this.activePointer = null;
    this.vfx.floatText(this.w / 2, this.h * 0.44, `${reason} (Hoàn ${Math.round(finalRefund)}% Nộ)`, '#fca5a5', 13);
  }

  commitRageKanji() {
    const r = this.run;
    const rm = r?.rageMode;
    if (!rm || !rm.active || rm.strokes.length === 0) return false;

    const candidates = rm.pool.filter((id) => !rm.selected.includes(id));
    const res = this.kanjiRecognizer.recognize(rm.strokes, candidates);
    rm.strokes = [];
    rm.commitTimer = 0;

    if (!res) {
      this.sfx.trap();
      this.vibrate([20, 20]);
      rm.statusText = '✕ Chưa nhận ra nét — Vẽ rõ hơn (2–4 nét)!';
      rm.statusColor = '#ff8e99';
      rm.statusTimer = 1.4;
      return false;
    }

    const kObj = KANJI_MAP[res.id];
    rm.selected.push(res.id);
    this.castAnim = 0.35;
    this.sfx.pop(rm.selected.length * 4);
    this.vibrate(18);
    this.vfx.burst(this.w / 2, this.h * 0.45, kObj.color, 18, 150);

    if (rm.selected.length === 1) {
      rm.statusText = `✓ Đã khắc ấn ${kObj.char} (${kObj.name}) — Vẽ chữ thứ 2!`;
      rm.statusColor = kObj.color;
      rm.statusTimer = 2.5;
      return true;
    }

    if (rm.selected.length >= 2) {
      triggerUltimate(this, rm.selected[0], rm.selected[1]);
      if (this.hasCard('kanji_insight')) {
        r.rage = Math.min(100, r.rage + 15);
      }
      return true;
    }
    return false;
  }

  hitRect(p, rect) {
    return Boolean(rect && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h);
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
      if (this.state !== 'PLAYING' || !this.run) return;
      this.sfx.unlock();
      const pos = getPos(e);
      const r = this.run;
      if(r.awaitCourt||r.commander?.over)return;
      if(r.commander?.entry){r.commander.skip();return;}
      if(r.trinity?.entry){r.trinity.entry=null;return;}
      const dragon = this.guidedDragon;
      if (dragon) {
        if (!dragon.target) {
          this.canvas.setPointerCapture(e.pointerId);
          dragon.target = { ...pos, pointer: e.pointerId };
        }
        return;
      }
      const rm = r.rageMode;

      // 1. Đang trong chế độ Nộ (vẽ đa nét $P)
      if (rm.active) {
        if (this.hitRect(pos, this.rageClearRect)) {
          rm.strokes = [];
          rm.currentStroke = [];
          rm.commitTimer = 0;
          rm.statusText = '↺ Đã xóa nét — Vẽ lại chữ này!';
          rm.statusColor = '#93c5fd';
          rm.statusTimer = 1.2;
          this.sfx.pop(1);
          return;
        }
        if (this.hitRect(pos, this.rageCancelRect)) {
  this.cancelRageMode(null, 'Đã hủy Nộ');
  return;
}
        this.activePointer = e.pointerId;
        this.canvas.setPointerCapture(e.pointerId);
        this.drawing = true;
        rm.commitTimer = 0;
        rm.currentStroke = [pos];
        return;
      }

      // 2. Đang trong Sân Khấu Tử Thần (Jhin 4 phát bắn tỉa)
      if (r.jhinStage) {
        this.activePointer = e.pointerId;
        this.canvas.setPointerCapture(e.pointerId);
        this.drawing = true;
        handleJhinPointerDown(this, pos);
        return;
      }

      // 3. Nút ấn ký kích hoạt Nộ ngay trên tường đá
      if (r.rage >= 100 && this.hitRect(pos, this.rageBtnRect)) {
        this.activateRageMode();
        return;
      }

      // 4. Chế độ vẽ 1 nét thường ($1)
      if (r.timers.stun > 0) return;
      this.activePointer = e.pointerId;
      this.canvas.setPointerCapture(e.pointerId);
      this.drawing = true;
      this.drawStart = performance.now();
      this.purifierSequence = r.purifier?.sequence;
      this.verdictRound = r.verdict?.phase==='aim' ? r.verdict.round : 0;
      this.drawSlowTimer = 0.6;
      this.stroke = [pos];
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const target = this.guidedDragon?.target;
      if (target?.pointer === e.pointerId) {
        Object.assign(target, getPos(e));
        return;
      }
      if (!this.drawing || e.pointerId !== this.activePointer || !this.run) return;
      const p = getPos(e);
      const rm = this.run.rageMode;

      if (rm.active) {
        const last = rm.currentStroke[rm.currentStroke.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 4) rm.currentStroke.push(p);
        return;
      }

      if (this.run.jhinStage) {
        handleJhinPointerMove(this, p);
        return;
      }

      const last = this.stroke[this.stroke.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 4) this.stroke.push(p);
    });

    const releaseDragon = e => {
      const dragon = this.guidedDragon;
      if (dragon?.target?.pointer === e.pointerId) dragon.target = null;
    };
    this.canvas.addEventListener('lostpointercapture', releaseDragon);
    window.addEventListener('blur', () => {
      if (this.guidedDragon) this.guidedDragon.target = null;
    });
    const endStroke = (e) => {
      releaseDragon(e);
      if (!this.drawing || e.pointerId !== this.activePointer) return;
      this.drawing = false;
      this.activePointer = null;
      if (!this.run) return;

      const rm = this.run.rageMode;
      if (rm.active) {
        if (rm.currentStroke.length >= 2) {
          rm.strokes.push(rm.currentStroke);
        }
        rm.currentStroke = [];
        if (rm.strokes.length > 0) {
          rm.commitTimer = this.settings.kanjiCommitDelay || 0.42;
        }
        return;
      }

      if (this.run.jhinStage) {
        handleJhinPointerUp(this, getPos(e));
        this.stroke = [];
        this.ui.updateHUD();
        return;
      }

      this.processStroke(this.stroke, (performance.now() - this.drawStart) / 1000);
      this.stroke = [];
    };

    this.canvas.addEventListener('pointerup', endStroke);
    this.canvas.addEventListener('pointercancel', endStroke);
  }

  processStroke(pts, dur) {
    const r = this.run;
    if (!r || pts.length < 1) return;

    let strokeLen = 0;
    for (let i = 1; i < pts.length; i++) {
      strokeLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    if(r.commander&&!r.commander.accepts(pts[0]))return;
    if(r.commander&&strokeLen<16&&r.commander.input(this,pts,true)){this.lastTapPos=null;return;}
    if (strokeLen < 16) {
      if(r.trinity?.tap(pts[0])){
        this.lastTapPos=null;this.sfx.purifier('break');return;
      }
      const now = performance.now();
      const p0 = pts[0];
      const nearPrev = this.lastTapPos && Math.hypot(p0.x - this.lastTapPos.x, p0.y - this.lastTapPos.y) < 48;
      if (r.rage >= 100 && now - this.lastTapTime < 340 && nearPrev) {
        this.lastTapTime = 0;
        this.lastTapPos = null;
        this.activateRageMode();
      } else {
        this.lastTapTime = now;
        this.lastTapPos = p0;
      }
      return;
    }

    const allowed = new Set(REGULAR_SYMBOLS.map((s) => s.id));
    if (r.enemies.some((en) => en.balloons.some((b) => b.type === 'trap'))) allowed.add(TRAP_SYMBOL.id);
    if (this.settings.cheats.freeCastAll) SPELLS.forEach((s) => allowed.add(s.id));
    else r.equippedSpells.forEach((id) => allowed.add(id));

    const expected=r.commander?.symbol;
    const imperialHit=r.commander?.input(this,pts,false);

    let id = imperialHit?expected:this.recognizer.recognize(pts, allowed)?.id;
    if(r.commander&&!imperialHit&&!SPELL_MAP[id])r.commander.hit(null);
    if (!imperialHit && !SPELL_MAP[id] && id !== TRAP_SYMBOL.id &&
        (r.purifier?.cores.symbol(coreSpecs[1]) === 'O' || r.verdict?.target==='O'||r.trinity?.party.some(a=>a.hp&&r.trinity.key(a)==='O'))) {
      id = readCoreStroke(this.recognizer, pts, allowed);
    }
    if (!id) { this.onDrawMiss(); return; }
    this.castAnim = 0.32;

    if (!imperialHit && SPELL_MAP[id]) {
      const ok = tryCastSpell(this, id);
      if (!ok && r.timers.spellLock <= 0&&!r.trinity?.locked(id)) {
        this.vfx.floatText(this.w / 2, this.groundY - 52, 'Chưa đủ Mana / Đang CD', '#ff99a3', 12);
      }
      return;
    }

    if (!imperialHit && id === TRAP_SYMBOL.id) {
      if (this.hasRelic('amulet_ward')) {
        r.enemies.forEach((en) => {
          for (let i = en.balloons.length - 1; i >= 0; i--) {
            if (en.balloons[i].type === 'trap') {
              this.vfx.burst(en.x + en.balloons[i].ox, en.y + en.balloons[i].oy, '#60a5fa', 10, 110);
              en.balloons.splice(i, 1);
            }
          }
          if (en.kind === 'trap_orb' && en.balloons.length === 0) this.dropEnemy(en, false);
        });
        this.sfx.pop(4);
        this.vfx.floatText(this.w / 2, this.h * 0.42, '🧿 BÙA HỘ MỆNH PHÁ BẪY!', '#60a5fa', 14);
        return;
      }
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

    let hitSomething = imperialHit || r.purifier?.drawHit(this, id, this.purifierSequence) || false;
    if(r.verdict?.drawHit(this,id,this.verdictRound))hitSomething=true;
    if(r.trinity?.hit(id)){hitSomething=true;this.sfx.pop(r.combo+3);}
    if (r.boss && (r.boss.combo[r.boss.comboIdx] === id || r.boss.petrified > 0)) {
      hitSomething = true;
      r.boss.comboIdx++;
      this.sfx.pop(r.combo + 3);
      this.vfx.beam(
        this.w / 2 + 16, this.groundY - 46, r.boss.x, r.boss.y,
        r.boss.petrified > 0 ? '#eab308' : '#c77dff', true, 0.25
      );
      if (r.boss.comboIdx >= r.boss.combo.length) damageBoss(this, 1);
    }

    let hitCount = this.popBySymbol(id);
    if (hitCount > 0) hitSomething = true;

    // Thiên Tinh Hóa Thạch (Zhongli): Quái bị hóa đá chỉ cần vẽ 1 nét bất kỳ là vỡ vụn cả chùm bóng!
    const petrifiedList = r.enemies
      .filter((e) => e.petrified > 0 && e.balloons.length > 0)
      .sort((a, b) => b.y - a.y);
    if (petrifiedList.length > 0) {
      hitSomething = true;
      const target = petrifiedList[0];
      const tx = target.x, ty = target.y;
      this.sfx.explode();
      this.vfx.beam(this.w / 2 + 16, this.groundY - 46, tx, ty, '#eab308', true, 0.24);
      this.vfx.ring(tx, ty, 98, '#fde047', 0.34);
      this.vfx.burst(tx, ty, '#eab308', 22, 165);
      this.vfx.floatText(tx, ty - 20, '🗿 VỠ VỤN!', '#fde047', 14);
      for (const en of [...petrifiedList]) {
        if (Math.hypot(en.x - tx, en.y - ty) <= 95) {
          hitCount += en.balloons.length;
          en.balloons = [];
          this.dropEnemy(en, true);
        }
      }
    }

    if (hitSomething) {
      const beforeCombo=r.combo;
      r.combo += Math.max(1, hitCount);
      r.streak += Math.max(1, hitCount);
      r.missShieldUsed = false;

      const stLv = this.cardCount('static_charge');
      if (stLv > 0) {
        r.staticDraws++;
        if (r.staticDraws >= 6 - stLv) {
          r.staticDraws = 0;
          this.chainPopNearest(this.w / 2, this.groundY - 48, 1, '#ffe066', false, true);
        }
      }

      legacyHit(this,beforeCombo);
      this.triggerSymbolEnchant(id);
      const swLv = this.cardCount('swift_pulse');
      if (swLv > 0 && dur < 0.35) this.pushAllEnemiesUp(18 * swLv, '#5eead4');
      if (this.hasCard('glass_cannon') && Math.random() < 0.5) this.pushAllEnemiesUp(32, '#ff6b81');
      if (this.hasCard('flame_streak') && r.streak >= 25) {
        r.streak = 0; r.fireWall = Math.min(4, r.fireWall + 1);
        this.vfx.floatText(this.w / 2, this.groundY - 45, '🔥 HỒI TƯỜNG LỬA!', '#ff924c', 14);
      }
      this.vibrate(hitCount >= 3 ? [14, 24, 18] : 10);
      this.ui.updateHUD();
    } else {
      this.onDrawMiss();
    }
  }

  onDrawMiss(forceBreak = false) {
    const r = this.run;
    if (!forceBreak && this.hasCard('combo_ward') && !r.missShieldUsed) {
      r.missShieldUsed = true;
      this.vfx.floatText(this.w / 2, this.groundY - 45, '🛡 Giữ Combo', '#c084fc', 12);
      return;
    }
    r.combo = 0; r.streak = 0;
    this.ui.updateHUD();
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
      if (en.frog) continue;
      for (let i = en.balloons.length - 1; i >= 0; i--) {
        const b = en.balloons[i];
        if (b.type !== 'trap' && this.effectiveSymbol(b) === symId) targets.push({ en, idx: i });
      }
    }

    for (const t of targets) {
      const b = t.en.balloons[t.idx];
      if (!b) continue;
      this.vfx.beam(this.w / 2 + 16, this.groundY - 46, t.en.x + b.ox, t.en.y + b.oy, SYM_MAP[symId]?.color || '#64b5f6', false, 0.18);
      if (this.damageBalloon(t.en, t.idx, dmg, 'draw')) popped++;
    }

    if (popped > 1) {
      r.score += popped * 15;
      this.vfx.floatText(this.w / 2, this.h * 0.4, `COMBO x${popped}!`, '#ffd54f', 16);
      this.vfx.addShake(Math.min(8, popped * 1.8));
    }
    return popped;
  }

  // source: 'draw' | 'spell' | 'chain' | 'ultimate'
  damageBalloon(en, idx, dmg = 1, source = 'draw') {
    const r = this.run;
    const b = en.balloons[idx];
    if (!b) return false;

    if (source === 'chain' && en.skill === 'aegis') {
      this.vfx.floatText(en.x, en.y - 48, '🛡 MIỄN NHIỄM', '#60a5fa', 10);
      return false;
    }

    const bx = en.x + b.ox, by = en.y + b.oy;
    b.hp -= dmg;
    this.animation.hit(en);
    if (b.hp > 0) {
      this.sfx.pop(0);
      this.vfx.burst(bx, by, '#93e5ff', 6, 80);
      return true;
    }

    en.balloons.splice(idx, 1);
    this.sfx.pop(r.combo);
    const col = b.type === 'bomb' ? '#ff6b4a' : (b.type === 'ice' ? '#7dd3fc' : (SYM_MAP[b.sym]?.color || '#64b5f6'));
    this.vfx.burst(bx, by, col, 11, 125);

    if (en.skill === 'scrambler' && en.balloons.length > 0) {
      en.balloons.forEach((bl) => { if (bl.type !== 'trap') bl.sym = pickRandomSym(this); });
    }

    const missingHp = Math.max(0, r.maxHp - r.hp);
    const burnBonus = 1 + missingHp * this.cardCount('burning_heart') * 0.2;
    const scoreMult = (r.timers.unicorn > 0 && en.y < this.groundY * 0.62 ? 2 : 1) * (this.hasCard('glass_cannon') ? 1.5 : 1) * burnBonus;
    r.score += Math.round(10 * scoreMult);
    r.mana = Math.min(100, r.mana + (r.wizardId === 'chrono' ? 4.8 : 6) * (r.timers.midas > 0 ? 2 : 1) * burnBonus);

// Không tự tích lại Thanh Nộ từ chính sát thương của Tuyệt Kỹ
    if (source !== 'ultimate') {
      const comboMult = 1 + Math.min(2.5, r.combo * BALANCE.rageComboScale);
      const frenzyMult = 1 + this.cardCount('battle_frenzy') * 0.3;
      this.addRage(BALANCE.ragePopBase * comboMult * frenzyMult);
    }

    if (r.timers.midas > 0) {
      this.addGold(3 * (r.timers.unicorn > 0 && en.y < this.groundY * 0.62 ? 2 : 1), bx, by);
      this.vfx.ring(bx, by, 24, '#ffda52', 0.24);
    }

    if (this.hasRelic('soul_ring')) {
      r.soulCount++;
      if (r.soulCount >= 40 && r.wave - r.soulLastWave >= 2 && r.hp < r.maxHp) {
        r.soulCount = 0; r.soulLastWave = r.wave; r.hp++;
        this.vfx.floatText(this.w / 2, this.groundY - 58, '💍 NHẪN HÚT HỒN +1❤️', '#4ade80', 14);
      }
    }

    if (this.hasRelic('kaleidoscope')) {
      r.kaleidoCount++;
      if (r.kaleidoCount >= 15) {
        r.kaleidoCount = 0; r.timers.kaleido = 4.0;
        this.vfx.floatText(this.w / 2, this.h * 0.34, '🔮 KÍNH VẠN HOA!', '#e879f9', 15);
      }
    }

    const allowChain = source === 'draw';
    if (b.type === 'bomb') {
      this.sfx.explode(); this.vfx.ring(bx, by, 98, '#ff7043', 0.32); this.vfx.addShake(8);
      this.explodeRadius(bx, by, 98, source === 'ultimate' ? 'ultimate' : 'chain');
    } else if (b.type === 'ice') {
      this.chillRadius(bx, by, 105);
    }

    if (en.frozen > 0 && allowChain) {
      this.chainPopNearest(bx, by, this.hasCard('brittle_freeze') ? 2 : 1, '#80e5ff', true);
    }
    if (this.hasCard('frost_nova')) {
      this.chillRadius(bx, by, 95);
      if (this.hasCard('shatter_ice') && en.chilled > 0 && allowChain) {
        this.chainPopNearest(bx, by, 1, '#63c5eb', false);
      }
    }

    const chainLv = this.cardCount('chain_bolt');
    if (allowChain && chainLv > 0 && Math.random() < chainLv * 0.25) {
      const jumps = this.hasCard('storm_surge') ? 3 : 1;
      const arcDmg = this.hasCard('arc_mastery') ? 2 : 1;
      this.chainPopNearest(bx, by, jumps, '#ffe066', false, this.hasCard('storm_surge'), arcDmg);
    }

    if (!en.balloons.some((bl) => bl.type !== 'trap')) {
      this.dropEnemy(en, source === 'spell' || source === 'ultimate');
    }
    return true;
  }

  addGold(rawAmt, fx = null, fy = null) {
    const pen = Math.max(0.4, 1 - this.cardCount('tower_guard') * 0.2);
    const amt = Math.max(1, Math.round(rawAmt * pen));
    this.run.gold += amt;
    if (fx !== null) this.vfx.floatText(fx, fy, `+${amt}🪙`, '#fde047', 12);
    return amt;
  }

  dropEnemy(en, fromSpell = false) {
    // Polymorph handles removal and scoring at the top edge.
    if (en.frog) return;
    const r = this.run;
    const idx = r.enemies.indexOf(en);
    if (idx === -1) return;
    r.enemies.splice(idx, 1);
    this.vfx.shatterIce(en);

    if (en.kind === 'trap_orb') return;

    const mult = r.timers.unicorn > 0 && en.y < this.groundY * 0.62 ? 2 : 1;
    if (en.kind === 'chest') {
      const g = (35 + r.wave * 6) * (this.hasRelic('greedy_quill') ? 2 : 1) * mult;
      this.sfx.coin();
      this.vfx.burst(en.x, en.y, '#facc15', 16, 150);
      this.addGold(g, en.x, en.y);
      return;
    }
    if (en.kind === 'potion') {
      const mf = this.cardCount('mana_fountain');
      const gain = 50 + mf * 25;
      r.mana = Math.min(100, r.mana + gain);
      for (const k of Object.keys(r.cooldowns)) r.cooldowns[k] = Math.max(0, r.cooldowns[k] - (4 + mf * 3));
      this.sfx.spell();
      this.vfx.burst(en.x, en.y, '#38bdf8', 16, 140);
      this.vfx.floatText(en.x, en.y, `+${gain} MANA`, '#7dd3fc', 14);
      return;
    }

    if (en.skill === 'smokescreen') {
      r.hazards.push({ type: 'fog', x: Math.max(40, en.x - 55), y: Math.max(90, en.y - 35), w: 110, h: 74, life: 2.5 });
    }

    const extra = fromSpell && this.hasRelic('dragon_scale') ? 5 : 0;
    this.addGold((en.kind === 'elite' ? 20 : 6) * mult + extra);
    r.score += (en.kind === 'elite' ? 75 : 25) * mult;
    const falling = { x: en.x, y: en.y, vy: 20, rot: 0, kind: en.kind };
    this.animation.fall(en, falling);
    r.falling.push(falling);
  }

  explodeRadius(cx, cy, radius, source = 'chain') {
    const team=this.run.commander||this.run.trinity;
    if(source==='spell'&&team?.near(cx,cy,radius))team.magic(this);
    const v=this.run.verdict;
    if(source==='spell' && v?.active && Math.hypot(v.x-cx,v.y-cy)<=radius)v.magic(this);
    const p = this.run.purifier;
    if (source === 'spell' && p?.active && Math.hypot(p.x - cx, p.y - cy) <= radius) p.magic(this);
    for (const en of [...this.run.enemies]) {
      if (Math.hypot(en.x - cx, en.y - cy) <= radius && en.balloons.length) {
        const i = en.balloons.findIndex((b) => b.type !== 'trap');
        if (i !== -1) this.damageBalloon(en, i, 2, source);
      }
    }
  }

  chillRadius(cx, cy, radius) {
    const dur = 3.0 * (1 + this.cardCount('bitter_wind') * 0.35);
    for (const en of this.run.enemies) {
      if (Math.hypot(en.x - cx, en.y - cy) <= radius) en.chilled = Math.max(en.chilled, dur);
    }
  }

  chainPopNearest(ox, oy, count, color, onlyFrozen = false, preferLowest = false, dmg = 1, gunHat = false) {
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
      if (!best) {
        const p = this.run.commander||this.run.trinity||(this.run.verdict?.drones.size ? this.run.verdict : this.run.purifier);
        if (gunHat && p?.active && p.magicDelay <= 0) {
          this.vfx.fireGunHat(lx, ly, p.x, p.y, color);
          p.magic(this);
        }
        break;
      }
      const tx = best.en.x, ty = best.en.y;
      if (gunHat) {
        const b = best.en.balloons[best.bIdx];
        const lift = best.en.kind === 'knight' || best.en.kind === 'elite' ? -44 : -30;
        this.vfx.fireGunHat(lx, ly, tx + b.ox, ty + (b.oy || lift), color);
      } else {
        this.vfx.beam(lx, ly, tx, ty, color, true, 0.25);
      }
      this.damageBalloon(best.en, best.bIdx, dmg, 'chain');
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

  // ==================== VÒNG LẶP CHÍNH ====================
  tick(rawDt) {
    this.time += rawDt;
    if (this.castAnim > 0) this.castAnim = Math.max(0, this.castAnim - rawDt);

    this.emberTimer -= rawDt;
    if (this.emberTimer <= 0) {
      this.emberTimer = 0.14;
      const hasCustomTower = Boolean(this.sprites.ext.tower);
      const topY = hasCustomTower ? (this.groundY + 6 - 270 + 270 * 0.11) : (this.groundY - 198);
      const ex = hasCustomTower ? 38 : 32;
      this.vfx.ember(ex, topY, Math.random() < 0.5 ? '#ff924c' : '#fde047');
      this.vfx.ember(this.w - ex, topY, Math.random() < 0.5 ? '#ff924c' : '#fde047');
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
    if(r.awaitCourt){
      r.rigWait+=rawDt;
      if(this.commanderRig&&this.purifierRig&&this.verdictRig&&this.bishopRig){
        r.commander=new Coronation(this);r.awaitCourt=false;
      }else if(r.rigWait>=3){
        r.awaitCourt=false;spawnBoss(this);
      }
      return;
    }
    if(r.commander?.entry){
      r.commander.intro(this,rawDt);this.vfx.update(rawDt);return;
    }
    if(r.trinity?.entry){
      advanceEntry(this,r.trinity,rawDt);
      this.vfx.update(rawDt);
      return;
    }
    const rm = r.rageMode;

    if (r.ultBanner) {
      r.ultBanner.timer -= rawDt;
      if (r.ultBanner.timer <= 0) r.ultBanner = null;
    }

    if (rm.active) {
      rm.timeLeft -= rawDt;
      if (rm.statusTimer > 0) rm.statusTimer = Math.max(0, rm.statusTimer - rawDt);

      if (!this.drawing && rm.commitTimer > 0 && rm.strokes.length > 0) {
        rm.commitTimer -= rawDt;
        if (rm.commitTimer <= 0) this.commitRageKanji();
      }

      if (rm.active && rm.timeLeft <= 0) {
        if (rm.strokes.length > 0) this.commitRageKanji();
        if (rm.active) this.cancelRageMode(null, '⏱ Hết giờ Nộ!');
      }
    }

    let drawScale = 1;
    if (rm.active) {
      drawScale = BALANCE.rageSlowScale;
    } else if (r.jhinStage) {
      drawScale = 0.25;
    } else if (this.drawing && this.settings.drawSlowMo && this.drawSlowTimer > 0) {
      this.drawSlowTimer -= rawDt;
      drawScale = 0.8;
    }

    const dt = rawDt * (this.settings.cheats.timeScale || 1) * drawScale;
    tickLegacy(r,rawDt);
    this.animation.update(dt, r);
    this.vfx.update(rawDt);

    for (const k of Object.keys(r.cooldowns)) r.cooldowns[k] = Math.max(0, r.cooldowns[k] - rawDt);
    for (const k of Object.keys(r.timers)) if (r.timers[k] > 0) r.timers[k] = Math.max(0, r.timers[k] - dt);
    this.vfx.updateHourglass(r.timers, dt);
    if (r.brokenHourglassCd > 0) r.brokenHourglassCd = Math.max(0, r.brokenHourglassCd - rawDt);

    if (this.hasRelic('mana_stone')) r.mana = Math.min(100, r.mana + 3 * dt);

    if (this.hasCard('updraft')) {
      r.updraftTimer -= dt;
      if (r.updraftTimer <= 0) { r.updraftTimer = 12; this.pushAllEnemiesUp(45, '#5eead4'); }
    }

    if (r.wizardId === 'chaos') {
      r.chaosTimer -= dt;
      if (r.chaosTimer <= 0) {
        r.chaosTimer = 10;
        executeSpell(this, SPELLS[Math.floor(Math.random() * SPELLS.length)], false);
      }
    }

    if (r.timers.gunhat > 0) {
      r.timers.gunhatShot -= dt;
      if (r.timers.gunhatShot <= 0) {
        r.timers.gunhatShot = 0.35;
        this.chainPopNearest(this.w / 2, this.groundY - 80, 1, '#ab87ff', false, true, 1, true);
      }
    }

    if(r.formation){
      r.rigWait+=rawDt;
      if(this.bishopRig&&(!r.formation.includes(0)||this.purifierRig)&&(!r.formation.includes(1)||this.verdictRig)){
        r.trinity=new BishopWave(this,r.formation);
        beginEntry(r.trinity,r.formation,this.reduceMotion);
        this.sfx.purifier('portal');
        if(r.wave===20)for(let i=0;i<2;i++)spawnEnemy(this,'knight');
        else if(r.wave%5)r.waveSpawned+=r.formation.length;
        r.formation=null;
        return;
      }else if(r.rigWait>=5){
        r.formation=null;
        if(r.wave%5===0)spawnBoss(this);
      }
    }
    if (!r.formation&&!r.trinity&&!r.boss && r.waveSpawned < r.waveQuota) {
      r.spawnTimer -= dt;
      if (r.spawnTimer <= 0) {
        const knightSpawned = !formationFor(r.wave,r.nextElite)&&spawnPurifier(this);
        if (!knightSpawned && !spawnVerdict(this)) spawnEnemy(this);
        r.waveSpawned++;
        r.spawnTimer = Math.max(0.55, 1.85 - r.wave * 0.09) * (0.75 + Math.random() * 0.5);
        if (knightSpawned && r.wave === 4) r.spawnTimer += .8;
      }
    }

    updateBoss(this, dt);
    updateEnemies(this, dt);
    if (this.state !== 'PLAYING') return;
    updateHazards(this, dt);
    updateUltimates(this, rawDt);
    if(this.state==='PLAYING'&&r.commander?.step(this,r.commander.hp?dt:rawDt))r.commander=null;
    if(this.state==='PLAYING'&&r.trinity?.step(this,dt)){
      r.trinity=null;
      if(r.wave%5===0){
        spawnBoss(this);
        this.vfx.floatText(180,this.h*.34,'⚠ BOSS WAVE '+r.wave,'#ff7eb6',19);
      }
    }
    r.purifier?.step(this, dt);
    if(this.state==='PLAYING')r.verdict?.step(this,dt);
    if (this.state !== 'PLAYING') return;

    const emberLv = this.cardCount('ember_fall');
    const impactLv = this.cardCount('heavy_impact');
    for (let i = r.falling.length - 1; i >= 0; i--) {
      const f = r.falling[i];
      f.vy += 560 * dt; f.y += f.vy * dt; f.rot += 9 * dt;
      if (f.y >= this.groundY) {
        this.animation.breakPart(f, 'leftWing', -86, -116);
        this.animation.breakPart(f, 'rightWing', 86, -116);
        r.falling.splice(i, 1);
        this.vfx.burst(f.x, this.groundY, '#94a3b8', 8, 80);
        if (emberLv > 0) {
          const cnt = this.hasCard('inferno_ground') ? 3 : emberLv;
          this.chainPopNearest(f.x, this.groundY, cnt, '#ff7043', false, true);
          if (this.hasCard('inferno_ground')) r.hazards.push({ type: 'firepatch', x: f.x, y: this.groundY - 6, life: 3.5 });
        }
        if (impactLv > 0) this.pushAllEnemiesUp(18 * impactLv, '#94a3b8');
      }
    }

    if (!r.commander&&!r.awaitCourt&&!r.formation&&!r.trinity&&!r.boss && !r.purifier && !r.verdict && r.waveSpawned >= r.waveQuota && r.enemies.length === 0 && r.falling.length === 0) {
      r.waveClearDelay += rawDt;
      if (r.waveClearDelay >= 0.65) this.onWaveCleared();
    }

    this.ui.updateHUD();
  }

  damageCastle(amount=1) {
    const r = this.run;
    if(amount>0&&intercept(this))return;
    r.hp=Math.max(0,r.hp-amount); r.combo = 0; r.streak = 0;
    this.sfx.hurt(); this.vibrate([80, 40, 120]);
    this.vfx.addShake(14); this.vfx.addFlash('#ff4d6d', 0.45);
    this.pushAllEnemiesUp(75, '#ff4d6d');

    this.addRage(BALANCE.rageHurtGain);
    this.vfx.floatText(this.w / 2, this.groundY - 76, `🔥 +${BALANCE.rageHurtGain}% NỘ!`, '#fb923c', 14);

    if (this.hasCard('cryo_counter')) {
      const dur = 4.0 * (1 + this.cardCount('bitter_wind') * 0.35);
      r.enemies.forEach((en) => { en.frozen = Math.max(en.frozen, dur); });
    }
    if (this.hasCard('thunder_retaliate')) {
      r.enemies.forEach((en) => {
        if (Math.random() < 0.5 && en.balloons.length) this.damageBalloon(en, 0, 2, 'spell');
      });
    }

    if (r.hp <= 0) {
      if (this.hasCard('phoenix_rebirth') && !r.phoenixUsed) {
        r.phoenixUsed = true;
        r.hp = Math.min(r.maxHp, 2);
        this.sfx.explode();
        this.vfx.addFlash('#ff924c', 0.55);
        this.vfx.floatText(this.w / 2, this.h * 0.38, '🔥 PHƯỢNG HOÀNG TÁI SINH!', '#fde047', 17);
        [...r.enemies].forEach((en) => { en.balloons = []; this.dropEnemy(en, true); });
        this.ui.updateHUD();
        return;
      }
      this.onGameOver();
    }
    this.ui.updateHUD();
  }

  onWaveCleared() {
    const r = this.run;
    r.rageMode.active = false;
    r.jhinStage = null;
    r.ultimates = [];
    if (this.hasRelic('golden_pouch') && r.gold > 0) {
      const interest = Math.min(150, Math.floor(r.gold * 0.15));
      if (interest > 0) {
        r.gold += interest;
        this.vfx.floatText(this.w / 2, this.h * 0.42, `💰 LÃI +${interest}🪙`, '#fde047', 15);
      }
    }

    const rewardRelic = r.wave % 5 === 0 || r.nextElite;
    r.nextElite = false;
    if(r.imperialVictory)this.ui.openLegacyModal();
    else if (rewardRelic) this.ui.openRelicModal(() => this.ui.openCardDraft());
    else this.ui.openCardDraft();
  }

  proceedNextWave() {
    const nextW = this.run.wave + 1;
    if (nextW % 5 !== 0 && this.run.wave % 2 === 0) this.ui.openNodeSelection(() => this.setupWave(nextW));
    else { this.setupWave(nextW); this.enterPlaying(); }
  }

  onGameOver() {
    this.state = 'GAMEOVER';
    const r = this.run;
    r.rageMode.active = false;
    r.jhinStage = null;
    r.ultimates = [];
    this.meta.gold += r.gold;
    let isNewBest = false;
    if (!r.cheated && r.score > this.meta.highScore) { this.meta.highScore = r.score; isNewBest = true; }
    this.saveMeta(); this.clearRunSave();
    this.ui.onGameOver(isNewBest);
  }

  // ==================== RENDER CANVAS ====================
  render() {
    const ctx = this.ctx, w = this.w, h = this.h, r = this.run;

    ctx.save();
    if (this.vfx.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.vfx.shake, (Math.random() - 0.5) * this.vfx.shake);
    }

    const bgObj = BACKGROUNDS.find((b) => b.id === (this.settings.background || 'auto'));
    const bgImg = bgObj?.file ? this.sprites.ext[bgObj.file] : null;
    if (bgImg && this.sprites.drawCover(ctx, bgImg, w, h)) {
      ctx.fillStyle = 'rgba(8, 12, 24, 0.18)';
      ctx.fillRect(0, 0, w, h);
    } else {
      this.vfx.drawSky(ctx, w, h, this.groundY, r ? r.wave : 1, Boolean(r?.boss), this.time);
    }

    if(r?.trinity?.link?.id==='purge'){
      const intensity=Math.min(1,(r.trinity.age-r.trinity.link.at)/3);
      const sky=ctx.createLinearGradient(0,0,0,this.groundY);
      sky.addColorStop(0,'rgba(84,16,118,'+.65*intensity+')');
      sky.addColorStop(1,'rgba(255,113,25,'+.38*intensity+')');
      ctx.fillStyle=sky;ctx.fillRect(0,0,w,this.groundY);
    }
    const shrine = r?.ultimates.find(u => u.type === 'ult_shrine');
    if (shrine) drawShrineSky(ctx, w, this.groundY, shrine.life);
    if (r?.timers.blizzard > 0) this.vfx.drawBlizzard(ctx, w, this.groundY, r.timers.blizzard);
    if (r?.timers.midas > 0) this.vfx.drawMidas(ctx, w, this.groundY, r.timers.midas);
    if (r?.timers.slow > 0) this.vfx.drawHourglass(ctx, w, this.groundY, r.timers);
    if (r?.timers.kaleido > 0 && !r.timers.illusion) {
      this.vfx.drawKaleidoscope(ctx, w, this.groundY, r.timers.kaleido);
    }

    if (r?.timers.bossGravity > 0) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 75; x < w - 75; x += 32) {
        const y = ((this.time * 280 + x * 7) % this.groundY);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }

    this.drawFortressAndWizard(ctx);
    if (r?.timers.illusion > 0) {
      this.vfx.drawIllusion(ctx, w, this.groundY, r.timers.illusion);
    }
    if (r?.timers.unicorn > 0) {
      this.vfx.drawUnicorn(ctx, this.sprites, w, this.groundY * 0.62, r.timers.unicorn);
    }

    if (r) {
      if (r.timers.barrier > 0) {
        this.vfx.drawBarrier(ctx, w, this.groundY * 0.78, r.timers.barrier);
      }
      drawHazardsUnder(this, ctx);
      drawUltimatesUnder(this, ctx);

      if(!r.boss&&!r.trinity&&!r.commander)drawLegacy(this,ctx);
      for (const en of r.enemies) drawEnemy(this, ctx, en);

      this.animation.drawFragments(ctx);
      for (const f of r.falling) {
        const fh = f.kind === 'elite' ? BALANCE.eliteH : BALANCE.knightH;
        this.animation.drawKnight(ctx, f, fh, true);
      }

      if (r.boss) drawBoss(this, ctx, r.boss);
      if (r.commander) drawCoronation(this,ctx,r.commander);
      if (r.trinity) drawBishopWave(this,ctx,r.trinity);
      if (r.squad) drawSquad(this,ctx);
      if (r.verdict) drawWaveVerdict(this, ctx, r.verdict);
      if (r.purifier) drawWavePurifier(this, ctx, r.purifier);
      if(r.boss||r.trinity||r.commander)drawLegacy(this,ctx);
      drawHazardsOver(this, ctx);
      drawUltimatesOver(this, ctx);


      this.drawRageBar(ctx);
      if (r.fireWall > 0) this.vfx.drawFireCharges(ctx, 120, this.groundY - 16, r.fireWall);
    }

    this.vfx.drawEffects(ctx, w, h);

    if (r?.rageMode.active) {
      this.drawRageOverlay(ctx);
    } else if (!r?.jhinStage && this.drawing && this.stroke.length > 1) {
      ctx.save();
      const onDoomsday = bgObj?.id === 'doomsday' && bgImg;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      this.stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (onDoomsday) {
        // Giữ viền tối và màu xanh khi nét vẽ đi qua sét sáng.
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#102952'; ctx.lineWidth = 9.5;
        ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 14;
      }
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }

    if (r?.ultBanner) this.drawUltBanner(ctx, r.ultBanner, Boolean(shrine));

    if (r?.timers.stun > 0) {
      ctx.fillStyle = 'rgba(255, 77, 109, 0.22)'; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  drawRageBar(ctx) {
    const r = this.run;
    if (!r || this.state !== 'PLAYING') { this.rageBtnRect = null; return; }
    const bx = 62, bw = this.w - 124, by = this.groundY - 2, bh = 11;
    const pct = Math.max(0, Math.min(1, r.rage / 100));
    const isFull = r.rage >= 100 && !r.rageMode.active && !this.guidedDragon;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 26, 0.88)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);

    if (pct > 0) {
      const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(0.55, '#f97316');
      grad.addColorStop(1, '#fde047');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw * pct, bh);
    }

    ctx.strokeStyle = isFull ? '#fde047' : 'rgba(249, 115, 22, 0.55)';
    ctx.lineWidth = isFull ? 1.8 : 1;
    ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);

    if (isFull) {
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 9);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = `rgba(251, 146, 60, ${0.35 * pulse})`;
      ctx.fillRect(bx - 2, by - 3, bw + 4, bh + 6);
      ctx.restore();

      const btnW = 166, btnH = 22;
      const btnX = (this.w - btnW) / 2;
      const btnY = by - 6;
      ctx.fillStyle = 'rgba(153, 27, 27, 0.95)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(btnX, btnY, btnW, btnH, 11);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('🔥 BẬT NỘ (HOẶC NHẤN ĐÚP)', this.w / 2, btnY + btnH / 2 + 0.5);

      this.rageBtnRect = { x: btnX - 10, y: btnY - 8, w: btnW + 20, h: btnH + 16 };
    } else {
      this.rageBtnRect = null;
      ctx.font = 'bold 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`🔥 NỘ ${Math.floor(r.rage)}%`, this.w / 2, by + bh / 2 + 0.5);
    }
    ctx.restore();
  }

  drawRageOverlay(ctx) {
    const r = this.run;
    const rm = r.rageMode;
    const w = this.w, gy = this.groundY;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 20, 0.68)';
    ctx.fillRect(0, 0, w, gy);

    const cx = w / 2, cy = gy * 0.56;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.45);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, 78, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    const barW = 220, barX = (w - barW) / 2, barY = 74;
    const ratio = Math.max(0, rm.timeLeft / rm.maxTime);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX, barY, barW, 8);
    ctx.fillStyle = ratio < 0.3 ? '#ef4444' : '#facc15';
    ctx.fillRect(barX, barY, barW * ratio, 8);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
    ctx.strokeRect(barX, barY, barW, 8);

    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`⏳ ẤN KÝ NỘ • ${rm.timeLeft.toFixed(1)}s  (${rm.selected.length}/2 chữ)`, w / 2, barY - 6);

  const isFour = rm.pool.length === 4;
    const arcPositions = isFour
      ? [
          { x: 48, y: 146 },
          { x: 136, y: 122 },
          { x: 224, y: 122 },
          { x: 312, y: 146 }
        ]
      : [
          { x: 76, y: 142 },
          { x: 180, y: 122 },
          { x: 284, y: 142 }
        ];
    const rad = isFour ? 26 : 31;
    const firstPick = rm.selected[0] || null;

    rm.pool.forEach((kid, idx) => {
      const k = KANJI_MAP[kid];
      const pos = arcPositions[idx];
      const picked = rm.selected.includes(kid);

      ctx.save();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = picked ? 'rgba(250, 204, 21, 0.28)' : 'rgba(15, 23, 42, 0.85)';
      ctx.fill();
      ctx.lineWidth = picked ? 3 : 2;
      ctx.strokeStyle = picked ? '#fde047' : k.color;
      if (picked) {
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 12;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = `bold ${isFour ? 28 : 34}px "Noto Serif SC", "Songti SC", "SimSun", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = picked ? '#fef08a' : '#ffffff';
      ctx.fillText(k.char, pos.x, pos.y + 1);

      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillStyle = picked ? '#fde047' : k.color;
      ctx.fillText(picked ? `✓ ${k.name}` : k.name, pos.x, pos.y + rad + 11);

      if (firstPick && !picked) {
        const preview = getUltimateCombo(firstPick, kid);
        if (preview) {
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.fillStyle = preview.color;
          ctx.fillText(`→ ${preview.shortName}`, pos.x, pos.y + rad + 23);
        }
      }
      ctx.restore();
    });

    if (rm.statusText) {
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = rm.statusColor;
      ctx.fillText(rm.statusText, w / 2, isFour ? 210 : 198);
    }

    const drawBrush = (pts) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#fb923c';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 8;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = '#fef9c3';
      ctx.shadowBlur = 0;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    };
    rm.strokes.forEach(drawBrush);
    drawBrush(rm.currentStroke);

    if (!this.drawing && rm.commitTimer > 0 && rm.strokes.length > 0) {
      const delay = this.settings.kanjiCommitDelay || 0.42;
      const prog = Math.min(1, 1 - rm.commitTimer / delay);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(w / 2 - 48, gy - 54, 96, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(w / 2 - 48, gy - 54, 96 * prog, 4);
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`Đang chốt nét (${rm.strokes.length} nét)...`, w / 2, gy - 62);
    } else if (rm.strokes.length === 0 && rm.currentStroke.length === 0) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillText('Viết nét rời thoải mái vào giữa trời (tự chốt khi nhấc tay)', w / 2, gy - 56);
    }

    const btnY = gy - 36, btnH = 26;
    this.rageClearRect = { x: 24, y: btnY, w: 96, h: btnH };
    this.rageCancelRect = { x: w - 120, y: btnY, w: 96, h: btnH };

    const drawMiniBtn = (rect, label, border) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
    };
    drawMiniBtn(this.rageClearRect, '↺ Xóa nét', '#60a5fa');
    drawMiniBtn(this.rageCancelRect, '✕ Hủy Nộ', '#f87171');

    ctx.restore();
  }

  drawUltBanner(ctx, b, compact = false) {
    const alpha = Math.min(1, b.timer * 2.4);
    const w = this.w;
    const boxY = compact ? 48 : this.h * 0.25;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (compact) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.strokeStyle = '#21081b';
      ctx.lineWidth = 4;
      ctx.strokeText(b.title, w / 2, boxY + 18);
      ctx.fillStyle = '#ffdc91';
      ctx.fillText(b.title, w / 2, boxY + 18);
      ctx.restore();
      return;
    }
    ctx.fillStyle = 'rgba(9, 13, 26, 0.88)';
    ctx.fillRect(22, boxY, w - 44, 58);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(22, boxY, w - 44, 58);

    ctx.textAlign = 'center';
    ctx.fillStyle = b.color;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`⚡ ${b.title} ⚡`, w / 2, boxY + 24);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(b.pairText, w / 2, boxY + 44);
    ctx.restore();
  }

  drawBrazier(ctx, cx, baseY, big = true, drawBowl = true) {
    const fl = Math.sin(this.time * 16 + cx) * 2.5;
    const fl2 = Math.cos(this.time * 22 + cx) * 2;
    const scale = big ? 1 : 0.55;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, baseY - 18 * scale, 2, cx, baseY - 14 * scale, (big ? 58 : 32) + fl);
    g.addColorStop(0, 'rgba(255, 165, 60, 0.45)');
    g.addColorStop(0.5, 'rgba(255, 95, 30, 0.16)');
    g.addColorStop(1, 'rgba(255, 95, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, baseY - 14 * scale, (big ? 58 : 32) + fl, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const flameImg = this.sprites.getFlame(this.time);
    if (flameImg) {
      const targetH = (big ? 52 : 30);
      const sx = 1 + Math.sin(this.time * 13 + cx) * 0.06;
      const sy = 1 + Math.cos(this.time * 17 + cx) * 0.09;
      this.sprites.draw(ctx, flameImg, cx, baseY - 8 * scale, targetH, {
        anchor: 'bottom',
        scaleX: sx,
        scaleY: sy
      });
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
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
      ctx.beginPath(); ctx.arc(cx, baseY - 16 * scale, 7 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (drawBowl) {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 16 * scale, baseY - 12 * scale, 32 * scale, 6 * scale);
      ctx.fillStyle = '#334155'; ctx.fillRect(cx - 12 * scale, baseY - 6 * scale, 24 * scale, 4 * scale);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(cx - 5 * scale, baseY - 2 * scale, 10 * scale, 4 * scale);
    }
  }

  drawSideTower(ctx, x, isLeft) {
    const tw = 64, topY = this.groundY - 184, h = this.h - topY;
    const customImg = isLeft
      ? this.sprites.ext.tower
      : (this.sprites.ext.tower_right || this.sprites.ext.tower);

    if (customImg && customImg.naturalWidth > 0) {
      const mirror = !isLeft && !this.sprites.ext.tower_right;
      const towerH = 270;
      const towerW = (customImg.naturalWidth / customImg.naturalHeight) * towerH;
      const cx = isLeft ? towerW * 0.42 : this.w - towerW * 0.42;
      const bottomY = this.groundY + 6;
      const imgTopY = bottomY - towerH;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx, bottomY);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(customImg, -towerW / 2, -towerH, towerW, towerH);
      ctx.restore();

      const flameY = imgTopY + towerH * 0.125;
      this.drawBrazier(ctx, cx, flameY, true, false);
      return;
    }

    ctx.fillStyle = '#25334d'; ctx.fillRect(x, topY, tw, h);
    ctx.fillStyle = '#1a253b'; ctx.fillRect(isLeft ? x : x + tw - 10, topY, 10, h);
    ctx.fillStyle = '#344769'; ctx.fillRect(isLeft ? x + tw - 6 : x, topY, 6, h);

    ctx.fillStyle = '#1c2840';
    for (let y = topY + 14; y < this.groundY; y += 16) {
      const off = ((y / 16) % 2) * 14;
      ctx.fillRect(x + 8 + off, y, 16, 7);
      ctx.fillRect(x + 34 - off * 0.5, y + 6, 14, 6);
    }
    ctx.fillStyle = '#3a4e73'; ctx.fillRect(x - 4, topY - 10, tw + 8, 12);
    for (let bx = x - 4; bx < x + tw; bx += 16) {
      ctx.fillStyle = '#48608a'; ctx.fillRect(bx, topY - 18, 10, 8);
    }

    const wx = x + tw / 2 - 7;
    ctx.fillStyle = '#0d1526'; ctx.fillRect(wx, topY + 34, 14, 22);
    ctx.beginPath(); ctx.arc(wx + 7, topY + 34, 7, Math.PI, 0); ctx.fill();

    ctx.fillStyle = '#f59e0b'; ctx.fillRect(wx, topY + 86, 14, 20);
    ctx.beginPath(); ctx.arc(wx + 7, topY + 86, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.fillRect(wx + 4, topY + 89, 6, 14);

    const banX = isLeft ? x + tw - 18 : x + 4;
    ctx.fillStyle = '#2563eb'; ctx.fillRect(banX, topY + 72, 14, 34);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(banX + 2, topY + 72, 2, 32); ctx.fillRect(banX + 10, topY + 72, 2, 32);

    const dx = isLeft ? x + tw - 24 : x + 4;
    ctx.fillStyle = '#5c341d'; ctx.fillRect(dx, this.groundY - 34, 20, 34);
    ctx.beginPath(); ctx.arc(dx + 10, this.groundY - 34, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#2e180b'; ctx.lineWidth = 2; ctx.strokeRect(dx + 2, this.groundY - 32, 16, 30);

    this.drawBrazier(ctx, x + tw / 2, topY - 18, true, true);
  }

drawFortressAndWizard(ctx) {
    const w = this.w, gy = this.groundY;

    // 1. Thân tường nền phía dưới (lát lặp ngang + dọc kín phần chân màn hình)
    const wallBody = this.sprites.ext.wall_body;
    const bodyY = gy + 4;
    const bodyH = Math.max(0, this.h - bodyY);
    if (wallBody && this.sprites.drawTiled(ctx, wallBody, 0, bodyY, w, bodyH, { tileW: 64, tileH: 64, repeatY: true })) {
      // Phủ tối nhẹ dần về đáy để 3 ô phép và thanh dock không bị rối mắt
      const grad = ctx.createLinearGradient(0, bodyY, 0, this.h);
      grad.addColorStop(0, 'rgba(8, 12, 24, 0.16)');
      grad.addColorStop(0.5, 'rgba(8, 12, 24, 0.36)');
      grad.addColorStop(1, 'rgba(8, 12, 24, 0.58)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, bodyY, w, bodyH);
    } else {
      ctx.fillStyle = '#1b2740';
      ctx.fillRect(0, bodyY, w, bodyH);
      ctx.fillStyle = '#131c30';
      ctx.beginPath();
      ctx.arc(w / 2, gy + 96, 62, Math.PI, 0);
      ctx.lineTo(w / 2 + 62, this.h);
      ctx.lineTo(w / 2 - 62, this.h);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Mép tường / bệ đứng pháp sư (lát lặp ngang)
    const wallTop = this.sprites.ext.wall_top;
    if (!wallTop || !this.sprites.drawTiled(ctx, wallTop, 0, gy - 12, w, 32, { tileW: 64, tileH: 32, repeatY: false })) {
      ctx.fillStyle = '#2c3d5c';
      ctx.fillRect(58, gy - 8, w - 116, 12);
      for (let x = 62; x < w - 66; x += 22) {
        ctx.fillStyle = '#475f87'; ctx.fillRect(x, gy - 6, 13, 8);
        ctx.fillStyle = '#111a2e'; ctx.fillRect(x + 13, gy - 4, 9, 6);
      }
    }

    // 3. Hai tòa tháp 2 bên (đứng gọn trên mép tường)
    this.drawSideTower(ctx, 0, true);
    this.drawSideTower(ctx, w - 64, false);

    // 4. Hai chậu lửa nhỏ & Pháp sư
    this.drawBrazier(ctx, 84, gy - 6, false);
    this.drawBrazier(ctx, w - 84, gy - 6, false);
    if (this.run) this.vfx.drawFireWall(ctx, w, gy, this.time, this.run.fireWall);

    const wizObj = WIZARDS.find((z) => z.id === (this.run?.wizardId || this.meta.selectedWizard)) || WIZARDS[0];
    const casting = this.drawing || this.castAnim > 0 || Boolean(this.run?.rageMode.active);
    const spr = this.sprites.getWizard(wizObj, casting);
    const breath = Math.sin(this.time * 3.8) * 0.03;
    this.sprites.draw(ctx, spr, w / 2, gy - 4, BALANCE.wizardH, {
      anchor: 'bottom',
      scaleX: casting ? 1.06 : 1 - breath,
      scaleY: casting ? 0.95 : 1 + breath
    });

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gx = w / 2 + 22, gyStaff = casting ? gy - 62 : gy - 50;
    const rad = (casting ? 18 : 10) + Math.sin(this.time * 10) * 2;
    const glow = ctx.createRadialGradient(gx, gyStaff, 1, gx, gyStaff, rad);
    glow.addColorStop(0, this.run?.rageMode.active ? 'rgba(254, 240, 138, 0.95)' : 'rgba(180, 235, 255, 0.9)');
    glow.addColorStop(1, this.run?.rageMode.active ? 'rgba(249, 115, 22, 0)' : 'rgba(88, 166, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(gx, gyStaff, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (this.run?.timers.gunhat > 0) {
      this.vfx.drawGunHat(ctx, w / 2, gy - 80, this.run.timers.gunhat);
    }
  }
}

if(typeof document!=='undefined')new ArcaneTouchGame();
