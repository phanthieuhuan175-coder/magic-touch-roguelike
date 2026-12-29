import {Verdict} from './verdict.js';
import {combatRules} from './purifier_combat.js';

export const rites=['seal','distort','sanctuary','repair'];
const protocols=[
  {id:'purge',name:'Đại Thanh Trừng',members:[0,1,2],keys:['gt','lt']},
  {id:'fort',name:'Pháo Đài Thánh Chiến',members:[0,2],keys:['lt']},
  {id:'sentence',name:'Bản Án Tuyệt Đối',members:[1,2],keys:['gt']}
];
export class BishopTrial {
  constructor(trinity=false){
    this.linkIn=trinity?3:Infinity;
    this.rotation=this.guard=this.emp=0;
    this.gunner=new Verdict('tactical');
    this.link=this.flash=null;
    this.party=[
      {name:'MK-I',keys:['V','h','V'],hp:3,period:6,next:6},
      {name:'MK-II',keys:['caret','v','caret'],hp:3,period:7,next:9},
      {name:'MK-III',keys:['O','Z','O','Z'],hp:4,period:9,next:12}
    ];
    this.hp=5;
    this.age=this.ward=this.lock=this.noise=this.lastWill=0;
    this.cool={bolt:0,shield:0};
    this.uses={bolt:0,shield:0};
    this.plan=null;
    this.previous=null;
    this.index=0;
    this.seals=[null,null,null]; // null while active, otherwise time of destruction
    this.charge=0;
    this.ritual=2.8;
    this.effect={type:'bless',at:0};
    this.message='Phá giáp bằng ký hiệu trên bóng';
    this.until=0;
  }
  get bishop(){return this.party[2];}
  get strength(){return this.seals.filter(t=>t===null).length;}
  breakSeal(i){
    if(this.over||!this.bishop.hp||this.seals[i]!==null)return false;
    this.seals[i]=this.age;
    if(!this.strength&&this.link?.id==='purge')this.finishLink(true);
    if(!this.strength)this.charge=0;
    this.tell(this.strength?'Vỡ ấn · Di ngôn còn '+this.strength*2+'s':'Đã vô hiệu hóa Di ngôn');
    return true;
  }
  get allies(){return this.party.slice(0,2).filter(a=>a.hp);}
  destroyDrone(key){
    if(this.over||!this.party[1].hp||!this.gunner.drones.has(key))return false;
    this.gunner.breakDrone(key);
    if(!this.gunner.drones.size&&this.link?.id==='sentence')this.finishLink(true);
    this.tell(this.gunner.drones.size?'Đã phá một drone':'Đã vô hiệu hóa Bản Án');
    return true;
  }
  startLink(){
    for(let i=0;i<3;i++){
      const n=(this.rotation+i)%3,p=protocols[n];
      if(p.id==='sentence'&&!this.gunner.drones.size)continue;
      if(!p.members.every(j=>this.party[j].hp)||(!this.strength&&n===0))continue;
      this.rotation=(n+1)%3;
      this.link={...p,at:this.age,step:0};
      if(p.id==='sentence'){
        const g=this.gunner;
        g.hp=this.hp;g.barrier=Number(!!this.shield);
        g.mana=this.liveMana??this.charge*100;g.lock=this.emp;
        g.beginAim();
        this.link.ammo=g.type;
        this.link.keys=[g.type==='split'?'h':g.pierce?'V':'gt'];
      }
      return;
    }
    this.linkIn=Infinity;
  }
  finishLink(broken){
    const p=this.link;
    this.link=null;this.linkIn=5;
    this.flash={...p,at:this.age,broken,held:this.age-p.at};
    if(broken){this.tell('Đã phá liên kết');return;}
    if(p.id==='fort')this.guard=combatRules.shield;
    const pierce=p.ammo==='pierce';
    if(this.shield&&!pierce){
      this.shield=false;this.flash.blocked=true;this.tell('Khiên chặn '+p.name);return;
    }
    if(pierce)this.shield=false;
    if(p.ammo==='emp')this.emp=3;
    const damage=p.id==='purge'||p.ammo==='execute'?2:1;
    this.hp=Math.max(0,this.hp-damage);
    this.tell(p.name+' · −'+damage+' máu');
  }
  get over(){return !this.hp || !this.party.some(a=>a.hp);}
  get solo(){return !!this.bishop.hp&&!this.party[0].hp&&!this.party[1].hp;}
  get desperate(){return this.strength===1;}
  choose(){
    if(this.solo)return 'strike';
    const allies=this.allies;
    if(this.previous!=='repair'&&allies.some(a=>a.hp===1))return 'repair';
    // Cover the opening of an ally's attack, not an attack that has already landed.
    if(this.previous!=='sanctuary'&&allies.some(a=>{
      const delay=a.next-this.ritual;
      return delay>=-1e-8&&delay<=1.9;
    }))return 'sanctuary';
    if(this.desperate)return this.previous==='seal'?'distort':'seal';
    const base=rites[this.index%4];
    if(base==='sanctuary'&&base===this.previous)return 'distort';
    if(base==='repair'&&!allies.some(a=>a.hp<a.keys.length))return 'seal';
    return base;
  }
  get rite(){return this.bishop.hp?(this.plan?.type??this.choose()):null;}
  get sealTarget(){
    if(this.plan)return this.plan.target;
    if(this.uses.bolt===this.uses.shield)return this.index%8===0?'bolt':'shield';
    return this.uses.bolt>this.uses.shield?'bolt':'shield';
  }
  nextRite(type){
    this.previous=type;
    this.plan=null;
    this.index++;
    this.ritual=this.desperate?3:3.8;
  }
  attack(name){
    if(this.shield){this.shield=false;this.tell('Khiên đỡ đòn '+name);}
    else {this.hp--;this.tell(name+' · Thành mất 1 máu');}
  }
  tell(msg){this.message=msg;this.until=this.age+1.15;}
  key(a){return a.keys[a.keys.length-a.hp];}
  repair(amount=1){
    const a=this.allies.filter(a=>a.hp<a.keys.length).sort((a,b)=>a.hp-b.hp)[0];
    this.effect.target=this.party.indexOf(a);
    if(a){const n=Math.min(amount,a.keys.length-a.hp);a.hp+=n;this.tell('Sửa giáp '+a.name+' +'+n);}
    else this.tell('Không có giáp cần sửa');
  }
  cast(){
    const bonus=this.charge>=1-1e-9?1:0;
    if(bonus)this.charge=0;
    this.effect={type:this.rite,at:this.age,boosted:!!bonus};
    switch(this.rite){
      case 'seal':
        this.sealed=this.sealTarget;
        this.lock=4+bonus;this.tell('Phong ấn '+(this.sealed==='bolt'?'Sét':'Khiên'));break;
      case 'distort': this.noise=3+bonus;this.tell('Đọc nét trắng trong bóng');break;
      case 'sanctuary': this.ward=3+bonus;this.tell('Thánh vực · Vẽ < để phá');break;
      case 'repair': this.repair(1+bonus);break;
      case 'strike': this.attack('Phán quyết');break;
    }
    this.nextRite(this.effect.type);
    if(this.effect.type==='strike'&&bonus)this.ritual-=.5;
  }
  update(dt){
    while(dt>0&&!this.over){
      const step=Math.min(dt,.05);
      dt-=step;this.age+=step;
      for(const k of ['ward','noise','lock','lastWill','guard','emp'])this[k]=Math.max(0,this[k]-step);
      for(const k in this.cool)this.cool[k]=Math.max(0,this.cool[k]-step);
      // A formation attack occupies the entire squad. Freeze regular attacks and rites.
      if(!this.link&&(this.linkIn-=step)<=1e-9&&this.ritual>1.5)this.startLink();
      if(this.link){
        if(this.age-this.link.at>=3-1e-9)this.finishLink(false);
        continue;
      }
      if(this.bishop.hp){
        this.charge=Math.min(1,this.charge+step*this.strength/18);
        this.ritual-=step;
        // Commit before the interrupt window so a late input cannot swap the warning.
        if(!this.plan&&this.ritual<=1.5)this.plan={type:this.choose(),target:this.sealTarget};
        if(this.ritual<=1e-9)this.cast();
        if(!this.hp)break;
      }
      for(const a of this.party){
        if(!a.hp||(a===this.bishop&&this.solo))continue;
        a.next-=step*(this.lastWill?1.5:1);
        if(a.next<=1e-9){
          this.attack(a.name);
          a.next=a.period;
          if(!this.hp)break;
        }
      }
    }
  }
  damage(a){
    if(!a.hp || (this.ward && a!==this.bishop))return false;
    if(this.guard&&a===this.bishop)return false;
    a.hp--;
    if(!a.hp&&this.link?.members.includes(this.party.indexOf(a)))this.finishLink(true);
    if(!this.party[0].hp)this.guard=0;
    if(!a.hp && a===this.bishop){
      this.effect={type:'will',at:this.age};
      this.noise=this.lock=this.ward=0;
      this.lastWill=this.allies.length?2*this.strength:0;
      if(this.lastWill){
        this.repair();
        this.tell('Di ngôn · Đồng đội tăng tốc '+this.lastWill+' giây');
      }else{
        this.effect.target=-1;
        this.tell('Di ngôn không kích hoạt');
      }
    }
    return true;
  }
  hit(id){
    if(this.over||!id)return;
    if(this.link&&id===this.link.keys[this.link.step]){
      if(++this.link.step===this.link.keys.length)this.finishLink(true);
      return true;
    }
    if(id==='lt'&&this.guard){this.guard=0;this.tell('Đã phá Pháo Đài');return true;}
    if(id==='lt'&&this.ward){this.ward=0;this.tell('Đã phá Thánh vực');return true;}
    if(!this.link&&id==='gt'&&this.rite&&this.ritual<=1.5){
      this.effect={type:'interrupt',at:this.age};
      this.nextRite(this.rite);this.tell('Đã ngắt nghi thức');return true;
    }
    const a=this.party.find(a=>a.hp&&this.key(a)===id);
    if(a&&this.damage(a))return true;
    this.tell(a?(this.guard?'Vẽ < phá Pháo Đài':'Vẽ < phá Thánh vực'):'Nét chưa khớp');return false;
  }
  available(id){
    return !this.over && !this.emp && !this.cool[id] && !(this.lock&&this.sealed===id) && !(id==='shield'&&this.shield);
  }
  spell(id){
    if(!this.available(id))return false;
    this.uses[id]++;
    if(id==='shield')this.shield=true;
    else for(const a of this.party)this.damage(a);
    this.cool[id]=id==='bolt'?8:6;
    return true;
  }
}

