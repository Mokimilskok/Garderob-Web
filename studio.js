'use strict'
;(()=>{
const model=$('model'),ctx=model.getContext('2d'),studio=$('studio')
const base=new Image()
let selected=1,worn={},images={},token=0,albumURLs=[],draft=[],pending=false
const order=[2,1,3,4,5,6,7]
const int=v=>Math.round(v)
const limit=(x,min,max)=>Math.min(max,Math.max(min,x))
const layers=()=>order.map(k=>worn[k]).filter(Boolean)
const lookup=id=>own.find(i=>i.id===id)
const fits=new Promise((res,rej)=>{
 const r=indexedDB.open('garderob-looks',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('looks',{keyPath:'id'})
 r.onsuccess=()=>res(r.result)
 r.onerror=()=>rej(r.error)
})
async function library(method,arg){
 const d=await fits
 return new Promise((ok,no)=>{
  const tx=d.transaction('looks',method==='getAll'?'readonly':'readwrite')
  const r=tx.objectStore('looks')[method](arg)
  tx.oncomplete=()=>ok(r.result);tx.onerror=tx.onabort=()=>no(tx.error)
 })
}
const say=s=>$('tip').textContent=s
function asset(a){
 const item=images[a.kind]
 return item&&(a.natural?item.raw:item.fit)
}
let view={scale:1}
function resizeRoom(){
 const w=model.clientWidth,h=model.clientHeight
 if(!w||!h)return
 stopDrag()
 const pixelRatio=Math.min(3,window.devicePixelRatio||1,1792/Math.max(w,h))
 model.width=int(w*pixelRatio)
 model.height=int(h*pixelRatio)
 view.scale=Math.min(w/1024,h/1536)
 redraw()
}
new ResizeObserver(resizeRoom).observe(model)
function redraw(){
 const w=model.width,h=model.height,s=Math.min(w/1024,h/1536)
 ctx.resetTransform()
 ctx.clearRect(0,0,w,h)
 ctx.setTransform(s,0,0,s,w/2-512*s,h/2-768*s)
 if(base.naturalWidth)ctx.drawImage(base,0,0,1024,1536)
 for(const a of layers()){
  const v=asset(a);if(!v)continue
  ctx.save();ctx.translate(v.x+a.x,v.y+a.y);ctx.rotate(a.angle*Math.PI/180);ctx.scale(a.sx,a.sy)
  ctx.drawImage(v.c,-v.w/2,-v.h/2,v.w,v.h);ctx.restore()
 }
}
base.onload=redraw
base.onerror=()=>say('Кукла не загрузилась. Проверь интернет и открой приложение ещё раз.')
base.src='./doll.png'
function clean(a){
 return {id:a.id,kind:a.kind,x:0,y:0,sx:1,sy:1,angle:0,natural:false}
}
function release(k){
 const v=images[k]
 if(v){v.fit.c.width=1;v.raw.c.width=1;delete images[k]}
 delete worn[k]
}
function dispose(){stopDrag();for(const k of order)release(k)}
function controls(){
 stopDrag()
 const active=worn[selected]
 $('tools').hidden=!active||pending
 $('clear').hidden=!layers().length
 $('keep').disabled=!layers().length||pending||!base.naturalWidth
 toggleFit(false)
 for(const el of $('rails').children){
  const k=Number(el.dataset.k)
  el.setAttribute('aria-pressed',k===selected)
  el.textContent=short[k]+(worn[k]?' ✓':'')
 }
 for(const el of $('rack').querySelectorAll('[data-id]'))el.setAttribute('aria-pressed',el.dataset.id===active?.id)
 say(pending?'Готовим вещь для примерки…':active?'Тяни одним пальцем · Двумя — размер и поворот':layers().length?'Выбери вещь для следующего слоя':'Нажми на вещь, чтобы примерить её')
 redraw()
}
function showRack(k,center=false){
 selected=k
 const list=own.filter(item=>item.kind===k)
 const rack=$('rack');rack.replaceChildren()
 for(const row of list){
  const tile=document.createElement('button'),image=new Image(),label=document.createElement('span')
  label.textContent=row.name;image.alt='';image.src=row.url;image.loading='lazy'
  tile.dataset.id=row.id;tile.append(image,label)
  tile.onclick=()=>{if(!pending){if(worn[k]?.id===row.id)removeCurrent();else putOn(row)}}
  rack.append(tile)
 }
 const more=document.createElement('button');more.className='extra';more.innerHTML='<b>+</b>Добавить'
 more.onclick=()=>{if(!pending){$('file').click()}}
 rack.append(more)
 if(!list.length){const hint=document.createElement('p');hint.textContent='Здесь пока нет вещей. Добавь фото из галереи.';rack.append(hint)}
 rack.scrollLeft=0;controls()
 if(center){
  const rail=$('rails'),el=rail.children[k-1]
  rail.scrollLeft=el.offsetLeft-rail.offsetLeft-rail.clientWidth/2+el.clientWidth/2
  const tile=Array.from(rack.children).find(t=>t.dataset.id&&t.dataset.id===worn[k]?.id)
  if(tile)rack.scrollLeft=tile.offsetLeft-rack.offsetLeft
 }
}
for(let k=1;k<titles.length;k++){
 const el=document.createElement('button')
 el.dataset.k=k;el.textContent=short[k];el.setAttribute('aria-label',titles[k]);el.onclick=()=>{if(!pending)showRack(k,true)}
 $('rails').append(el)
}
async function loadLayer(row,config,key){
 const c=await cutForFit(row)
 if(key!==token){c.width=1;return}
 const kind=row.kind,f=fitGarment(c,kind)
 const rawWidth=[0,463,365,480,520,305,247,213][kind]
 const ratio=Math.min(rawWidth/c.width,1140/c.height)
 const raw={c,x:f.x,y:f.y,w:c.width*ratio,h:c.height*ratio}
 if(kind===3){release(1);release(2)}
 if(kind===1||kind===2)release(3)
 release(kind)
 images[kind]={fit:f,raw};worn[kind]=config
}
async function putOn(row){
 const key=++token
 pending=true;controls()
 let ok=true
 try{await loadLayer(row,clean(row),key)}catch(e){ok=false;console.warn(e)}
 if(key!==token)return
 pending=false;controls()
 if(!ok)say('Не удалось загрузить вещь. Попробуй другое фото.')
}
async function openRoom(config=draft,first=null){
 if(!db)return
 const key=++token
 dispose()
 if(!studio.open)studio.showModal()
 studio.scrollTop=0;resizeRoom()
 let missed=false;pending=true
 showRack(first?.kind||config[0]?.kind||own[0]?.kind||1,true)
 await base.decode().catch(()=>{})
 if(key!==token)return
 for(const layer of config){
  const row=lookup(layer.id)
  if(!row||row.kind!==layer.kind){missed=true;continue}
  try{await loadLayer(row,{...layer},key)}catch{missed=true}
  if(key!==token)return
  redraw()
 }
 pending=false;showRack(first?.kind||layers()[0]?.kind||selected,true)
 if(first)await putOn(first)
 if(missed)say('Некоторые вещи удалены или сменили категорию.')
}
function removeCurrent(){
 if(pending)return
 release(selected);controls()
}
btn('takeoff',removeCurrent)
btn('clear',()=>{++token;pending=false;dispose();controls()})
btn('try-on',()=>openRoom())
btn('leave',()=>studio.close())
studio.onclose=()=>{
 ++token
 if(!pending)draft=layers().map(l=>({...l}))
 pending=false;dispose();$('fit').hidden=true
}
btn('wearItem',()=>{const item=editing.a;$('sheet').close();openRoom(draft,item)})
window.addEventListener('wardrobe-save',e=>{
 if(!studio.open)return
 const row=lookup(e.detail)
 if(row){showRack(row.kind,true);putOn(row)}
})
const adjustFields=[['widthFit','sx',100],['heightFit','sy',100],['turnFit','angle',1]]
function fillFit(){
 const item=worn[selected];if(!item)return
 for(const [id,prop,r] of adjustFields)$(id).value=int(item[prop]*r)
 $('natural').textContent=item.natural?'По фигуре':'Как на фото'
}
for(const [id,key,mul] of adjustFields)$(id).oninput=()=>{if(worn[selected]){stopDrag();worn[selected][key]=Number($(id).value)/mul;redraw()}}
function toggleFit(open){
 stopDrag()
 $('fit').hidden=!open
 $('adjust').setAttribute('aria-expanded',String(open))
 if(open)fillFit()
}
btn('adjust',()=>toggleFit($('fit').hidden))
btn('doneFit',()=>toggleFit(false))
btn('natural',()=>{stopDrag();const a=worn[selected];a.natural=!a.natural;fillFit();redraw()})
btn('revert',()=>{stopDrag();worn[selected]=clean(worn[selected]);fillFit();redraw()})
// The same reference space is used for painting, picking and saving outfits.
const fingers=new Map()
let drag
function point(e){
 const r=model.getBoundingClientRect()
 return {x:(e.clientX-r.left-r.width/2)/view.scale+512,y:(e.clientY-r.top-r.height/2)/view.scale+768}
}
function gesture(){
 const [p,q]=fingers.values()
 if(!q)return {x:p.x,y:p.y,dist:1,angle:0}
 return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,dist:Math.max(1,Math.hypot(q.x-p.x,q.y-p.y)),angle:Math.atan2(q.y-p.y,q.x-p.x)}
}
function beginDrag(){
 const a=worn[selected]
 drag=a&&fingers.size?{a,start:gesture(),before:{...a}}:null
}
function stopDrag(){
 drag=null
 fingers.clear()
}
function place(a,v,before,start,p,pinch){
 let angle=0,scale=1
 if(pinch){
  angle=p.angle-start.angle
  scale=limit(p.dist/start.dist,.15/Math.min(before.sx,before.sy),4/Math.max(before.sx,before.sy))
  a.sx=before.sx*scale
  a.sy=before.sy*scale
  const degrees=before.angle+angle*180/Math.PI
  a.angle=degrees-360*Math.round(degrees/360)
 }
 // Keep the grabbed point under the finger or the midpoint of the two fingers.
 const x=v.x+before.x-start.x,y=v.y+before.y-start.y
 const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale
 a.x=p.x-v.x+c*x-s*y
 a.y=p.y-v.y+s*x+c*y
}
function pick(p){
 return layers().reverse().find(a=>{
  const v=asset(a),x=p.x-v.x-a.x,y=p.y-v.y-a.y,ang=a.angle*Math.PI/180
  const u=(x*Math.cos(ang)+y*Math.sin(ang))/a.sx/v.w+.5,j=(-x*Math.sin(ang)+y*Math.cos(ang))/a.sy/v.h+.5
  return u>=0&&u<1&&j>=0&&j<1&&v.c.getContext('2d').getImageData(Math.floor(u*v.c.width),Math.floor(j*v.c.height),1,1).data[3]>30
 })
}
model.onpointerdown=e=>{
 if(pending||fingers.size>=2||e.button!==0)return
 const p=point(e)
 if(!fingers.size&&$('fit').hidden){
  const hit=pick(p)
  if(hit&&hit.kind!==selected)showRack(hit.kind,true)
 }
 if(!worn[selected])return
 e.preventDefault()
 model.setPointerCapture(e.pointerId)
 fingers.set(e.pointerId,p)
 beginDrag()
}
model.onpointermove=e=>{
 if(!drag||!fingers.has(e.pointerId))return
 const {a,start,before}=drag,v=asset(a)
 if(!v||a!==worn[selected])return stopDrag()
 fingers.set(e.pointerId,point(e))
 place(a,v,before,start,gesture(),fingers.size===2)
 if(!$('fit').hidden)fillFit()
 redraw()
}
model.onlostpointercapture=model.onpointerup=model.onpointercancel=e=>{
 if(fingers.delete(e.pointerId))beginDrag()
}
window.addEventListener('blur',stopDrag)
model.oncontextmenu=e=>e.preventDefault()
model.onkeydown=e=>{
 const a=worn[selected],step=e.shiftKey?16:2
 if(!a||pending||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 if(e.key==='ArrowLeft')a.x-=step
 if(e.key==='ArrowRight')a.x+=step
 if(e.key==='ArrowUp')a.y-=step
 if(e.key==='ArrowDown')a.y+=step
 redraw()
}

btn('keep',async()=>{
 if(pending||!layers().length)return
 $('lookName').value=''
 $('naming').showModal()
})
btn('cancelName',()=>$('naming').close())
btn('saveLook',async()=>{
 $('saveLook').disabled=true
 try{
  const thumb=canvas(320,480),scale=Math.min(320/model.width,480/model.height)
  const w=model.width*scale,h=model.height*scale
  thumb.getContext('2d').drawImage(model,(320-w)/2,(480-h)/2,w,h)
  let name=$('lookName').value.trim()
  if(!name)name='Образ '+new Date().toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  const look={id:crypto.randomUUID(),name,layers:layers().map(l=>({...l})),created:Date.now(),preview:await encode(thumb)}
  await library('put',look)
  $('naming').close();say('Сохранено в «Мои образы»')
 }catch{storageError()}finally{$('saveLook').disabled=false}
})
function dropAlbumURLs(){for(const u of albumURLs)URL.revokeObjectURL(u);albumURLs=[]}
$('gallery').onclose=dropAlbumURLs
async function gallery(){
 try{
  const looks=(await library('getAll')).sort((a,b)=>b.created-a.created)
  dropAlbumURLs()
  const list=$('looks')
  list.replaceChildren()
  if(!looks.length)list.innerHTML='<p>Здесь появятся образы, которые ты сохранишь в примерочной.</p>'
  for(const look of looks){
   const card=document.createElement('article'),open=document.createElement('button'),img=new Image(),del=document.createElement('button')
   const url=URL.createObjectURL(look.preview);albumURLs.push(url);img.src=url;img.alt=''
   open.append(img,document.createTextNode(look.name))
   open.onclick=()=>{$('gallery').close();openRoom(look.layers)}
   del.className='link';del.textContent='Удалить';del.onclick=async()=>{
    if(!confirm('Удалить этот образ? Вещи останутся в гардеробе.'))return
    try{await library('delete',look.id);await gallery()}catch{storageError()}
   }
   card.append(open,del);list.append(card)
  }
  if(!$('gallery').open)$('gallery').showModal()
 }catch{storageError()}
}
btn('collection',gallery);btn('personal',gallery)
btn('closeLooks',()=>$('gallery').close())
btn('createLook',()=>{$('gallery').close();openRoom([])})
})()
