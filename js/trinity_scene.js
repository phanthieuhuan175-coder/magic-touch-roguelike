import {drawPurifier} from './purifier.js';
import {drawVerdict} from './verdict_rig.js';
import {drawBishop} from './bishop_rig.js';

const colors=['#adff66','#e089ff','#ffcf59'];
const points=[[86,277],[274,277],[180,125]];
const tau=Math.PI*2;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>1-(1-clamp(x))**3;

export function beginEntry(f,members,reduce){
  f.entry={age:0,members,reduce,duration:reduce ? .8 : 1.95+.42*(members.length-1)};
}
export function advanceEntry(game,f,dt){
  const e=f.entry;
  const old=e.age;
  e.age+=dt;
  if(!e.reduce){
    e.members.forEach((i,j)=>{
      const at=.18+j*.42;
      if(old<at&&e.age>=at)game.sfx.tone([147,220,294][i],.55,'triangle',.10,[294,440,588][i]);
    });
    const at=e.duration-.65;
    if(old<at&&e.age>=at)game.sfx.tone(392,.55,'sine',.11,98);
  }
  if(e.age>=e.duration)f.entry=null;
}
function arc(c,r,a,b,col,w){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,a,b);c.stroke();
}
function caption(c,y,title,sub){
  const g=c.createLinearGradient(5,0,355,0);
  for(const [stop,color] of [[0,'#100c2100'],[.2,'#100c21f5'],[.8,'#100c21f5'],[1,'#100c2100']])g.addColorStop(stop,color);
  c.fillStyle=g;c.fillRect(5,y-24,350,52);
  c.fillStyle='#d69e48';c.fillRect(42,y-24,276,1);c.fillRect(42,y+27,276,1);
  c.textAlign='center';c.font='bold 18px system-ui';c.fillStyle='#ffdf90';c.fillText(title,180,y,320);
  c.font='bold 12px system-ui';c.fillStyle='#f8edff';c.fillText(sub,180,y+18,320);
}
function gate(c,x,y,t,i){
  const k=ease(t/.35)*clamp((1.58-t)*2);
  if(!k)return;
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(t*(i===1?-1:1));
  const color=colors[i],r=i===2?67:53;
  const g=c.createRadialGradient(0,0,0,0,0,r+23);
  g.addColorStop(0,'#fffdec');g.addColorStop(.34,'#19102e');g.addColorStop(.69,color+'ba');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-94,-94,188,188);
  arc(c,r,0,tau,color,2);
  for(let j=0;j<12;j++){
    c.rotate(tau/12);arc(c,r+6,0,.39,j%3?color:'#fffbd8',j%3?2:4);
    c.fillStyle=color;c.fillRect(r-6,-1,13,2);
    const d=r+50*(1-(t+j*.27)%1);
    c.fillRect(d,-1,3,3);
  }
  c.restore();
}
function soldier(c,f,i,x,y,t,fall=0){
  if(i===0)drawPurifier(c,f.team.knight,fall?'fall':'guard',fall?fall+.24:t,x,y,94,false,null,true,fall?0:clamp(t*2));
  else drawVerdict(c,f.team.marksman,{age:t,phase:fall?'jam':'ready',duration:1,left:1-fall,
    drones:f.gunner.drones,ammo:f.gunner.ammo},x,y,false,fall,.082,180,390);
}
export function entrance(game,c,f){
  const {age,members,reduce,duration}=f.entry;
  const sync=clamp((age-duration+.92)/.32);
  c.save();c.globalAlpha=clamp((duration-age)*4);
  c.fillStyle='#090825aa';c.fillRect(-60,-150,480,620);
  if(members.length===3&&(sync||reduce)){
    c.save();c.globalAlpha*=reduce ? .5 : sync;c.lineWidth=2;
    for(let i=0;i<3;i++){
      const [x,y]=points[i],[u,v]=points[(i+1)%3];
      c.strokeStyle=colors[i];c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      if(!reduce)for(let j=0;j<5;j++){
        const k=(age*1.4+j/5)%1;c.fillStyle='#fff4cc';c.fillRect(x+(u-x)*k,y+(v-y)*k,4,4);
      }
    }
    c.translate(180,217);
    const radius=reduce?28:sync*40;
    c.rotate(reduce?0:age*1.4);
    arc(c,radius,0,tau,'#ffdf89',2);
    const glow=c.createRadialGradient(0,0,0,0,0,radius+6);
    glow.addColorStop(0,'#fffddd');glow.addColorStop(.32,'#ffb52a99');glow.addColorStop(1,'#ffb52a00');
    c.fillStyle=glow;c.fillRect(-46,-46,92,92);
    for(let j=0;j<6;j++){
      c.rotate(tau/6);
      arc(c,radius+5,.08,.87,colors[j%3],2);
      c.strokeStyle='#fff0a9';c.lineWidth=1.5;
      c.beginPath();c.moveTo(0,-radius);c.lineTo(.866*radius,radius/2);c.stroke();
    }
    c.restore();
  }
  c.restore();
  members.forEach((i,j)=>{
    const t=reduce?1.6:age-j*.42;
    if(t<0)return;
    const [x,y]=points[i],dx=[-45,45,0][i],dy=i===2?-42:-70;
    if(!reduce)gate(c,x+dx*.48,y+dy*.48,t,i);
    const k=ease((t-.18)/.84);
    if(!k)return;
    c.save();c.translate(x+dx*(1-k),y+dy*(1-k));c.scale(.24+.76*k,.24+.76*k);c.translate(-x,-y);
    if(i===2)drawBishop(c,game.bishopRig,x,y,140,t,k,false,'bless',k);
    else soldier(c,f,i,x,y,t);
    c.restore();
  });
  caption(c,10,'BÀI TRỪ DỊ GIÁO',members.length===3?'T R I N I T Y   P R O T O C O L':members.map(i=>f.party[i].name).join('   ◆   '));
  c.textAlign='center';c.font='bold 12px system-ui';c.fillStyle='#fff0c7';c.fillText('Chạm để bỏ qua',180,345);
}
export function aftermath(game,c,f){
  for(let i=0;i<2;i++){
    if(f.fallen[i]==null)continue;
    const t=f.age+f.tail-f.fallen[i];
    if(t>=1)continue;
    const [x,y]=points[i];
    c.save();c.globalAlpha=1-t;
    soldier(c,f,i,x,y,t,game.reduceMotion?0:t+.001);
    c.restore();
  }
  if(!f.reward)return;
  c.save();
  if(!game.reduceMotion)for(let j=0;j<32;j++){
    const t=f.tail,v=(j%8)*35+90;
    c.fillStyle=colors[j%3];c.fillRect(180+Math.cos(j*2.4)*v*t,234-v*t+192*t*t,3,6);
  }
  caption(c,215,f.count===3?'TAM VỊ ĐÃ BỊ HẠ':'ĐÃ HẠ GIÁM MỤC',f.reward);
  c.restore();
}
