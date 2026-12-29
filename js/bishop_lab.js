import {drawSeals,satellite,drawProtocol} from './bishop_fx.js';
import {loadTeam,drawTeam} from './trinity_rig.js';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let team;
import {loadBishop,drawBishop} from './bishop_rig.js';
let rig,preview=null,tail=0,seen=null,burstPlayed=false;
function soundCue(event,t){
 if(event.type==='will'&&!f.strength){
   if(seen!==event)audio.purifier('break');
   seen=event;return;
 }
 if(seen!==event){
   seen=event;burstPlayed=false;
   if(event.type==='will')audio.tone(130,.6,'triangle',.14,990);
   else if(event.type==='interrupt')audio.purifier('break');
   else if(event.type!=='bless')audio.purifier('shield');
 }
 if(event.type==='will' && t>=.55 && !burstPlayed){
   burstPlayed=true;audio.explode();audio.purifier('collapse');
   for(const hz of [392,494,587])audio.tone(hz,1.2,'sine',.045,hz*2);
 }
}
import { BishopTrial } from './bishop.js';
import { GestureRecognizer } from './gestures.js';
import { readCoreStroke } from './purifier_cores.js';
import { SoundEngine } from './audio.js';
const $=s=>document.querySelector(s),cv=$('canvas'),c=cv.getContext('2d');
const pen=new GestureRecognizer(),allowed=new Set(['V','caret','O','Z','gt','lt','h','v']),audio=new SoundEngine();
const labels={V:'V',caret:'∧',h:'—',v:'|',O:'O',Z:'Z'};
const rites={seal:'Phong ấn',distort:'Nhiễu ký hiệu',sanctuary:'Thánh vực',repair:'Sửa giáp'};
let f=new BishopTrial(true),playing=false,last=0,pointer=null,stroke=[],cue=null;
function formation(p,t){
 if(cue!==p){
   cue=p;
   if(p.broken)audio.purifier('break');
   else if(t<3)for(const hz of [110,165,220])audio.tone(hz,2.8,'sine',.036,hz*3);
   else {audio.explode();audio.tone(330,.95,'triangle',.16,46);}
 }
 drawProtocol(c,p,t);
}
function text(s,x,y,col='#fff',size=14){
 c.font='bold '+size+'px system-ui';c.textAlign='center';c.fillStyle=col;c.fillText(s,x,y);
}
function ring(x,y,r,col,width=2){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function actor(a,i){
 if(!a.hp)return;
 const bishop=i===2,x=[86,274,180][i],y=(bishop?125:277)+4*Math.sin(f.age*2+i);
 if(!bishop){
   if(f.ward||f.lastWill){
     const col=f.ward?'#73ffda':'#ff795f';
     ring(x,y,67,col);c.fillStyle=col+'20';c.fill();
   }
 }
 const bx=x+(bishop?72:0),by=y-(bishop?12:59);
 const key=labels[f.key(a)];
 if(f.noise){
   text(key,bx+12*Math.sin(f.age*15),by+3,'#d269ff',25);
   text(key,bx-12*Math.sin(f.age*15),by+3,'#6deaff',25);
 }
 ring(bx,by,17,f.ward&&!bishop?'#73ffda':'#ffd67d');
 c.fillStyle='#111426';c.fill();text(key,bx,by+7,'white',21);
 const row=bishop?y+69:y+65;
 for(let j=0;j<a.keys.length;j++){
   c.fillStyle=j<a.hp?'#b5fa67':'#454056';
   c.fillRect(x+(j-a.keys.length/2)*12,row,10,4);
 }
 if(f.link&&bishop)return;
 if(bishop&&f.solo)text('MK-III · Cô độc',x,row+20,'#ff956e',12);
 else text(a.name+' · '+(a.next/(f.lastWill?1.5:1)).toFixed(1)+'s',x,row+20,a.next<2?'#ff8072':'#dce7ff',12);
}
function draw(){
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,420);c.imageSmoothingEnabled=false;
 for(let i=0;i<70;i++){c.fillStyle='#c7c6ff55';c.fillRect(i*57%359,i*i*23%408,2,2);}
 const time=f.age-f.effect.at+tail;
 soundCue(f.effect,time);
 const p=f.link||f.flash;
 const elapsed=p?f.age-p.at+tail:Infinity;
 const visible=!!f.link||elapsed<1.35;
 const phaseTime=visible?elapsed+(f.link?0:3):0;
 if(visible)formation(p,phaseTime);
 if(f.guard)ring(180,123,68,'#85ffae',4);
 drawSeals(c,f);
 drawTeam(c,team,rig,f,visible?p:null,phaseTime,time,$('#joints').checked,motion.matches);
 if(f.bishop.hp){
   const full=f.charge>=1-1e-9;
   c.fillStyle='#423c57';c.fillRect(118,30,124,4);
   c.fillStyle=full?'#fffab2':'#ecb750';c.fillRect(118,30,124*f.charge,4);
   text('Ấn '+f.strength+'/3 · '+(f.solo?'':'Di ngôn '+2*f.strength+'s · ')+(full?'Sẵn sàng cường hóa':f.effect.boosted&&time<1.4?'Cường hóa!':'Năng lượng '+Math.floor(f.charge*100)+'%'),180,382,'#ffdc95',12);
 }
 const warn=f.rite&&f.ritual<=1.5;
 const title=f.rite==='seal'?'Khóa '+(f.sealTarget==='bolt'?'Sét':'Khiên'):f.rite==='strike'?'Phán quyết':rites[f.rite];
 if(f.link)text(p.name+' · '+(3-elapsed).toFixed(1)+'s',180,21,'#ffdc78',17);
 else if(f.rite)text(title+' · '+f.ritual.toFixed(1)+'s'+(warn?' · Vẽ >':''),180,21,warn?'#ff9875':'#ffdc95',16);
 else text(f.lastWill&&!f.over?'Di ngôn · '+f.lastWill.toFixed(1)+'s':'Đã hạ Giám Mục',180,22,'#ff967d');
 f.party.forEach(actor);
 text('Thành '+ '♥'.repeat(f.hp)+'♡'.repeat(5-f.hp)+(f.shield?'  ◆ Khiên':''),180,403,f.shield?'#82ebff':'#ff9594',17);
 if(stroke.length){
   c.beginPath();for(const p of stroke)c.lineTo(p.x,p.y);
   c.strokeStyle='#8feaff';c.lineWidth=4;c.lineJoin='round';c.stroke();
 }
 $('#status').textContent=f.over?(f.hp?'Chiến thắng':'Thành thất thủ'):!playing?(f.age?'Tạm dừng':'Phá giáp bằng nét vẽ'):f.age<f.until?f.message:f.ward?'Vẽ < phá Thánh vực':f.noise?'Nhiễu · Đọc nét trắng':f.solo?'Cô độc · Dùng Khiên hoặc vẽ >':f.desperate?'Tuyệt vọng · Niệm nhanh hơn':f.rite==='repair'?'Cứu viện · Ưu tiên giáp yếu':f.rite==='sanctuary'?'Hộ vệ đồng đội':'Số giây dưới giáp là thời gian tới đòn đánh';
 if(f.link&&playing){
   const keys=p.keys.slice(p.step).map(k=>({gt:'>',lt:'<',h:'—',V:'V'})[k]);
   $('#status').textContent=(p.ammo?f.gunner.ammo.name+' · ':'')+'Phá liên kết · Vẽ '+keys.join(' rồi ');
 }else if(f.guard&&playing)$('#status').textContent='Vẽ < để phá Pháo Đài';
 for(const id of ['bolt','shield']){
   const b=$('#'+id),lock=f.emp||(f.lock&&f.sealed===id?f.lock:0);
   b.disabled=!playing||!f.available(id);
   b.textContent=(id==='bolt'?'⚡ Sét':'🛡 Khiên')+(lock?' · Khóa '+Math.ceil(lock)+'s':f.cool[id]?' · '+Math.ceil(f.cool[id])+'s':'');
 }
 $('#play').disabled=f.over;
 $('#play').textContent=playing?'Tạm dừng':f.age?'Tiếp tục':'Bắt đầu';
}
let tapped=-1;
function cancel(){pointer=null;stroke=[];tapped=-1;}
function tick(){
 const now=performance.now();
 if(playing){
   const hp=f.hp;
   f.update((now-last)/1000);
   if(f.hp<hp)audio.hurt();
   if(f.over){playing=false;cancel();}
 }
 last=now;
}
function point(e){
 const b=cv.getBoundingClientRect();
 return {x:(e.clientX-b.left)*360/b.width,y:(e.clientY-b.top)*420/b.height};
}
cv.onpointerdown=e=>{
 if(!playing||pointer!==null)return;
 pointer=e.pointerId;cv.setPointerCapture(pointer);stroke=[point(e)];
 tapped=team.targets.find(p=>Math.hypot(p.x-stroke[0].x,p.y-stroke[0].y)<=19)?.key??f.seals.findIndex((at,i)=>{
   const p=satellite(i,f.age,f.seals);
   return at===null&&Math.hypot(p.x-stroke[0].x,p.y-stroke[0].y)<=24;
 });
};
cv.onpointermove=e=>{if(pointer===e.pointerId)stroke.push(point(e));};
cv.onpointercancel=cv.onlostpointercapture=e=>{if(pointer===e.pointerId)cancel();};
cv.onpointerup=e=>{
 tick();if(pointer!==e.pointerId)return;
 stroke.push(point(e));
 if(tapped!==-1&&stroke.every(p=>Math.hypot(p.x-stroke[0].x,p.y-stroke[0].y)<12)&&
   (typeof tapped==='string'?f.destroyDrone(tapped):f.breakSeal(tapped)))audio.purifier('break');
 else if(f.hit(readCoreStroke(pen,stroke,allowed)))audio.pop(3);
 cancel();draw();
};
for(const id of ['bolt','shield'])$('#'+id).onclick=()=>{
 tick();if(playing&&f.spell(id))audio.spell();draw();
};
$('#play').onclick=()=>{cancel();audio.unlock();last=performance.now();playing=!playing;draw();};
$('#again').onclick=()=>{tail=0;f=new BishopTrial(true);playing=false;$('#play').disabled=false;$('#play').click();};
document.onvisibilitychange=()=>{if(document.hidden&&playing){playing=false;cancel();draw();}};
Promise.all([loadBishop(),loadTeam()]).then(([model,actors])=>{
 team=actors;
 rig=model;
 const zoom=$('#zoom'),joints=$('#joints');
 const replay=$('#replay');
 const purge=$('#purge');
 purge.disabled=replay.disabled=zoom.disabled=joints.disabled=false;
 purge.onclick=replay.onclick=e=>{
   playing=false;cancel();audio.unlock();
   preview={at:performance.now(),type:e.currentTarget===purge?'purge':'will',id:'purge',members:[0,1,2],trial:new BishopTrial()};
   zoom.checked=false;zoom.disabled=true;draw();
   $('#again').disabled=$('#play').disabled=true;
   $('#status').textContent='Xem trước · Trận đang tạm dừng';
 };
 zoom.onchange=()=>{
   if(zoom.checked){playing=false;cancel();}
   $('#again').disabled=zoom.checked;
   draw();
   $('#play').disabled=zoom.checked||f.over;
   if(zoom.checked)$('#status').textContent='Xem khớp · Bỏ phóng to để trở lại trận';
 };
 joints.onchange=()=>{if(!zoom.checked&&!preview)draw();};
 $('#again').disabled=false;draw();
  function loop(){
   if(preview){
     const t=(performance.now()-preview.at)/1000;
     c.clearRect(0,0,360,420);
     const isPurge=preview.type==='purge';
     if(isPurge){
       if(t>=3&&!preview.impact)preview.impact={...preview};
       formation(preview.impact||preview,t);
     }else{
       soundCue(preview,t);
     }
     const trial=preview.trial;
     trial.age=t;trial.effect=preview;
     if(!isPurge)trial.seals=f.seals;
     drawTeam(c,team,rig,trial,isPurge?preview:null,t,t,joints.checked,motion.matches);
     text(isPurge?'ĐẠI THANH TRỪNG':f.strength?'DI NGÔN · '+2*f.strength+'s':'DI NGÔN BỊ VÔ HIỆU',180,26,'#ffe098',18);
     if(t>=(isPurge?4.35:2.55)){
       preview=null;seen=f.effect;burstPlayed=true;
       zoom.disabled=false;$('#again').disabled=false;draw();
     }
     requestAnimationFrame(loop);return;
   }
   if(zoom.checked){
     const t=performance.now()/1000;
     c.clearRect(0,0,360,420);
     drawBishop(c,rig,180,224,293,t,(1-Math.cos(t*2))/2,joints.checked);
      }else if(playing){tick();draw();}
   else if(f.over && ((f.effect.type==='will' && f.age-f.effect.at+tail<2.5)||(f.flash&&f.age-f.flash.at+tail<1.35))){
     const now=performance.now();tail+=(now-last)/1000;last=now;draw();
   }
   requestAnimationFrame(loop);
 }
 loop();
}).catch(()=>{$('#status').textContent='Không tải được ảnh đội hình';});




