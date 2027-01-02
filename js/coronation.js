import {Dominion,keys} from './commander.js';
import {drawCourt} from './commander_view.js';
import {combatPose,drawCommander} from './commander_rig.js';
import {drawPose} from './animation.js';
import {drawPurifier} from './purifier.js';
import {drawVerdict} from './verdict_rig.js';
import {drawBishop} from './bishop_rig.js';
import {finaleLength} from './reactor.js';
import {readCoreStroke} from './purifier_cores.js';

export const imperialWave=n=>n>=40&&n%10===0;
const allowed=new Set([...keys,'gt','lt']);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const duration=6.4;
export class Coronation extends Dominion{
  entrance=0; death=0; freeze=0; magicDelay=0;
  view={previous:-10,transition:-10,impactAt:-10};
  constructor(game){
    super(game.run.wave>=50?'sovereign':'veteran');
    this.castle=game.run.hp;
    if(game.reduceMotion)this.entrance=duration-1.4;
    this.layout(game);
  }
  layout(game){
    this.scale=Math.min(1,(game.groundY-94)/470);
    this.top=game.groundY-470*this.scale-8;
  }
  get entry(){return this.entrance<duration;}
  get active(){return !this.entry&&!this.over;}
  get x(){return 180;}
  get y(){return this.top+175*this.scale;}
  near(x,y,r){return this.active&&Math.hypot(x-this.x,y-this.y)<r+32*this.scale;}
  skip(){this.entrance=duration;}
  intro(game,dt){
    const t=this.entrance;
    this.entrance=Math.min(duration,t+dt);
    if(game.reduceMotion)return;
    for(const [at,hz,end,len] of [[0,65,98,2],[1,98,392,1.3],[1.88,920,55,.38],[2.25,132,28,1.3],[3.55,73,147,1],[4,147,147,1.6],[4.12,220,220,1.5],[4.24,294,294,1.5]]){
      if(t<=at&&this.entrance>at){
        game.sfx.tone(hz,len,'triangle',.1,end);
        if(at===2.25){game.sfx.explode();game.vfx.addShake(9);}
      }
    }
  }
  accepts(p){return this.active&&(!this.bound||Math.abs(p.x-180)<=136*this.scale);}
  input(game,pts,tap){
    if(!this.accepts(pts[0]))return false;
    const x=180+(pts[0].x-180)/this.scale,y=(pts[0].y-this.top)/this.scale;

    const old=this.phase;
    if(tap){
      const p=this.view.corePoint;
      if(this.exposed&&p&&Math.hypot(x-p.x,y-p.y)<28)this.pierce();
      else{
        let best=22,index=-1;
        this.wings.forEach((w,i)=>{
          const d=Math.hypot(w.x-x,w.y-y);
          if(w.hp&&d<best){best=d;index=i;}
        });
        if(index>=0){this.breakWing(index);this.wings[index].origin={x,y};}
        else{
          const i=this.allies.findIndex((a,i)=>a&&Math.hypot(x-70-i*110,y-330)<34);
          if(i<0||!this.dismiss(i))return false;
        }
      }
      game.sfx.purifier('break');
    }else{
      const id=readCoreStroke(game.recognizer,pts,allowed);
      if(id!==this.symbol)return false;
      this.hit(id);game.sfx.pop(4);
    }
    if(this.phase!==old){this.view.transition=this.age;this.view.impactAt=-10;}
    return true;
  }
  magic(game,amount=1,ultimate=false){
    if(!this.active||(!ultimate&&this.magicDelay>0))return;
    this.magicDelay=.55;
    for(let i=0;i<amount&&this.hp;i++){
      if(this.layers)this.layers--;
      else if(this.shield>=0)this.shield=-1;
      else{
        const old=this.phase;
        this.hp--;
        if(old!==this.phase){
          this.counter=this.round=0;this.chosen=null;this.afterChange(old);
          this.view.transition=this.age;
        }
      }
    }
    game.vfx.ring(this.x,this.y,52,'#ffde8a',.32);
  }
  step(game,dt){
    const r=game.run;
    this.layout(game);
    if(!this.hp){
      if(!this.death)game.sfx.tone(90,2.55,'triangle',.13,870);
      if(this.death<2.6&&this.death+dt>=2.6)game.sfx.explode();
      this.death+=dt;
      if(this.death>=finaleLength&&!this.paid){
        this.paid=true;r.imperialVictory=true;r.score+=1200;game.addGold(200);
      }
      return this.paid;
    }
    const before=this.age;
    this.castle=r.hp;
    this.magicDelay=Math.max(0,this.magicDelay-dt);
    const frozen=Math.min(this.freeze,dt);
    this.freeze-=frozen;
    this.tick((dt-frozen)*(r.timers.slow>0 ? .35 : 1));
    if(this.impact?.at>before){
      this.view.impactAt=this.age;
      if(this.impact.id==='final')game.sfx.explode();
    }
    if(this.castle<r.hp){
      if(r.timers.barrier>0)game.vfx.barrierHit(180);
      else if(!game.settings.cheats.godMode)game.damageCastle(r.hp-this.castle);
      this.castle=r.hp;
    }
    return false;
  }
}

const drones=new Set();
function officer(g,c,i,x,y,t,bow,order){
  c.save();c.translate(x,y+10*bow);c.scale(1,1-.24*bow);c.rotate((1-i)*.21*bow);
  if(i===0)drawPurifier(c,g.purifierRig,bow||order?'guard':'idle',bow ? .5 : t,0,0,63,false,null,true,bow);
  if(i===1)drawVerdict(c,g.verdictRig,{age:t,phase:'ready',duration:3,left:3,drones,ammo:{color:'#ff98fb'}},0,0,false,0,.054,80,60);
  if(i===2)drawBishop(c,g.bishopRig,0,0,69,t,order?1:0,false,'bless',order?1:0);
  c.restore();
}
export function drawCoronation(g,c,f){
  f.layout(g);
  c.save();c.translate(180*(1-f.scale),f.top);c.scale(f.scale,f.scale);
  const rig=g.commanderRig;
  if(f.entry)ceremony(g,c,rig,f);
  else drawCourt(c,rig,f,f.view,g.sfx,g.reduceMotion,
    (i,x,y,cmd)=>officer(g,c,i,x,y,f.age,0,cmd),
    {ending:f.hp?null:{actor:f,t:f.death}});
  c.restore();
}
function ceremony(g,c,rig,f){
  const t=g.reduceMotion?5.45:f.entrance,tau=Math.PI*2;
  const open=smooth((t-.72)/1.2),rise=smooth((t-4.7)/1.1);
  const sky=c.createRadialGradient(180,170,4,180,170,310);
  sky.addColorStop(0,'#ffae52');sky.addColorStop(.38,'#96142b');sky.addColorStop(1,'#080614');
  c.globalAlpha=clamp(t*2);c.fillStyle=sky;c.fillRect(-120,-350,600,850);
  c.save();c.translate(180,164);c.scale(.02+.98*open,1);
  for(let j=0;j<3;j++){
    c.rotate((j===1?-1:1)*t*.27);
    const r=118+14*j;
    c.strokeStyle=['#ffdb80','#ff754c','#ffbc5a'][j];c.lineWidth=j===1?3:1;
    for(let i=0;i<48;i++){
      c.rotate(tau/48);c.beginPath();c.arc(0,0,r,0,.117);c.stroke();
      c.fillStyle=i%4?'#ffcb7099':'#fff2ad';
      c.fillRect(r,-1,i%4?4:15,2);
      if(j===2&&i%8===0){
        c.beginPath();c.moveTo(r+4,-8);c.lineTo(r+30,0);c.lineTo(r+4,8);c.closePath();c.stroke();
      }
    }
  }
  c.restore();
  for(let i=0;i<84;i++){
    c.fillStyle=i%3?'#ffcc76':'#ff5935';
    c.fillRect(i*71%360,444-(i*37+t*(24+i%54))%460,2,2+i%4);
  }
  for(const w of f.wings)rig.get(w.id).hidden=false;
  if(t>=1.85&&t<3.8){
    combatPose(rig,180,165,242,t,1,0,'guard',-3);
    const blade=new Map([...rig.order].filter(([id,n])=>id==='sword'||n.parent===rig.get('sword')));
    c.save();c.translate(0,-400*(1-clamp((t-1.85)/.4)**2));drawPose(c,blade);c.restore();
  }
  if(t>=2.25){
    const k=clamp((t-2.25)/.78);
    c.save();c.globalAlpha=1-k;c.strokeStyle='#fff4ad';c.lineWidth=7-6*k;
    c.beginPath();c.ellipse(180,280,250*k,44*k,0,0,tau);c.stroke();
    c.fillStyle='#ffebb3';c.fillRect(180-54*(1-k),-80,108*(1-k),360);c.restore();
  }
  if(t>=2.65){
    c.save();c.globalAlpha=smooth((t-2.65)/.3);
    combatPose(rig,180,165,242,t,1,0,'entry',t-3.8);
    // The blade stays planted until the descending hands meet its grip.
    const blade=rig.get('sword');
    const visible=blade.visible;
    if(t<3.8)for(const node of rig.order.values()){
      if(node===blade||node.parent===blade)node.visible=false;
    }
    drawCommander(c,rig,1,false);
    blade.visible=visible;c.restore();
  }
  for(let i=0;i<3;i++){
    c.save();c.globalAlpha=smooth((t-i*.16)/.5);
    officer(g,c,i,180+(i-1)*(83+27*rise),318+12*rise,t,smooth((t-.55)/.62)*(1-rise),false);
    c.restore();
  }
  c.textAlign='center';c.fillStyle='#0b0716ed';c.fillRect(0,378,360,92);
  c.fillStyle='#ffcc78';c.font='bold 11px system-ui';c.fillText('◆   I M P E R I A L   ·   M K   I V   ◆',180,397);
  c.fillStyle='#fff0c2';c.font='bold 19px system-ui';
  c.fillText(t<3.8?'LỄ ĐĂNG QUANG':'TỔNG CHỈ HUY BÀI TRỪ DỊ GIÁO',180,424,334);
  c.fillStyle='#ff4938';c.fillRect(28,433,304*smooth((t-3.8)/1),3);
  c.font='12px system-ui';c.fillStyle='#ffe7bc';c.fillText('Chạm để bỏ qua',180,456);
}
