'use strict'
// Positions in the standing doll's 1024 × 1536 reference frame.
function widthAt(stops,y){
 for(let j=1;j<stops.length;j++){
  const [y0,w0]=stops[j-1],[y1,w1]=stops[j]
  if(y<=y1)return w0+(w1-w0)*Math.max(0,(y-y0)/(y1-y0))
 }
 return stops[stops.length-1][1]
}
function fitGarment(c,kind){
 const w=c.width,h=c.height,ratio=w/h
 const shapeCanvas=canvas(144,180),cx=shapeCanvas.getContext('2d')
 cx.drawImage(c,0,0,144,180)
 let d=cx.getImageData(0,0,144,180).data
 const rows=[]
 for(let i=0;i<180;i++){
  let a=144,b=0,gap=0,first=72,last=72
  const solid=j=>d[4*(i*144+j)+3]>105
  for(let j=0;j<144;j++)if(solid(j)){a=Math.min(a,j);b=j}
  if(!solid(72)){while(first>0&&!solid(first))first--;while(last<143&&!solid(last))last++;gap=last-first}
  rows.push({a,b,span:Math.max(0,b-a),gap:gap<88?gap:0})
 }
 const span=(l,r)=>rows.slice(l,r).reduce((s,x)=>s+x.span,0)/(r-l)
 const peak=Math.max(1,...rows.map(x=>x.span))
 const split=rows.slice(95,165).filter(r=>r.gap>2).length>23
 const skirt=kind===2&&!split&&ratio>.51
 const shortLeg=kind===2&&!skirt&&ratio>.73
 const coat=kind===4
 const longSkirt=kind===3||skirt
 const sleeve=kind===1||coat
 const nominalHeight=skirt?Math.min(850,Math.max(340,380/ratio)):shortLeg?355:860
 const height=kind===2?nominalHeight:kind===3?Math.max(660,Math.min(1120,560/ratio)):coat?Math.max(470,Math.min(905,455/ratio)):415
 const top=kind===2?605:322
 const direct=(x,y,width,height)=>({c,x,y,w:width,h:height})
 if(kind===6)return direct(743,914,250,Math.min(375,250/ratio))
 if(kind===7)return ratio>=1.95?direct(502,202,180,Math.min(89,180/ratio)):direct(502,117,256,Math.min(190,256/ratio))
 if(kind===5){
  const pair=canvas(440,220),g=pair.getContext('2d')
  const hh=Math.min(212,152/ratio),ww=Math.min(152,hh*ratio)
  // A single side view can represent both shoes. Preserve a front-facing separated pair.
  if(split&&ratio<1.65)g.drawImage(c,26,20,388,197)
  else{g.save();g.translate(100+ww/2,216);g.scale(-1,1);g.drawImage(c,0,-hh,ww,hh);g.restore();g.drawImage(c,340-ww/2,216-hh,ww,hh)}
  return {c:pair,x:502,y:1418,w:440,h:220}
 }
 const out=canvas(760,Math.round(height)),g=out.getContext('2d')
 const narrow=span(110,140)<peak*.84
 const wideSleeves=span(120,147)>peak*.83&&ratio>.68&&!narrow
 const topSpan=span(22,54)/peak
 const shoulder=topSpan<.70&&ratio<.76?272:ratio>1.12?480:410
 const torso=[[0,286],[.1,shoulder],[.26,shoulder+19],[.52,wideSleeves?498:310],[.72,wideSleeves?548:266],[1,wideSleeves?610:327]]
 const pants=[[0,265],[.09,326],[.19,371],[.33,367],[.54,345],[.68,324],[.83,352],[1,351]]
 const dress=[[0,221],[.07,350],[.15,320],[.28,256],[.4,378],[.57,435],[1,546]]
 const skirtShape=[[0,259],[.15,357],[.35,411],[1,487]]
 const over=[[0,324],[.09,412],[.25,466],[.55,540],[.83,605],[1,590]]
 const targets=kind===2?(skirt?skirtShape:pants):kind===3?dress:coat?over:torso
 const hasLegs=kind===2&&!skirt
 const originX=380
 const factor=kind===2?.5:longSkirt?.35:.43
 // Scale each horizontal strip relative to its local outline, retaining necklines and cuffs.
 for(let y=0;y<out.height;y++){
  const t=y/out.height,i=Math.min(179,Math.floor(t*180))
  const L=Math.max(0,i-5),R=Math.min(180,i+6),interval=span(L,R)
  const adjust=t<.09||t>.91?0:Math.min(1,(t-.09)*15,(.91-t)*15)
  const src=Math.max(.58,interval/peak)
  const width=widthAt(targets,t)*(1+(1/src-1)*factor*adjust)
  const sy=t*(h-1),sh=Math.min(h-sy,h/out.height+1)
  if(hasLegs&&!shortLeg&&t>.24){
   const k=Math.min(1,(t-.24)*6)
   const sep=widthAt([[0,0],[.32,3],[.53,24],[.7,55],[.88,101],[1,132]],t)*k
   const gap=Math.min(.24,rows.slice(L,R).reduce((a,x)=>a+x.gap,0)/(R-L)/144)*k
   const part=(1-gap)*w/2,leg=(width-sep)/2
   g.drawImage(c,0,sy,part,sh,originX-width/2,y,leg,1)
   g.drawImage(c,w-part,sy,part,sh,originX+sep/2,y,leg,1)
  }else g.drawImage(c,0,sy,w,sh,originX-width/2,y,width,1)
 }
 return {c:out,x:502,y:top+height/2,w:760,h:height}
}
async function cutForFit(item){
 let source=await readImage(item.image)
 const bb=source.getContext('2d'),pixels=bb.getImageData(0,0,source.width,source.height).data
 let clear=0
 for(let i=3;i<pixels.length;i+=100)if(pixels[i]<100)clear++
 if(clear<source.width*source.height/500){
  let m
  try{m=await infer('u2netp',source,320,false)}catch{m=plainMask(source,320)}
  const trimmed=isolate(source,m,320)
  if(trimmed){source.width=1;source=trimmed}
 }
 return source
}
