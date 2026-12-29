import {drawBishop} from './bishop_rig.js';
const tau=2*Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fff9dc');g.addColorStop(.22,color);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function arc(c,x,y,r,color,width=2){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,tau);c.stroke();
}
function stream(c,x,y,side,t,color){
  const end=180+side*94;
  c.save();c.globalAlpha*=clamp(t*4)*clamp((1.25-t)*3);
  c.strokeStyle=color;c.lineWidth=2;
  c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+side*158,y-80,end+side*80,190,end,277);c.stroke();
  for(let i=0;i<18;i++){
    const k=(t+i/18)%1,b=1-k;
    const px=x*b**3+3*b*b*k*(x+side*158)+3*b*k*k*(end+side*80)+end*k**3;
    const py=y*b**3+3*b*b*k*(y-80)+3*b*k*k*190+277*k**3;
    glow(c,px,py,i%3?4:9,color);
  }
  arc(c,end,277,20+42*clamp(t),color);
  c.restore();
}

// Three independent halo rings break into the original twelve sectors each.
function testament(c,rig,t,age,party,strength){
  const x=180,y=109;
  const pull=clamp(t/.55),burst=Math.max(0,t-.55);
  c.save();
  c.fillStyle='rgba(6,2,24,'+.62*clamp(t*5)*clamp(2.4-t)+')';c.fillRect(0,30,360,340);
  if(t<.87){
    c.save();c.globalAlpha=clamp((.87-t)/.32);
    drawBishop(c,rig,x,125-10*pull,140,age,pull,false,'will',pull);
    c.restore();
  }
  c.globalCompositeOperation='lighter';
  if(t<.55){
    for(let i=0;i<32;i++){
      const a=i*2.4+t*3,r=(1-pull)*(75+i%5*15);
      c.fillStyle=i%2?'#ffb955':'#e4ff6d';
      c.fillRect(x+r*Math.cos(a),y+r*Math.sin(a),3,3);
    }
    glow(c,x,y,12+44*pull,'#ffd150');
  }else{
    c.globalAlpha=clamp((1.8-burst)*1.6);
    for(let i=0;i<12*strength;i++){
      const layer=i%3,a=i*tau/(12*strength), d=30+burst*(80+layer*36);
      c.save();c.translate(x+Math.cos(a)*d,y+Math.sin(a)*d+100*burst**2);
      c.rotate(a+burst*(i%2?-5:7));
      c.fillStyle=['#ffcc53','#b1ed75','#fff2b2'][layer];
      c.fillRect(-2,-7,3,14);c.fillRect(-4,-3,7,5);c.restore();
    }
    if(burst<.85){
      const k=1-burst/.85;
      c.globalAlpha=k;
      for(let i=0;i<12;i++){
        c.save();c.translate(x,y);c.rotate(i*tau/12);
        const len=i%3?58:180;
        c.fillStyle='#ffac37';c.beginPath();c.moveTo(-5,0);c.lineTo(0,len*k);c.lineTo(5,0);c.fill();c.restore();
      }
      glow(c,x,y,92*k,'#ff953c');
      arc(c,x,y,30+burst*230,'#ffe589',5*k);
      arc(c,x,y,28+burst*180,'#ccff82',2*k);
    }
    c.globalAlpha=1;
    if(strength && burst>.12)for(const i of [0,1])if(party[i].hp)stream(c,x,y,i?1:-1,burst-.12,'#ffb139');
  }
  c.restore();
}

export function drawRite(c,rig,f,t,debug=false){
  const {type,target}=f.effect;
  if(type==='will'){
    if(f.strength===0){
      if(t<.65){
        c.save();c.globalAlpha=1-t/.65;
        drawBishop(c,rig,180,125+40*t,140,f.age,0,false,'interrupt',.5);
        arc(c,180,125,66*(1-t/.65),'#97ffda');
        c.restore();
      }
      return;
    }
    if(t<2.45)testament(c,rig,t,f.age,f.party,f.strength??3);
    return;
  }
  const power=type==='interrupt'?Math.sin(t*23)*Math.exp(-5*t):Math.sin(Math.PI*clamp(t/1.35));
  const cast=Math.sin(Math.PI*clamp(1-f.ritual/1.5));
  drawBishop(c,rig,180,125+4*Math.sin(f.age*2+2),140,f.age,cast,debug,type,power);
  if(t>1.35)return;
  const crystal=rig.get('crystal'),x=crystal.worldX,y=crystal.worldY;
  c.save();c.globalAlpha=clamp((1.35-t)*3);
  if(type==='strike'){
    c.globalAlpha=clamp((.8-t)*3);
    const end=120+278*clamp(t*8);
    for(const [color,width] of [['#ff512e55',22],['#ff9346',8],['#fff9cd',3]]){
      c.beginPath();c.moveTo(x,y);c.lineTo(180,end);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    glow(c,180,end,35,'#ff7944');
    if(t>.12)arc(c,180,398,95*(t-.12),'#ffcb72');
  }
  if(type==='repair'&&target>=0&&f.party[target].hp)stream(c,x,y,target?1:-1,t,'#87ff65');
  if(type==='distort'||type==='bless'){
    c.translate(180,117);c.scale(1,.68);
    for(let i=0;i<3;i++)arc(c,0,0,25+((t+i*.3)%1)*140,type==='distort'?'#cc89ff':'#ffe898');
  }
  if(type==='seal'){
    c.translate(x+42, y+34);
    arc(c,0,0,24,'#ffc359');c.setLineDash([4,5]);arc(c,0,0,30,'#ff8655');c.setLineDash([]);
    arc(c,0,-6,7,'#ffe491',4);
    c.fillStyle='#ffc355';c.fillRect(-11,-4,22,16);c.fillStyle='#291624';c.fillRect(-2,1,4,7);
  }
  if(type==='sanctuary'&&f.ward){
    c.translate(180,330);c.scale(1,.85);
    c.beginPath();c.arc(0,0,172*clamp(t*2),Math.PI,tau);
    c.strokeStyle='#7fffe7';c.lineWidth=3;c.stroke();c.fillStyle='#5cecff22';c.fill();
  }
  if(type==='interrupt')for(let i=0;i<20;i++){
    const a=i*2.4,r=t*(48+5*i);
    c.fillStyle=i%2?'#ff6d52':'#ffeb91';c.fillRect(x+r*Math.cos(a),y+r*Math.sin(a)+90*t*t,4,3);
  }
  c.restore();
}


export function satellite(i,t,seals){
  let a=t*.56+i*tau/3,shift=0;
  for(const at of seals)if(at!==null&&at<t){
    a+=.28*(t-at);
    shift+=clamp((t-at)*2);
  }
  return {x:180+(129+shift*9)*Math.cos(a),y:112+(61-shift*6)*Math.sin(a)};
}

export function drawSeals(c,f){
  if(!f.bishop.hp)return;
  c.save();
  if(f.strength){
    c.strokeStyle='#ffcc7055';c.lineWidth=1;c.setLineDash([3,5]);
    const shift=f.seals.reduce((s,at)=>s+(at===null?0:clamp((f.age-at)*2)),0);
    c.beginPath();c.ellipse(180,112,129+shift*9,61-shift*6,0,0,tau);c.stroke();c.setLineDash([]);
    for(const i of [0,1]){
      if(!f.party[i].hp)continue;
      const side=i?1:-1;
      c.strokeStyle='#95ffc466';
      c.beginPath();c.moveTo(180,120);c.quadraticCurveTo(180+side*178,135,180+side*94,277);c.stroke();
      const k=(f.age*.65+i*.5)%1;
      glow(c,180+side*(356*k*(1-k)+94*k*k),120+30*k+127*k*k,6,'#97ffb5');
    }
  }
  f.seals.forEach((at,i)=>{
    const t=at===null?0:f.age-at;
    if(t>.52)return;
    const {x,y}=satellite(i,at??f.age,f.seals);
    c.save();c.translate(x,y);
    const color=['#ffbf58','#85ffe2','#cf9cff'][i];
    if(at!==null){
      c.globalAlpha=1-t/.52;
      for(let j=0;j<12;j++){
        c.rotate(tau/12);c.fillStyle=color;c.fillRect(10+t*(48+j%3*36),0,5,3);
      }
    }else{
      glow(c,0,0,24,color);
      c.rotate(f.age*.7+i);
      c.fillStyle='#111730';c.fillRect(-11,-11,22,22);
      c.strokeStyle=color;c.lineWidth=2;c.strokeRect(-11,-11,22,22);
      c.rotate(Math.PI/4);c.fillStyle=color;c.fillRect(-6,-6,12,12);
      c.fillStyle='#fff';c.fillRect(-3,-3,6,6);
      arc(c,0,0,17,color,1);
    }
    c.restore();
  });
  c.restore();
}


// Formation geometry in the trial's logical 360 x 420 canvas.
export function drawProtocol(c,p,t){
  const full=p.id==='purge',x=180,y=217;
  const nodes=[[86,277,'#92ff9a'],[274,277,'#eb83ff'],[180,121,'#ffcf58']];
  const charge=clamp(t/3),burst=t-3;
  const gold=p.blocked?'#6deaff':full?'#ffac31':nodes[p.members[0]][2];
  c.save();
  c.globalAlpha=clamp(t*3)*clamp((4.35-t)*1.6);
  c.fillStyle='rgba(7,3,26,.58)';c.fillRect(0,30,360,345);
  c.globalCompositeOperation='lighter';
  function line(ax,ay,bx,by,color,w){
    c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  if(p.broken){
    for(let i=0;i<36;i++){
      const a=i*2.4,r=20+burst*(65+i*4);
      c.fillStyle=i%2?'#63faff':'#fff';
      c.fillRect(x+r*Math.cos(a),y+r*Math.sin(a)+90*burst*burst,4,3);
    }
    c.restore();return;
  }
  if(burst<.25){
    for(const [j,id] of p.members.entries()){
      const [u,v,col]=nodes[id],[a,b]=nodes[p.members[(j+1)%p.members.length]];
      arc(c,u,v,51+4*Math.sin(t*6),col,1.5);
      line(u,v,a,b,col+'99',2);
      line(u,v,x,y,col+'55',8);line(u,v,x,y,col,1.5);
      for(let i=0;i<6;i++){
        const k=(t*(.5+charge)+i/6)%1;
        glow(c,u+(x-u)*k,v+(y-v)*k,5,col);
      }
    }
  }
  c.save();c.translate(x,y);
  const radius=burst<0?28+charge*42:70+burst*119;
  for(let j=0;j<(full?3:1);j++){
    c.save();c.rotate((j%2?-1:1)*t*(.55+j*.28));
    const r=radius+j*9;
    arc(c,0,0,r,gold+'aa',1);
    for(let i=0;i<24;i++){
      c.rotate(tau/24);c.fillStyle=i%3?gold:'#fffbd4';
      c.fillRect(r-4,-1,i%3?4:10,2);
    }
    if(!j)for(let i=0;i<6;i++){
      c.rotate(tau/6);line(0,-r,.866*r,r/2,gold,1.3);
    }
    c.restore();
  }
  if(full)for(let i=0;i<64;i++){
    const a=i*2.4+t*.45,r=burst<0?16+((i*37-t*85+600)%160):burst*(98+i*3);
    c.fillStyle=nodes[i%3][2];c.fillRect(Math.cos(a)*r,Math.sin(a)*r,2+i%3,2);
  }
  glow(c,0,0,16+charge*36,gold);
  c.restore();
  if(burst>=0){
    const k=clamp((1.05-burst)*1.6),w=(full?1:.5)*k;
    const end=p.blocked?360:401;
    for(const [width,col] of [[102,gold+'33'],[54,gold+'99'],[30,gold],[13,'#fffdeb']]){
      if(w>0)line(x,full?32:y,x,end,col,width*w);
    }
    for(let i=0;i<16;i++){
      const a=tau*i/16,r=(i%2?90:190)*w;
      line(x,y,x+Math.cos(a)*r,y+Math.sin(a)*r,gold,1+2*w);
    }
    glow(c,x,end,110*k+1,gold);
    arc(c,x,end,10+burst*210,gold,3);
    if(p.blocked)arc(c,180,413,54,'#93edff',5);
  }
  c.restore();
}
