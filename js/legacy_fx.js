const tau=2*Math.PI;
function facet(c,color,...p){
  c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fill();
}
function ring(c,r,color,width=1,to=tau){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.arc(0,0,r,0,to);c.stroke();
}
function glow(c,r,color){
  const light=c.createRadialGradient(0,0,0,0,0,r);
  light.addColorStop(0,color+'bc');light.addColorStop(.4,color+'48');light.addColorStop(1,color+'00');
  c.fillStyle=light;c.fillRect(-r,-r,r*2,r*2);
}
function jewel(c,r,color){
  facet(c,'#fff3bd',0,-r,r*.78,0,0,r,-r*.78,0);
  facet(c,color,0,-r*.8,r*.6,0,0,r*.8,-r*.6,0);
  facet(c,'#32063499',0,0,r*.6,0,0,r*.8,-r*.6,0);
  facet(c,'#fff',0,-r*.6,1,-1,-r*.32,0);
}
function crest(c,type,t=0){
  if(type==='crown'){
    facet(c,'#ffbd32',-23,-11,-10,-3,0,-21,10,-3,23,-11,17,12,-17,12);
    facet(c,'#a94c11',-18,-4,-8,2,0,-12,8,2,18,-4,15,9,-15,9);
    c.fillStyle='#fff5ae';c.fillRect(-17,8,34,3);
    for(const i of [-1,1]){
      facet(c,'#fff1a8',i*22,-10,i*16,7,i*13,0);
      c.fillRect(i*21-2,-14,4,4);
    }
    jewel(c,9,'#ff3c27');
  }else if(type==='blade'){
    facet(c,'#5c309a',-7,-11,-7,22,0,34,7,22,7,-11);
    facet(c,'#c797ff',-5,-10,-5,20,0,32,5,20,5,-10);
    facet(c,'#fff',0,31,-4,18,0,-12,2,18);
    c.fillStyle='#ffcd6b';c.fillRect(-2,-26,4,16);
    facet(c,'#ffbf49',-16,-17,0,-11,16,-17,12,-9,0,-6,-12,-9);
    c.save();c.translate(0,-10);jewel(c,6,'#ad38ff');c.restore();
  }else if(type==='wings'){
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      c.save();c.scale(sign,1);c.translate(6,1);
      c.rotate(-.84+.65*i+.1*Math.sin(t*4+i));
      facet(c,'#19517e',0,-3,13,-6,31,-4,18,5,6,4);
      facet(c,'#91faff',1,-2,13,-5,31,-4,14,0);
      facet(c,'#fff',9,-4,30,-4,14,-2);
      facet(c,'#24afed',5,1,22,-1,15,3);
      c.fillStyle='#ffe7a0';c.fillRect(4,-2,3,3);c.restore();
    }
    jewel(c,7,'#42c8ff');
  }else{
    for(let i=0;i<8;i++){
      c.rotate(tau/8);facet(c,'#ff5e26',12,-4,20,-7,23,1,15,5);
      facet(c,'#ffe479',15,-4,20,-7,21,-4);
    }
    ring(c,13,'#ffbc59',2);jewel(c,12,'#ff3517');
  }
}
export function medallion(canvas,item){
  const c=canvas.getContext('2d');c.save();c.translate(60,60);c.scale(1.65,1.65);
  glow(c,36,item.color);ring(c,32,item.color);ring(c,29,'#fff4c577');
  for(let i=0;i<12;i++){c.rotate(tau/12);c.fillStyle=item.color;c.fillRect(28,-1,5,2);}
  c.scale(.8,.8);if(item.id==='imperial_blade')c.rotate(.52);
  crest(c,item.id.slice(9));c.restore();
}
export function drawLegacy(g,c){
  const r=g.run,l=r.legacy;
  if(!l||r.commander?.over||r.commander?.entry||r.trinity?.entry||r.awaitCourt)return;
  const y=g.groundY-54,t=g.reduceMotion?0:g.time;
  c.save();c.translate(180,y);
  if(g.hasRelic('imperial_wings')&&!l.spent){
    c.save();c.globalAlpha=.8;c.scale(1.7,1.25);crest(c,'wings',t);c.restore();
  }
  if(g.hasRelic('imperial_crown')&&r.hp<=2){
    c.save();c.translate(0,-44+2*Math.sin(t*3));glow(c,31,'#ffae24');c.scale(.66,.66);crest(c,'crown');c.restore();
  }
  if(g.hasRelic('imperial_heart')){
    c.save();c.translate(77,25);c.scale(.57,.57);glow(c,37,'#ff4823');crest(c,'heart');
    c.rotate(-Math.PI/2);
    for(let i=0;i<10;i++){ring(c,29,i<l.charge?'#fff08d':'#833540',5,.49);c.rotate(tau/10);}
    c.restore();
  }
  c.restore();
  for(const fx of l.fx){
    const a=fx.age,k=g.reduceMotion ? .22 : 1-(1-a)**3;
    const col={crown:'#ffbf26',wings:'#52e8ff',heart:'#ff522a',blade:'#b473ff'}[fx.type];
    c.save();c.translate(fx.x,fx.y);c.globalAlpha=(r.commander||r.trinity||r.boss?.hp ? .62 : 1)*(1-a*a)*(g.reduceMotion ? .58 : 1);
    if(fx.type==='blade'){
      c.rotate(fx.y<165?Math.PI+.47:.47);c.translate(0,g.reduceMotion?0:-220*Math.max(0,1-a*7)**3);
      glow(c,66,col);facet(c,'#a36aff80',-9,0,0,-320,9,0);
      facet(c,'#fffaff',-2,0,0,-240,2,0);
      c.save();c.translate(0,-44);c.scale(1.6,1.6);crest(c,'blade');c.restore();
      c.scale(1,.28);ring(c,65*k,col,4);ring(c,56*k,'#ffefbc',2);
    }else if(fx.type==='wings'){
      c.save();c.scale(1+3*k,1+2*k);crest(c,'wings',t);c.restore();
      for(let i=0;i<3;i++)ring(c,65+98*k-i*9,i===1?'#fff':col,2+i);
    }else if(fx.type==='heart'){
      glow(c,122,col);ring(c,310*k,'#ff5332aa',15);ring(c,306*k,'#ffefa5',3);
      c.save();c.rotate(t);c.scale(1.7,1.7);crest(c,'heart');c.restore();
      for(let i=0;i<24;i++){c.rotate(tau/24);facet(c,i%2?'#ffb33899':'#ff552677',30,-2,45+220*k,0,30,2);}
    }else{
      c.translate(0,-43);
      for(let j=-2;j<=2;j++){
        const x=j*15*k;
        facet(c,'#ffdd7966',x-3,0,x,-75*k+Math.abs(j)*17,x+3,0);
      }
      glow(c,55,col);c.scale(1,.47);ring(c,22+k*59,'#ffe584',2);
    }
    for(let i=0;i<20;i++){
      c.rotate(2.4);c.fillStyle=i%2?col:'#fffbd8';
      c.fillRect(9+k*(21+i*(fx.type==='heart'?10:3)),-1,3+i%6,2);
    }
    c.restore();
  }
}
