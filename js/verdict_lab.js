import { Verdict } from './verdict.js';
import { loadVerdict, drawVerdict, drawShot } from './verdict_rig.js';
import { GestureRecognizer } from './gestures.js';
import { readCoreStroke } from './purifier_cores.js';
import { SoundEngine } from './audio.js';

const $ = s => document.querySelector(s);
const cv = $('canvas'), c = cv.getContext('2d'), start = $('#start');
const sound = new SoundEngine(), pen = new GestureRecognizer();
const allowed = new Set(['V','caret','O','Z','gt','lt','h','v']);
let fall=0; let f = new Verdict($('#ammo').value), rig, paused = false, last = 0, pointer, round, points = [], note = '', until = 0;
const labels = {caret:'∧',V:'V',Z:'Z',O:'O'};
function rect(x,y,w,h,color) {
  c.fillStyle=color;
  c.fillRect(Math.round(x),Math.round(y),w,h);
}
function text(value,x,y,color='#fff',size=16) {
  c.textAlign='center';
  c.font='bold '+size+'px system-ui';
  c.fillStyle=color;
  c.fillText(value,x,y);
}
function badge(id,x,y) {
  c.fillStyle='#101426';
  c.strokeStyle=id==='V'?'#ff677e':id==='caret'?'#d486ff':'#76f6ff';
  c.lineWidth=2;
  c.beginPath(); c.arc(x,y,15,0,Math.PI*2); c.fill(); c.stroke();
  text(labels[id],x,y+6);
}
const blasts=new Map();
function drawDrone(key,node){
  const color=key==='V'?'#ff5267':'#cd7cff';
  if(!node.visible){
    const burst=blasts.get(key);
    if(!burst)return;
    const t=(f.age-burst.at)/.55;
    if(t>=1)return;
    c.save();c.globalAlpha=1-t;c.strokeStyle=color;c.lineWidth=3;
    c.beginPath();c.arc(burst.x,burst.y,8+32*t,0,Math.PI*2);c.stroke();
    for(let i=0;i<14;i++){
      const d=t*(32+i*2);
      rect(burst.x+d*Math.cos(i*2.4),burst.y+d*Math.sin(i*2.4)+24*t*t,4,3,i%2?color:'#fffacd');
    }
    c.restore();return;
  }
  const x=node.worldX,y=node.worldY,gun=rig.get('rifle');
  const endX=gun.worldX-22*Math.cos(gun.angle-.52),endY=gun.worldY-22*Math.sin(gun.angle-.52);
  c.save();
  if(f.phase==='aim'){
    c.strokeStyle=color;c.lineWidth=1;c.setLineDash([4,4]);c.lineDashOffset=-f.age*34;
    c.beginPath();c.moveTo(x,y);c.lineTo(endX,endY);c.stroke();
    for(let i=0;i<3;i++){
      const t=(f.age*1.6+i/3)%1;
      rect(x+(endX-x)*t-2,y+(endY-y)*t-2,4,4,color);
    }
  }
  c.shadowColor=color;c.shadowBlur=9;
  rect(x-4,y-4,8,8,color);rect(x-1,y-1,3,3,'white');
  c.restore();
  if(f.interference){
    c.save();c.globalAlpha=.45;
    text(key==='V'?'∧':'V',x+20*Math.sin(19*f.age),y-29,'#e7aaff');
    c.restore();
  }
  badge(key,x,y-34);
  text(key==='V'?'Truy Sát':'Ngụy Trang',x,y+35,color,12);
}
function draw() {
  c.setTransform(cv.width/cv.clientWidth,0,0,cv.height/cv.clientHeight,0,0);
  const w=cv.clientWidth,h=cv.clientHeight;
  c.clearRect(0,0,w,h);
  c.translate(w/2,h/2);c.scale(Math.min(w/360,h/400),Math.min(w/360,h/400));c.translate(-180,-200);
  for(let i=0;i<60;i++)rect(i*83%360,i*i*7%370,2,2,'#adc9ff60');
  for(let i=0;i<18;i++) {
    const dy=i*39%52;
    rect(i*21,340+dy,19,65,'#111427');rect(i*21+4,347+dy,4,6,'#eaa874');
  }
  rect(35,368,74,32,'#655c78');
  for(let i=0;i<5;i++)rect(35+16*i,359,10,10,'#b6accb');
  if(f.barrier) {
    c.strokeStyle='#68dbff';c.lineWidth=3;c.beginPath();c.arc(72,372,52,Math.PI,2*Math.PI);c.stroke();
  }
  const x=f.tactical?180+f.side*46+13*Math.sin(f.age*1.5):192+32*Math.sin(f.age*1.5);
  const y=145+6*Math.sin(f.age*3);
  if(fall<1.1)drawVerdict(c,rig,f,x,y,$('#joints').checked,fall);
  if(f.phase!=='won') {
    for(const [key,id] of [['V','droneLeft'],['caret','droneRight']]){
      const node=rig.get(id);
      drawDrone(key,node);
    }
    if(f.phase==='aim'||f.phase==='fire'){
      drawShot(c,f,rig.get('muzzle'));
    }
    if(f.target)badge(f.target,rig.get('core').worldX,rig.get('core').worldY);
    if(f.desperate)text(f.followUp?'TUYỆT VỌNG · PHÁT 2':'TUYỆT VỌNG · BẮN ĐÔI',180,33,'#ffac70',14);
  }
  if(f.age<until)text(note,180,278,'#ffdf85');
  if(points.length){
    c.beginPath(); for(const pt of points)c.lineTo(pt.x,pt.y);
    c.strokeStyle='#b5ffff';c.lineWidth=4;c.stroke();
  }
  const aim=f.phase==='aim';
  $('#plan').hidden=!f.tactical;
  $('#plan').textContent=aim?f.reason:f.over?'Kết thúc trận':f.phase==='jam'?'Mất khóa mục tiêu':f.destroyed.size?'Đổi vị trí · Theo dõi thành':'Theo dõi khiên, máu và Mana';
  $('#signal').textContent=paused?'Đổi chế độ sẽ đặt lại trận':aim?
    (f.left<=.25?'Thả > ngay!':f.ammo.name+' · '+f.ammo.hint)+' · '+f.left.toFixed(2)+' s':
    {ready:'Chọn drone để phá trước',reload:f.followUp?'Chuẩn bị phát thứ hai':'Đang nạp đạn',fire:'Khai hỏa',jam:'Choáng · '+f.left.toFixed(2)+' s',won:'Chiến thắng',lost:'Thành đã thất thủ'}[f.phase];
  $('#stats').textContent='Thành '+ '♥'.repeat(f.hp)+'  ·  Khiên '+f.barrier+'  ·  Drone '+f.drones.size+'  ·  Giáp '+f.layers.length;
  start.disabled=f.over;
  $('#signal').style.color=aim?f.ammo.color:'#ffdfa4';
  $('#shield').disabled=paused||!f.canShield;
  $('#shield').textContent=f.lock?'EMP '+f.lock.toFixed(1)+' s':f.cooldown?'Hồi '+f.cooldown.toFixed(1)+' s':f.barrier?'Khiên đang bật':'Dựng khiên';
  if(f.tactical){
    $('#stats').textContent+=' · MP '+Math.floor(f.mana);
    if(!f.lock&&!f.cooldown&&!f.barrier)$('#shield').textContent='Dựng khiên · 40 MP';
  }
  $('#ammo').disabled=!!f.left&&!paused;
  start.textContent=paused?'Tiếp tục':f.phase==='ready'?'Bắt đầu':'Tạm dừng';
}
function step(){
  const now=performance.now(),prev=f.phase;
  if(f.phase==="won")fall+=(now-last)/1000;
  if(!paused)f.update((now-last)/1000);
  last=now;
  if(prev!==f.phase){
    const hz=f.ammo.hz;
    if(f.phase==='aim')sound.tone(hz/3,.48,'triangle',.08,hz);
    if(f.phase==='fire'){
      sound.tone(hz,.3,f.type==='emp'?'sine':'sawtooth',.075,55);
      if(f.type==='execute')sound.explode();
      if(f.type==='split')for(const ratio of [.8,1.2])sound.tone(hz*ratio,.21,'triangle',.05,140);
    }
  }
  if(f.over)cancel();
}
function cancel(){pointer=null;points=[];}
function point(e){
  const b=cv.getBoundingClientRect(),s=Math.min(b.width/360,b.height/400);
  return {x:180+(e.clientX-b.left-b.width/2)/s,y:200+(e.clientY-b.top-b.height/2)/s};
}
cv.onpointerdown=e=>{
  step();
  if(paused||!f.left||pointer!=null)return;
  pointer=e.pointerId;cv.setPointerCapture(pointer);
  round=f.phase==='aim'?f.round:0;points=[point(e)];
};
cv.onpointermove=e=>{if(pointer===e.pointerId)points.push(point(e));};
cv.onpointercancel=cv.onlostpointercapture=e=>{if(pointer===e.pointerId)cancel();};
cv.onpointerup=e=>{
  step();
  if(pointer!==e.pointerId)return;
  points.push(point(e));
  note=f.hit(readCoreStroke(pen,points,allowed),round)||'Vẽ lại nét';
  for(const [key,at] of f.destroyed){
    if(blasts.has(key))continue;
    const node=rig.get(key==='V'?'droneLeft':'droneRight');
    blasts.set(key,{at,x:node.worldX,y:node.worldY});
    sound.explode();
  }
  until=f.age+.75;
  sound.purifier(f.over?'collapse':note.startsWith('PERFECT')?'reflect':'break');
  cancel();
};
start.onclick=()=>{
  sound.unlock();cancel();
  if(f.phase==='ready')f.start();else paused=!paused;
  last=performance.now();draw();
};
$('#shield').onclick=()=>{step();if(!paused&&f.shield())sound.purifier('shield');draw();};
function resetFight(){
  cancel();blasts.clear();fall=0;f=new Verdict($('#ammo').value);paused=false;until=0;start.disabled=false;draw();
}
$('#ammo').onchange=resetFight;
$('#reset').onclick=()=>{resetFight();start.click();};
document.onvisibilitychange=()=>{if(document.hidden&&f.left&&!paused){paused=true;cancel();draw();}};
loadVerdict().then(model=>{
  rig=model;

  $('#reset').disabled=false;
  function loop(){step();draw();requestAnimationFrame(loop);}
  loop();
}).catch(()=>{$('#signal').textContent='Không tải được bộ giáp. Hãy tải lại trang.';});






