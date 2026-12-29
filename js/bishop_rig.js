import {createPose,positionPose,drawPose} from './animation.js';

export function bishopSkeleton(layers){
  const parts=[{id:'root'}];
  for(const item of [...layers].reverse()){
    const parent=layers.find(p=>p.id===item.parent);
    parts.push({...item,x:item.x-(parent?.x??627),y:item.y-(parent?.y??627)});
  }
  for(let i=0;i<3;i++)parts.push({id:'halo'+i,parent:'root',y:-125});
  return createPose({parts});
}

export async function loadBishop(){
  const folder=new URL('../assets/enemies/inquisitor/bishop/parts/',import.meta.url);
  const atlas=new Image();
  atlas.src=new URL('bishop_atlas.png',folder).href;
  const [layers]=await Promise.all([fetch(new URL('bishop_rig.json',folder)).then(r=>r.json()),atlas.decode()]);
  for(const part of layers){
    const [x,y,w,h]=part.rect;
    const image=document.createElement('canvas');
    image.width=w;image.height=h;
    image.getContext('2d').drawImage(atlas,x,y,w,h,0,0,w,h);
    part.image=image;
  }
  return bishopSkeleton(layers);
}

export function poseBishop(pose,x,y,size,t,cast){
  const n=id=>pose.get(id),breath=Math.sin(t*2.3);
  n('body').y=breath*5;
  n('head').angle=.03*Math.sin(t*1.5)-.085*cast;
  n('head').y=cast*10;
  n('mitre').angle=.008*Math.sin(t*2);
  n('leftArm').angle=.045*breath+.43*cast;
  n('palm').angle=.08*Math.sin(t*3)-.26*cast;
  n('rightArm').angle=-.055*breath-.57*cast;
  n('staff').angle=-n('rightArm').angle+.025*Math.sin(t*2)+.075*cast;
  n('tabard').angle=.035*Math.sin(t*2.1);
  n('lining').angle=.018*Math.sin(t*2-.7);
  for(const [side,k] of [['Left',-1],['Right',1]]){
    n('robe'+side).angle=.021*Math.sin(t*2+k*.7)-k*.022*cast;
    n('boot'+side).angle=k*.045*breath;
    n('boot'+side).y=k*9*Math.sin(t*2);
  }
  for(let i=0;i<3;i++)n('halo'+i).angle=t*[.48,-.72,1.05][i]+cast*(i===1?-1:1);
  positionPose(pose,x,y,size/1254);
}

export function drawBishop(c,pose,x,y,size,t,cast,debug,rite='',power=0){
  poseBishop(pose,x,y,size,t,cast);
  const arm=pose.get('rightArm'),staff=pose.get('staff');
  if(rite==='sanctuary'){
    arm.angle+=.32*power;staff.angle-=.32*power;
    pose.get('body').y+=48*power;
  }else if(rite==='interrupt'){
    arm.angle-=.44*power;staff.angle+=.66*power;
    pose.get('head').angle+=.18*power;
  }else if(rite==='bless'||rite==='will'){
    pose.get('leftArm').angle+=.22*power;
    staff.angle+=.15*power;
  }
  if(power)positionPose(pose,x,y,size/1254);
  const scale=size/1254;
  for(let i=0;i<3;i++){
    const a=pose.get('halo'+i);
    c.save();c.translate(a.worldX,a.worldY);
    c.rotate(a.angle+(rite==='distort'?-power*4:power)*(i===1?-1:1));
    c.strokeStyle=['#ffdb79','#b1ed75','#fff2b2'][i];
    c.fillStyle=c.strokeStyle;
    c.lineWidth=size/110;
    const radius=size*(.425+i*.049)*(1+power*(rite==='will'?-.54:.1));
    for(let j=0;j<12;j++){
      c.rotate(Math.PI/6);
      c.beginPath();c.arc(0,0,radius,0,.43);c.stroke();
      c.fillRect(radius-size*.013,-size*.012,size*.035,size*.024);
    }
    c.restore();
  }
  // Joint backing only at the overlaps hidden in the flat reference.
  for(const [id,r] of [['head',61],['leftArm',51],['rightArm',52],['palm',32],['grip',42],['tabard',65],['bootLeft',43],['bootRight',43]]){
    const a=pose.get(id);
    c.fillStyle='#24182a';c.beginPath();c.arc(a.worldX,a.worldY,r*scale,0,Math.PI*2);c.fill();
  }
  drawPose(c,pose);
  if(cast){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=cast*.62;
    for(const id of ['core','crystal','palm']){
      const a=pose.get(id),r=size*.095;
      const light=c.createRadialGradient(a.worldX,a.worldY,0,a.worldX,a.worldY,r);
      light.addColorStop(0,'#e1ff64');light.addColorStop(1,'#aaff0000');
      c.fillStyle=light;c.fillRect(a.worldX-r,a.worldY-r,r*2,r*2);
    }
    c.restore();
  }
  if(debug)for(const a of pose.values()){
    if(!a.parent)continue;
    c.lineWidth=1;c.strokeStyle='#6bffff';c.beginPath();c.moveTo(a.parent.worldX,a.parent.worldY);
    c.lineTo(a.worldX,a.worldY);c.stroke();
    c.fillStyle='#ff677f';c.fillRect(a.worldX-2,a.worldY-2,5,5);
  }
}
