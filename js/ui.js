import {legacies,awardHonors} from './legacy.js';
import {medallion} from './legacy_fx.js';
import { openCodexModal } from './codex.js';
import {
  REGULAR_SYMBOLS, TRAP_SYMBOL, SPELLS, WIZARDS, CARDS, RELICS, ENCHANTS, BACKGROUNDS, RAGE_KANJI
} from './config.js';
import { drawGesturePreview } from './gestures.js';
import { availableBalloonSymbols } from './enemies.js';
import { getSpellManaCost } from './spells.js';

const SPELL_MAP = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
const SYM_MAP = Object.fromEntries([...REGULAR_SYMBOLS, TRAP_SYMBOL].map((s) => [s.id, s]));
const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const RELIC_MAP = Object.fromEntries([...RELICS,...legacies].map((r) => [r.id, r]));
const RARITY_LABEL = { common: 'Thường', rare: 'Hiếm', legendary: 'Huyền thoại' };

export class UIController {
  constructor(game) {
    this.game = game;
  }

  bindUI() {
    const g = this.game;
    const $ = (id) => document.getElementById(id);
    $('btn-play').onclick = () => { g.sfx.unlock(); g.startNewRun(); };
    $('btn-continue').onclick = () => { g.sfx.unlock(); g.continueSavedRun(); };
    $('btn-dock-wizard').onclick = () => { g.sfx.unlock(); this.openWizardModal(); };
    $('btn-dock-spells').onclick = () => { g.sfx.unlock(); openCodexModal(g, 'spells'); };
    $('btn-dock-settings').onclick = () => { g.sfx.unlock(); this.openSettings('general'); };
    $('btn-close-settings').onclick = () => this.closeSettings();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => this.renderSettingsTab(btn.dataset.tab);
    });
  }

  enterTitle() {
    const g = this.game;
    g.state = 'TITLE';
    g.run = null;
    document.getElementById('title-overlay').classList.remove('hidden');
    document.getElementById('hud-sub').classList.add('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('meta-best').textContent = `🏆 Kỷ lục: ${g.meta.highScore}`;
    document.getElementById('btn-continue').classList.toggle('hidden', !localStorage.getItem('mt_run_v1'));
    this.rebuildSpellBar();
    this.updateHUD();
  }

  showModal(html) {
    this.game.state = 'MODAL';
    document.getElementById('modal-box').innerHTML = html;
    document.getElementById('modal-overlay').classList.remove('hidden');
  }

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    this.game.state = this.game.prevState;
    this.updateHUD();
  }

  // ==================== PHÁP SƯ & BUILD HIỆN TẠI ====================
  openWizardModal() {
    const g = this.game;
    if (g.state !== 'MODAL') g.prevState = g.state;
    if (g.prevState === 'PLAYING' && g.run) {
      const wiz = WIZARDS.find((z) => z.id === g.run.wizardId) || WIZARDS[0];
      const uniqueIds = [...new Set(g.run.cards)];
      const cardsHtml = uniqueIds.length
        ? uniqueIds.map((id) => {
            const c = CARD_MAP[id];
            if (!c) return '';
            const lv = g.cardCount(id);
            return `<div class="choice-card ${c.cat} rarity-${c.rarity}"><div class="choice-top"><span>${c.name}${lv > 1 ? ` (Lv.${lv})` : ''}</span><span class="choice-tag">${c.tag}</span></div><div class="choice-desc">${c.desc}</div></div>`;
          }).join('')
        : '<div class="choice-desc">Chưa có thẻ nâng cấp nào trong ván này.</div>';
      const relicsHtml = g.run.relics.length
        ? g.run.relics.map((id) => {
            const rl = RELIC_MAP[id];
            return rl ? `<div class="choice-card relic"><div class="choice-top"><span>${rl.icon} ${rl.name}</span></div><div class="choice-desc">${rl.desc}</div></div>` : '';
          }).join('')
        : '<div class="choice-desc">Chưa có cổ vật.</div>';

      this.showModal(`
        <div class="modal-head"><h3>🧙 ${wiz.name} (${g.run.relics.length} Cổ vật • ${g.run.cards.length} Thẻ)</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="choice-desc" style="margin-bottom:8px;">${wiz.desc}</div>
        <div class="choice-list">${relicsHtml}${cardsHtml}</div>
      `);
      document.getElementById('m-close').onclick = () => this.closeModal();
      return;
    }

    const renderWiz = () => {
      this.showModal(`
        <div class="modal-head"><h3>🧙 Chọn Pháp Sư</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="meta-row"><span>Vàng tích lũy</span><span>🪙 ${g.meta.gold}</span></div>
        <div class="choice-list" id="wiz-modal-list"></div>
      `);
      document.getElementById('m-close').onclick = () => this.closeModal();
      const list = document.getElementById('wiz-modal-list');
      WIZARDS.forEach((w) => {
        const unlocked = g.meta.unlockedWizards.includes(w.id);
        const sel = g.meta.selectedWizard === w.id;
        const btn = document.createElement('button');
        btn.className = `choice-card ${sel ? 'selected' : ''}`;
        btn.innerHTML = `<div class="choice-top"><span>${w.name}</span><span class="choice-tag">${unlocked ? (sel ? 'Đang chọn ✓' : 'Chọn') : `Mở khóa 🪙${w.cost}`}</span></div><div class="choice-desc">${w.desc}</div>`;
        btn.onclick = () => {
          if (unlocked) { g.meta.selectedWizard = w.id; g.saveMeta(); g.sfx.pop(3); renderWiz(); }
          else if (g.meta.gold >= w.cost) { g.meta.gold -= w.cost; g.meta.unlockedWizards.push(w.id); g.meta.selectedWizard = w.id; g.saveMeta(); g.sfx.coin(); renderWiz(); }
          else g.sfx.trap();
        };
        list.appendChild(btn);
      });
    };
    renderWiz();
  }

  // ==================== 15 PHÉP THUẬT ====================
  openSpellsModal() {
    const g = this.game;
    if (g.state !== 'MODAL') g.prevState = g.state;
    const renderSp = () => {
      const maxSlots = g.getMaxEquipSpells();
      const eq = g.run ? g.run.equippedSpells : g.meta.equippedSpells;
      this.showModal(`
        <div class="modal-head"><h3>📖 15 Phép Thuật (${eq.length}/${maxSlots})</h3><button id="m-close" class="icon-btn">✕</button></div>
        <div class="choice-desc" style="margin-bottom:8px;">Chạm để trang bị tối đa ${maxSlots} phép. Chấm trắng là điểm đặt tay vẽ 1 nét.</div>
        <div class="loadout-grid" id="sp-modal-grid"></div>
        <div class="choice-card risk" style="margin-top:8px;">
          <div class="choice-top"><span>☠ Bẫy Đầu Lâu (L)</span><span class="choice-tag">Cấm vẽ</span></div>
          <div class="choice-desc">Vẽ trúng L sẽ bị khóa tay 1 giây (trừ khi có Cổ vật Bùa Hộ Mệnh).</div>
        </div>
      `);
      document.getElementById('m-close').onclick = () => { this.rebuildSpellBar(); this.closeModal(); };
      const grid = document.getElementById('sp-modal-grid');
      SPELLS.forEach((sp) => {
        const isEq = eq.includes(sp.id);
        const btn = document.createElement('button');
        btn.className = `sp-pick ${isEq ? 'equipped' : ''}`;
        const cv = document.createElement('canvas'); cv.width = 40; cv.height = 40;
        drawGesturePreview(cv, g.recognizer, sp.id, sp.color);
        btn.appendChild(cv);
        btn.insertAdjacentHTML('beforeend', `<span>${sp.name} (${sp.sym})</span><small>${sp.mana}M • ${sp.group}</small>`);
        btn.title = sp.desc;
        btn.onclick = () => {
          if (isEq) {
            if (eq.length > 1) eq.splice(eq.indexOf(sp.id), 1);
          } else {
            if (eq.length >= maxSlots) eq.shift();
            eq.push(sp.id);
          }
          if (!g.run) g.meta.equippedSpells = eq.slice(0, 3);
          g.saveMeta(); g.sfx.pop(2); renderSp();
        };
        grid.appendChild(btn);
      });
    };
    renderSp();
  }

  // ==================== CHỌN THẺ + REROLL + ĐỘ HIẾM ====================
  openCardDraft(onDone = null) {
    const g = this.game;
    const r = g.run;
    let freeRoll = g.hasRelic('loaded_dice');

    const rollAndShow = () => {
      const pool = CARDS.filter((c) => {
        const cur = g.cardCount(c.id);
        if (cur >= (c.maxStack || 1)) return false;
        if (c.req && !g.hasCard(c.req)) return false;
        return true;
      });

      if (!pool.length) {
        if (onDone) onDone(); else g.proceedNextWave();
        return;
      }

      const weighted = [];
      for (const c of pool) {
        let w = c.rarity === 'legendary' ? 2 : (c.rarity === 'rare' ? 4 : 6);
        if (r.wizardId === 'pyro' && c.cat === 'fire') w += 3;
        for (let k = 0; k < w; k++) weighted.push(c);
      }

      const picks = [];
      let guard = 0;
      while (picks.length < 3 && weighted.length && guard < 60) {
        guard++;
        const c = weighted[Math.floor(Math.random() * weighted.length)];
        if (!picks.includes(c)) picks.push(c);
      }

      const rollCost = freeRoll ? 0 : (g.hasCard('black_market') ? 12 : 25);

      this.showModal(`
        <div class="modal-head"><h3>✨ Chọn 1 Thẻ Nâng Cấp</h3><span class="pill">🪙 ${r.gold}</span></div>
        <div class="choice-list" id="draft-list"></div>
        <div class="reroll-bar">
          <button id="btn-reroll" class="btn btn-ghost" style="flex:1;">🎲 Đổi 3 thẻ khác (${rollCost === 0 ? 'MIỄN PHÍ' : `🪙 ${rollCost}`})</button>
        </div>
      `);

      const list = document.getElementById('draft-list');
      picks.forEach((c) => {
        const nextLv = g.cardCount(c.id) + 1;
        const lvTxt = (c.maxStack || 1) > 1 ? ` [Lv.${nextLv}/${c.maxStack}]` : '';
        const btn = document.createElement('button');
        btn.className = `choice-card ${c.cat} rarity-${c.rarity}`;
        btn.innerHTML = `
          <div class="choice-top">
            <span>${c.name}${lvTxt}<span class="rarity-pill ${c.rarity}">${RARITY_LABEL[c.rarity]}</span></span>
            <span class="choice-tag">${c.tag}</span>
          </div>
          <div class="choice-desc">${c.desc}</div>`;
        btn.onclick = () => {
          r.cards.push(c.id);
          if (c.id === 'glass_cannon') { r.maxHp = 1; r.hp = 1; }
          if (c.id === 'tower_guard') { r.maxHp += 1; r.hp += 1; }
          g.sfx.coin();
          if (onDone) onDone(); else g.proceedNextWave();
        };
        list.appendChild(btn);
      });

      document.getElementById('btn-reroll').onclick = () => {
        if (rollCost === 0) {
          freeRoll = false;
          g.sfx.pop(4);
          rollAndShow();
        } else if (r.gold >= rollCost) {
          r.gold -= rollCost;
          g.sfx.pop(4);
          rollAndShow();
        } else {
          g.sfx.trap();
        }
      };
    };

    rollAndShow();
  }

  openLegacyModal(){
    const g=this.game,r=g.run;
    const awards=awardHonors(g);
    const available=legacies.filter(item=>!g.hasRelic(item.id));
    if(!available.length)return this.openRelicModal(()=>this.openCardDraft());
    this.showModal('<div class="legacy-head"><small>◆　MK-IV　◆</small><h3>DI SẢN HOÀNG ĐẾ</h3>'+
      (awards.length?'🏆 '+awards.join(' · ')+'<br>':'')+'Chọn một cổ vật cho ván này</div><div class="choice-list" id="legacy-list"></div>');
    const list=document.getElementById('legacy-list');
    for(const item of available){
      const button=document.createElement('button');
      button.className='choice-card legacy-card';
      button.style.setProperty('--legacy',item.color);
      button.innerHTML='<canvas width="120" height="120"></canvas><div><strong>'+item.name+'</strong><div class="choice-desc">'+item.desc+'</div></div>';
      medallion(button.querySelector('canvas'),item);
      button.onclick=()=>{
        if(!list.isConnected||g.hasRelic(item.id))return;
        r.relics.push(item.id);awardHonors(g);g.sfx.spell();this.updateHUD();this.openCardDraft();
      };
      list.appendChild(button);
    }
  }

  openRelicModal(onDone = null) {
    const g = this.game;
    const r = g.run;
    const avail = RELICS.filter((rl) => !r.relics.includes(rl.id));
    if (!avail.length) {
      if (onDone) onDone(); else g.enterPlaying();
      return;
    }

    this.showModal(`<div class="modal-head"><h3>🏺 Chọn 1 Cổ Vật Hiếm</h3></div><div class="choice-list" id="relic-pick-list"></div>`);
    const list = document.getElementById('relic-pick-list');
    avail.sort(() => Math.random() - 0.5).slice(0, 3).forEach((rl) => {
      const btn = document.createElement('button');
      btn.className = 'choice-card relic rarity-legendary';
      btn.innerHTML = `<div class="choice-top"><span>${rl.icon} ${rl.name}</span><span class="choice-tag">Cổ vật</span></div><div class="choice-desc">${rl.desc}</div>`;
      btn.onclick = () => {
        r.relics.push(rl.id);
        if (rl.id === 'forbidden_tome' && r.equippedSpells.length < 4) {
          const extra = SPELLS.find((s) => !r.equippedSpells.includes(s.id));
          if (extra) r.equippedSpells.push(extra.id);
          this.rebuildSpellBar();
        }
        g.sfx.spell();
        if (onDone) onDone(); else g.enterPlaying();
      };
      list.appendChild(btn);
    });
  }

  openNodeSelection(nextWaveFn) {
    const g = this.game;
    this.showModal(`
      <div class="modal-head"><h3>🧭 Chọn Nhánh Kế Tiếp</h3></div>
      <div class="choice-list">
        <button id="node-forge" class="choice-card arcane"><div class="choice-top"><span>⚒️ Lò Rèn Ký Hiệu</span><span class="choice-tag">Yểm bùa</span></div><div class="choice-desc">Yểm bùa nội tại vĩnh viễn lên 1 ký hiệu bóng bay.</div></button>
        <button id="node-shop" class="choice-card relic"><div class="choice-top"><span>⛺ Trạm Nghỉ & Cửa Hàng</span><span class="choice-tag">🪙 ${g.run.gold}</span></div><div class="choice-desc">Dùng vàng hồi tim, mua thêm thẻ nâng cấp hoặc cổ vật.</div></button>
        <button id="node-elite" class="choice-card risk"><div class="choice-top"><span>⚔️ Wave Tinh Anh (Elite)</span><span class="choice-tag">Thưởng Cổ vật</span></div><div class="choice-desc">Nhiều Elite mang skill dị — vượt qua nhận ngay 1 Cổ vật.</div></button>
      </div>
    `);
    document.getElementById('node-forge').onclick = () => this.openForgeModal(nextWaveFn);
    document.getElementById('node-shop').onclick = () => this.openShopModal(nextWaveFn);
    document.getElementById('node-elite').onclick = () => { g.run.nextElite = true; nextWaveFn(); g.enterPlaying(); };
  }

  openForgeModal(nextWaveFn) {
    const g = this.game;
    const syms = availableBalloonSymbols(g);
    const ench = ENCHANTS[Math.floor(Math.random() * ENCHANTS.length)];
    this.showModal(`<div class="modal-head"><h3>⚒️ Lò Rèn: ${ench.name}</h3></div><div class="choice-desc" style="margin-bottom:8px;">${ench.desc}</div><div class="loadout-grid" id="forge-syms"></div>`);
    const grid = document.getElementById('forge-syms');
    syms.forEach((sid) => {
      const s = SYM_MAP[sid];
      const btn = document.createElement('button');
      btn.className = 'sp-pick';
      const cv = document.createElement('canvas'); cv.width = 36; cv.height = 36;
      drawGesturePreview(cv, g.recognizer, sid, s.color);
      btn.appendChild(cv);
      btn.insertAdjacentHTML('beforeend', `<span>${s.name}</span>`);
      btn.onclick = () => { g.run.enchants[sid] = ench.id; g.sfx.spell(); nextWaveFn(); g.enterPlaying(); };
      grid.appendChild(btn);
    });
  }

  openShopModal(nextWaveFn) {
    const g = this.game;
    const r = g.run;
    const disc = g.hasCard('black_market') ? 0.7 : 1;
    const pHp = Math.round(60 * disc), pCard = Math.round(80 * disc), pRelic = Math.round(120 * disc);

    const renderShop = () => {
      this.showModal(`
        <div class="modal-head"><h3>⛺ Cửa Hàng${disc < 1 ? ' (-30%)' : ''}</h3><span class="pill">🪙 ${r.gold}</span></div>
        <div class="choice-list">
          <button id="shop-hp" class="choice-card fire"><div class="choice-top"><span>❤️ Hồi 1 Tim</span><span class="choice-tag">🪙 ${pHp}</span></div><div class="choice-desc">Hiện tại: ${r.hp}/${r.maxHp} tim.</div></button>
          <button id="shop-card" class="choice-card arcane"><div class="choice-top"><span>✨ Mua 1 Lượt Chọn Thẻ</span><span class="choice-tag">🪙 ${pCard}</span></div><div class="choice-desc">Chọn 1 trong 3 thẻ Roguelike (có Reroll).</div></button>
          <button id="shop-relic" class="choice-card relic"><div class="choice-top"><span>🏺 Mua 1 Cổ Vật Hiếm</span><span class="choice-tag">🪙 ${pRelic}</span></div><div class="choice-desc">Nhận 1 cổ vật chưa sở hữu.</div></button>
          <button id="shop-leave" class="btn-pixel btn-primary">Tiếp tục Wave kế →</button>
        </div>
      `);
      document.getElementById('shop-hp').onclick = () => { if (r.gold >= pHp && r.hp < r.maxHp) { r.gold -= pHp; r.hp++; g.sfx.coin(); renderShop(); } else g.sfx.trap(); };
      document.getElementById('shop-card').onclick = () => { if (r.gold >= pCard) { r.gold -= pCard; g.sfx.coin(); this.openCardDraft(() => renderShop()); } else g.sfx.trap(); };
      document.getElementById('shop-relic').onclick = () => { if (r.gold >= pRelic && RELICS.some(item=>!r.relics.includes(item.id))) { r.gold -= pRelic; g.sfx.coin(); this.openRelicModal(() => renderShop()); } else g.sfx.trap(); };
      document.getElementById('shop-leave').onclick = () => { nextWaveFn(); g.enterPlaying(); };
    };
    renderShop();
  }

  onGameOver(isNewBest) {
    const g = this.game;
    const r = g.run;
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
    document.getElementById('go-retry').onclick = () => g.startNewRun();
    document.getElementById('go-menu').onclick = () => this.enterTitle();
  }

  // ==================== SETTINGS, CHEAT & DẠY NÉT ====================
  openSettings(tab = 'general') {
    const g = this.game;
    if (g.state !== 'SETTINGS') g.prevState = g.state;
    g.state = 'SETTINGS';
    document.getElementById('settings-overlay').classList.remove('hidden');
    this.renderSettingsTab(tab);
  }

  closeSettings() {
    const g = this.game;
    document.getElementById('settings-overlay').classList.add('hidden');
    g.state = g.prevState;
    this.rebuildSpellBar();
    this.updateHUD();
  }

  renderSettingsTab(tab) {
    const g = this.game;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    const body = document.getElementById('settings-body');

    if (tab === 'general') {
      const curBg = g.settings.background || 'auto';
      const commitMs = Math.round((g.settings.kanjiCommitDelay || 0.42) * 1000);
      body.innerHTML = `
        <div class="set-row"><label for="opt-dragon">Dragon Control<small>Bật để dẫn rồng 5 giây. Tắt để bay 3 lượt. Áp dụng từ lần vẽ W tiếp theo trong phiên này.</small></label><input type="checkbox" id="opt-dragon" ${g.dragonControl ? 'checked' : ''} /></div>
        <div class="set-row">
          <label>Bối cảnh (Background)<small>Tự động ẩn núi cũ khi chọn ảnh nền</small></label>
          <select id="opt-bg" style="max-width:155px;padding:6px;border-radius:7px;background:#182742;color:#fff;border:1px solid #355282;font-size:11px;font-weight:700;">
            ${BACKGROUNDS.map((b) => `<option value="${b.id}" ${b.id === curBg ? 'selected' : ''}>${b.name}</option>`).join('')}
          </select>
        </div>
        <div class="set-row"><label>Âm thanh 8-bit<small>Bật/tắt hiệu ứng chiptune</small></label><input type="checkbox" id="opt-sfx" ${g.settings.sfx ? 'checked' : ''} /></div>
        <div class="set-row"><label>Rung phản hồi (Haptics)<small>Rung nhẹ khi nổ combo & tung phép</small></label><input type="checkbox" id="opt-haptics" ${g.settings.haptics ? 'checked' : ''} /></div>
        <div class="set-row"><label>Làm chậm nhẹ khi đang vẽ<small>Giảm tốc độ rơi xuống 80% lúc kéo tay</small></label><input type="checkbox" id="opt-slowdraw" ${g.settings.drawSlowMo ? 'checked' : ''} /></div>
        <div class="set-row">
          <label>Chốt nét Hán tự: <span id="opt-kdelay-val">${commitMs}ms</span><small>Thời gian chờ sau khi nhấc tay lúc bật Nộ</small></label>
          <input type="range" id="opt-kdelay" min="0.25" max="0.80" step="0.05" value="${g.settings.kanjiCommitDelay || 0.42}" />
        </div>
        ${g.run && g.prevState === 'PLAYING' ? '<button id="opt-quit-run" class="btn btn-danger" style="width:100%;margin-top:6px;">Lưu & Về màn hình chờ</button>' : ''}
      `;
      document.getElementById('opt-dragon').onchange = e => { g.dragonControl = e.target.checked; };
      document.getElementById('opt-bg').onchange = (e) => { g.settings.background = e.target.value; g.saveSettings(); };
      document.getElementById('opt-sfx').onchange = (e) => { g.settings.sfx = e.target.checked; g.sfx.enabled = g.settings.sfx; g.saveSettings(); };
      document.getElementById('opt-haptics').onchange = (e) => { g.settings.haptics = e.target.checked; g.saveSettings(); };
      document.getElementById('opt-slowdraw').onchange = (e) => { g.settings.drawSlowMo = e.target.checked; g.saveSettings(); };
      document.getElementById('opt-kdelay').oninput = (e) => {
        g.settings.kanjiCommitDelay = parseFloat(e.target.value);
        document.getElementById('opt-kdelay-val').textContent = `${Math.round(g.settings.kanjiCommitDelay * 1000)}ms`;
        g.saveSettings();
      };
      const quit = document.getElementById('opt-quit-run');
      if (quit) quit.onclick = () => { g.saveRunState(); document.getElementById('settings-overlay').classList.add('hidden'); this.enterTitle(); };
    } else if (tab === 'cheat') {
      const c = g.settings.cheats;
      body.innerHTML = `
        <div class="set-row"><label>Không hồi chiêu Spell<small>No Cooldown cho mọi phép</small></label><input type="checkbox" id="ch-nocd" ${c.noCooldown ? 'checked' : ''} /></div>
        <div class="set-row"><label>Vẽ kích hoạt mọi Spell (Free Cast)<small>Vẽ bất kỳ 1 trong 15 phép không cần điều kiện</small></label><input type="checkbox" id="ch-freecast" ${c.freeCastAll ? 'checked' : ''} /></div>
        <div class="set-row"><label>Bất tử (God Mode)<small>Địch chạm đất tự bốc hơi, không mất tim</small></label><input type="checkbox" id="ch-god" ${c.godMode ? 'checked' : ''} /></div>
        <div class="set-row"><label>Tốc độ game: <span id="ch-speed-val">${c.timeScale.toFixed(1)}x</span><small>0.5x → 2.5x</small></label><input type="range" id="ch-speed" min="0.5" max="2.5" step="0.1" value="${c.timeScale}" /></div>
        <div class="cheat-grid">
          <button id="ch-rage" class="btn btn-amber" style="grid-column:span 2;">🔥 FULL NỘ (100%)</button>
          <button id="ch-draft" class="btn btn-ghost">✨ Chọn Thẻ ngay</button>
          <button id="ch-relic" class="btn btn-ghost">🏺 Chọn Cổ Vật</button>
          <button id="ch-w1" class="btn btn-ghost">⏩ Nhảy Wave +1</button>
          <button id="ch-boss" class="btn btn-amber">⚠ Gọi Boss ngay</button>
          <button id="ch-gold" class="btn btn-ghost" style="grid-column:span 2;">🪙 +500 Vàng (kho & ván)</button>
        </div>
      `;
      const onToggle = () => { if (g.isAnyCheatActive()) g.markCheated(); g.saveSettings(); this.rebuildSpellBar(); };
      document.getElementById('ch-nocd').onchange = (e) => { c.noCooldown = e.target.checked; onToggle(); };
      document.getElementById('ch-freecast').onchange = (e) => { c.freeCastAll = e.target.checked; onToggle(); };
      document.getElementById('ch-god').onchange = (e) => { c.godMode = e.target.checked; onToggle(); };
      document.getElementById('ch-speed').oninput = (e) => {
        c.timeScale = parseFloat(e.target.value);
        document.getElementById('ch-speed-val').textContent = `${c.timeScale.toFixed(1)}x`;
        onToggle();
      };
      const requireRun = (fn) => {
        if (!g.run) { g.sfx.trap(); return; }
        g.markCheated();
        document.getElementById('settings-overlay').classList.add('hidden');
        fn();
      };
      document.getElementById('ch-rage').onclick = () => requireRun(() => {
        g.run.rage = 100;
        g.enterPlaying();
        g.sfx.spell();
        g.vfx.floatText(g.w / 2, g.groundY - 64, '🔥 FULL NỘ 100%!', '#fde047', 16);
      });
      document.getElementById('ch-draft').onclick = () => requireRun(() => this.openCardDraft(() => g.enterPlaying()));
      document.getElementById('ch-relic').onclick = () => requireRun(() => this.openRelicModal(() => g.enterPlaying()));
      document.getElementById('ch-w1').onclick = () => requireRun(() => { g.setupWave(g.run.wave + 1); g.enterPlaying(); });
      document.getElementById('ch-boss').onclick = () => requireRun(() => {
        const nextBoss = Math.ceil(g.run.wave / 5) * 5;
        g.setupWave(nextBoss === g.run.wave ? nextBoss + 5 : nextBoss);
        g.enterPlaying();
      });
      document.getElementById('ch-gold').onclick = () => {
        g.meta.gold += 500; g.saveMeta();
        if (g.run) { g.run.gold += 500; g.markCheated(); }
        g.sfx.coin(); this.updateHUD();
      };
  } else if (tab === 'calibrate') {
      const kanjiMap = Object.fromEntries(RAGE_KANJI.map((k) => [k.id, k]));
      body.innerHTML = `
        <select id="cal-select" style="width:100%;padding:8px;border-radius:8px;background:#111c31;color:#fff;border:1px solid #2b446e;">
          <optgroup label="🔥 5 Hán tự Tuyệt Kỹ (Đa nét)">
            ${RAGE_KANJI.map((k) => `<option value="kanji:${k.id}">Hán tự: ${k.char} (${k.name})</option>`).join('')}
          </optgroup>
          <optgroup label="🎈 Bóng thường & Bẫy (1 nét)">
            ${REGULAR_SYMBOLS.map((s) => `<option value="${s.id}">Bóng: ${s.name} (${s.label})</option>`).join('')}
            <option value="${TRAP_SYMBOL.id}">Bẫy: ${TRAP_SYMBOL.name} (L)</option>
          </optgroup>
          <optgroup label="✨ 15 Phép thuật (1 nét)">
            ${SPELLS.map((s) => `<option value="${s.id}">Phép: ${s.name} (${s.sym})</option>`).join('')}
          </optgroup>
        </select>
        <div id="cal-hint" class="choice-desc" style="margin-top:6px;"></div>
        <canvas id="cal-pad" class="calib-pad" width="320" height="165"></canvas>
        <div id="cal-kanji-actions" class="btn-row-3 hidden" style="margin-bottom:7px;">
          <button id="cal-k-save" class="btn btn-amber">💾 Lưu mẫu</button>
          <button id="cal-k-test" class="btn btn-ghost">🧪 Test thử</button>
          <button id="cal-k-clear" class="btn btn-ghost">↺ Xóa khung</button>
        </div>
        <div class="btn-row">
          <button id="cal-reset-one" class="btn btn-ghost">Khôi phục nét này</button>
          <button id="cal-reset-all" class="btn btn-danger">Khôi phục tất cả</button>
        </div>
        <div id="cal-status" class="choice-desc" style="margin-top:6px;text-align:center;"></div>
      `;

      const sel = document.getElementById('cal-select');
      const hint = document.getElementById('cal-hint');
      const pad = document.getElementById('cal-pad');
      const pctx = pad.getContext('2d');
      const kActions = document.getElementById('cal-kanji-actions');
      const status = document.getElementById('cal-status');

      let pts = [];
      let kanjiStrokes = [];
      let down = false;

      const isKanjiMode = () => sel.value.startsWith('kanji:');
      const currentKanjiId = () => sel.value.slice(6);

      const drawKanjiPad = () => {
        const k = kanjiMap[currentKanjiId()];
        pctx.clearRect(0, 0, pad.width, pad.height);
        // Chữ Hán mờ làm mẫu căn tay ở giữa khung
        pctx.save();
        pctx.font = 'bold 124px "Noto Serif SC", "Songti SC", "SimSun", Georgia, serif';
        pctx.textAlign = 'center';
        pctx.textBaseline = 'middle';
        pctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
        pctx.fillText(k.char, pad.width / 2, pad.height / 2 + 4);
        if (g.kanjiRecognizer.custom[k.id]) {
          pctx.font = 'bold 10px system-ui, sans-serif';
          pctx.fillStyle = '#4ade80';
          pctx.textAlign = 'right';
          pctx.fillText('★ Đã có mẫu tay riêng', pad.width - 8, 14);
        }
        pctx.restore();

        // Vẽ các nét rời đã viết + nét đang kéo
        const all = down && pts.length > 1 ? [...kanjiStrokes, pts] : kanjiStrokes;
        pctx.save();
        pctx.lineCap = 'round';
        pctx.lineJoin = 'round';
        pctx.strokeStyle = '#fb923c';
        pctx.lineWidth = 5;
        for (const st of all) {
          if (st.length < 2) continue;
          pctx.beginPath();
          st.forEach((p, i) => (i === 0 ? pctx.moveTo(p.x, p.y) : pctx.lineTo(p.x, p.y)));
          pctx.stroke();
        }
        pctx.restore();
      };

      const refreshView = () => {
        pts = [];
        kanjiStrokes = [];
        down = false;
        status.textContent = '';
        if (isKanjiMode()) {
          const k = kanjiMap[currentKanjiId()];
          kActions.classList.remove('hidden');
          hint.innerHTML = `Viết chữ <b>${k.char} (${k.name})</b> bằng nhiều nét rời (2–4 nét), sau đó bấm <b>Lưu mẫu</b> hoặc <b>Test thử</b>:`;
          drawKanjiPad();
        } else {
          kActions.classList.add('hidden');
          hint.textContent = 'Vẽ 1 nét liền theo tay bạn vào khung dưới để lưu mẫu:';
          drawGesturePreview(pad, g.recognizer, sel.value, '#58a6ff');
        }
      };

      sel.onchange = refreshView;
      refreshView();

      const gp = (e) => {
        const rect = pad.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * pad.width,
          y: ((e.clientY - rect.top) / rect.height) * pad.height
        };
      };

      pad.onpointerdown = (e) => {
        down = true;
        pts = [gp(e)];
        pad.setPointerCapture(e.pointerId);
        if (isKanjiMode()) drawKanjiPad();
        else pctx.clearRect(0, 0, pad.width, pad.height);
      };

      pad.onpointermove = (e) => {
        if (!down) return;
        pts.push(gp(e));
        if (isKanjiMode()) {
          drawKanjiPad();
        } else {
          pctx.clearRect(0, 0, pad.width, pad.height);
          pctx.strokeStyle = '#e69d52';
          pctx.lineWidth = 4;
          pctx.lineCap = 'round';
          pctx.beginPath();
          pts.forEach((p, i) => (i === 0 ? pctx.moveTo(p.x, p.y) : pctx.lineTo(p.x, p.y)));
          pctx.stroke();
        }
      };

      const finishStroke = () => {
        if (!down) return;
        down = false;
        if (isKanjiMode()) {
          if (pts.length >= 2) kanjiStrokes.push(pts);
          pts = [];
          drawKanjiPad();
          status.textContent = `Đã vẽ ${kanjiStrokes.length} nét — Tiếp tục viết nét kế, hoặc bấm Lưu / Test thử.`;
        } else if (pts.length >= 4) {
          g.recognizer.saveCustom(sel.value, pts);
          g.sfx.coin();
          status.textContent = '✓ Đã lưu mẫu vẽ tay 1 nét!';
          drawGesturePreview(pad, g.recognizer, sel.value, '#58a6ff');
        }
      };

      pad.onpointerup = finishStroke;
      pad.onpointercancel = finishStroke;

      document.getElementById('cal-k-save').onclick = () => {
        if (kanjiStrokes.length < 2) {
          g.sfx.trap();
          status.textContent = 'Cần viết ít nhất 2 nét rời trước khi lưu!';
          return;
        }
        const kid = currentKanjiId();
        g.kanjiRecognizer.saveCustom(kid, kanjiStrokes);
        kanjiStrokes = [];
        g.sfx.coin();
        drawKanjiPad();
        status.textContent = `✓ Đã lưu nét tay riêng cho chữ ${kanjiMap[kid].char} (${kanjiMap[kid].name})!`;
      };

      document.getElementById('cal-k-test').onclick = () => {
        if (kanjiStrokes.length < 2) {
          g.sfx.trap();
          status.textContent = 'Hãy viết xong cả chữ (2–4 nét) rồi bấm Test thử.';
          return;
        }
        const res = g.kanjiRecognizer.recognize(kanjiStrokes, RAGE_KANJI.map((k) => k.id));
        if (!res) {
          g.sfx.trap();
          status.textContent = '✕ Chưa nhận diện được — Thử viết rõ nét hơn hoặc bấm Lưu mẫu.';
        } else {
          const hit = kanjiMap[res.id];
          const ok = res.id === currentKanjiId();
          g.sfx.pop(ok ? 5 : 1);
          status.textContent = `${ok ? '✓ KHỚP CHÍNH XÁC' : '⚠ Nhận nhầm thành'}: ${hit.char} (${hit.name}) • Độ khớp ${Math.round(res.score * 100)}%`;
        }
      };

      document.getElementById('cal-k-clear').onclick = () => {
        kanjiStrokes = [];
        pts = [];
        drawKanjiPad();
        status.textContent = 'Đã xóa khung vẽ.';
      };

      document.getElementById('cal-reset-one').onclick = () => {
        if (isKanjiMode()) {
          g.kanjiRecognizer.resetCustom(currentKanjiId());
          refreshView();
          status.textContent = 'Đã khôi phục mẫu chuẩn cho Hán tự này.';
        } else {
          g.recognizer.resetCustom(sel.value);
          refreshView();
          status.textContent = 'Đã khôi phục nét này.';
        }
      };

      document.getElementById('cal-reset-all').onclick = () => {
        g.recognizer.resetCustom(null);
        g.kanjiRecognizer.resetCustom(null);
        refreshView();
        status.textContent = 'Đã khôi phục toàn bộ nét 1 nét & 5 Hán tự.';
      };
    }
  }

  // ==================== HUD & SPELL BAR ====================
  rebuildSpellBar() {
    const g = this.game;
    const strip = document.getElementById('spell-strip');
    strip.innerHTML = '';
    const eqIds = g.run ? g.run.equippedSpells : g.meta.equippedSpells;
    const list = g.settings.cheats.freeCastAll
      ? SPELLS
      : eqIds.map((id) => SPELL_MAP[id]).filter(Boolean);

    strip.classList.toggle('many', list.length > 4);
    for (const sp of list) {
      const tile = document.createElement('div');
      tile.className = 'spell-tile';
      tile.dataset.spellId = sp.id;
      const cv = document.createElement('canvas'); cv.width = 34; cv.height = 34;
      drawGesturePreview(cv, g.recognizer, sp.id, sp.color);
      tile.appendChild(cv);
      tile.insertAdjacentHTML('beforeend', `<span class="sp-name">${sp.name}</span><span class="sp-cost">${sp.mana}M</span>`);
      strip.appendChild(tile);
    }
  }

  updateHUD() {
    const g = this.game;
    const r = g.run;
    const strip = document.getElementById('spell-strip');

    if (!r) {
      const wiz = WIZARDS.find((z) => z.id === g.meta.selectedWizard) || WIZARDS[0];
      document.getElementById('hud-hearts').textContent = '❤️'.repeat(wiz.hp);
      document.getElementById('hud-wave').textContent = 'SẴN SÀNG';
      document.getElementById('hud-score').textContent = `🏆 ${g.meta.highScore}`;
      document.getElementById('hud-gold').textContent = `🪙 ${g.meta.gold}`;
      document.getElementById('hud-cheat-badge').classList.toggle('hidden', !g.isAnyCheatActive());
      strip.classList.remove('locked');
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
    if (rb.dataset.items !== r.relics.join(',')) {
      rb.dataset.items = r.relics.join(',');
      rb.innerHTML = r.relics.map((id) => RELIC_MAP[id] ? `<span class="relic-chip" title="${RELIC_MAP[id].name}">${RELIC_MAP[id].icon}</span>` : '').join('');
    }

    const freeAll = g.settings.cheats.freeCastAll;
    const noCd = freeAll || g.settings.cheats.noCooldown;
    const locked = !freeAll && r.timers.spellLock > 0;
    strip.classList.toggle('locked', locked);

    document.querySelectorAll('#spell-strip .spell-tile').forEach((el) => {
      const sp = SPELL_MAP[el.dataset.spellId];
      if (!sp) return;
      const cost = getSpellManaCost(g, sp);
      const cd = noCd ? 0 : (r.cooldowns[sp.id] || 0);
      const disabled=locked||(!freeAll&&r.trinity?.locked(sp.id));
      const ready = freeAll || (!disabled && r.mana >= cost && cd <= 0);
      el.classList.toggle('free', freeAll);
      el.classList.toggle('ready', !freeAll && ready);
      el.querySelector('.sp-cost').textContent = freeAll ? 'FREE' : (disabled ? '🔒' : (cd > 0 ? `${cd.toFixed(1)}s` : `${cost}M`));
    });
  }
}
