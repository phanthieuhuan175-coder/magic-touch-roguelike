import {createPose,positionPose,drawPose} from './animation.js';

export function skeleton(parts){
  const byId=new Map(parts.map(p=>[p.id,p]));
  const nodes=[{id:'root'}],seen=new Set(['root']);
  function attach(p){
    if(seen.has(p.id))return;
    const parent=byId.get(p.parent);
    if(parent)attach(parent);
    nodes.push({...p,x:p.x-(parent?.x??627),y:p.y-(parent?.y??627)});
    seen.add(p.id);
  }
  parts.forEach(attach);
  nodes.push({id:'tip',parent:'sword',y:759},{id:'visor',parent:'helmet',y:-64});
  const pose=createPose({parts:nodes});
  pose.order=new Map([...parts].reverse().map(p=>[p.id,pose.get(p.id)]));
  return pose;
}
export async function loadCommander(){
  const atlas=new Image();
  atlas.src='./assets/enemies/inquisitor/commander/parts/commander_atlas.png';
  const [parts]=await Promise.all([fetch('./assets/enemies/inquisitor/commander/parts/commander_rig.json').then(r=>r.json()),atlas.decode()]);
  for(const p of parts){
    const [x,y,w,h]=p.rect;
    const image=document.createElement('canvas');image.width=w;image.height=h;
    image.getContext('2d',{willReadFrequently:true}).drawImage(atlas,x,y,w,h,0,0,w,h);
    p.image=image;
  }
  return skeleton(parts);
}
export function poseCommander(rig,x,y,size,t,phase=1,force=0,rest=false){
  const n=id=>rig.get(id),breath=Math.sin(t*2),open=phase-1;
  for(const node of rig.values()){
    node.x=node.y=node.angle=0;node.scaleX=node.scaleY=1;
  }
  if(!rest){
    n('root').y=10*breath;
    n('helmet').angle=.032*Math.sin(t*1.7);
    n('helmet').y=6*breath+9*force;
    n('crown').angle=.012*Math.sin(t*2);
    n('core').scaleX=n('core').scaleY=1+.035*(1+Math.sin(t*(4+open*2)));
    n('sword').y=-7+7*breath-16*force;
    n('sword').angle=.016*Math.sin(t*1.5);
    for(const [side,k] of [['L',-1],['R',1]]){
      const joint=id=>n(id+side);
      for(const [i,id] of ['upper','middle','lower'].entries()){
        joint(id).angle=k*(.095*Math.sin(t*2.1-i*.82)+(i-1)*(.05*open+.13*force));
      }
      joint('cape').angle=-k*(.024+.023*Math.sin(t*2.5+k));
      joint('tabard').angle=-k*.022*Math.sin(t*2.5-.6);
      joint('boot').angle=k*.022*Math.cos(t*2);
      joint('plate').angle=k*(.04*open+.045*force);
      joint('plate').x=k*open*6;
      joint('arm').angle=-k*.018*breath;
      joint('forearm').angle=-k*n('sword').y/165-joint('arm').angle;
      joint('rail').angle=-k*(.027*open+.04*force);
    }
  }
  positionPose(rig,x,y,size/1254);
}
export function drawCommander(c,rig,phase,debug,rest=false){
  if(!rest){
    const b=rig.get('body');
    c.save();c.transform(b.a,b.b,b.c,b.d,b.worldX,b.worldY);
    c.fillStyle='#210f21';
    for(const k of [-1,1]){
      c.save();c.scale(k,1);
      c.beginPath();c.moveTo(0,-405);c.lineTo(220,-355);c.lineTo(300,-155);
      c.lineTo(165,300);c.lineTo(0,345);c.fill();c.restore();
    }
    // Plates normally concealed behind the blade and the central cape lining.
    for(const [w,h,col] of [[98,385,'#120a19'],[86,368,'#6e112d'],[63,355,'#380f28']]){
      c.fillStyle=col;c.beginPath();c.moveTo(-w,0);c.lineTo(w,0);
      c.lineTo(w*.65,h-60);c.lineTo(0,h);c.lineTo(-w*.65,h-60);c.fill();
    }
    for(let i=0;i<5;i++){
      const y=-184+i*53,w=173-i*12;
      for(const [dy,col] of [[9,'#140b18'],[3,i===4?'#d39542':'#745872'],[-5,'#392d45']]){
        c.fillStyle=col;c.beginPath();c.moveTo(-w,y+dy);c.lineTo(w,y+dy);
        c.lineTo(w-10,y+dy+38);c.lineTo(0,y+dy+62);c.lineTo(10-w,y+dy+38);c.fill();
      }
    }
    c.restore();
    for(const side of ['L','R']){
      const a=rig.get('arm'+side),e=rig.get('forearm'+side);
      c.save();
      for(const [width,col] of [[125,'#140d20'],[99,'#59425b'],[71,'#302238']]){
        c.lineCap='round';c.strokeStyle=col;c.lineWidth=width*Math.hypot(b.a,b.b);
        c.beginPath();c.moveTo(a.worldX,a.worldY);c.lineTo(e.worldX,e.worldY);c.stroke();
      }
      c.restore();
    }
  }
  drawPose(c,rig.order);
  if(!rest){
    const core=rig.get('core');
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.28;
    c.fillStyle=['','#caff49','#ffbc29','#ff3030','#ff1800'][phase];
    c.beginPath();c.arc(core.worldX,core.worldY,45*core.a,0,Math.PI*2);c.fill();c.restore();
  }
  if(debug)for(const a of rig.values()){
    if(!a.parent)continue;
    c.strokeStyle='#56fff9bc';c.lineWidth=1;c.beginPath();c.moveTo(a.parent.worldX,a.parent.worldY);c.lineTo(a.worldX,a.worldY);c.stroke();
    c.fillStyle='#fff98a';c.fillRect(a.worldX-2,a.worldY-2,4,4);
  }
}


const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>clamp(v)**2*(3-2*clamp(v));
// Signed seconds relative to impact. Smooth recovery is much longer than the cut.
export function swordMotion(t){
  const load=smooth((t+1.45)/1.05);
  const swing=clamp((t+.32)/.39);
  const drive=swing**2*(2-swing);
  const settle=smooth((t-.07)/.93);
  const rebound=t>.07?Math.sin((t-.07)*19)*Math.exp(-7*(t-.07)):0;
  const raised=load*(1-drive);
  return {angle:-2.25*raised+.46*drive*(1-settle)-.26*rebound,
    lift:raised,weight:load*(1-settle),drop:drive*(1-settle)-.32*rebound};
}

// Solve in torso space. The two elbows bend outwards, wrists stay on the hilt.
function reach(n,side,k){
  const arm=n('arm'+side),fore=n('forearm'+side),blade=n('sword');
  const dx=blade.part.x+blade.x-arm.part.x-40*k;
  const dy=blade.part.y+blade.y-arm.part.y;
  const len=Math.hypot(dx,dy),upper=Math.hypot(fore.part.x,fore.part.y),lower=125;
  const bend=Math.acos(Math.max(-1,Math.min(1,(upper**2+len**2-lower**2)/(2*upper*len))));
  const a=Math.atan2(dy,dx)-k*bend;
  arm.angle=a-Math.atan2(fore.part.y,fore.part.x);
  const wx=dx-upper*Math.cos(a),wy=dy-upper*Math.sin(a);
  fore.angle=Math.atan2(wy,wx)-(k===1?Math.PI:0)-arm.angle;
  fore.scaleX=Math.hypot(wx,wy)/lower;
  n('plate'+side).angle-=arm.angle;
}
export function combatPose(rig,x,y,size,t,phase,force,action,beat){
  poseCommander(rig,x,y,size,t,phase,force);
  const n=id=>rig.get(id),root=n('root'),sword=n('sword');
  const m=swordMotion(beat),cut=action==='slash'||action==='final';
  const guard=action==='guard'?m.weight:0;
  if(action==='entry'){
    root.y-=420*(1-smooth((beat+1.4)/1.4));
    root.y+=48*Math.sin(beat*11)*Math.exp(-5*beat)*(beat>0?1:0);
  }
  if(cut){
    sword.angle+=m.angle;
    sword.x+=60*m.lift-32*m.drop;
    sword.y+=-108*m.lift+57*m.drop;
    root.angle=-.09*m.lift+.09*m.drop;
    root.y+=-60*m.lift+55*m.drop;
    n('helmet').angle-=root.angle*.75;
    n('grip').angle-=m.angle*.87;
  }
  sword.angle-=.97*guard;sword.y-=55*guard;
  n('grip').angle+=.85*guard;
  for(const [side,k] of [['L',-1],['R',1]]){
    if(cut){
      const lag=swordMotion(beat-.13);
      n('cape'+side).angle+=.085*(lag.lift-lag.drop);
      n('boot'+side).angle+=.07*(m.lift-m.drop);
    }
    for(const [i,id] of ['upper','middle','lower'].entries()){
      if(action==='entry')n(id+side).angle+=k*(1-i)*.55*(1-smooth((beat+1.25-.18*i)/.68));
      if(action==='final')n(id+side).angle+=k*(i-1)*.21*m.lift;
    }
    if(action==='release'){
      n('plate'+side).x+=k*50*m.weight;
      n('plate'+side).y-=27*m.weight;
    }
    if(cut||guard)reach(n,side,k);
  }
  positionPose(rig,x,y,size/1254);
}

