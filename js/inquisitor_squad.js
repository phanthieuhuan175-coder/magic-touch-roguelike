// One encounter per paired wave. Keep the result after the first falling actor despawns.
export function linkSquad(game){
  const r=game.run;
  if(r.wave<17 || r.wave%10!==7 || !r.purifier?.active || !r.verdict?.active || r.squad)return;
  r.squad={first:null,paid:false,covered:-1};
  game.vfx.ring(r.verdict.x,r.verdict.y,58,'#b7ff80',.5);
}

export function linked(r){
  return !!(r.squad && !r.squad.first && r.purifier?.active && r.verdict?.active);
}

export function guarding(r){
  return linked(r) && r.purifier.phase==='shield' && !r.purifier.freeze;
}

export function onSquadKill(game,member){
  const r=game.run,s=r.squad;
  if(!s || s.paid || s.first===member)return;
  if(!s.first){
    s.first=member;
    const survivor=member==='I'?r.verdict:r.purifier;
    survivor.enraged=true;
    game.vfx.ring(survivor.x,survivor.y,63,'#ff6739',.45);
    game.vfx.floatText(survivor.x,survivor.y+48,'CUỒNG NỘ','#ff9861',14);
    return;
  }
  s.paid=true;
  r.score+=200;
  const gold=game.addGold(40);
  game.vfx.floatText(game.w/2,game.groundY*.46,'HẠ ĐỘI HÌNH · +200 điểm · +'+gold+' vàng','#ffe289',14);
  game.sfx.coin();
}

export function drawSquad(game,c){
  const r=game.run,p=r.purifier,v=r.verdict;
  c.save();
  if(linked(r)){
    const shield=guarding(r),support=v.covering && v.phase==='aim';
    c.strokeStyle=shield?'#b2ff65':support?'#ffb24b':'#ab8bff';
    c.globalAlpha=(shield||support) ? .85 : .46;
    c.lineWidth=shield?2:1.5;
    c.setLineDash([5,6]);c.lineDashOffset=-game.time*30;
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(v.x,v.y);c.stroke();
    if(shield){
      c.setLineDash([]);
      c.beginPath();
      for(let i=0;i<6;i++)c.lineTo(v.x+86*Math.cos(i*Math.PI/3),v.y+69*Math.sin(i*Math.PI/3));
      c.closePath();c.fillStyle='#afff6014';c.fill();c.stroke();
    }
  }else{
    const a=p?.active?p:v;
    if(a?.active && a.enraged){
      c.strokeStyle='#ff6b38';c.lineWidth=2;
      for(let i=0;i<6;i++){
        const start=game.time*2+i*Math.PI/3;
        c.beginPath();c.arc(a.x,a.y,49+3*Math.sin(game.time*8),start,start+.42);c.stroke();
      }
    }
  }
  c.restore();
}

