import {BishopTrial} from './bishop.js';
import {drawProtocol,drawSeals,satellite} from './bishop_fx.js';
import {drawTeam} from './trinity_rig.js';
import {SPELLS} from './config.js';
import {entrance,aftermath} from './trinity_scene.js';

const symbols={gt:'>',lt:'<',V:'V',caret:'∧',h:'—',v:'|',Z:'Z',O:'O'};
const names={seal:'Phong ấn',distort:'Nhiễu',sanctuary:'Thánh vực',repair:'Sửa giáp',strike:'Phán quyết'};
const spellName=id=>SPELLS.find(s=>s.id===id)?.name||id;
export function formationFor(wave,elite=false){
  if(wave===20)return [2];
  if(wave===23)return [0,2];
  if(wave===26)return [1,2];
  if(wave>=30&&wave%5===0)return [0,1,2];
  if(wave>=35&&elite&&wave%5===3)return [0,1,2];
  return null;
}

// This encounter uses the run's HP, mana and barrier. Never serialize a live rig.
export class BishopWave extends BishopTrial{
  constructor(game,members){
    super(true);
    const r=game.run;
    this.equipped=r.equippedSpells;
    this.count=members.length;
    if(r.wave===20)this.ritual=3.6;
    this.fallen=[];
    this.party.forEach((a,i)=>{if(!members.includes(i))a.hp=0;});
    if(game.hasCard('dark_pact'))this.bishop.keys=['h','V','v','caret'];
    this.team={knight:game.purifierRig,marksman:game.verdictRig,targets:[]};
    this.freeze=this.magicDelay=this.tail=0;
    this.spellUses=new Map();
    this.linkIn=members.length===1?Infinity:3;
    this.gunner.mana=r.mana;
    this.hp=r.hp;
    this.message=members.includes(1)?'Chạm ấn và drone · Vẽ nét trắng phá giáp':'Chạm ấn · Vẽ nét trắng phá giáp';
    this.until=2.5;
    this.layout(game);
  }
  layout(game){
    this.scale=Math.min(1,(game.groundY-104)/405);
    this.top=game.groundY-405*this.scale;
    this.left=180*(1-this.scale);
  }
  get active(){return this.party.some(a=>a.hp);}
  damage(a){
    const hit=super.damage(a);
    if(hit&&!a.hp)this.fallen[this.party.indexOf(a)]=this.age;
    return hit;
  }
  near(x,y,radius){
    return this.party.some((a,i)=>a.hp&&Math.hypot(x-this.left-[86,274,180][i]*this.scale,y-this.top-(i===2?125:277)*this.scale)<=radius);
  }
  get x(){return this.bishop.hp?180:this.left+(this.party[1].hp?274:86)*this.scale;}
  get y(){return this.top+(this.bishop.hp?125:277)*this.scale;}
  get sealTarget(){
    if(this.plan)return this.plan.target;
    return [...this.equipped].sort((a,b)=>(this.spellUses.get(b)||0)-(this.spellUses.get(a)||0))[0];
  }
  locked(id){return this.active&&((this.lock>0&&id===this.sealed)||this.emp>0);}
  cast(){
    super.cast();
    if(this.effect.type==='seal')this.tell('Khóa '+spellName(this.sealed));
  }
  tap(pos){
    if(!this.active)return false;
    const x=(pos.x-this.left)/this.scale,y=(pos.y-this.top)/this.scale;
    for(const d of this.team.targets)if(Math.hypot(x-d.x,y-d.y)<21&&this.destroyDrone(d.key))return true;
    for(let i=0;i<3;i++){
      const s=satellite(i,this.age,this.seals);
      if(Math.hypot(x-s.x,y-s.y)<24&&this.breakSeal(i))return true;
    }
    return false;
  }
  magic(game,amount=1,ultimate=false){
    if(!this.active||(!ultimate&&this.magicDelay>0))return;
    if(ultimate&&this.link)this.finishLink(true);
    this.magicDelay=.45;
    for(let i=0;i<amount&&this.active;i++){
      if(this.bishop.hp&&this.strength)this.breakSeal(this.seals.indexOf(null));
      else if(this.party[1].hp&&this.gunner.drones.size)this.destroyDrone(this.gunner.drones.values().next().value);
      else this.damage(this.bishop.hp&&!this.guard?this.bishop:this.allies[0]);
    }
    game.vfx.ring(this.x,this.y,52,'#ffde8a',.32);
  }
  step(game,dt){
    const r=game.run;
    this.layout(game);
    if(this.flash!==this.playedFlash){
      this.playedFlash=this.flash;
      if(this.flash?.broken)game.sfx.purifier('break');
    }
    if(this.effect.type==='will'&&!this.willStarted){
      this.willStarted=true;
      game.sfx.tone(130,.6,'triangle',.14,990);
    }
    if(this.willStarted&&!this.burst&&this.age+this.tail-this.effect.at>=.55){
      this.burst=true;
      game.sfx.explode();
    }
    if(!this.active){
      if(!this.paid){
        this.paid=true;
        const units=this.count+(r.timers.unicorn>0?1:0);
        const score=150*units+(this.count===3?200:0);
        r.score+=score;
        const gold=game.addGold(30*units+(this.count===3?40:0));
        game.sfx.coin();
        this.reward='+'+score+' điểm · +'+gold+' vàng';
      }
      this.tail+=dt;
      return this.tail>=Math.max(1.45,this.effect.type==='will'?2.45-this.age+this.effect.at:0);
    }
    const frozen=Math.min(this.freeze,dt);
    this.freeze-=frozen;
    this.magicDelay=Math.max(0,this.magicDelay-dt);
    this.shield=r.timers.barrier>0;
    this.hp=r.hp;
    this.liveMana=r.mana;
    const oldLink=this.link,oldFlash=this.flash;
    this.update((dt-frozen)*(r.timers.slow>0 ? .35 : 1));
    if(this.link!==oldLink&&this.link)game.sfx.tone(110,2.8,'sine',.06,660);
    if(this.flash!==oldFlash)game.sfx.explode();
    if(!this.shield&&r.timers.barrier>0)game.vfx.barrierHit(180);
    if(this.hp<r.hp&&!game.settings.cheats.godMode)game.damageCastle(r.hp-this.hp);
    this.hp=r.hp;
    return false;
  }
}

export function drawBishopWave(game,c,f){
  f.layout(game);
  c.save();c.translate(f.left,f.top);c.scale(f.scale,f.scale);
  if(f.entry){entrance(game,c,f);c.restore();return;}
  const p=f.link||f.flash,dt=p?f.age-p.at+f.tail:Infinity;
  const visible=f.link||dt<1.35,t=visible?dt+(f.link?0:3):0;
  if(visible)drawProtocol(c,p,t);
  drawSeals(c,f);
  drawTeam(c,f.team,game.bishopRig,f,visible?p:null,t,f.age-f.effect.at+f.tail,false,game.reduceMotion);
  aftermath(game,c,f);
  const label=(s,x,y,color='#fff',size=13)=>{
    c.font='bold '+size+'px system-ui';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#0a0a20';
    c.strokeText(s,x,y,350);c.fillStyle=color;c.fillText(s,x,y,350);
  };
  f.party.forEach((a,i)=>{
    if(!a.hp)return;
    const x=[86,274,180][i],y=i===2?125:277,bx=i===2?252:x,by=i===2?112:218;
    const col=(i===2?f.guard:f.ward)?'#71ffdc':'#ffd37c';
    if(f.noise)label(symbols[f.key(a)],bx+15*Math.sin(f.age*13),by+7,'#ed81ff',22);
    c.beginPath();c.arc(bx,by,17,0,Math.PI*2);c.fillStyle='#141329';c.fill();
    c.strokeStyle=col;c.lineWidth=2;c.stroke();label(symbols[f.key(a)],bx,by+7,'white',21);
    for(let j=0;j<a.keys.length;j++){
      c.fillStyle=j<a.hp?'#b4ff63':'#493e55';c.fillRect(x+12*(j-a.keys.length/2),y+63,10,4);
    }
    if(!f.link&&!(i===2&&f.solo))label(a.name+' · '+(a.next/(f.lastWill?1.5:1)).toFixed(1)+'s',x,y+82,col,12);
  });
  if(f.active){
    const title=f.link?p.name+' · '+(3-dt).toFixed(1)+'s':f.rite?
      (f.rite==='seal'?'Khóa '+spellName(f.sealTarget):names[f.rite])+' · '+f.ritual.toFixed(1)+'s'+(f.ritual<=1.5?' · Vẽ >':''):
      f.lastWill?'Di ngôn · '+f.lastWill.toFixed(1)+'s':'Hạ đồng đội còn lại';
    const hint=f.link?'Phá liên kết · Vẽ '+p.keys.slice(p.step).map(k=>symbols[k]).join(' rồi '):
      f.guard||f.ward?'Vẽ < phá khiên':f.emp?'EMP · Khóa phép':f.lock?'Khóa '+spellName(f.sealed)+' · '+f.lock.toFixed(1)+'s':
      f.age<f.until?f.message:f.bishop.hp?'Ấn '+f.strength+'/3 · Năng lượng '+Math.floor(100*f.charge)+'%':'Vẽ nét trắng phá giáp';
    label(title,180,21,f.freeze?'#82edff':'#ffe28a',16);
    label(hint,180,-3,'#fff0b7',14);
  }
  c.restore();
}
