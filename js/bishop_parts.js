// Front-to-back masks in the original 1254px design space.
export const cuts = [
 ['crystal','staff',978,195,[973,142,1018,170,1018,223,987,251,963,251,935,217,935,165]],
 ['grip','staff',973,524,[910,469,1003,470,1047,495,1023,574,962,578,918,561]],
 ['staff','rightArm',973,524,[866,0,1130,0,1173,372,1017,459,1077,1217,946,1239,927,1052,949,778,943,579,950,421,778,277,781,99]],
 ['palm','leftArm',241,462,[142,298,320,298,335,424,280,457,258,474,185,449]],
 ['core','body',630,485,[600,414,661,414,703,453,703,515,660,558,600,558,553,516,553,452]],
 ['mitre','head',630,255,[416,0,806,0,782,234,721,329,690,283,629,260,565,286,536,329,435,266]],
 ['head','body',627,375,[511,231,732,229,716,317,687,348,656,385,602,385,563,351,534,323]],
 ['leftArm','body',362,527,[125,407,310,414,346,484,370,527,355,587,327,626,261,598,170,557]],
 ['rightArm','body',866,536,[814,496,873,490,933,480,961,592,903,654,851,631,822,570]],
 ['bootLeft','body',511,1104,[432,1121,497,1090,560,1117,581,1254,417,1254]],
 ['bootRight','body',747,1104,[689,1111,758,1097,808,1121,823,1254,682,1254]],
 ['tabard','body',629,637,[565,620,632,655,689,618,690,932,636,1026,559,914]],
 ['robeLeft','body',456,535,[330,489,449,523,522,501,515,790,454,928,478,1097,315,1171,176,912,293,809,219,618]],
 ['robeRight','body',802,535,[738,495,816,519,879,490,854,626,956,666,966,1126,790,1190,760,898,734,774]],
 ['lining','body',628,677,[441,831,554,733,702,739,827,858,876,1169,403,1169]],
 ['body','root',627,627,[0,0,1254,0,1254,1254,0,1254]]
];
export function splitBishop(image) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1254;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const source=ctx.getImageData(0,0,1254,1254);
  const pixels=new Uint32Array(source.data.buffer);
  const pieces=[];
  for(const [id,parent,x,y,poly] of cuts) {
    ctx.clearRect(0,0,1254,1254);
    ctx.beginPath();
    for(let i=0;i<poly.length;i+=2)ctx.lineTo(poly[i],poly[i+1]);
    ctx.fill();
    const mask=ctx.getImageData(0,0,1254,1254);
    const data=new Uint32Array(mask.data.buffer);
    let l=1254,r=0,t=1254,b=0;
    for(let i=0;i<data.length;i++){
      if(mask.data[i*4+3]<128 || !source.data[i*4+3]){data[i]=0;continue;}
      data[i]=pixels[i];pixels[i]=0;
      const u=i%1254,v=Math.floor(i/1254);
      l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
    }
    const part=document.createElement('canvas');
    part.width=r-l+1;part.height=b-t+1;
    part.getContext('2d').putImageData(mask,-l,-t);
    pieces.push({id,parent,x,y,pivotX:x-l,pivotY:y-t,image:part});
  }
  return pieces;
}


