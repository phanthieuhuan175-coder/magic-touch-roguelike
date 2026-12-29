import { createPose, positionPose, drawPose } from './animation.js';

export async function loadVerdict(){
  const folder=new URL('../assets/enemies/inquisitor/verdict/parts/',import.meta.url);
  const atlas=new Image();
  atlas.src=new URL('verdict_atlas.png',folder).href;
  const [layers]=await Promise.all([fetch(new URL('verdict_rig.json',folder)).then(r=>r.json()),atlas.decode()]);
  const parts=[{id:'root'}];
  for(const layer of layers.reverse()){
    const parent=layers.find(a=>a.id===layer.parent);
    const [sx,sy,w,h]=layer.rect;
    const image=document.createElement('canvas');
    image.width=w;image.height=h;
    image.getContext('2d').drawImage(atlas,sx,sy,w,h,0,0,w,h);
    parts.push({...layer,image,x:layer.x-(parent?.x??627),y:layer.y-(parent?.y??627)});
  }
  parts.push({id:'muzzle',parent:'rifle',x:-758,y:435});
  const ordered=[];
  const add=part=>{
    if(ordered.includes(part))return;
    if(part.parent)add(parts.find(p=>p.id===part.parent));
    ordered.push(part);
  };
  parts.forEach(add);
  const pose=createPose({parts:ordered});
  pose.drawOrder=new Map(parts.map(p=>[p.id,pose.get(p.id)]));
  return pose;
}

const ease=value=>{
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
};

// Solve the outside elbow using the shoulder and rifle grip in design pixels.
export function solveArm(dx,dy){
  const reach=Math.hypot(dx,dy);
  const upper=163,lower=188;
  const bend=Math.acos(Math.max(-1,Math.min(1,(reach*reach+upper*upper-lower*lower)/(2*upper*reach))));
  const angle=Math.atan2(dy,dx)+bend;
  return {angle:angle-Math.atan2(136,-60),x:upper*Math.cos(angle),y:upper*Math.sin(angle)};
}

export function drawVerdict(c,pose,f,x,y,debug,fall=0,scale=.131,tx=72,ty=360){
  const n=id=>pose.get(id), t=f.age, firing=f.phase==='fire';
  const elapsed=f.duration-f.left, aiming=f.phase==='aim';
  const reload=f.phase==='reload'&&!f.followUp, jam=f.phase==='jam';
  const lift=aiming?ease(elapsed/.42):firing?1:0;
  const charge=aiming?ease((elapsed-.4)/(f.duration-.4)):0;
  const swap=reload?ease((elapsed-.27)/.25)*(1-ease((elapsed-.85)/.31)):0;
  const kick=firing?ease(elapsed/.045)*Math.exp(-11*Math.max(0,elapsed-.045)):0;
  const shock=jam?Math.sin(elapsed*23)*Math.exp(-4*elapsed):0;

  if(pose.phase!==f.phase){
    pose.phase=f.phase;
    for(const a of pose.values())a.previous={angle:a.angle,x:a.x,y:a.y};
  }
  for(const a of pose.values())a.angle=a.x=a.y=0;
  for(const [id,sym,side] of [['droneLeft','V',-1],['droneRight','caret',1]]){
    const a=n(id);
    a.hidden=!f.drones.has(sym);
    a.x=side*(320-60*charge);a.y=143+side*60*Math.sin(t*4);
    a.angle=.08*Math.sin(t*3)*side;
  }
  n('cape').angle=.042*Math.sin(t*3)+.085*kick+.12*shock;
  n('legLeft').angle=.04*Math.sin(t*2)+.045*kick;
  n('legRight').angle=-n('legLeft').angle;
  n('hood').angle=-.14*lift+.06*Math.sin(t*2)*(1-lift)+.15*shock;
  n('hood').y=41*lift-17*kick;
  n('hood').x=-23*lift+20*kick;
  n('tabard').angle=.05*Math.sin(t*3);
  const gun=n('rifle');
  gun.x=-26*lift;
  gun.y=-87*lift+18*swap+45*shock;
  const theta=Math.atan2(ty-y+(172-gun.y)*scale,tx-x-(205+gun.x)*scale);
  gun.angle=(theta-Math.atan2(435,-758))*lift+.12*swap+.14*shock;
  gun.x-=kick*57*Math.cos(theta);gun.y-=kick*57*Math.sin(theta);
  n('support').x=88*swap;n('support').y=-28*swap;
  if(f.phase==='reload'||jam||f.over){
    const blend=1-ease(elapsed/(jam ? .23 : .32));
    for(const a of pose.values())for(const k of ['angle','x','y'])a[k]+=(a.previous[k]-a[k])*blend;
  }
  // Compute the two hand targets after weapon rotation and recoil.
  positionPose(pose,x,y,scale);
  const hand=n('support'),arm=n('arm'),elbow=n('elbow');
  const joint=solveArm((hand.worldX-arm.worldX)/scale,(hand.worldY-arm.worldY)/scale);
  arm.angle=joint.angle*.55;
  elbow.x=joint.x*Math.cos(arm.angle)+joint.y*Math.sin(arm.angle)+60;
  elbow.y=joint.y*Math.cos(arm.angle)-joint.x*Math.sin(arm.angle)-136;
  const wristAngle=Math.atan2(hand.worldY-arm.worldY-joint.y*scale,hand.worldX-arm.worldX-joint.x*scale);
  elbow.angle=wristAngle-Math.atan2(197,43)-arm.angle;
  const rear=n('forearm'),trigger=n('trigger');
  rear.angle=gun.angle*.6;
  rear.x=(trigger.worldX-x)/scale-215+69*Math.cos(rear.angle)+27*Math.sin(rear.angle);
  rear.y=(trigger.worldY-y)/scale+110+69*Math.sin(rear.angle)-27*Math.cos(rear.angle);
  if(fall){
    n('root').angle=fall*fall*2;
    gun.x-=fall*240;gun.angle-=fall*2;
    n('cape').angle+=fall*.6;
  }
  positionPose(pose,x,y+fall*fall*220,scale);
  c.save();
  c.globalAlpha*=1-ease((fall-.58)/.5);
  const body=n('body');
  c.save();c.translate(body.worldX,body.worldY);c.rotate(n('root').angle);
  c.fillStyle='#201526';c.fillRect(-16,-32,34,43);c.restore();
  c.lineCap='round';
  for(const [from,to] of [[elbow,hand],[arm,elbow],[rear,trigger]]){
    for(const [width,color] of [[15,'#0b0811'],[11,'#51455e'],[4,'#917c90']]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(from.worldX,from.worldY);c.lineTo(to.worldX,to.worldY);c.stroke();
    }
  }
  if(f.interference){
    c.save();
    c.globalAlpha=.32;
    c.translate(58*Math.sin(t*5),48);
    c.filter='hue-rotate(60deg)';
    drawPose(c,pose.drawOrder);
    c.restore();
  }
  drawPose(c,pose.drawOrder);
  c.save();
  c.translate(gun.worldX,gun.worldY);c.rotate(gun.angle+Math.atan2(435,-758)-Math.PI);
  if(swap){
    const drop=18*Math.sin(Math.PI*ease((elapsed-.42)/.49));
    c.fillStyle='#1c1022';c.fillRect(-45,3+drop,15,8);
    c.fillStyle='#ffc765';c.fillRect(-44,4+drop,13,6);
    c.fillStyle=elapsed<.66?'#744469':'#bcff34';c.fillRect(-42,5+drop,9,4);
  }
  c.fillStyle=f.ammo.color;
  for(let i=0;i<6*charge;i++)c.fillRect(-43-i*5,-2,3,3);
  if(kick){
    c.globalAlpha*=kick;c.fillRect(-142,-4,29,8);
    c.fillStyle='#fff8bb';c.fillRect(-136,-2,22,4);
  }
  c.restore();
  if(jam||fall){
    const a=fall||elapsed;
    for(let i=0;i<22;i++){
      const d=a*(60+i*6);
      c.fillStyle=i%2?'#ffbe50':'#a0fdff';
      c.fillRect(x+Math.cos(i*2.4)*d,y-23+Math.sin(i*2.4)*d+145*a*a,fall?5:2,3);
    }
  }
  if(debug)for(const j of pose.values()){
    if(!j.visible||!j.parent)continue;
    c.strokeStyle='#72ffdbb0';c.lineWidth=1;c.beginPath();c.moveTo(j.parent.worldX,j.parent.worldY);c.lineTo(j.worldX,j.worldY);c.stroke();
    c.fillStyle='#fff389';c.fillRect(j.worldX-2,j.worldY-2,4,4);
  }
  c.restore();
}

export function drawShot(c,f,m,tx=72,ty=360){
  const x=m.worldX,y=m.worldY,fire=f.phase==='fire',t=1-f.left/f.duration;
  const {color}=f.ammo;
  c.save();
  c.strokeStyle=color;c.lineWidth=fire?4:1.8;
  c.shadowBlur=fire?9:4;c.shadowColor=color;
  const line=(a,b,u,v)=>{c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke();};
  const ring=(a,b,r)=>{c.beginPath();c.arc(a,b,r,0,Math.PI*2);c.stroke();};
  if(fire)c.globalAlpha=1-t*t;
  if(f.type==='split'){
    const mx=(x+tx)/2,my=(y+ty)/2;
    line(x,y,mx,my);
    if(!fire)c.setLineDash([4,4]);
    for(const s of [-1,0,1]){
      line(mx,my,tx+30*s,ty);
      const k=fire?t:0;
      ring(mx+(tx+30*s-mx)*k,my+(ty-my)*k,fire?5:2);
      if(!fire)ring(x+9*s,y-6,2+t*3);
    }
  } else {
    if(f.type==='emp'){
      c.setLineDash([6,5]);c.lineDashOffset=-f.age*35;
      for(let i=0;i<3;i++)ring(fire?tx:x,fire?ty:y,3+((t*3+i)%3)*(fire?14:4));
    }
    if(f.type==='execute'){
      c.lineWidth=fire?10:1+3*t;
      ring(tx,ty,8+(1-t)*32);ring(x,y,4+t*12);
    }
    line(x,y,tx,ty);
    if(f.pierce)ring(x,y,16-12*t);
    if(fire){c.strokeStyle='#fff';c.lineWidth=1.5;line(x,y,tx,ty);}
  }
  c.restore();
}


