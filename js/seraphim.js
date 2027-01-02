const tau=2*Math.PI;
const colors=['#ff5745','#6ef7ff','#e786ff'];
function ring(c,x,y,r,color,width=1){
  c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function ray(c,x,y,a,b,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function aura(c,f){
  const t=f.age-f.rageAt;
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<52;i++){
    const k=(t*(.45+i%6*.07)+i*.741)%1;
    const x=180+(i%2?1:-1)*(72+53*Math.sin(i*31)**2+17*Math.sin(8*k+i));
    const y=382-k*337;
    c.globalAlpha=(1-k)*.8;
    ray(c,x,y,x+9*Math.sin(i+t*5),y-15-i%5*11,i%3?'#fa2020':'#ff9525',2+i%4);
  }
  c.globalAlpha=.75;
  for(let i=0;i<12;i++){
    const a=i*tau/12+t*.55;
    c.beginPath();c.arc(180,196,142+4*Math.sin(t*6),a,a+.39);c.strokeStyle='#ff5723';c.lineWidth=3;c.stroke();
  }
  if(t<1){
    c.globalAlpha=1-t;
    for(let i=0;i<32;i++){
      const a=i*tau/32,r=65+t*(180+i%6*32);
      ray(c,180+r*.4*Math.cos(a),186+r*.4*Math.sin(a),180+r*Math.cos(a),186+r*Math.sin(a),'#ff812d',3);
    }
    ring(c,180,186,260*t,'#fff5a4',6);
  }
  c.restore();
}
export function weapons(c,f,rig){
  const t=f.age;
  c.save();
  if(f.shield>=0){
    const b=rig.get('core');
    c.fillStyle='#49faff20';c.strokeStyle='#74faff';c.lineWidth=2;
    c.beginPath();
    for(let j=0;j<6;j++){const a=j*tau/6+t*.6;c.lineTo(180+78*Math.cos(a),b.worldY+78*Math.sin(a));}
    c.closePath();c.fill();c.stroke();
    ring(c,180,b.worldY,83,'#52cfff80');
  }
  for(const [i,w] of f.wings.entries()){
    const side=i%2?1:-1,kind=i>>1,color=colors[kind],n=rig.get(w.id);
    const dx=side*[162,148,149][kind],dy=[-78,8,58][kind];
    const x=n.worldX+n.a*dx+n.c*dy,y=n.worldY+n.b*dx+n.d*dy;
    const elapsed=t-w.broken;
    if(elapsed<.55){
      c.save();c.globalAlpha=1-elapsed/.55;
      const ox=w.origin?.x??x,oy=w.origin?.y??y;
      ring(c,ox,oy,12+elapsed*83,color,2);
      for(let j=0;j<18;j++){
        const a=j*2.4,r=elapsed*(60+j*9);
        c.fillStyle=j%2?'#ffe78d':color;c.fillRect(ox+r*Math.cos(a),oy+r*Math.sin(a)+elapsed**2*160,4,5);
      }
      c.restore();
    }
    if(!w.hp)continue;
    w.x=x;w.y=y;
    const wait=w.next-t,fire=t-w.at;
    if(kind===1&&f.shield===i)ray(c,x,y,180,rig.get('core').worldY,color,2);
    if(kind!==1&&(wait<1.45||fire<.46)){
      const end=180+side*34;
      if(fire<.46){
        c.save();c.globalAlpha=1-fire/.46;
        for(const [size,col] of [[21,color+'66'],[9,color],[3,'#fff4db']])ray(c,x,y,end,380,col,size);
        ring(c,end,380,fire*145,color,4);c.restore();
      }else if(kind===0){
        c.setLineDash([6,5]);ray(c,x,y,end,380,color,2);c.setLineDash([]);
        ring(c,end,375,5+wait*14,color,2);
      }else{
        for(let j=0;j<3;j++){
          const k=Math.max(0,1-wait/(1+j*.2));
          const u=x+(end-x)*k+side*25*Math.sin(k*Math.PI),v=y+(380-y)*k;
          ray(c,u,v,u-side*6,v-31,color+'66',9);ray(c,u,v,u-side*4,v-24,'#ffe5ff',3);
        }
      }
    }
    ring(c,x,y,12,color,2);c.fillStyle='#180e22';c.fill();
    c.fillStyle=color;c.font='bold 13px system-ui';c.textAlign='center';c.fillText(w.hp,x,y+5);
    if(wait<1.45)ring(c,x,y,14+wait*5,color);
  }
  c.restore();
}

export function wrath(c,rig,beat,blocked){
  const a=rig.get('guard'),b=rig.get('tip');
  c.save();c.beginPath();c.rect(0,45,360,339);c.clip();
  c.globalCompositeOperation='lighter';
  for(const [w,col] of [[39,'#ff251526'],[23,'#ff451648'],[8,'#ffa129aa'],[3,'#fff9b3']])
    ray(c,a.worldX,a.worldY,b.worldX,b.worldY,col,w);
  if(beat>=0&&beat<.68||blocked<.48){
    const parry=blocked<.48,t=parry?blocked:beat;
    const tint=parry?'#6defff':'#ff7234';
    c.globalAlpha=1-Math.min(1,t/(parry ? .48 : .68));
    for(let k=0;k<3;k++){
      c.beginPath();c.ellipse(180,365,14+t*(320+k*140),8+t*(44+k*45),0,0,tau);
      c.strokeStyle=k?tint:'#fff9cd';c.lineWidth=5-k;c.stroke();
    }
    for(let i=0;i<28;i++){
      const angle=(i+.5)*Math.PI/28,d=t*(260+360*Math.sin(i*7)**2);
      const x=Math.cos(angle)*d,y=Math.sin(angle)*d;
      ray(c,180+x*.65,365-y*.65,180+x,365-y,i%4?tint:'#ffefae',i%3+1);
    }
  }
  c.restore();
}

