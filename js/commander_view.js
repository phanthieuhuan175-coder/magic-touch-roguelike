import {aura,weapons,wrath} from './seraphim.js';
import {arsenalFX} from './arsenal.js';
import {arsenal} from './commander.js';
import {reactor,finale} from './reactor.js';
import {combatPose,poseCommander,drawCommander} from './commander_rig.js';
const labels={V:'V',caret:'∧',O:'O',Z:'Z',h:'—',v:'|',gt:'>',lt:'<'};
const tau=Math.PI*2;
const orders={cover:'Che chắn',bash:'Tăng sát thương',bind:'Siết xích',aim:'Tăng tốc',repair:'Hồi giáp'};

export function drawCourt(c,rig,f,state,audio,reduced,officer,options={}){
  const {portrait=false,clock=0,stroke=[],ending}=options;
  let {previous,transition,impactAt}=state;
function text(s,x,y,size,color='#ffe5ac'){
  c.textAlign='center';c.font='bold '+size+'px system-ui';c.fillStyle=color;c.fillText(s,x,y,348);
}
function beam(a,b,x,y,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
}
  if(ending){
    finale(c,rig,ending.actor,ending.t,reduced);
    const t=ending.t;
    text(t<1.6?'LÕI QUÁ TẢI':t<2.6?'PHẢN ỨNG DÂY CHUYỀN':t<3.6?'':ending.preview?'TRÁI TIM HOÀNG ĐẾ':'CHIẾN THẮNG',180,t<3.6?441:214,20);
    if(t>3.6)text('◆   MK-IV ĐÃ GỤC NGÃ   ◆',180,250,13);
    return;
  }
  for(const w of f.wings)rig.get(w.id).hidden=!portrait&&!w.hp;
  const rest=portrait&&options.rest;
  const t=portrait?clock:f.age,stage=portrait?options.phase:f.phase,s=portrait?268:[0,230,232,284,285][stage],y=portrait?224:stage<=2?173:201;
  const bg=c.createRadialGradient(180,y,5,180,y,270);
  bg.addColorStop(0,'#9b3724');bg.addColorStop(.62,stage===4?'#851425':stage===3?'#541330':'#281529');bg.addColorStop(1,'#090912');
  c.save();c.globalAlpha=options.lab?1:.79;c.fillStyle=bg;c.fillRect(0,0,360,470);c.restore();
  for(let i=0;i<65;i++){
    c.fillStyle=i%3?'#ffc96877':'#ff513599';c.fillRect(i*97%360,469-(i*73+t*(15+i%23))%470,2,2);
  }
  c.save();c.translate(180,y);c.rotate(.18*t);
  for(let j=0;j<36;j++){
    c.rotate(tau/36);c.beginPath();c.arc(0,0,s*.49,0,.14);c.strokeStyle='#ffc26199';c.lineWidth=1.5;c.stroke();
    c.fillStyle='#ffb44588';c.fillRect(s*.49,-1,j%3?5:14,2);
  }
  c.restore();
  if(stage===4)aura(c,f);
  if(!portrait)arsenalFX(c,f,rig,false,reduced);
  const elapsed=t-transition;
  const action=portrait?options.action:options.lab&&t>0&&t<1.35?'entry':elapsed<.85?'release':({final:'final',cleave:'slash',rain:'split',chains:'guard',fort:'guard',volley:'release'})[t-impactAt<1&&f.impact?f.impact.id:f.skill];
  const beat=portrait?t%3.4-1.8:action==='entry'?t-1:action==='release'&&elapsed<.85?elapsed-.5:
    t-impactAt<1?t-impactAt:-f.seconds;
  const force=action==='final'?Math.max(0,1-Math.abs(beat)/1.8):0;
  const swing=action==='slash'||action==='final';
  if(swing&&!rest){
    if(previous<-.22&&beat>=-.22&&beat<0)audio.tone(450,.22,'triangle',.055,58);
    if(previous<0&&beat>=0&&beat<.12){
      audio.tone(128,.48,'sine',.22,31);
      audio.tone(920,.16,'triangle',.055,260);
    }
  }
  state.previous=beat;
  const pose=b=>combatPose(rig,180,y,s,t,stage,force,action,b);
  if(rest)poseCommander(rig,180,y,s,t,stage,0,true);
  else{
    if(swing&&beat>-.29&&beat<.25){
      let prev;
      for(let j=10;j>=0;j--){
        pose(beat-j*.015);
        const tip=rig.get('tip'),base=rig.get('guard');
        const a=[tip.worldX,tip.worldY,base.worldX,base.worldY];
        if(prev){
          c.fillStyle='rgba(255,77,14,'+(.032*(11-j))+')';c.beginPath();
          c.moveTo(prev[0],prev[1]);c.lineTo(a[0],a[1]);c.lineTo(a[2],a[3]);c.lineTo(prev[2],prev[3]);c.fill();
          beam(prev[0],prev[1],a[0],a[1],'#ffd473',2);
        }
        prev=a;
      }
    }else pose(beat);
  }
  drawCommander(c,rig,stage,portrait&&options.bones,rest);
  if(!portrait){
    const core=rig.get('core');
    state.corePoint={x:core.worldX,y:core.worldY};
    reactor(c,rig,t,f.heat,Math.min(1,f.exposed*4),t-f.pulse);
  }
  if(!rest&&(action==='split'||stage>1&&stage<4&&!portrait||action==='final')){
    const tip=rig.get('tip'),guard=rig.get('guard');
    const split=action==='split'?24+22*Math.sin(t*3):stage===3?45:25;
    for(const sign of [-1,1]){
      const x=tip.worldX+sign*split*tip.a*1254/s,y1=tip.worldY+sign*split*tip.b*1254/s;
      beam(guard.worldX,guard.worldY,x,y1,'#ff322777',9);
      beam(guard.worldX,guard.worldY,x,y1,'#ffdb87',2);
    }
  }
  if(!rest&&action==='final'&&beat<0){
    for(const side of ['L','R'])for(const id of ['upper','middle','lower']){
      const a=rig.get(id+side),g=rig.get('guard');
      if(a.hidden)continue;
      beam(a.worldX,a.worldY,g.worldX,g.worldY,'#ff784faa',1.5);
    }
  }
  if(!rest&&swing&&beat>=0&&beat<.48){
    pose(0);
    const ix=rig.get('tip').worldX,iy=rig.get('tip').worldY;
    pose(beat);
    c.save();c.globalAlpha=1-beat/.48;
    for(let i=0;i<24;i++){
      const x=ix+Math.cos(i*2.4)*beat*390;
      beam(x,iy+beat*(160*beat-100-i*12),x+3,iy+beat*(160*beat-100-i*12)+6,'#ffda69',2);
    }
    c.restore();
  }
  if(portrait){text('◆   MK-IV   ◆',180,36,16);text(rest?'TƯ THẾ NGHỈ':options.name.toUpperCase(),180,433,19);return;}
  weapons(c,f,rig);
  if(f.rage)wrath(c,rig,beat,t-f.parry);
  arsenalFX(c,f,rig,true,reduced);
  if(stage===4){
    const core=rig.get('core');
    c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<3;i++){
      c.strokeStyle=['#ff2828','#ff9327','#ffea81'][i];c.lineWidth=3;
      c.beginPath();c.arc(core.worldX,core.worldY,13+i*4+2*Math.sin(t*9),0,tau);c.stroke();
    }
    c.restore();
  }
  if(stage<=2){
    for(let i=0;i<3;i++){
      const x=70+i*110;
      const cmd=f.orders[i],col=['#aaff67','#ef98ff','#ffe26a'][i];
      if(f.allies[i]){
        if(cmd){
          const k=(t*.95+i/3)%1;
          beam(180,278,x,330,col+'77',2);
          c.fillStyle=col;c.fillRect(x+(180-x)*k-2,328-52*k,4,4);
          c.strokeStyle=col;c.lineWidth=1.5;c.beginPath();c.arc(x,330,28+2*Math.sin(t*6),0,tau);c.stroke();
        }
        c.save();c.globalAlpha=cmd?1:.55;officer(i,x,330,cmd);c.restore();
      }
      text(!f.allies[i]?'Đã ngắt':cmd?orders[cmd]:f.ready[i]>t?'Hồi '+Math.ceil(f.ready[i]-t)+'s':'Chờ lệnh',x,372,11,cmd?col:'#c0a9be');
    }
  }
  text((f.rage?'CUỒNG NỘ · ':'')+arsenal[f.impact&&t-f.impact.at<1?f.impact.id:f.skill][0].toUpperCase(),180,23,15);
  for(let i=0;i<12;i++){c.fillStyle=i<f.hp?'#ff5550':'#4b3343';c.fillRect(26+i*26,34,22,6);}
  c.fillStyle=['#98ff32','#ffbf29','#ff3922','#fffaff'][f.heat];
  c.fillRect(26,44,308*f.energy/100,3);
  if(f.exposed)text((f.overload?'CHẠM LÕI · −2':'CHẠM LÕI · −1')+'  '+f.exposed.toFixed(1)+'s',180,62,12);
  else if(f.canCommand)text(!options.lab&&t<2.4?'Chạm thuộc cấp để ngắt lệnh · Chạm cánh để phá':f.reason,180,62,12,'#ffdf9e');
  c.fillStyle='#0c0c1cdd';c.fillRect(0,384,360,86);
  text(options.lab?'♥'.repeat(f.castle)+'♡'.repeat(5-f.castle):'♥ '+f.castle,64,438,17,'#ff7776');
  text(f.seconds.toFixed(1)+'s',296,438,17,'#ffb75c');
  text(f.over?(f.hp?'THẤT THỦ':'CHIẾN THẮNG'):f.warning?f.sequence.slice(f.counter).map(k=>labels[k]).join('   '):labels[f.symbol],180,444,f.over?15:27,'#fff');
  text(f.over?'Kết thúc':f.flash<0?'Đã ngắt đòn':f.rage&&f.warning?'Vẽ > để đỡ kiếm':f.warning?'Vẽ từng nét để ngắt đòn':f.bound?'Chỉ vẽ trong vùng giữa':f.layers?'Phá khiên · '+f.layers+' lớp':f.shield>=0?'Vẽ nét trắng để phá khiên':'Vẽ nét trắng để phá giáp',180,405,13);
  for(let i=1;i<stroke.length;i++)beam(stroke[i-1].x,stroke[i-1].y,stroke[i].x,stroke[i].y,'#89ffff',4);
}
