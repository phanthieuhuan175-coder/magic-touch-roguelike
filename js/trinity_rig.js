import {loadPurifier,drawPurifier} from './purifier.js';
import {loadVerdict,drawVerdict} from './verdict_rig.js';
import {drawBishop} from './bishop_rig.js';
import {drawRite} from './bishop_fx.js';

export async function loadTeam(){
  const [knight,marksman]=await Promise.all([loadPurifier(),loadVerdict()]);
  return {knight,marksman,targets:[]};
}
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

// Both the preview and simulation pass seconds since the start of the link.
// On interruption the burst starts immediately at the same logical timestamp.
export function choreography(t,broken=false,held=t){
  const dt=Math.max(0,t-3),release=t>=3;
  const lift=smooth((broken?held:t)/.7)*(1-smooth(dt/.52));
  const impact=release?Math.sin(dt*21)*Math.exp(-6*dt):0;
  const phase=!release?'aim':broken?'jam':dt<.32?'fire':'reload';
  return {dt,lift,impact,phase,elapsed:phase==='aim'?t:phase==='reload'?dt-.32:dt};
}

export function drawTeam(c,team,rig,f,p,t,time,debug,reduce){
  const {knight,marksman,targets}=team;
  const {dt,lift,impact,phase,elapsed}=choreography(t,p?.broken,p?.held);
  const member=i=>p?.members.includes(i);
  const shock=p?(p.broken?-1:1)*impact:0;
  const age=f.age;
  targets.length=0;
  c.save();
  if(!reduce&&p?.id==='purge')c.translate(2*shock,4*shock);
  if(member(2)&&f.bishop.hp){
    drawBishop(c,rig,180,125-12*lift+13*shock,140,age,lift,debug,
      p.broken?'interrupt':'bless',p.broken?impact:lift-1.7*shock);
  }else drawRite(c,rig,f,time,debug);
  if(f.party[0].hp){
    const active=member(0),hit=active&&p.broken&&t>=3;
    const block=active?lift:f.guard?1:0;
    drawPurifier(c,knight,hit?'hit':block?'guard':'idle',
      hit ? .23+dt : block ? .5*block : age,86-(active?9*shock:0),277+block*5,94,debug,null,true,block);
  }
  if(f.party[1].hp){
    const active=member(1),aim=active&&phase==='aim';
    const state={age,phase:active?phase:'ready',duration:3,left:3-elapsed,
      drones:f.gunner.drones,ammo:f.gunner.ammo};
    const ty=p?.id==='purge'?217:390;
    drawVerdict(c,marksman,state,274+(active?10*shock:0),277,debug,0,.082,180,ty);
    for(const [key,id] of [['V','droneLeft'],['caret','droneRight']]){
      if(!state.drones.has(key))continue;
      const {worldX:x,worldY:y}=marksman.get(id);
      targets.push({key,x,y});
      if(aim){
        c.strokeStyle='#fda7ff88';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(180,ty);c.stroke();
      }
      c.strokeStyle='#ffbaff';c.lineWidth=1;c.beginPath();c.arc(x,y,14,0,2*Math.PI);c.stroke();
    }
  }
  if(p?.id==='purge'&&t>=3&&!p.broken){
    c.globalAlpha=clamp(1-dt);
    for(let i=0;i<38;i++){
      const side=i%2?1:-1;
      const x=180+side*(18+dt*(75+i*6));
      const y=394-(150+i%9*56)*dt+420*dt*dt;
      c.fillStyle=i%3?'#ffc55e':'#fffcc9';c.fillRect(x,y,3,6);
    }
  }
  c.restore();
}
