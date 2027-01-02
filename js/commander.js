export const keys=['V','h','caret','v','O','Z','V','O','Z','caret','h','O'];
export class Commander{
  hp=12; castle=5; age=0; left=5; allies=[true,true,true]; counter=0; flash=0;
  get phase(){return this.hp>8?1:this.hp>4?2:3;}
  get speed(){return this.phase===1&&this.allies[1]?1.25:1;}
  get over(){return !this.hp||!this.castle;}
  get warning(){return this.phase===3&&this.left<=3;}
  get symbol(){return this.warning?['gt','lt','gt'][this.counter]:keys[12-this.hp];}
  get period(){return [0,5,4,5.5][this.phase];}
  hit(id){
    if(this.over||id!==this.symbol)return false;
    if(this.warning){
      if(++this.counter===3){this.counter=0;this.left=this.period;this.flash=-.4;}
      return true;
    }
    const old=this.phase;
    this.hp--;
    if(old!==this.phase)this.left=this.period;
    return true;
  }
  dismiss(i){
    if(this.over||this.phase!==1||!this.allies[i])return false;
    this.allies[i]=false;
    return true;
  }
  tick(dt){
    if(this.over)return;
    this.age+=dt;
    this.flash=Math.sign(this.flash)*Math.max(0,Math.abs(this.flash)-dt);
    this.left-=dt*this.speed;
    if(this.left>1e-8)return;
    this.resolveAttack();
  }
  resolveAttack(){
    const [knight,,bishop]=this.allies;
    const damage=this.phase===3?3:this.phase===1&&knight?2:1;
    if(this.phase===1&&bishop)this.hp=Math.min(12,this.hp+1);
    this.castle=Math.max(0,this.castle-damage);
    this.flash=.55;this.counter=0;this.left=this.period;
  }
}

// Campaign-independent Seraphim trial. Each emitter owns its damage and cooldown.
export const wingIds=['upperL','upperR','middleL','middleR','lowerL','lowerR'];
export class Seraphim extends Commander{
  wings=wingIds.map((id,i)=>({id,hp:2,next:[3,8,4.8,9.8,5.9,10.9][i],at:-10,broken:-10}));
  rageAt=Infinity;
  shield=-1;
  parry=-10;
  get rage(){return this.age>=this.rageAt;}
  get phase(){return this.rage?4:super.phase;}
  get period(){return this.rage?2.8:super.period;}
  get warning(){return this.rage?this.left<=1:super.warning;}
  get symbol(){return this.rage?(this.warning?'gt':keys[12-this.hp]):super.symbol;}
  breakWing(i){
    const w=this.wings[i];
    if(this.over||!w?.hp)return false;
    w.hp--;w.broken=this.age;
    if(!w.hp&&this.shield===i)this.shield=-1;
    if(this.wings.every(a=>!a.hp)){
      this.rageAt=this.age;this.counter=this.flash=0;
      this.left=3.6;this.allies.fill(false);
    }
    return true;
  }
  hit(id){
    if(this.over||id!==this.symbol)return false;
    if(this.warning&&this.rage){
      this.left=this.period;this.flash=-.4;this.parry=this.age;return true;
    }
    if(!this.warning&&this.shield>=0){
      const i=this.shield;this.shield=-1;this.parry=this.age;
      return this.breakWing(i);
    }
    return super.hit(id);
  }
  tick(dt){
    if(this.over)return;
    if(this.rage){
      this.age+=dt;this.left-=dt;
      this.flash=Math.sign(this.flash)*Math.max(0,Math.abs(this.flash)-dt);
      if(this.left<=1e-8){
        this.left=this.period;this.castle=Math.max(0,this.castle-2);this.flash=.55;
      }
      return;
    }
    const left=this.left;
    super.tick(dt);
    if(this.over)return;
    for(const [i,w] of this.wings.entries()){
      if(!w.hp)continue;
      if(i!==2&&i!==3&&(this.warning||this.left>left||this.flash>0||this.left<1.05)){
        w.next=Math.max(w.next,this.age+1.55);
      }
      if(this.age+1e-8<w.next)continue;
      if(i===2||i===3){
        if(this.shield>=0)continue;
        this.shield=i;
      }else{
        this.castle--;
        for(const other of this.wings)if(!other.id.startsWith('middle'))other.next=Math.max(other.next,this.age+1.7);
      }
      w.at=this.age;w.next=this.age+10;
      if(this.over)break;
    }
  }
}


// Successful armor strokes feed the reactor. A rupture is a single-use opening.
export class Imperial extends Seraphim{
  energy=0; exposed=0; overload=0; pulse=-10;
  get heat(){return this.overload>0?3:Math.min(2,Math.floor(this.energy/33));}
  hit(id){
    const hp=this.hp;
    if(!super.hit(id))return false;
    if(this.hp<hp&&!this.over&&!this.overload){
      this.pulse=this.age;
      this.energy+=25;
      if(this.energy>=100)this.exposed=this.overload=1.8;
    }
    return true;
  }
  tick(dt){
    if(this.over)return;
    const left=this.left;
    this.exposed=Math.max(0,this.exposed-dt);
    this.overload=Math.max(0,this.overload-dt);
    if(!this.overload&&this.energy===100)this.energy=0;
    super.tick(dt);
    if(this.left>left&&!this.over)this.exposed=Math.max(this.exposed,1.15);
  }
  pierce(){
    if(!this.exposed||this.over)return false;
    const old=this.phase;
    this.hp=Math.max(0,this.hp-(this.overload?2:1));
    this.energy=this.overload=this.exposed=this.counter=0;
    if(old!==this.phase)this.left=this.period;
    return true;
  }
}


export const arsenal={
  cleave:['Đế Vương Trảm',['gt']],
  volley:['Lục Dực Thiên Phạt',['V','caret']],
  fort:['Thánh Thành Bất Diệt',['lt']],
  rain:['Vạn Kiếm Quy Tông',['h','v']],
  chains:['Xiềng Xích Đế Quốc',['Z']],
  final:['Phán Quyết Tối Thượng',['gt','lt','gt']]
};
const cycles=[null,['volley','fort','chains'],['cleave','rain','chains'],['final']];
export class Emperor extends Imperial{
  round=0; layers=0; bound=0; impact=null; chosen=null;
  get live(){return this.wings.filter(w=>w.hp).length;}
  get skill(){
    if(this.rage)return 'cleave';
    const cycle=cycles[this.phase];
    const id=this.chosen??cycle[this.round%cycle.length];
    if(id==='fort'&&!this.wings.slice(2,4).some(w=>w.hp))return 'cleave';
    if(id==='rain'&&!this.wings.slice(4).some(w=>w.hp))return 'cleave';
    return id;
  }
  get warning(){return this.left<=(this.rage?1:this.skill==='final'?3:2);}
  get sequence(){return arsenal[this.skill][1];}
  get symbol(){return this.warning?this.sequence[this.counter]:super.symbol;}
  support(damage){
    if(this.phase===1&&this.allies[2])this.hp=Math.min(12,this.hp+1);
    return damage&&this.phase===1&&this.allies[0]?damage+1:damage;
  }
  practice(id){
    this.chosen=id;this.hp=id==='final'?4:['rain','cleave'].includes(id)?8:12;
    this.age=2;this.left=this.period;
    for(const w of this.wings)w.next+=8;
  }
  next(){
    this.counter=0;this.chosen=null;this.round++;
  }
  breakWing(i){
    const old=this.skill;
    if(!super.breakWing(i))return false;
    if(!this.wings[i].hp&&(i===2||i===3))this.layers=Math.max(0,this.layers-1);
    if(old!==this.skill){this.counter=0;this.left=Math.max(2,this.left);}
    if(this.rage)this.layers=this.bound=0;
    return true;
  }
  hit(id){
    if(this.over||this.symbol!==id)return false;
    if(this.warning){
      if(++this.counter===this.sequence.length){
        this.next();this.flash=-.4;this.parry=this.age;this.left=this.period;this.exposed=1.15;
      }
      return true;
    }
    if(this.layers){this.layers--;return true;}
    const old=this.phase,ok=super.hit(id);
    if(old!==this.phase){this.chosen=null;this.round=this.counter=0;}
    return ok;
  }
  pierce(){
    const old=this.phase,ok=super.pierce();
    if(old!==this.phase){this.chosen=null;this.round=this.counter=0;}
    return ok;
  }
  resolveAttack(){
    const id=this.skill;
    this.impact={id,at:this.age,live:this.live,heat:this.energy};
    let damage=1;
    if(id==='fort'){this.layers=this.wings.slice(2,4).filter(w=>w.hp).length;damage=0;}
    if(id==='chains'){this.bound=2.5;damage=0;}
    if(id==='volley')damage=this.live>=4?2:1;
    if(id==='rain')damage=this.wings.slice(4).filter(w=>w.hp).length;
    if(id==='final')damage=Math.min(3,1+Math.floor(this.live/3)+Number(this.energy>=75));
    damage=this.support(damage);

    this.castle=Math.max(0,this.castle-damage);
    this.next();this.flash=.55;this.left=this.period;
  }
  tick(dt){
    if(this.over)return;
    this.bound=Math.max(0,this.bound-dt);
    const left=this.left;
    super.tick(dt);
    if(this.rage&&this.left>left)this.impact={id:'cleave',at:this.age};
  }
}



const ranks={
  recruit:{delay:1.2,memory:6,bias:.65,rest:2},
  veteran:{delay:.45,memory:12,bias:1.4,rest:1.35},
  sovereign:{delay:0,memory:18,bias:2,rest:1}
};
export class Dominion extends Emperor{
  history=[]; streak=0; lastSkill=null; orders=[]; reason='';
  ready=[0,0,0]; combo=false; forced=false; repairs=0;
  constructor(rank='veteran'){
    super();
    this.rank=ranks[rank]??ranks.veteran;
    this.plan();this.left=this.period;
  }
  get speed(){return this.orders[1]==='aim'&&!this.warning?1.25:1;}
  get period(){return super.period+(this.rage?0:this.rank.delay);}
  get seconds(){
    const window=this.skill==='final'?3:2;
    return this.speed===1?this.left:window+(this.left-window)/this.speed;
  }
  get canCommand(){return this.phase<=2&&!this.over;}
  tick(dt){
    const before=this.age;
    super.tick(dt);
    if(this.canCommand&&this.left>2.65&&this.ready.some(at=>before<at&&at<=this.age))this.assign();
  }
  get rainReady(){return this.wings[4].hp||this.wings[5].hp;}
  get fortReady(){return this.wings[2].hp||this.wings[3].hp;}
  weakness(id){
    const seq=arsenal[id][1];
    return this.history.reduce((sum,h,i)=>sum+(seq.includes(h.key)?(h.ok?-.5:1)*(i+1)/this.history.length:0),0);
  }
  plan(){
    this.orders=[null,null,null];
    if(!this.canCommand){
      this.chosen=null;this.combo=false;
      this.reason=this.rage?'Cuồng nộ · Đấu kiếm':'Dồn năng lượng vào đại kiếm';
      return;
    }
    const follow=(this.combo||this.lastChain&&this.bound>0)&&this.rainReady;
    this.combo=false;
    const defend=this.energy>=75&&!this.layers&&this.fortReady&&this.lastSkill!=='fort';
    const candidates=this.phase===1?['volley','fort','chains','cleave','rain']:['cleave','rain','chains','fort','volley'];
    let best=-Infinity;
    for(const id of candidates){
      if(id==='rain'&&!this.rainReady||id==='fort'&&(!this.fortReady||this.layers))continue;
      let score=3-candidates.indexOf(id)*.45+this.rank.bias*Math.min(2,this.weakness(id));
      if(this.lastSkill===id)score-=5;
      if(this.penultimate===id)score-=1.5;
      if(id==='volley'&&this.live<4)score-=2;
      if(id==='fort'&&this.energy<50)score-=1;
      if(id==='chains'&&this.rainReady&&this.streak>=2)score+=4;
      if(this.castle<=2&&['rain','volley','cleave'].includes(id))score+=1.5;
      if(score>best){best=score;this.chosen=id;}
    }
    if(follow)this.chosen='rain';
    else if(defend)this.chosen='fort';
    this.reason=follow?'Nối xiềng xích với mưa kiếm':defend?'Bảo vệ lõi sắp quá tải':
      this.weakness(this.chosen)>.35?'Khai thác nét thường sai':this.streak>=2?'Đổi nhịp sau phản đòn':'Điều phối đội hình';
    this.assign();
  }
  assign(){
    const ready=i=>this.allies[i]&&this.ready[i]<=this.age;
    if(!this.canCommand){this.orders.fill(null);return;}
    const offensive=['cleave','rain','volley'].includes(this.skill);
    this.orders[0]=ready(0)?(this.energy>=50||this.streak>=2?'cover':offensive?'bash':null):null;
    this.orders[1]=ready(1)?(this.skill==='chains'?'bind':'aim'):null;
    this.orders[2]=ready(2)&&this.hp<(this.phase===1?12:8)&&this.repairs<2?'repair':null;
  }
  practice(id){
    super.practice(id);this.forced=true;this.orders.fill(null);
    this.reason='Luyện tập · '+arsenal[id][0];
    if(this.canCommand)this.assign();
  }
  dismiss(i){
    if(!this.canCommand||!this.allies[i])return false;
    this.allies[i]=false;this.orders[i]=null;return true;
  }
  support(damage){
    if(this.orders[0]==='bash'&&damage)damage++;
    if(this.orders[0]==='cover')this.layers=Math.max(1,this.layers);
    if(this.orders[1]==='bind')this.bound+=.6;
    if(this.orders[2]==='repair'){
      this.hp=Math.min(this.phase===1?12:8,this.hp+1);this.repairs++;
    }
    return damage;
  }
  next(){
    const id=this.skill,landed=this.impact?.at===this.age&&this.impact.id===id;
    this.penultimate=this.lastSkill;
    this.lastSkill=id;this.streak=landed?0:this.streak+1;
    this.lastChain=landed&&id==='chains';
    this.combo=landed&&id==='chains'&&!!this.rainReady;
    this.orders.forEach((order,i)=>{if(order)this.ready[i]=this.age+[6,5,9][i];});
    for(const w of this.wings)w.next=Math.max(w.next,this.age+.35+this.rank.rest);
    super.next();this.forced=false;this.plan();
  }
  resolveAttack(){
    const id=this.skill,comboEnd=this.lastChain&&id==='rain';super.resolveAttack();
    if(id==='chains'&&this.skill==='rain'){
      this.left=3.25+this.rank.delay;
      this.bound+=this.rank.delay;
    }
    if(comboEnd)this.left+=this.rank.rest;
  }
  afterChange(old){
    if(old!==this.phase){
      this.forced=false;this.combo=false;this.plan();
      if(!this.rage)this.left=this.period;
    }else if(this.canCommand&&!this.warning&&!this.forced&&this.left>2.65){
      this.plan();
    }
  }
  hit(id){
    if(this.over)return false;
    const old=this.phase,expected=this.symbol,wasWarning=this.warning;
    const ok=super.hit(id);
    this.history.push({key:expected,ok});
    if(this.history.length>this.rank.memory)this.history.shift();
    if(!wasWarning)this.afterChange(old);
    return ok;
  }
  breakWing(i){
    const old=this.phase,id=this.skill;
    if(!super.breakWing(i))return false;
    if(old!==this.phase)this.afterChange(old);
    else if(this.skill!==id){
      this.chosen='cleave';this.reason='Mất cánh · Chuyển sang đại kiếm';
      this.assign();
    }else if(!this.forced&&!this.warning&&this.left>2.65)this.plan();
    return true;
  }
  pierce(){
    const old=this.phase;
    if(!super.pierce())return false;
    this.afterChange(old);return true;
  }
}

