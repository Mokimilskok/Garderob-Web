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
function redraw(){
 ctx.setTransform(.75,0,0,.75,0,0);ctx.clearRect(0,0,1024,1536)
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
function dispose(){for(const k of order)release(k)}
function controls(){
 const active=worn[selected]
 $('tools').hidden=!active||pending
 $('clear').hidden=!layers().length
 $('keep').disabled=!layers().length||pending||!base.naturalWidth
 $('fit').hidden=true
 for(const el of $('rails').children){
  const k=Number(el.dataset.k)
  el.setAttribute('aria-pressed',k===selected)
  el.textContent=short[k]+(worn[k]?' ✓':'')
 }
 for(const el of $('rack').querySelectorAll('[data-id]'))el.setAttribute('aria-pressed',el.dataset.id===active?.id)
 say(pending?'Готовим вещь для примерки…':active?'Перетащи вещь или нажми «Посадка»':layers().length?'Выбери вещь для следующего слоя':'Нажми на вещь, чтобы примерить её')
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
 studio.scrollTop=0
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
for(const [id,key,mul] of adjustFields)$(id).oninput=()=>{if(worn[selected]){worn[selected][key]=Number($(id).value)/mul;redraw()}}
btn('adjust',()=>{fillFit();$('fit').hidden=false})
btn('doneFit',()=>{$('fit').hidden=true})
btn('natural',()=>{const a=worn[selected];a.natural=!a.natural;fillFit();redraw()})
btn('revert',()=>{worn[selected]=clean(worn[selected]);fillFit();redraw()})
// Pointer coordinates account for object-fit: contain on short and tall screens.
const fingers=new Map()
let drag
function point(e){
 const r=model.getBoundingClientRect(),s=Math.min(r.width/1024,r.height/1536)
 return {x:(e.clientX-r.left-r.width/2)/s+512,y:(e.clientY-r.top-r.height/2)/s+768}
}
function distance(){
 const [p,q]=fingers.values();return q?Math.max(1,Math.hypot(p.x-q.x,p.y-q.y)):1
}
function beginDrag(){
 const a=worn[selected],p=[...fingers.values()][0]
 drag=a&&p?{a,start:p,dist:distance(),before:{...a}}:null
}
model.onpointerdown=e=>{
 if(pending||!$('fit').hidden)return
 const p=point(e)
 if(!fingers.size){
  const hit=layers().reverse().find(a=>{
   const v=asset(a),x=p.x-v.x-a.x,y=p.y-v.y-a.y,ang=a.angle*Math.PI/180
   const u=(x*Math.cos(ang)+y*Math.sin(ang))/a.sx/v.w+.5,j=(-x*Math.sin(ang)+y*Math.cos(ang))/a.sy/v.h+.5
   return u>=0&&u<1&&j>=0&&j<1&&v.c.getContext('2d').getImageData(Math.floor(u*v.c.width),Math.floor(j*v.c.height),1,1).data[3]>30
  })
  if(hit&&hit.kind!==selected)showRack(hit.kind,true)
 }
 if(!worn[selected])return
 model.setPointerCapture(e.pointerId);fingers.set(e.pointerId,p);beginDrag()
}
model.onpointermove=e=>{
 if(!drag||!fingers.has(e.pointerId))return
 fingers.set(e.pointerId,point(e))
 const {a,start,dist,before}=drag,p=[...fingers.values()][0],v=asset(a)
 if(!v)return
 if(fingers.size===1){
  a.x=limit(before.x+p.x-start.x,60-v.x,964-v.x);a.y=limit(before.y+p.y-start.y,50-v.y,1486-v.y)
 }else{a.sx=limit(before.sx*distance()/dist,.4,2.3);a.sy=limit(before.sy*distance()/dist,.4,2.3)}
 redraw()
}
model.onlostpointercapture=model.onpointerup=model.onpointercancel=e=>{fingers.delete(e.pointerId);beginDrag()}

btn('keep',async()=>{
 if(pending||!layers().length)return
 $('lookName').value=''
 $('naming').showModal()
})
btn('cancelName',()=>$('naming').close())
btn('saveLook',async()=>{
 $('saveLook').disabled=true
 try{
  const thumb=canvas(320,480);thumb.getContext('2d').drawImage(model,0,0,320,480)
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
