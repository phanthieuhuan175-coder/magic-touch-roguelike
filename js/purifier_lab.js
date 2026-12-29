import { actions, loadPurifier, drawPurifier } from './purifier.js';
import { PurifierCores, coreSpecs, readCoreStroke } from './purifier_cores.js';
import { GestureRecognizer } from './gestures.js';
import { REGULAR_SYMBOLS } from './config.js';
import { drawBalloonSymbol } from './sprites.js';
import { PurifierFight } from './purifier_combat.js';

const $ = selector => document.querySelector(selector);
const canvas = $('canvas'), ctx = canvas.getContext('2d');
const slider = $('input'), pause = $('#pause'), speed = $('#animation select');
const difficulty = $('#difficulty');
let clip = 'idle', time = 0, playing = true, last = 0, puppet;
let w, h;
const recognizer = new GestureRecognizer();
const allowed = new Set(REGULAR_SYMBOLS.map(s => s.id));
const labels = new Map(REGULAR_SYMBOLS.map(s => [s.id, s.label]));
let cores = new PurifierCores(), training = true, pointer = null, stroke = [];
let impact = null;
let practice = cores, fight = new PurifierFight(), duel = false, paused = false, startedIn;
let stamp = 0, fallTime = 0;

function refreshCores(message) {
  $('#feedback').textContent = message;
  $('#shoot').disabled = !cores.canUse('fire');
  $('#shield').disabled = !cores.canUse('guard');
  $('#systems').replaceChildren(...coreSpecs.map(spec => {
    const hp = cores.hp[spec.id], symbol = cores.symbol(spec);
    const item = document.createElement('div'), icon = document.createElement('b'), status = document.createElement('small');
    item.className = hp === 0 ? 'off' : hp === 1 ? 'cracked' : '';
    icon.textContent = symbol ? labels.get(symbol) : hp ? '◇' : '×';
    status.textContent = hp === 0 ? 'Đã tắt' : !symbol ? 'Đang khóa' : hp === 1 ? 'Nứt · 1/2' : 'Đầy · 2/2';
    item.append(spec.label, icon, status);
    return item;
  }));
}

function drawTargets(height) {
  if (!cores.defeated) for (const spec of coreSpecs) {
    const n = puppet.pose.get(spec.id);
    const symbol = duel && fight.phase === 'shield' && spec.id === 'coreLeft' ? null : cores.symbol(spec);
    if (!n.visible) continue;
    const r = Math.max(10, Math.min(17, height * 0.062));
    // Keep the prompts apart even in the 82 px preview.
    const side = spec.id === 'coreLeft' ? -1 : spec.id === 'coreRight' ? 1 : 0;
    const x = n.worldX + side * Math.max(0, 29 - height * 0.205);
    const y = n.worldY + (side ? -1 : 1) * Math.max(0, 10 - height / 18);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = !symbol ? '#ffce73' : cores.hp[spec.id] === 1 ? '#ff8b41' : '#bdff62';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#101526ec';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(r * Math.sin(i * Math.PI / 3), r * Math.cos(i * Math.PI / 3));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (symbol) drawBalloonSymbol(ctx, recognizer, symbol, 0, 0, r * 1.24, '#ffffff', '#08131e');
    else {
      ctx.beginPath(); ctx.arc(0, -2, r * 0.27, Math.PI, 2 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#ffce73'; ctx.fillRect(-r * 0.36, -2, r * 0.72, r * 0.52);
    }
    ctx.restore();
  }
  if (impact && time < 0.42) {
    ctx.save();
    ctx.globalAlpha = 1 - time / 0.42;
    ctx.strokeStyle = '#ffcf77'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(impact.x, impact.y, 13 + time * 90, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (stroke.length > 1) {
    ctx.save();
    ctx.beginPath();
    for (const p of stroke) ctx.lineTo(p.x, p.y);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#197dda'; ctx.lineWidth = 8; ctx.stroke();
    ctx.strokeStyle = '#ecffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
}

function demo(action) {
  clip = action;
  time = 0;
  last = 0;
  playing = true;
  impact = null;
  render();
}

function point(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function cancelStroke() {
  pointer = null;
  stroke = [];
}

function bindTraining() {
  canvas.onpointerdown = e => {
    if (duel) {
      stepFight();
      if (paused || !fight.active) return;
    }
    if (!training || cores.defeated || pointer !== null || e.button !== 0) return;
    startedIn = fight.sequence;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    stroke = [point(e)];
  };
  canvas.onpointermove = e => {
    if (e.pointerId === pointer) stroke.push(point(e));
  };
  canvas.onlostpointercapture = canvas.onpointercancel = e => {
    if (e.pointerId === pointer) cancelStroke();
  };
  canvas.onpointerup = e => {
    if (duel) stepFight();
    if (e.pointerId !== pointer) return;
    stroke.push(point(e));
    const id = readCoreStroke(recognizer, stroke, allowed);
    cancelStroke();
    if (duel) {
      const hit = fight.strike(id, startedIn);
      if (hit) {
        const n = puppet.pose.get(hit.id);
        impact = { x: n.worldX, y: n.worldY };
        time = 0;
        refreshCores('');
      }
      render();
      return;
    }
    const target = cores.strike(id);
    if (!target) {
      refreshCores(id ? 'Nét ' + labels.get(id) + ' không khớp lõi đang mở.' : 'Chưa nhận ra nét. Hãy vẽ lại dài và rõ hơn.');
      return;
    }
    const n = puppet.pose.get(target.id);
    const hit = { x: n.worldX, y: n.worldY };
    const next = cores.symbol(target);
    demo(cores.defeated ? 'fall' : 'hit');
    impact = hit;
    refreshCores(cores.defeated ? 'Đã phá lõi ngực. Kỵ sĩ mất lực đẩy!' :
      next ? 'Lõi ' + target.label.toLowerCase() + ' đã nứt. Vẽ ' + labels.get(next) + ' để phá lớp cuối.' :
      target.label + ' đã tắt.' + (cores.locked ? ' Phá tiếp lõi vai còn lại.' : ' Lõi ngực đã mở!'));
  };
  // Browsers may suppress a synthetic click immediately after a fast swipe.
  for (const [button, action] of [[$('#shoot'), 'fire'], [$('#shield'), 'guard']]) {
    button.onpointerup = e => {
      if (e.pointerType !== 'touch' || !e.isPrimary || button.disabled) return;
      if (document.elementFromPoint(e.clientX, e.clientY) === button) demo(action);
    };
    button.onclick = e => {
      if (e.pointerType !== 'touch' || e.detail === 0) demo(action);
    };
  }
  $('#reset').onclick = () => {
    cancelStroke();
    cores = new PurifierCores();
    demo('idle');
    refreshCores('Chọn vai súng hoặc vai khiên để tấn công trước.');
  };
  function switchMode(active, combat = false) {
    cancelStroke();
    if (!duel) practice = cores;
    if (duel && !combat && fight.active) paused = true;
    duel = combat;
    cores = duel ? fight.cores : practice;
    document.body.classList.toggle('duel', duel);
    $('#combatHud').hidden = $('#fightButtons').hidden = !duel;
    $('#fightMode').ariaPressed = String(duel);
    training = active;
    $('#coreMode').ariaPressed = String(active && !duel);
    $('#animationMode').ariaPressed = String(!active);
    $('#training').hidden = !active;
    $('#animation').hidden = active;
    canvas.classList.toggle('drawing', active);
    refreshCores(cores.defeated ? 'Đã vô hiệu hóa.' : 'Phá hai vai để mở lõi ngực.');
    if (active) demo(cores.defeated ? 'fall' : 'idle');
    else select('idle');
  }
  $('#animationMode').onclick = () => switchMode(false);
  $('#coreMode').onclick = () => switchMode(true);
  $('#fightMode').onclick = () => switchMode(true, true);
  $('#begin').onclick = () => {
    cancelStroke();
    if (fight.active) paused = !paused;
    else fight.start();
    stamp = performance.now();
    render();
  };
  difficulty.onchange = () => {
    fight = new PurifierFight(difficulty.value);
    paused = false;
    fallTime = 0;
    switchMode(true, true);
  };
  $('#restart').onclick = () => {
    difficulty.onchange();
    $('#begin').click();
  };
  $('#rage').onclick = () => {
    stepFight();
    if (!paused) fight.useRage();
    render();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && duel && fight.active && !paused) $('#begin').click();
  });
  switchMode(true, true);
}

function stepFight() {
  const now = performance.now(), dt = (now - stamp) / 1000;
  stamp = now;
  if (paused) return;
  time += dt;
  if (fight.phase === 'won') fallTime = Math.min(2, fallTime + dt);
  fight.update(dt);
  if (fight.ended) cancelStroke();
}

const warnings = {
  ready: 'Phá 3 lõi trong 25 giây', idle: 'Tấn công lõi vai',
  shield: 'Vẽ < hạ khiên hoặc đánh vai phải', aim: 'Vẽ > ngắt bắn',
  shot: 'Pháo kích!', reflect: 'PERFECT · Phản đạn!', stunned: 'Kỵ sĩ bị choáng',
  dash: 'Lao tới! Phá lõi ngực', recover: 'Động cơ hồi lực',
  bash: 'Húc khiên! Vẽ <', combo: 'Khiên → Pháo · Vẽ < ngắt chuỗi',
  won: 'Chiến thắng · Kỵ sĩ đã bị hạ', lost: 'Thất bại'
};

function drawBattle() {
  const { phase, elapsed, remaining, hp, rage, perfect } = fight;
  const put = (selector, value) => {
    const el = $(selector);
    if (el.textContent !== value) el.textContent = value;
  };
  put('#health', 'Thành ' + '♥'.repeat(hp) + '♡'.repeat(3 - hp));
  put('#clock', fight.left.toFixed(1) + ' s');
  put('#energy', 'Nộ ' + rage + '%');
  put('#begin', paused ? 'Tiếp tục' : fight.active ? 'Tạm dừng' : 'Bắt đầu');
  $('#begin').disabled = fight.ended;
  difficulty.disabled = fight.active && !paused;
  $('#rage').disabled = paused || !fight.active || rage < 100;
  const warning = $('#warning'), state = perfect ? 'perfect' : phase;
  if (warning.dataset.phase !== state) warning.dataset.phase = state;
  const countdown = ['aim','dash','bash','stunned'].includes(phase) ? ' · ' + remaining.toFixed(2) + ' s' : '';
  const warningText = perfect ? 'Thả nét > ngay!' : fight.combo ? warnings.combo : warnings[phase];
  put('#warning', paused ? 'Tạm dừng · Đổi độ khó sẽ đặt lại trận' : warningText + countdown);
  put('#feedback', fight.ended ? (cores.defeated ? 'Pháo đài được bảo vệ!' : hp ? 'Hết thời gian.' : 'Pháo đài đã bị phá hủy.') :
    fight.noticeLeft > 0 ? fight.notice : phase === 'aim' ? 'Thả nét trong 0,25 giây cuối để phản đạn.' :
    cores.locked ? 'Vẽ ký hiệu ở bất kỳ đâu trên sân. Phá cả hai vai để mở lõi ngực.' : 'Vẽ ' + labels.get(cores.symbol(coreSpecs[1])) + ' để đánh động cơ.');

  const size = Math.min(w * .48, h * .52), tx = w * .22, ty = h - 32;
  const dive = fight.dive;
  const origin = w * (.56 + fight.side);
  const x = origin + (tx - origin) * dive;
  const y = h * .36 + (ty - size * .32 - h * .36) * dive;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.fillStyle = '#364460';
  ctx.fillRect(-tx, 20, w, 16);
  for (const i of [-1, 0, 1]) {
    const top = i ? 8 : 0;
    ctx.fillStyle = '#647496';
    ctx.fillRect(i * 25 - 11, top, 22, 32);
    ctx.fillStyle = '#acbbcf';
    for (let k = -1; k <= 1; k++) ctx.fillRect(i * 25 + k * 8 - 3, top - 5, 6, 7);
    ctx.fillStyle = i + 1 < hp ? '#ffdb82' : '#202338';
    ctx.fillRect(i * 25 - 2, top + 7, 4, 9);
  }
  ctx.restore();
  if (fight.furious && fight.active) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px system-ui';
    ctx.fillStyle = '#ff945c';
    ctx.fillText(cores.canUse('fire') ? 'CUỒNG NỘ · BẮN NHANH' : 'CUỒNG NỘ · XUNG KÍCH', w / 2, 15);
    ctx.restore();
  }
  if (phase === 'dash' || phase === 'bash') {
    ctx.fillStyle = '#ff973a';
    for (let i = 0; i < 16; i++) {
      const d = (elapsed * 2 + i / 16) % 1;
      ctx.globalAlpha = 1 - d;
      ctx.fillRect(x + size * (d * .55 + .16 * (i % 3 - 1)), y - d * size, 3, 12);
    }
    ctx.globalAlpha = 1;
  }
  let action = 'idle', t = elapsed;
  if (phase === 'shield' || phase === 'bash') { action = 'guard'; t = .4 + 1.9 * elapsed / fight.duration; }
  if (phase === 'aim') { action = 'fire'; t = elapsed / fight.duration * 1.2; }
  if (phase === 'shot') { action = 'fire'; t += 1.2; }
  if (phase === 'dash') action = 'overload';
  if (phase === 'reflect' || phase === 'stunned') action = 'hit';
  if (phase === 'won') { action = 'fall'; t = fallTime; }
  drawPurifier(ctx, puppet, action, t, x, y + fallTime ** 2 * h * .25, size, false, cores, true);
  if (phase === 'won' && fallTime < 1.35) drawExplosion(x, y, size, fallTime);
  if (phase === 'aim' || phase === 'shot' || phase === 'reflect') {
    const reflected = phase === 'reflect', firing = phase !== 'aim';
    const n = puppet.pose.get(reflected ? 'coreLeft' : 'muzzle');
    ctx.save();
    ctx.globalAlpha = firing ? Math.max(0, 1 - elapsed * 2) : 1;
    ctx.strokeStyle = reflected ? '#68edff' : perfect ? '#ffdb55' : '#ff435e';
    ctx.lineWidth = firing ? 10 : perfect ? 4 : 2;
    if (!firing && !perfect) ctx.setLineDash([7, 4]);
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(n.worldX, n.worldY); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx, ty, 10 + remaining * 10, 0, Math.PI * 2); ctx.stroke();
    if (firing) {
      ctx.strokeStyle = 'white'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(n.worldX, n.worldY); ctx.stroke();
    }
    ctx.restore();
  }
  if (!fight.ended) drawTargets(size);
}

function drawExplosion(x, y, size, age) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 180, size / 180);
  if (age < .4) {
    ctx.strokeStyle = '#ffc15a';
    ctx.lineWidth = 10 * (1 - age / .4);
    ctx.beginPath(); ctx.arc(0, 0, age * 260, 0, 2 * Math.PI); ctx.stroke();
  }
  ctx.globalAlpha = Math.min(1, (1.35 - age) * 2);
  for (let i = 0; i < 38; i++) {
    const angle = i * 2.4, distance = (100 + i * 4) * age;
    ctx.save();
    ctx.translate(Math.round(Math.cos(angle) * distance),
      Math.round(Math.sin(angle) * distance + age * (184 * age - 55)));
    ctx.rotate(angle + age * (i % 2 ? 7 : -9));
    if (i % 3 === 0) {
      ctx.fillStyle = '#171425'; ctx.fillRect(-6, -4, 12, 8);
      ctx.fillStyle = '#82718c'; ctx.fillRect(-5, -3, 10, 5);
      ctx.fillStyle = '#ffbd58'; ctx.fillRect(-5, -3, 10, 2);
    } else {
      ctx.fillStyle = i % 2 ? '#ff7636' : '#fff6ab';
      ctx.fillRect(0, 0, 6, 3);
    }
    ctx.restore();
  }
  ctx.restore();
}

function resize() {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  if (puppet) render();
}

function render() {
  ctx.clearRect(0, 0, w, h);
  if (duel) return drawBattle();
  const aiming = clip === 'aim' || clip === 'fire';
  const x = w * (aiming ? 0.58 : 0.5), y = h * 0.49;
  const size = Math.min(w, h) * (aiming ? 0.61 : 0.68);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#a4c2ef26';
  for (const r of [0.55, 0.6]) {
    ctx.beginPath(); ctx.arc(0, 0, size * r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    ctx.rotate(Math.PI / 30);
    ctx.moveTo(0, size * 0.6); ctx.lineTo(0, size * (i % 5 ? 0.59 : 0.56));
  }
  ctx.strokeStyle = '#dbb27777';
  ctx.stroke();
  ctx.restore();
  const height = $('#size').ariaPressed === 'true' ? 82 : size;
  const fallOffset = training && cores.defeated ? h * Math.min(1, Math.max(0, (time - 0.62) / 1.16)) ** 2 : 0;
  drawPurifier(ctx, puppet, clip, time, x, y + fallOffset, height,
    $('#joints').ariaPressed === 'true', training ? cores : null);
  if (training) {
    drawTargets(height);
    if (cores.defeated && time > 1.75) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffda91';
      ctx.font = 'bold 18px system-ui';
      ctx.fillText('Đã vô hiệu hóa', x, y);
      ctx.restore();
    }
    return;
  }
  slider.value = Math.round(time * 1000);
  $('#timer').textContent = time.toFixed(2) + ' / ' + actions[clip][1].toFixed(2) + ' s';
}

function playback(active) {
  playing = active;
  last = 0;
  pause.textContent = active ? 'Dừng' : 'Tiếp tục';
}

function select(key) {
  clip = key;
  time = 0;
  $('#current').textContent = actions[key][0];
  slider.max = Math.round(actions[key][1] * 1000);
  for (const button of $('#clips').children) button.ariaPressed = String(button.dataset.clip === clip);
  playback(true);
  render();
}

function tick(now) {
  if (duel) {
    stepFight();
    render();
  } else if (playing) {
    if (last) time += Math.min(0.1, (now - last) / 1000) * (training ? 1 : Number(speed.value));
    last = now;
    if (time >= actions[clip][1]) {
      if (training && cores.defeated) playing = false;
      else if (training && clip !== 'idle') demo('idle');
      else time %= actions[clip][1];
    }
    render();
  }
  requestAnimationFrame(tick);
}

async function start() {
  puppet = await loadPurifier();
  $('#status').hidden = true;
  for (const [key, [label]] of Object.entries(actions)) {
    const button = document.createElement('button');
    button.dataset.clip = key;
    const index = document.createElement('span');
    index.textContent = String($('#clips').childElementCount + 1).padStart(2, '0');
    button.append(index, label);
    button.onclick = () => select(key);
    $('#clips').append(button);
  }
  for (const btn of [$('#size'), $('#joints')]) btn.onclick = () => {
    btn.ariaPressed = String(btn.ariaPressed !== 'true');
    render();
  };
  slider.oninput = () => { playback(false); time = slider.value / 1000; render(); };
  pause.onclick = () => playback(!playing);
  $('#replay').onclick = () => select(clip);
  new ResizeObserver(resize).observe(canvas);
  resize();
  bindTraining();
  requestAnimationFrame(tick);
}

start().catch(error => {
  console.error(error);
  $('#status').textContent = 'Không tải được nhân vật. Hãy tải lại trang khi có mạng.';
});
