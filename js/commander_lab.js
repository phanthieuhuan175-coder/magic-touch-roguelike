import {drawCourt} from './commander_view.js';
import {Dominion,arsenal,keys} from './commander.js';
import {SoundEngine} from './audio.js';
import {finaleLength} from './reactor.js';
let ending=null,corePoint=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio=new SoundEngine();
let previous=-10,impactAt=-10;
import {loadCommander} from './commander_rig.js';
let rig,clock=0,transition=-10;
import {GestureRecognizer} from './gestures.js';
import {readCoreStroke} from './purifier_cores.js';
const $=s=>document.querySelector(s),cv=$('canvas'),c=cv.getContext('2d'),play=$('#play'),view=$('#view'),reset=$('#reset');
const pen=new GestureRecognizer(),allowed=new Set([...keys,'gt','lt']);
const images=['purifier/reference/purifier_mk1_reference','verdict/reference/verdict_mk2_reference','bishop/bishop_mk3'].map(n=>{
  const img=new Image();img.src='./assets/enemies/inquisitor/'+n+'.png';return img;
});
let f=new Dominion(document.querySelector("#rank").value),running=false,portrait=false,last=0,stroke=[],pointer=null;
function draw(){
  const state={previous,transition,impactAt};
  drawCourt(c,rig,f,state,audio,reduced,(i,x,y)=>c.drawImage(images[i],x-26,y-26,52,52),{
    lab:true,portrait,clock,stroke,ending,rest:$('#rest').checked,phase:Number($('#phase').value),
    action:$('#action').value,name:$('#action').selectedOptions[0].textContent,bones:$('#bones').checked
  });
  previous=state.previous;corePoint=state.corePoint;
}
function sync(){
  play.disabled=portrait||f.over;play.textContent=running?'Tạm dừng':f.age?'Tiếp tục':'Bắt đầu';
  $('#tools').hidden=!portrait;
  view.textContent=portrait?'Trở về':'Hoạt ảnh';
  $('#hint').textContent=ending&&ending.t<finaleLength?'Lõi vỡ lan đến cánh và đại kiếm.':portrait?'Giáp Hắc Kim · Sáu cánh cơ khí · Đại kiếm plasma':f.over?'Chọn Đấu lại để thử chiến thuật khác.':[
    '','Chạm thuộc cấp đang sáng để hủy lệnh. Chạm hai lần vào lõi cánh để phá.',
    'Chạm thuộc cấp để ngắt hỗ trợ. Phá cả hai cánh tím để chặn mưa kiếm.',
    'Vẽ > rồi < rồi > trong 3 giây. Phá cánh để giảm sức mạnh Phán Quyết.','Cuồng nộ · Mỗi nhát chém gây 2 sát thương. Vẽ > trong giây cuối để đỡ đòn.'][f.phase];
  draw();
}
function pause(){running=false;pointer=null;stroke=[];}
function startEnding(preview){
  pause();portrait=false;
  ending={actor:preview?new Dominion(document.querySelector("#rank").value):f,t:0,preview};
  sync();play.disabled=view.disabled=$('#rage').disabled=true;
  $('#death').textContent='Bỏ qua';
  audio.tone(90,2.55,'triangle',.13,870);
}
function stopEnding(){
  const preview=ending.preview;
  if(preview)ending=null;
  else ending.t=finaleLength;
  view.disabled=$('#rage').disabled=false;
  $('#death').textContent='Xem quá tải và tử trận';
  sync();
}
$('#death').onclick=()=>ending&&ending.t<finaleLength?stopEnding():startEnding(!f.over||!!f.hp);
function frame(now){
  if(ending&&ending.t<finaleLength){
    const before=ending.t;
    if(!document.hidden)ending.t+=Math.min(.08,(now-last)/1000);
    for(const [at,hz] of [[.65,330],[1,440],[1.32,550],[1.6,690],[2.6,150]]){
      if(before<at&&ending.t>=at)audio.tone(hz,at===2.6?1.35:.29,'triangle',.13,42);
    }
    if(before<2.6&&ending.t>=2.6)audio.explode();
    if(ending.t>=finaleLength)stopEnding();else draw();
    last=now;requestAnimationFrame(frame);return;
  }
  if(!portrait&&!f.castle&&f.impact&&f.age-f.impact.at<1.12){f.age+=Math.min(.08,(now-last)/1000);draw();}
  if(portrait){clock+=Math.min(.08,(now-last)/1000);draw();}
  if(running){
    const stage=f.phase,left=f.left,age=f.age;
    f.tick(Math.min(.1,(now-last)/1000));
    for(const w of f.wings)if(w.at>age)audio.tone(850,.26,'triangle',.08,105);
    if(f.left>left){impactAt=f.age;if(f.impact?.id==='final'){audio.explode();audio.tone(113,1,'sine',.2,29);}}
    if(f.skill==='final'&&left>3&&f.left<=3)audio.tone(100,2.95,'triangle',.08,880);
    if(f.over){pause();sync();}else if(stage!==f.phase)sync();else draw();
  }
  last=now;requestAnimationFrame(frame);
}
function point(e){const r=cv.getBoundingClientRect();return {x:360*(e.clientX-r.left)/r.width,y:470*(e.clientY-r.top)/r.height};}
let target=-1;
cv.onpointerdown=e=>{
  if(!running||pointer!==null||f.bound&&Math.abs(point(e).x-180)>136)return;
  pointer=e.pointerId;cv.setPointerCapture(pointer);stroke=[point(e)];
  let radius=20;target=-1;
  if(f.exposed&&corePoint&&Math.hypot(stroke[0].x-corePoint.x,stroke[0].y-corePoint.y)<28){target=-2;return;}
  f.wings.forEach((w,i)=>{
    const d=Math.hypot(stroke[0].x-w.x,stroke[0].y-w.y);
    if(w.hp&&d<radius){radius=d;target=i;}
  });
};
cv.onpointermove=e=>{if(pointer===e.pointerId)stroke.push(point(e));};
cv.onpointercancel=cv.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=null;stroke=[];}};
cv.onpointerup=e=>{
  if(e.pointerId!==pointer)return;
  const p=stroke[0];stroke.push(point(e));
  if(stroke.every(q=>Math.hypot(q.x-p.x,q.y-p.y)<12)){
    if(target===-2){
      const old=f.phase;
      if(f.pierce())audio.explode();
      if(old!==f.phase){transition=f.age;impactAt=-10;}
    }else if(target>=0&&f.breakWing(target)){
      f.wings[target].origin=p;
      audio.tone(620,.18,'triangle',.12,73);
      if(f.rage)ignite();
    }else for(let i=0;i<3;i++)if(Math.hypot(p.x-70-i*110,p.y-330)<34)f.dismiss(i);
  }else {const old=f.phase;f.hit(readCoreStroke(pen,stroke,allowed));if(old!==f.phase){transition=f.age;impactAt=-10;}}
  stroke=[];pointer=null;
  if(!f.hp){startEnding(false);return;}
  if(f.over)pause();sync();
};
$('#action').onchange=()=>{clock=0;$('#rest').checked=false;};
function ignite(){
  transition=f.age;impactAt=-10;
  audio.tone(180,.85,'sawtooth',.045,42);
  audio.tone(68,1.2,'sine',.18,31);
}
$('#rage').onclick=()=>{
  ending=null;
  pause();portrait=false;f=new Dominion(document.querySelector("#rank").value);f.age=1.5;
  f.wings.forEach((w,i)=>{f.breakWing(i);f.breakWing(i);});
  ignite();running=true;sync();
};
play.onclick=()=>{if(running)pause();else running=true;sync();};
view.onclick=()=>{pause();ending=null;portrait=!portrait;clock=0;sync();};
reset.onclick=()=>{pause();ending=null;$('#death').textContent='Xem quá tải và tử trận';view.disabled=$('#rage').disabled=false;portrait=false;impactAt=transition=-10;f=new Dominion(document.querySelector("#rank").value);running=true;sync();};
document.addEventListener('pointerdown',()=>audio.unlock(),{once:true});
document.onvisibilitychange=()=>{if(document.hidden&&running){pause();sync();}};
for(const [id,[name]] of Object.entries(arsenal))$('#skill').add(new Option(name,id));
$('#skill').value='final';
$('#rank').onchange=()=>{
  reset.onclick();pause();sync();
};
$('#trial').onclick=()=>{
  reset.onclick();
  f.practice($('#skill').value);
  sync();
};
Promise.all([loadCommander(),...images.map(i=>i.decode())]).then(([model])=>{
  $('#trial').disabled=false;
  rig=model;$('#death').disabled=$('#rage').disabled=false;
  reset.disabled=view.disabled=false;c.scale(2,2);c.imageSmoothingEnabled=false;sync();requestAnimationFrame(frame);
}).catch(()=>$('#hint').textContent='Không tải được hình mẫu.');








