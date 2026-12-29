import { Verdict } from './verdict.js';
import { linkSquad, linked, guarding, onSquadKill } from './inquisitor_squad.js';
import { drawVerdict, drawShot } from './verdict_rig.js';
import { drawBalloonSymbol } from './sprites.js';

export function spawnVerdict(game){
  const r=game.run;
  if(!game.verdictRig || r.verdict || r.boss || r.wave<7 || r.wave%5!==2 ||
      r.waveSpawned!==Math.floor(r.waveQuota*(r.wave%10===7 && r.wave>=17 ? .57 : .5)))return false;
  r.verdict=new WaveVerdict(game);
  linkSquad(game);
  game.sfx.purifier('portal');
  game.vfx.floatText(game.w/2,game.groundY*.27,'MK-II · Phá V và ∧','#d8a0ff',14);
  return true;
}

class WaveVerdict extends Verdict {
  constructor(game){
    super('tactical');
    this.inWave=true;
    this.game=game;
    this.freeze=this.fall=this.magicDelay=0;
    if(game.hasCard('dark_pact'))this.layers=['v','V','v'];
    this.sync();
    this.start();
    this.position();
  }
  get active(){return !this.over;}
  enter(phase,seconds){
    if(this.enraged && phase==='reload')seconds*=.75;
    if(this.enraged && phase==='aim')seconds=Math.max(1.15,seconds*.9);
    super.enter(phase,seconds);
  }
  chooseShot(){
    if(this.covering && !this.desperate){
      return [this.barrier && this.drones.has('V')?'pierce':'split','Yểm trợ xung kích'];
    }
    return super.chooseShot();
  }
  beginAim(){
    const r=this.game.run;
    this.covering=linked(r) && !r.purifier.freeze && ['bash','dash'].includes(r.purifier.phase)
      && r.squad.covered!==r.purifier.sequence;
    if(this.covering)r.squad.covered=r.purifier.sequence;
    super.beginAim();
    // Offset simultaneous warnings without moving a deadline after the laser appears.
    const ally=this.game.run.purifier;
    if(ally && ['aim','bash','dash'].includes(ally.phase) && Math.abs(ally.remaining-this.left)<.75){
      this.duration=this.left=ally.remaining+.75;
    }
  }
  sync(){
    const r=this.game.run;
    this.hp=r.hp;
    this.barrier=Number(r.timers.barrier>0);
    this.mana=r.mana;
    this.lock=r.timers.spellLock;
  }
  position(){
    const g=this.game;
    this.x=g.w*.5+45*this.side+16*Math.sin(this.age*1.5);
    this.y=Math.max(158,g.groundY*.38)+5*Math.sin(this.age*3);
  }
  resolveShot(){
    const g=this.game,r=g.run;
    if(!this.pierce && r.timers.barrier>0){
      g.vfx.barrierHit(g.w/2);
      return;
    }
    if(g.settings.cheats.godMode)return;
    if(this.type==='emp'){
      r.timers.spellLock=Math.max(3,r.timers.spellLock);
      g.vfx.floatText(g.w/2,g.groundY-90,'EMP · Khóa phép 3s','#63deff',14);
    }
    g.damageCastle(this.type==='execute'?2:1);
  }
  step(game,dt){
    if(!this.active){
      this.fall+=dt;
      if(this.fall>=1.1)game.run.verdict=null;
      return;
    }
    this.sync();
    this.magicDelay=Math.max(0,this.magicDelay-dt);
    const frozen=Math.min(dt,this.freeze);
    this.freeze-=frozen;
    const prev=this.phase;
    const r=game.run;
    if(linked(r) && prev==='reload' && !this.followUp && !r.purifier.freeze &&
       ['dash','bash'].includes(r.purifier.phase) && r.squad.covered!==r.purifier.sequence){
      this.left=Math.min(this.left,.25);
    }
    this.update((dt-frozen)*(game.run.timers.slow>0 ? .35 : 1));
    this.position();
    if(prev!==this.phase){
      if(this.phase==='aim')game.sfx.tone(this.ammo.hz/3,.48,'triangle',.08,this.ammo.hz);
      if(this.phase==='fire'){
        const hz=this.ammo.hz;
        game.sfx.tone(hz,.3,this.type==='emp'?'sine':'sawtooth',.075,55);
        if(this.type==='execute')game.sfx.explode();
        if(this.type==='split')for(const ratio of [.8,1.2])game.sfx.tone(hz*ratio,.21,'triangle',.05,140);
      }
    }
  }
  drawHit(game,id,round){
    if(!this.active || !id)return false;
    const before=this.layers.length+this.drones.size;
    const counter=id==='gt' && this.phase==='aim' && this.round===round;
    const sweep=id==='h' && this.type==='split' && this.phase==='aim' && this.round===round;
    const msg=this.hit(id,round);
    const damage=before>this.layers.length+this.drones.size;
    if(!damage && !counter && !sweep)return false;
    game.addRage(counter && damage?25:damage?5:10);
    if(counter || !damage)game.vfx.floatText(this.x,this.y+66,msg,'#92eaff',12);
    this.impact();
    return true;
  }
  breakDrone(id){
    super.breakDrone(id);
    const node=this.game.verdictRig.get?.(id==='V'?'droneLeft':'droneRight');
    if(node?.visible)this.game.vfx.burst(node.worldX,node.worldY,id==='V'?'#ff536d':'#d487ff',12,120);
  }
  magic(game,power=1,ultimate=false){
    if(!this.active || (!ultimate && (this.magicDelay>0 || !this.drones.size)))return;
    if(!ultimate && guarding(game.run)){
      if(this.blockedUntil==null || this.age>=this.blockedUntil){
        this.blockedUntil=this.age+.6;
        game.vfx.floatText(this.x,this.y+48,'MK-I đỡ phép · Vẽ <','#b7ff80',12);
      }
      return;
    }
    if(!ultimate)this.magicDelay=1;
    for(let i=0;i<power && this.active;i++){
      if(this.drones.size)this.breakDrone(this.drones.values().next().value);
      else if(ultimate){
        this.layers.shift();
        this.enter(this.layers.length?'jam':'won',this.layers.length?1.25:0);
      }
    }
    this.impact();
  }
  impact(){
    const g=this.game,r=g.run;
    g.vfx.burst(this.x,this.y,'#da87ff',10,95);
    if(this.active){g.sfx.purifier('break');return;}
    const mult=r.timers.unicorn>0 && this.y<g.groundY*.62?2:1;
    r.score+=150*mult;
    g.addGold(35*mult,this.x,this.y);
    onSquadKill(g,'II');
    g.sfx.explode();
    g.vfx.ring(this.x,this.y,76,'#ffb661',.35);
  }
}

export function drawWaveVerdict(g,c,v){
  const rig=g.verdictRig,tx=g.w/2,ty=g.groundY-32;
  c.save();
  drawVerdict(c,rig,v,v.x,v.y,false,v.fall,.086,tx,ty);
  if(v.active){
    if(v.phase==='aim'||v.phase==='fire')drawShot(c,v,rig.get('muzzle'),tx,ty);
    for(const [id,key,color] of [['droneLeft','V','#ff7586'],['droneRight','caret','#d895ff'],['core',v.target,'#baff59']]){
      const n=rig.get(id);
      if(!key || !n.visible)continue;
      const x=n.worldX,y=n.worldY-(id==='core'?0:20);
      if(id!=='core' && v.phase==='aim'){
        const gun=rig.get('rifle');
        c.save();c.setLineDash([3,5]);c.lineDashOffset=-v.age*30;
        c.strokeStyle=color;c.lineWidth=1;
        c.beginPath();c.moveTo(x,n.worldY);c.lineTo(gun.worldX,gun.worldY);c.stroke();c.restore();
      }
      c.fillStyle='#111126';c.strokeStyle=color;c.lineWidth=2;
      c.beginPath();c.arc(x,y,12,0,Math.PI*2);c.fill();c.stroke();
      drawBalloonSymbol(c,g.recognizer,key,x,y,16,'#fff','#111126');
    }
    const aim=v.phase==='aim';
    const msg=v.freeze?'Đóng băng':aim?(v.left<=.25?'PERFECT >':(v.covering&&linked(g.run)?'Yểm trợ · ':'')+v.ammo.name+' · >')+' '+v.left.toFixed(1)+'s':
      guarding(g.run)?'Hộ tống · Vẽ <':v.enraged && v.phase==='reload'?'Cuồng nộ':
      v.phase==='jam'?'Choáng':v.followUp?'Liên kích':v.phase==='fire'?'Khai hỏa':'MK-II';
    c.font='bold 12px system-ui';c.textAlign='center';
    const width=c.measureText(msg).width+12;
    c.fillStyle='#090b1eef';c.fillRect(v.x-width/2,v.y-89,width,18);
    c.fillStyle=aim?v.ammo.color:'#ffd989';c.fillText(msg,v.x,v.y-76);
  }
  c.restore();
}
