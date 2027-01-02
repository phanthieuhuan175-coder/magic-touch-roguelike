// Cut priority is front to back. Pivots and polygon coordinates use the 3B canvas.
export const cuts = [
 ['droneLeft','root',261,198,[130,50,369,50,369,360,130,360]],
 ['droneRight','root',1037,198,[927,60,1150,60,1150,360,967,360,967,290,927,260]],
 ['eye','hood',641,198,[641,165,671,178,675,210,650,231,620,224,605,194,618,174]],
 ['core','body',646,379,[619,315,671,315,714,355,714,406,673,444,616,444,578,403,578,354]],
 ['support','rifle',486,688,[435,729,459,682,478,677,484,662,507,660,509,648,550,654,542,699,518,726,469,742]],
 ['trigger','rifle',773,544,[724,526,801,493,823,516,805,576,775,594,752,581,747,552,725,562]],
 ['rifle','body',832,455,[15,835,177,720,218,726,318,668,389,633,461,602,506,561,535,548,510,532,510,472,606,445,666,441,756,397,777,430,812,414,852,355,910,309,970,308,970,468,904,446,834,475,787,491,729,522,750,558,749,575,698,589,617,650,541,692,452,727,342,788,210,886,30,980]],
 ['forearm','body',842,517,[803,485,877,452,914,498,866,569,828,563,801,581,783,521]],
 ['hood','body',627,291,[455,260,510,12,909,10,910,239,768,231,775,275,717,293,746,350,674,313,607,312,540,268,486,267]],
 ['arm','body',503,355,[357,240,491,264,539,283,567,329,520,442,479,501,369,478]],
 ['elbow','arm',443,491,[361,462,485,480,502,558,470,609,376,674,344,539]],
 ['tabard','body',640,633,[587,640,689,600,684,851,610,940,587,847]],
 ['legLeft','body',551,696,[328,689,563,672,595,733,543,878,560,1250,323,1250]],
 ['legRight','body',712,679,[673,600,722,586,789,676,775,827,821,1250,648,1250,666,896,688,850]],
 ['cape','body',773,376,[728,244,1229,238,1253,1070,540,1060,545,761,748,681,733,574,804,544,801,432,732,361]],
 ['body','root',627,627,[0,0,1253,0,1253,1253,0,1253]]
];

export function splitVerdict(image, masks=cuts) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1254;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const source=ctx.getImageData(0,0,1254,1254);
  const pixels=new Uint32Array(source.data.buffer);
  const pieces=[];
  for(const [id,parent,x,y,poly] of masks) {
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


