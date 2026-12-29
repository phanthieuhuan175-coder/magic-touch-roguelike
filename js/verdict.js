const ammo = {
  pierce: {name:'Xuyên giáp', color:'#ff536d', hz:1180, hint:'Phá V'},
  emp: {name:'EMP', color:'#54caff', hz:660, hint:'Khóa phép 3s'},
  split: {name:'Phân tách', color:'#d487ff', hz:940, hint:'Vẽ — phá chùm'},
  execute: {name:'Hành quyết', color:'#ffd552', hz:280, hint:'2 sát thương'}
};
const cycle=Object.keys(ammo);
export class Verdict {
  constructor(mode='auto') {
    this.mode=mode;
    this.mana=50;
    this.counters=0;
    this.selected=null;
    this.reason='';
    this.side=0;
    this.destination=0;
    this.lock=0;
    this.cooldown=0;
    this.hp = 3;
    this.barrier = 1;
    this.drones = new Set(['V','caret']);
    this.layers = ['O','Z','O'];
    this.round = 0;
    this.followUp = false;
    this.destroyed = new Map();
    this.age = 0;
    this.enter('ready', 0);
  }
  enter(phase, seconds) {
    this.phase = phase;
    this.left = seconds;
    this.duration = seconds;
  }
  get over() { return ['won','lost'].includes(this.phase); }
  get type() {
    if(this.mode==='tactical' && this.selected)return this.selected;
    if(this.mode==='tactical')return this.drones.has('V')?'pierce':'split';
    if(!this.drones.size)return this.followUp?'emp':'split';
    const id=this.mode==='auto'?cycle[Math.max(0,this.round-1)%4]:this.mode;
    return id==='pierce'&&!this.drones.has('V')?'emp':id;
  }
  get ammo(){return ammo[this.type];}
  get pierce() { return this.type==='pierce'; }
  get tactical(){return this.mode==='tactical';}
  get canShield(){return this.left>0 && this.hp>0 && !this.barrier && !this.lock && !this.cooldown && (!this.tactical||this.mana>=40);}
  shield(){
    if(!this.canShield)return false;
    this.barrier=1;
    if(this.tactical)this.mana-=40;
    this.cooldown=6;
    return true;
  }
  get desperate() { return !this.drones.size && !this.over; }
  get interference() {
    return this.drones.has('caret') && this.phase === 'aim' &&
      this.duration - this.left > .28 && this.left > .5;
  }
  breakDrone(id) {
    this.drones.delete(id);
    this.destroyed.set(id,this.age);
    if(this.tactical)this.destination=id==='V'?1:-1;
    this.enter('jam',Math.max(.85,this.phase==='jam'?this.left:0));
  }
  get target() { return this.drones.size ? null : this.layers[0]; }
  start() { if (this.phase === 'ready') this.enter('reload', 1.5); }
  // Commit at laser onset. Casting a shield during aim cannot change this shot.
  chooseShot(){
    if(this.desperate)return this.followUp?['emp','Liên kích · Khóa phép']:['split','Liên kích · Phá khiên'];
    if(this.barrier){
      if(this.drones.has('V') && this.selected!=='pierce')return ['pierce','Phát hiện khiên'];
      return ['split','Bắn chùm để phá khiên'];
    }
    if(this.hp<=2 && this.selected!=='execute')return ['execute','Thành yếu · Kết liễu'];
    if(this.mana>=70 && !this.lock && this.selected!=='emp')return ['emp','Mana cao · Khóa phép'];
    return ['split','Gây áp lực'];
  }
  beginAim(){
    this.round++;
    if(this.tactical)[this.selected,this.reason]=this.chooseShot();
    let duration=this.type==='execute'?3:this.followUp?1.15:this.drones.has('V')?1.6:2.2;
    if(this.tactical && this.counters>=2){
      const delay=this.counters%2===0;
      duration=Math.max(1.15,duration+(delay ? .45 : -.2));
      this.reason+=delay?' · Giữ ngắm':' · Bắn sớm';
    }
    this.enter('aim',duration);
  }
  resolveShot(){
    if (!this.pierce && this.barrier) this.barrier--;
    else {
      if(this.type==='emp')this.lock=3;
      this.hp=Math.max(0,this.hp-(this.type==='execute'?2:1));
    }
  }
  update(dt) {
    while (dt > 0 && this.left > 0) {
      const step = Math.min(dt, this.left);
      this.age += step;
      if(this.tactical){
        if(!this.inWave)this.mana=Math.min(100,this.mana+5*step);
        this.side+=(this.destination-this.side)*-Math.expm1(-4*step);
      }
      this.lock=Math.max(0,this.lock-step);
      this.cooldown=Math.max(0,this.cooldown-step);
      this.left -= step;
      dt -= step;
      if (this.left > 1e-9) break;
      if (this.phase === 'reload') {
        this.beginAim();
      } else if (this.phase === 'aim') {
        this.counters=0;
        this.resolveShot();
        this.enter('fire', .35);
      } else if (!this.hp) this.enter('lost', 0);
      else {
        this.followUp = this.desperate && this.phase==='fire' && !this.followUp;
        this.enter('reload', this.followUp ? .42 : this.desperate ? 1.65 : 1.35);
      }
    }
  }
  hit(id, round) {
    if (!this.left || !this.hp || !id) return;
    if(id==='h' && this.type==='split' && this.phase==='aim' && round===this.round){
      this.counters++;
      this.enter('jam',1.25);
      return 'Đã phá cả ba đầu đạn';
    }
    if (id === 'gt' && this.phase === 'aim' && round === this.round) {
      const perfect = this.left <= .25000001;
      this.counters++;
      this.enter('jam', 1.25);
      if (!perfect) return 'Đã ngắt bắn';
      if (this.drones.size) this.breakDrone(this.drones.values().next().value);
      else this.layers.shift();
      if (!this.layers.length) this.enter('won',0);
      return 'PERFECT · Phản đạn';
    }
    if (this.drones.has(id)) {
      this.breakDrone(id);
      return id==='V' ? 'Đã khóa đạn xuyên khiên' : 'Đã phá ngụy trang';
    }
    if (id === this.target) {
      this.layers.shift();
      if (!this.layers.length) this.enter('won',0);
      return 'Phá một lớp giáp';
    }
    return 'Nét chưa khớp';
  }
}


