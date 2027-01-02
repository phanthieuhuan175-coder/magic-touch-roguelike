const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
function line(c,x,y,u,v,col,w){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function circle(c,x,y,r,col,width=1){
  c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function sun(c,x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffdea');g.addColorStop(.25,col);g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function seal(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  circle(c,0,0,r,'#ffda83',2);circle(c,0,0,r*.87,'#ffa03d');
  for(let j=0;j<36;j++){
    c.rotate(tau/36);c.fillStyle=j%3?'#ff9c35':'#fff7be';
    c.fillRect(r-4,-1,j%3?5:11,2);
    if(j%6===0)line(c,0,-r*.87,.753*r,.435*r,'#ffe99c99',1.5);
  }
  c.restore();
}
export function arsenalFX(c,f,rig,front,reduce){
  const t=f.age,elapsed=t-(f.impact?.at??-10),dt=elapsed<1.1?elapsed:-f.left;
  const id=dt>=0?f.impact.id:f.warning?f.skill:null;
  const charge=dt>=0?1:clamp(1-f.left/(id==='final'?3:2));
  c.save();c.beginPath();c.rect(0,66,360,318);c.clip();
  if(!front){
    if(id==='final'){
      c.globalAlpha=clamp((1.1-dt)*2)*clamp(charge*4);
      c.fillStyle='#0e0418cf';c.fillRect(0,0,360,384);
      c.globalCompositeOperation='lighter';
      seal(c,180,182,114+39*charge,t*.74);
      seal(c,180,182,90+30*charge,-t*.86);
      for(let i=0;i<64;i++){
        const a=i*2.4+t*.25,r=166-(i*31+t*98)%146;
        c.fillStyle=i%3?'#ffaa40':'#fff9dc';c.fillRect(180+Math.cos(a)*r,182+Math.sin(a)*r,3,3);
      }
    }
    c.restore();return;
  }
  const core=rig.get('core'),g=rig.get('guard');
  c.globalCompositeOperation='lighter';
  if(id==='final'||id==='volley'){
    c.globalAlpha=clamp((1-dt)*2)*clamp(charge*4);
    f.wings.forEach((w,i)=>{
      if(!w.hp)return;
      const x=w.x,y=w.y;
      const u=id==='final'?core.worldX:42+i*55,v=id==='final'?core.worldY:375;
      const color=['#ff5b38','#5be1ff','#e184ff'][i>>1];
      line(c,x,y,u,v,color,dt>=0&&dt<.28&&id==='volley'?9:1);
      const k=(t*1.85+i*.17)%1;
      sun(c,x+(u-x)*k,y+(v-y)*k,6+8*charge,color);
      sun(c,x,y,10+charge*8,color);
    });
    if(id==='final'){
      line(c,core.worldX,core.worldY,g.worldX,g.worldY,'#ffba49',5*charge+.2);
      sun(c,core.worldX,core.worldY,12+35*charge,'#ff9316');
      c.save();c.translate(180,367);c.scale(1,.21);seal(c,0,0,42+charge*112,t*1.8);c.restore();
      if(dt>=0&&dt<1){
        const k=clamp(1-dt);
        c.globalAlpha=k*(reduce?.45:1);
        for(const [w,col] of [[126,'#ff492c55'],[74,'#ff880caa'],[36,'#ffcd44'],[16,'#ffffff']])
          line(c,180,48,180,383,col,w*k);
        for(let i=0;i<3;i++)circle(c,180,370,4+dt*(260+i*158),'#ffcf71',4-i);
        for(let i=0;i<52;i++){
          const a=i*2.4,r=dt*(120+i*9);
          line(c,180+Math.cos(a)*r,370-Math.abs(Math.sin(a))*r,180+Math.cos(a)*(r+22),370-Math.abs(Math.sin(a))*(r+22),'#ffd97a',2);
        }
        sun(c,180,365,118*k+1,'#ffa71c');
      }
    }
  }
  if(id==='cleave'&&dt>=0&&dt<.65){
    c.globalAlpha=1-dt/.65;
    for(const w of [22,6])line(c,310,72,44,383,w===22?'#ff542977':'#fff2a8',w);
  }
  if(id==='rain'){
    for(let i=0;i<18;i++){
      if(!f.wings[4+i%2].hp)continue;
      const x=14+i*19,y=68+((charge*2+i*.37)%1)*280;
      const tip=dt>=0?370:y;
      line(c,x+15,tip-58,x,tip,'#ed74ff77',8);line(c,x+15,tip-58,x,tip,'#fff3ff',2);
      line(c,x+5,tip-47,x+21,tip-42,'#fec6ff',3);
    }
  }
  if(id==='fort'||f.layers){
    for(let i=0;i<(f.layers||1);i++){
      c.save();c.translate(180,183);c.rotate(t*(i?-.4:.4));
      for(let j=0;j<6;j++){c.rotate(tau/6);const r=107+i*25;line(c,0,-r,.866*r,-r*.5,'#6ff7ff',3);}
      c.restore();
    }
  }
  if(id==='chains'||f.bound){
    for(const x of [44,316])for(let j=0;j<18;j++){
      c.beginPath();c.ellipse(x+4*Math.sin(j+t*4),58+j*19,j%2?4:8,13,0,0,tau);c.strokeStyle='#ffad51';c.lineWidth=3;c.stroke();
    }
  }
  c.restore();
}

