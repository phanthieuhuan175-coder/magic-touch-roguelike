import {poseCommander,drawCommander} from './commander_rig.js';
import {positionPose} from './animation.js';
const tau=Math.PI*2,clip=n=>Math.min(1,Math.max(0,n));
const palette=['#98ff32','#ffbf29','#ff3922','#fffaff'];
function light(c,x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffdea');g.addColorStop(.23,col);g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function ring(c,x,y,r,col,w=1){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
}
function bolt(c,x,y,u,v,t,color){
  c.beginPath();c.moveTo(x,y);
  for(let i=1;i<10;i++){
    const d=6*Math.sin(i*35+Math.floor(t*22));
    c.lineTo(x+(u-x)*i/10+d,y+(v-y)*i/10-d);
  }
  c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=2;c.stroke();
}
export function reactor(c,rig,t,heat,open,pulse){
  const core=rig.get('core'),x=core.worldX,y=core.worldY;
  const color=palette[heat],r=12+open*7;
  c.save();c.translate(x,y);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(11+open*10,0);
    c.fillStyle='#332341';c.strokeStyle='#fbbf62';c.lineWidth=2;
    c.beginPath();c.moveTo(0,-10);c.lineTo(6,-6);c.lineTo(6,6);c.lineTo(0,10);c.closePath();c.fill();c.stroke();c.restore();
  }
  ring(c,0,0,r,'#130e23',4);
  for(let j=0;j<3;j++){
    c.save();c.rotate(t*(j===1?-1:1)*(1+j+.6*heat));
    c.strokeStyle=j===1?'#ffca73':color;c.lineWidth=1.5;
    for(let i=0;i<6;i++){
      c.rotate(tau/6);c.beginPath();c.arc(0,0,r+j*2,0,.72);c.stroke();
    }
    c.restore();
  }
  light(c,0,0,r+3,color);
  if(pulse>=0&&pulse<.35)ring(c,0,0,r+42*(1-pulse/.35),color,2);
  if(heat===3){
    c.globalCompositeOperation='lighter';
    light(c,0,0,39+6*Math.sin(17*t),'#ffc64c');
    for(let i=0;i<6;i++){
      c.rotate(tau/6);bolt(c,0,0,48+9*Math.sin(11*t+i),0,t+i,'#ffcb52');
    }
  }
  c.restore();
}

export const finaleLength=4.9;
export function finale(c,rig,f,t,reduce){
  const burst=t-2.6,power=clip(t/2.6),fade=clip(1-burst*1.6);
  c.save();c.fillStyle='#0b0616';c.fillRect(0,0,360,470);
  const y=216-18*Math.sin(power*Math.PI);
  for(const w of f.wings)rig.get(w.id).hidden=!w.hp;
  poseCommander(rig,180,y,279,t,3,power);
  for(const [side,k] of [['L',-1],['R',1]]){
    const plate=rig.get('plate'+side);
    plate.x+=k*35*power;
    for(const [i,id] of ['upper','middle','lower'].entries()){
      const wing=rig.get(id+side),d=clip((t-.95-i*.25)/1.2);
      wing.angle+=k*d*(i-1)*.94;
      wing.x+=k*d*185;wing.y+=d*(i-1)*155;
    }
    rig.get('rail'+side).angle-=k*.2*clip(t-1.55);
  }
  rig.get('helmet').angle+=.2*power;
  rig.get('sword').y+=84*clip(t-1.6);
  positionPose(rig,180,y,279/1254);
  if(burst>0&&!reduce){
    let i=0;
    for(const a of rig.order.values()){
      if(a.part.id==='core')continue;
      const angle=Math.atan2(a.worldY-y,a.worldX-180)+.3*Math.sin(i*17);
      const d=burst*(120+37*(i++%6));
      a.worldX+=Math.cos(angle)*d;
      a.worldY+=Math.sin(angle)*d+170*burst*burst;
      const spin=burst*(i%2?2:-2),cs=Math.cos(spin),sn=Math.sin(spin);
      const {a:u,b:v,c:w,d:z}=a;
      a.a=cs*u-sn*v;a.b=sn*u+cs*v;a.c=cs*w-sn*z;a.d=sn*w+cs*z;
    }
  }
  const core=rig.get('core'),x=core.worldX,h=core.worldY;
  const bg=c.createRadialGradient(x,h,0,x,h,290);
  bg.addColorStop(0,'#b44414');bg.addColorStop(1,'#0b0616');
  c.globalAlpha=fade;c.fillStyle=bg;c.fillRect(0,0,360,470);
  c.save();c.translate(x,h);c.rotate(t*.62);
  for(let i=0;i<48;i++){
    c.rotate(tau/48);c.fillStyle=i%4?'#f59455':'#ffed99';
    c.fillRect(153-40*power,0,i%4?6:20,2);
  }
  c.restore();
  if(burst<.65){
    drawCommander(c,rig,3,false);
    reactor(c,rig,t,3,1,1);
    for(const [i,w] of f.wings.entries()){
      const a=rig.get(w.id),d=t-.65-i*.16;
      if(!w.hp||d<0)continue;
      const dx=(i%2?1:-1)*148,dy=((i>>1)-1)*65;
      const u=a.worldX+a.a*dx+a.c*dy,v=a.worldY+a.b*dx+a.d*dy;
      bolt(c,x,h,u,v,t+i,'#ffdb7c');light(c,u,v,12+clip(d*4)*18,'#ff5722');
      if(d<.55)ring(c,u,v,65*d,'#fff2a6',2);
    }
    if(t>1.58){
      const tip=rig.get('tip');
      bolt(c,x,h,tip.worldX,tip.worldY,t,'#fff3bc');
      light(c,tip.worldX,tip.worldY,46,'#ff4333');
    }
  }
  c.globalCompositeOperation='lighter';
  if(burst<0){
    for(let i=0;i<74;i++){
      const a=i*2.4+t,r=18+(i*67+900-t*305)%198;
      c.fillStyle=palette[i%3+1];c.fillRect(x+r*Math.cos(a),h+r*Math.sin(a),3,3);
    }
    light(c,x,h,24+90*power**5,'#ff9327');
  }else{
    c.globalAlpha=clip(1-burst/1.25)*(reduce ? .4 : 1);
    for(let i=0;i<3;i++)ring(c,x,h,10+burst*(170+i*132),palette[i+1],5-i);
    c.save();c.translate(x,h);
    for(let i=0;i<24;i++){
      c.rotate(tau/24);c.fillStyle=i%3?'#ff9e35':'#fff5ce';
      c.beginPath();c.moveTo(-6,0);c.lineTo(0,(i%3?96:290)*clip(1-burst));c.lineTo(6,0);c.fill();
    }
    c.restore();light(c,x,h,1+clip(1-burst)*192,'#ffc954');
    c.globalAlpha=clip(2.2-burst);
    for(let i=0;i<108;i++){
      const a=i*2.4,r=burst*(54+i%24*13);
      c.save();c.translate(x+r*Math.cos(a),h+r*Math.sin(a)+96*burst**2);
      c.rotate(a+burst*7);c.fillStyle=palette[1+i%3];c.fillRect(-2,-2,i%5?4:12,5);c.restore();
    }
  }
  c.restore();
}
