"use strict"
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const encode=(c,type='image/png')=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('image')),type,.9))
async function readImage(file){
 const u=URL.createObjectURL(file),im=new Image()
 try{
  im.src=u;await im.decode()
  const k=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight))
  const c=canvas(Math.max(1,Math.round(im.naturalWidth*k)),Math.max(1,Math.round(im.naturalHeight*k)))
  c.getContext('2d').drawImage(im,0,0,c.width,c.height)
  return c
 }finally{URL.revokeObjectURL(u)}
}
let lib,models={}
function init(){
 if(!lib)lib=new Promise((ok,no)=>{
  let tag=document.createElement('script');tag.src='ort.wasm.min.js'
  tag.onload=()=>{ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;ort.env.wasm.wasmPaths=new URL('./',location.href).href;ok()}
  tag.onerror=no;document.head.append(tag)
 }).catch(e=>{lib=null;throw e})
 return lib
}
async function infer(model,c,n,pad){
 await init()
 let session=models[model]||=await ort.InferenceSession.create(model+'.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'})
 let t=canvas(n,n),ctx=t.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,n,n)
 if(pad){
  let k=.92*n/Math.max(c.width,c.height),w=c.width*k,h=c.height*k
  ctx.drawImage(c,(n-w)/2,(n-h)/2,w,h)
 }else ctx.drawImage(c,0,0,n,n)
 const p=ctx.getImageData(0,0,n,n).data,v=new Float32Array(3*n*n)
 for(let i=0;i<n*n;i++){
  v[i]=(p[4*i]/255-.485)/.229
  v[n*n+i]=(p[4*i+1]/255-.456)/.224
  v[2*n*n+i]=(p[4*i+2]/255-.406)/.225
 }
 let name=session.outputNames[0]
 let r=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',v,[1,3,n,n])},[name])
 return r[name].data
}
// Fallback for a flat background if the model has not loaded.
function plainMask(c,n){
 let b=canvas(n,n).getContext('2d');b.drawImage(c,0,0,n,n)
 const p=b.getImageData(0,0,n,n).data,M=n*n,m=new Float32Array(M).fill(1),q=[]
 function add(i){if(m[i]===1){m[i]=0;q.push(i)}}
 for(let i=0;i<n;i++){add(i);add(M-1-i);add(n*i);add(n*i+n-1)}
 const ref=[0,1,2].map(j=>q.reduce((s,i)=>s+p[4*i+j],0)/q.length)
 while(q.length){
  let i=q.pop()
  for(let j of [i-1,i+1,i-n,i+n]){
   if(m[j]!==1)continue
   const k=4*j
   if(p[k+3]<50||Math.hypot(p[k]-ref[0],p[k+1]-ref[1],p[k+2]-ref[2])<54)add(j)
  }
 }
 return m
}
function isolate(c,m,n){
 let l=n,r=0,t=n,b=0,count=0,lo=Infinity,hi=-Infinity
 for(let a of m){lo=Math.min(lo,a);hi=Math.max(hi,a)}
 if(hi-lo<.06)return null
 let small=canvas(n,n),ctx=small.getContext('2d'),alpha=ctx.createImageData(n,n)
 for(let i=0;i<m.length;i++){
  let a=Math.min(1,Math.max(0,((m[i]-lo)/(hi-lo)-.17)/.66))
  alpha.data[4*i+3]=Math.round(255*a)
  if(a>.35){let x=i%n,y=Math.floor(i/n);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);count++}
 }
 if(count<n*n*.012||count>n*n*.962)return null
 ctx.putImageData(alpha,0,0)
 let x=Math.max(0,l-3),y=Math.max(0,t-3),w=Math.min(n,r+4)-x,h=Math.min(n,b+4)-y
 const out=canvas(Math.ceil(w*c.width/n),Math.ceil(h*c.height/n)),g=out.getContext('2d')
 g.drawImage(c,x*c.width/n,y*c.height/n,w*c.width/n,h*c.height/n,0,0,out.width,out.height)
 g.globalCompositeOperation='destination-in';g.drawImage(small,x,y,w,h,0,0,out.width,out.height)
 small.width=1
 return out
}
function shape(c){
 const ctx=canvas(80,80).getContext('2d');ctx.drawImage(c,0,0,80,80)
 const d=ctx.getImageData(0,0,80,80).data,a=c.width/c.height
 let widths=[],gaps=[]
 for(let y=0;y<80;y++){
  let xs=[]
  for(let x=0;x<80;x++)if(d[(y*80+x)*4+3]>120)xs.push(x)
  widths.push(xs.length?xs[xs.length-1]-xs[0]:0)
  gaps.push(xs.length>=6&&xs[0]<32&&xs[xs.length-1]>48&&!xs.some(x=>Math.abs(x-40)<2)?1:0)
 }
 const mean=(xs,l,h)=>xs.slice(l,h).reduce((s,v)=>s+v,0)/(h-l)
 let top=mean(widths,10,24),mid=mean(widths,30,42),foot=mean(widths,58,72)
 if(mean(gaps,42,72)>.47&&a<1.18)return 2
 if(mean(gaps,7,23)>.53&&foot>54&&a>.56)return 6
 if(a<.52&&foot<=top*1.1)return 2
 if(foot>mid*1.19&&foot>top*1.1)return a<.8?3:2
 if(a<.66&&foot>mid*1.06)return 3
 if(a>1.55)return 5
 if(top>48&&a>.58)return 1
 return 0
}
const groups=[[],[445,459,474,610,638,639,697,841],[601,608,655,689,775,842],[399,400,578,614],[465,501,568,617,652,735,834,869],[502,514,630,770,774,788],[414,636,748],[433,451,452,457,464,515,531,552,584,591,658,667,679,806,808,824,836,837,879,893,906]]
function classify(scores,cut){
 const s=cut?shape(cut):0
 if(!scores)return s
 const peak=Math.max(...scores),p=Array.from(scores,x=>Math.exp(x-peak)),sum=p.reduce((a,b)=>a+b)
 const votes=groups.map(g=>g.reduce((a,i)=>a+p[i],0)/sum)
 const best=votes.indexOf(Math.max(...votes))
 if(s===2&&cut.width/cut.height<.52&&votes[best]<.48)return 2
 if(votes[best]>.075)return best
 return s||(votes[best]>.01?best:0)
}
async function processPhoto(file,progress){
 const c=await readImage(file)
 const original=await encode(c,'image/jpeg')
 progress('Убираем фон…')
 let mask
 try{mask=await infer('u2netp',c,320,false)}catch(e){console.warn('mask',e);mask=plainMask(c,320)}
 const cut=isolate(c,mask,320)
 progress('Определяем категорию…')
 let scores
 try{scores=await infer('mobile',cut||c,224,true)}catch(e){console.warn('category',e)}
 const kind=classify(scores,cut),isolated=cut?await encode(cut):null
 c.width=1;if(cut)cut.width=1
 return {original,isolated,kind}
}