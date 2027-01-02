import {damageBoss} from './enemies.js';

export const legacies=[
  {id:'imperial_crown',icon:'👑',name:'Vương Miện Hoàng Đế',color:'#ffcf52',desc:'Khi thành còn 1–2 tim, mỗi nét đánh trúng hồi thêm 5 Mana và 4% Nộ.'},
  {id:'imperial_blade',icon:'⚔️',name:'Mảnh Đại Kiếm',color:'#bd99ff',desc:'Mỗi 8 combo gọi kiếm chém 3 mục tiêu thấp nhất hoặc gây 1 sát thương lên boss.'},
  {id:'imperial_wings',icon:'🪽',name:'Lông Vũ Cơ Thần',color:'#6deaff',desc:'Sáu cánh máy chặn trọn đòn đầu tiên gây sát thương cho thành mỗi wave.'},
  {id:'imperial_heart',icon:'❤️‍🔥',name:'Trái Tim Hoàng Đế',color:'#ff835a',desc:'Tích 10 nét đánh trúng trong một wave để nổ toàn sân, đánh 1 bóng mỗi địch và gây 2 sát thương lên boss.'}
];
export const honors=[
  ['victory','Lật Đổ Đế Chế','Hạ MK-IV'],
  ['perfect','Thành Bất Bại','Hạ MK-IV mà thành không mất máu'],
  ['sovereign','Kẻ Diệt Hoàng Đế','Hạ MK-IV từ wave 50'],
  ['collection','Người Kế Vị','Sở hữu cả 4 Di Sản trong một ván']
];
export function awardHonors(g){
  const r=g.run;
  if(!r.imperialVictory||r.cheated)return [];
  const earned=g.meta.imperialHonors??=[];
  const conditions=[true,!r.legacy.hurt,r.wave>=50,legacies.every(l=>g.hasRelic(l.id))];
  const added=[];
  honors.forEach(([id,name],i)=>{
    if(conditions[i]&&!earned.includes(id)){earned.push(id);added.push(name);}
  });
  if(added.length)g.saveMeta();
  return added;
}
export function resetLegacy(r){
  r.imperialVictory=false;
  r.legacy={hurt:false,spent:false,charge:0,fx:[]};
}
function pulse(g,type,x=180,y=g.groundY-60){
  const fx=g.run.legacy.fx;
  if(fx.length>=12)fx.shift();
  fx.push({type,x,y,age:0});
}
export function intercept(g){
  const l=g.run.legacy;
  if(!l)return false;
  if(!l.spent&&g.hasRelic('imperial_wings')){
    l.spent=true;pulse(g,'wings');
    g.sfx.tone(295,.48,'triangle',.1,1175);
    g.vfx.floatText(180,g.groundY-122,'LỤC DỰC · ĐÃ CHẶN','#a5f9ff',14);
    return true;
  }
  l.hurt=true;
  return false;
}
function strike(g,nova){
  const r=g.run,court=[r.commander,r.trinity,r.verdict,r.purifier].find(p=>p?.active);
  const target=r.boss||court;
  if(nova)pulse(g,'heart',180,g.groundY*.58);
  if(target){
    if(!nova)pulse(g,'blade',target.x,target.y);
    if(r.boss)damageBoss(g,nova?2:1);
    else court.magic(g,nova?2:1,true);
  }
  if(nova||!target){
    const list=r.enemies.filter(e=>e.balloons.some(b=>b.type!=='trap')).sort((a,b)=>b.y-a.y);
    if(!nova&&!list.length)pulse(g,'blade',180,g.groundY*.48);
    for(const en of nova?list:list.slice(0,3)){
      const i=en.balloons.findIndex(b=>b.type!=='trap');
      if(i<0||!r.enemies.includes(en))continue;
      const b=en.balloons[i];
      if(!nova)pulse(g,'blade',en.x+b.ox,en.y+b.oy);
      g.damageBalloon(en,i,2,'spell');
    }
  }
  g.sfx.tone(nova?145:880,nova ? .8 : .32,'triangle',.15,nova?32:93);
  if(nova&&!g.reduceMotion)g.vfx.addShake(6);
}
export function legacyHit(g,previous){
  const r=g.run,l=r.legacy;
  if(!l)return;
  if(g.hasRelic('imperial_crown')&&r.hp<=2){
    r.mana=Math.min(100,r.mana+5);g.addRage(4);pulse(g,'crown');
    g.sfx.tone(660,.2,'sine',.055,990);
  }
  if(g.hasRelic('imperial_blade')){
    const triggers=Math.floor(r.combo/8)-Math.floor(previous/8);
    for(let n=0;n<triggers;n++)strike(g,false);
  }
  if(g.hasRelic('imperial_heart')&&++l.charge>=10){
    l.charge=0;strike(g,true);
  }
}
export function tickLegacy(r,dt){
  const fx=r.legacy?.fx;
  if(!fx)return;
  for(let i=fx.length-1;i>=0;i--)if((fx[i].age+=dt)>=1)fx.splice(i,1);
}
