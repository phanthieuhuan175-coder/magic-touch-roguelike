import {legacies,honors} from './legacy.js';
import {
  SPELLS, CARDS, RELICS, ELITE_SKILLS, BOSS_SKILLS, TRAP_SYMBOL,
  RAGE_KANJI, ULTIMATE_COMBOS
} from './config.js';
import { drawGesturePreview } from './gestures.js';
import { getSpellManaCost, getSpellCooldown } from './spells.js';
import { loadPurifier, drawPurifier } from './purifier.js';
import { Verdict } from './verdict.js';
import { loadVerdict, drawVerdict } from './verdict_rig.js';

const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const KANJI_MAP = Object.fromEntries(RAGE_KANJI.map((k) => [k.id, k]));
const RARITY_LABEL = { common: 'Thường', rare: 'Hiếm', legendary: 'Huyền thoại' };

const CAT_LIST = [
  { id: 'all', label: 'Tất cả' },
  { id: 'lightning', label: '⚡ Lôi' },
  { id: 'ice', label: '❄️ Băng' },
  { id: 'fire', label: '🔥 Hỏa' },
  { id: 'wind', label: '🌪 Gió' },
  { id: 'arcane', label: '✨ Mực/Phép' },
  { id: 'risk', label: '☠ Đánh đổi' }
];

const BALLOON_INFO = [
  { icon: '❄️', name: 'Bóng Băng', color: '#38bdf8', desc: 'Có viền tinh thể xanh. Cần vẽ 2 lần (lần 1 nứt băng, lần 2 vỡ và làm chậm địch lân cận).' },
  { icon: '💣', name: 'Bóng Bom', color: '#ef4444', desc: 'Nhấp nháy đỏ. Phá trúng sẽ phát nổ bán kính rộng, thổi bay mọi bóng xung quanh.' },
  { icon: '🦎', name: 'Bóng Tắc Kè', color: '#e879f9', desc: 'Đổi màu liên tục. Tự đổi sang ký hiệu mới mỗi 2.5 giây (nháy trắng cảnh báo trước 0.5s).' },
  { icon: '☠', name: 'Bóng Bẫy Đầu Lâu (L)', color: '#ff4d6d', symId: TRAP_SYMBOL.id, desc: 'CẤM VẼ! Vẽ trúng nét L sẽ bị khóa tay 1 giây và đẩy toàn địch rơi xuống nhanh hơn (trừ khi có Bùa Hộ Mệnh).' },
  { icon: '🧰', name: 'Rương Báu', color: '#facc15', desc: 'Phá bóng nhận nhiều vàng để mua đồ ở Cửa hàng. Bỏ qua không bị mất tim.' },
  { icon: '🧪', name: 'Bình Thuốc Phép', color: '#38bdf8', desc: 'Phá bóng hồi ngay 50 Mana và giảm 4 giây hồi chiêu cho toàn bộ phép đang dùng.' }
];

const BOSS_SKILL_DESC = {
  fog: 'Trong 6 giây, mây bám theo chuỗi ký hiệu của Boss và quét qua bóng. Cứ 1,5 giây mây lại hé ra. Ghi nhớ chuỗi để đánh trúng Boss hoặc dùng Lốc Xoáy hay Vương Khố Quang Tiễn để xua mây.',
  summon: 'Triệu hồi thêm Lính thường hoặc Lính Tinh Anh mang kỹ năng xuống yểm trợ.',
  gravity: 'Tạo bão trọng lực tím khiến toàn bộ kẻ địch rơi nhanh gần gấp đôi trong 2.8 giây.',
  trap_rain: 'Thả 2 quả bóng Bẫy Đầu Lâu (L) trôi lơ lửng gây nhiễu giữa màn hình.',
  shuffle: 'Xáo trộn toàn bộ ký hiệu bóng thường trên màn hình sang ký hiệu ngẫu nhiên mới.',
  spell_lock: 'Khóa thanh phép thuật trong 3.2 giây, không thể tung phép (trừ khi bật Cheat Free Cast).',
  overload: 'Cộng thêm 1 ký hiệu mới vào chuỗi niệm chú hiện tại của Boss (tối đa 6 ký hiệu).'
};

export function openCodexModal(game, initialTab = 'spells') {
  if (game.state !== 'MODAL') game.prevState = game.state;
  let activeTab = initialTab;
  let cardFilter = 'all';
  let ultFilter = 'all';

  const render = () => {
    const maxSlots = game.getMaxEquipSpells();
    const eq = game.run ? game.run.equippedSpells : game.meta.equippedSpells;

    game.ui.showModal(`
      <div class="modal-head">
        <h3>📖 Bí Kíp Cổ Ngữ</h3>
        <button id="codex-close" class="icon-btn">✕</button>
      </div>
      <div class="tabs tabs-5">
        <button class="tab-btn ${activeTab === 'spells' ? 'active' : ''}" data-ctab="spells">Phép (${SPELLS.length})</button>
        <button class="tab-btn ${activeTab === 'ultimates' ? 'active' : ''}" data-ctab="ultimates">Nộ (10)</button>
        <button class="tab-btn ${activeTab === 'cards' ? 'active' : ''}" data-ctab="cards">Thẻ (${CARDS.length})</button>
        <button class="tab-btn ${activeTab === 'relics' ? 'active' : ''}" data-ctab="relics">Cổ vật (${RELICS.length+legacies.length})</button>
        <button class="tab-btn ${activeTab === 'enemies' ? 'active' : ''}" data-ctab="enemies">Địch</button>
      </div>
      <div id="codex-body"></div>
    `);

    document.getElementById('codex-close').onclick = () => {
      game.ui.rebuildSpellBar();
      game.ui.closeModal();
    };

    document.querySelectorAll('[data-ctab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.ctab;
        render();
      };
    });

    const body = document.getElementById('codex-body');

    if (activeTab === 'spells') {
      renderSpellsTab(game, body, eq, maxSlots, render);
    } else if (activeTab === 'ultimates') {
      renderUltimatesTab(body, ultFilter, (nextFilter) => {
        ultFilter = nextFilter;
        render();
      });
    } else if (activeTab === 'cards') {
      renderCardsTab(game, body, cardFilter, (nextFilter) => {
        cardFilter = nextFilter;
        render();
      });
    } else if (activeTab === 'relics') {
      renderRelicsTab(game, body);
    } else {
      renderEnemiesTab(game, body);
    }
  };

  render();
}

function renderUltimatesTab(body, filter, onFilter) {
  const allUlt = Object.values(ULTIMATE_COMBOS);
  const listData = filter === 'all'
    ? allUlt
    : allUlt.filter((u) => u.pair.includes(filter));

  body.innerHTML = `
    <div class="codex-rage-tip">
      <b>🔥 Thanh Nộ & 5 Hán Tự:</b> Phá bóng (+2.2% × Combo) hoặc mất máu tường (+20%) để tích Nộ. Khi đầy 100%, chạm nút <b>🔥 BẬT NỘ</b> hoặc <b>nhấn đúp bầu trời</b> để làm chậm thời gian và viết 2 trong 3 Hán tự ngẫu nhiên (không cần đúng thứ tự). Có thể tập/dạy nét trong <i>⚙️ Cài đặt → Dạy nét vẽ</i>.
    </div>
    <div class="codex-filters" id="codex-ult-filters"></div>
    <div class="choice-list" id="codex-ult-list"></div>
  `;

  const fBar = document.getElementById('codex-ult-filters');
  const filterItems = [
    { id: 'all', label: 'Tất cả (10)' },
    ...RAGE_KANJI.map((k) => ({ id: k.id, label: `${k.char} ${k.name}` }))
  ];
  filterItems.forEach((item) => {
    const b = document.createElement('button');
    b.className = `codex-chip ${filter === item.id ? 'active' : ''}`;
    b.textContent = item.label;
    b.onclick = () => onFilter(item.id);
    fBar.appendChild(b);
  });

  const list = document.getElementById('codex-ult-list');
  listData.forEach((u) => {
    const k1 = KANJI_MAP[u.pair[0]];
    const k2 = KANJI_MAP[u.pair[1]];
    const div = document.createElement('div');
    div.className = 'choice-card codex-spell-row';
    div.style.borderColor = u.color;
    div.innerHTML = `
      <div class="codex-ult-badge" style="border-color:${u.color}">
        <span style="color:${k1.color}">${k1.char}</span>
        <small>+</small>
        <span style="color:${k2.color}">${k2.char}</span>
      </div>
      <div class="codex-spell-info">
        <div class="choice-top">
          <span style="color:${u.color}">${u.name}</span>
          <span class="choice-tag">${k1.name} + ${k2.name}</span>
        </div>
        <div class="choice-desc">${u.desc}</div>
      </div>
    `;
    list.appendChild(div);
  });
}

function renderSpellsTab(game, body, eq, maxSlots, rerender) {
  body.innerHTML = `
    <div class="choice-desc" style="margin-bottom:8px;">
      Đang trang bị <b>${eq.length}/${maxSlots}</b> phép. Chạm vào thẻ để lắp hoặc gỡ khỏi thanh phép nhanh. Chấm trắng là điểm đặt tay vẽ 1 nét liền.
    </div>
    <div class="choice-list" id="codex-spell-list"></div>
  `;

  const list = document.getElementById('codex-spell-list');
  SPELLS.forEach((sp) => {
    const isEq = eq.includes(sp.id);
    const mana = getSpellManaCost(game, sp);
    const cd = getSpellCooldown(game, sp);

    const row = document.createElement('button');
    row.className = `choice-card codex-spell-row ${isEq ? 'codex-equipped' : ''}`;

    const cv = document.createElement('canvas');
    cv.width = 44;
    cv.height = 44;
    cv.className = 'codex-rune';
    drawGesturePreview(cv, game.recognizer, sp.id, sp.color);
    row.appendChild(cv);

    const info = document.createElement('div');
    info.className = 'codex-spell-info';
    info.innerHTML = `
      <div class="choice-top">
        <span>${sp.name} <small style="color:${sp.color}">(${sp.sym})</small></span>
        <span class="choice-tag ${isEq ? 'codex-owned' : ''}">${isEq ? 'Đã lắp ✓' : sp.group}</span>
      </div>
      <div class="choice-desc">${sp.desc}</div>
      <div class="codex-meta-line">💧 ${mana} Mana • ⏱ ${cd.toFixed(1)}s hồi chiêu</div>
    `;
    row.appendChild(info);

    row.onclick = () => {
      if (isEq) {
        if (eq.length > 1) eq.splice(eq.indexOf(sp.id), 1);
      } else {
        if (eq.length >= maxSlots) eq.shift();
        eq.push(sp.id);
      }
      if (!game.run) game.meta.equippedSpells = eq.slice(0, 3);
      game.saveMeta();
      game.sfx.pop(2);
      rerender();
    };
    list.appendChild(row);
  });
}

function renderCardsTab(game, body, filter, onFilter) {
  const filtered = filter === 'all' ? CARDS : CARDS.filter((c) => c.cat === filter);

  body.innerHTML = `
    <div class="codex-filters" id="codex-filters"></div>
    <div class="choice-list" id="codex-card-list"></div>
  `;

  const fBar = document.getElementById('codex-filters');
  CAT_LIST.forEach((cat) => {
    const b = document.createElement('button');
    b.className = `codex-chip ${filter === cat.id ? 'active' : ''}`;
    b.textContent = cat.label;
    b.onclick = () => onFilter(cat.id);
    fBar.appendChild(b);
  });

  const list = document.getElementById('codex-card-list');
  filtered.forEach((c) => {
    const owned = game.cardCount(c.id);
    const reqName = c.req && CARD_MAP[c.req] ? CARD_MAP[c.req].name : null;
    const div = document.createElement('div');
    div.className = `choice-card ${c.cat} rarity-${c.rarity}`;
    div.innerHTML = `
      <div class="choice-top">
        <span>${c.name}<span class="rarity-pill ${c.rarity}">${RARITY_LABEL[c.rarity]}</span></span>
        <span class="choice-tag ${owned > 0 ? 'codex-owned' : ''}">
          ${owned > 0 ? `Đang có Lv.${owned}/${c.maxStack || 1}` : `${c.tag} • Max ${c.maxStack || 1}`}
        </span>
      </div>
      <div class="choice-desc">${c.desc}</div>
      ${reqName ? `<div class="codex-meta-line">🔗 Yêu cầu có trước: <b>${reqName}</b></div>` : ''}
    `;
    list.appendChild(div);
  });
}

function renderRelicsTab(game, body) {
  body.innerHTML = `
    <div class="choice-desc" style="margin-bottom:8px;">
      Nhận cổ vật sau khi hạ Boss, vượt Wave Tinh Anh hoặc mua tại Cửa hàng.
    </div>
    <div class="choice-list" id="codex-relic-list"></div>
  `;

  const list = document.getElementById('codex-relic-list');
  const earned=game.meta.imperialHonors||[];
  list.innerHTML='<div class="codex-sec">Di Sản Hoàng Đế · '+earned.length+'/4 thành tựu</div>'+
    honors.map(([id,name,goal])=>'<div class="choice-desc">'+(earned.includes(id)?'🏆':'◇')+' <b>'+name+'</b> · '+goal+'</div>').join('')+
    '<div class="choice-desc">Chỉ hạ MK-IV mới được chọn Di Sản. Ván bật cheat không ghi thành tựu.</div>';
  [...legacies,...RELICS].forEach((rl) => {
    const owned = game.hasRelic(rl.id);
    const div = document.createElement('div');
    div.className = `choice-card relic ${owned ? 'codex-equipped' : ''}`;
    div.innerHTML = `
      <div class="choice-top">
        <span>${rl.icon} ${rl.name}</span>
        <span class="choice-tag ${owned ? 'codex-owned' : ''}">${owned ? 'Đang giữ ✓' : rl.color?'MK-IV':'Cổ vật'}</span>
      </div>
      <div class="choice-desc">${rl.desc}</div>
    `;
    list.appendChild(div);
  });
}

function renderEnemiesTab(game, body) {
  body.innerHTML = `
    <div class="codex-sec">Bài Trừ Dị Giáo · MK-II</div>
    <article class="choice-card" style="border-color:#ce86ff">
      <div style="display:flex;align-items:center;gap:8px">
        <canvas id="verdict-portrait" width="132" height="108" aria-label="Xạ Thủ Phán Quyết"></canvas>
        <div class="codex-spell-info"><div class="choice-top">Xạ Thủ Phán Quyết</div>
        <div class="choice-desc">Wave 7, 12, 17… Đi cùng MK-I ở wave 17, 27, 37… nếu kỵ sĩ còn sống.</div>
        <small>+150 điểm · +35 vàng</small></div>
      </div>
      <div style="font-size:13px;line-height:1.5">
        V phá drone xuyên khiên, ∧ xóa ảnh ảo. Phá cả hai rồi vẽ O → Z → O. Giao Kèo Bóng Tối đổi thành | → V → |.
        Vẽ &gt; khi có laser. Thả trong 0,25 giây cuối để phản đạn.
      </div>
      <details><summary>Đội hình đôi · Wave 17, 27, 37…</summary>
        Khi liên kết chuyển xanh, MK-I chắn phép cho MK-II. Vẽ &lt; để hạ khiên, hoặc đánh trực tiếp bằng nét vẽ và Nộ.
        Khi MK-I lao tới, MK-II có thể bắn yểm trợ. Hạ một thành viên khiến người còn lại cuồng nộ.
        Hạ cả hai sau khi liên kết để nhận thêm 200 điểm và 40 vàng cơ bản.
      </details>
      <details><summary>Nhận biết đạn</summary>
        Đỏ xuyên Barrier. Xanh khóa phép 3 giây nếu trúng thành. Tím tách ba, vẽ ngang để chặn. Vàng gây 2 sát thương.
        Phép công kích phá drone. Nét vẽ và tuyệt kỹ Nộ xuyên giáp ngực.
      </details>
    </article>
    <div class="codex-sec">Bài Trừ Dị Giáo · MK-I</div>
    <article class="choice-card" style="border-color:#a4d85a;background:#131e28">
      <div class="codex-spell-row" style="display:flex">
        <canvas id="purifier-portrait" width="88" height="104" aria-label="Kỵ Sĩ Thanh Trừng"></canvas>
        <div class="codex-spell-info">
          <div class="choice-top">Kỵ Sĩ Thanh Trừng</div>
          <div class="choice-desc">Wave 4, 9, 14… và wave Tinh Anh từ 4. Không đi cùng boss.</div>
          <div style="color:#ffda87;font-size:12px">+150 điểm · +35 vàng</div>
        </div>
      </div>
      <div style="line-height:1.55;font-size:13px;color:#e4edf7">
        <b style="color:#c4ff79">Vai súng V → —</b> · Mất súng, kỵ sĩ húc khiên. Vẽ <b>&lt;</b> để chặn.<br>
        <b style="color:#c4ff79">Vai khiên ∧ → |</b> · Mất khiên, súng bắn nhanh hơn. Vẽ <b>&gt;</b> khi thấy laser.<br>
        <b style="color:#ffcf83">Ngực O → Z</b> · Phá cả hai vai rồi đánh động cơ trước khi kỵ sĩ lao vào thành. Giao Kèo Bóng Tối đổi hai nét thành V → —.
      </div>
      <details style="font-size:13px;line-height:1.5;margin-top:6px">
        <summary style="color:#90edff;cursor:pointer">Phản đạn và kháng phép</summary>
        Bắt đầu vẽ &gt; sau khi laser xuất hiện. Thả trong 0,25 giây cuối để phá một lớp súng và nhận 25 Nộ.
        Vẽ &lt; để hạ trường khiên. Khi mất vai khiên, kỵ sĩ có thể bị Blizzard và Tornado khống chế.
        Chỉ nét vẽ và tuyệt kỹ Nộ xuyên được lõi ngực.
      </details>
    </article>
    <div class="codex-sec">🎈 Các loại Bóng & Vật phẩm</div>
    <div class="choice-list" id="codex-balloons"></div>

    <div class="codex-sec">⚔️ 6 Kỹ năng Lính Tinh Anh (Mỗi con 1 skill)</div>
    <div class="choice-list" id="codex-elites"></div>

    <div class="codex-sec">👑 7 Kỹ năng Boss (Mỗi Boss sở hữu 3 skill)</div>
    <div class="choice-desc" style="margin-bottom:6px;">
      Boss xuất hiện mỗi 5 Wave. Vẽ đúng chuỗi ký hiệu dưới chân Boss để gây sát thương và đẩy lùi nó lên cao. Icon skill trên đầu Boss sẽ chớp sáng trước khi ra chiêu 1 giây.
    </div>
    <div class="choice-list" id="codex-bosses"></div>
  `;

  const portrait = body.querySelector('#purifier-portrait');
  const sniper=body.querySelector('#verdict-portrait');
  loadVerdict().then(rig=>{
    if(sniper.isConnected)drawVerdict(sniper.getContext('2d'),rig,new Verdict(),66,54,false,0,.072);
  }).catch(()=>{sniper.hidden=true;});
  loadPurifier().then(rig => {
    if (portrait.isConnected) drawPurifier(portrait.getContext('2d'), rig, 'idle', .5, 44, 52, 98);
  }).catch(() => { portrait.hidden = true; });
  const bList = document.getElementById('codex-balloons');
  BALLOON_INFO.forEach((it) => {
    const card = document.createElement('div');
    card.className = 'choice-card codex-spell-row';
    card.style.borderColor = it.color;
    if (it.symId) {
      const cv = document.createElement('canvas');
      cv.width = 40;
      cv.height = 40;
      cv.className = 'codex-rune';
      drawGesturePreview(cv, game.recognizer, it.symId, it.color);
      card.appendChild(cv);
    }
    const info = document.createElement('div');
    info.className = 'codex-spell-info';
    info.innerHTML = `
      <div class="choice-top"><span>${it.icon} ${it.name}</span></div>
      <div class="choice-desc">${it.desc}</div>
    `;
    card.appendChild(info);
    bList.appendChild(card);
  });

  const eList = document.getElementById('codex-elites');
  ELITE_SKILLS.forEach((sk) => {
    const card = document.createElement('div');
    card.className = 'choice-card';
    card.style.borderColor = sk.color;
    card.innerHTML = `
      <div class="choice-top">
        <span>${sk.icon} ${sk.name}</span>
        <span class="choice-tag" style="color:${sk.color}">Elite</span>
      </div>
      <div class="choice-desc">${sk.desc}</div>
    `;
    eList.appendChild(card);
  });

  const boList = document.getElementById('codex-bosses');
  BOSS_SKILLS.forEach((sk) => {
    const card = document.createElement('div');
    card.className = 'choice-card';
    card.style.borderColor = sk.color;
    card.innerHTML = `
      <div class="choice-top">
        <span>${sk.icon} ${sk.name}</span>
        <span class="choice-tag" style="color:${sk.color}">Boss</span>
      </div>
      <div class="choice-desc">${BOSS_SKILL_DESC[sk.id] || ''}</div>
    `;
    boList.appendChild(card);
  });
}
