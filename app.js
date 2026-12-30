
"use strict"
const icons={"all":"M4 3H9Q10 3 10 4V9Q10 10 9 10H4Q3 10 3 9V4Q3 3 4 3ZM15 3H20Q21 3 21 4V9Q21 10 20 10H15Q14 10 14 9V4Q14 3 15 3ZM4 14H9Q10 14 10 15V20Q10 21 9 21H4Q3 21 3 20V15Q3 14 4 14ZM15 14H20Q21 14 21 15V20Q21 21 20 21H15Q14 21 14 20V15Q14 14 15 14Z","top":"M8.5 3Q12 9 15.5 3L20 5L23 10L18 12.5L17.5 11V21H6.5V11L6 12.5L1 10L4 5Z","bottom":"M6 2.5H18L20 21.5H14L12 9L10 21.5H4ZM6 6H18M12 6V8M9 6Q9 9 5.5 10M15 6Q15 9 18.5 10","dress":"M8 2V5Q12 10 16 5V2M8 5Q7 6 7.5 8L9 11Q5 16 4 20Q12 23 20 20Q19 16 15 11L16.5 8Q17 6 16 5M9 11H15","outer":"M8 3L4 5L1.5 19L5 20L7 11L6.5 21H17.5L17 11L19 20L22.5 19L20 5L16 3M8 3H16L12 12ZM12 12V21M8 3L7 7L12 12L17 7L16 3M7 17L9 15M17 17L15 15","shoes":"M2 16L3 8Q6 12 9 7L11 5L16 11Q17 12 20 13Q22 13.5 22 16V18Q22 19 21 19H3Q2 19 2 18ZM2 16H22M13 8L11 10M15.5 10.5L13.5 12.5","bag":"M5 8H19L21 19Q21 21 19 21H5Q3 21 3 19ZM8.5 10V6.5A3.5 3.5 0 0 1 15.5 6.5V10","accessories":"M2 12L4 6Q4.5 5 6 5M22 12L20 6Q19.5 5 18 5M2 12Q5 10 10 12L9 16Q8 19 4 17Q2 16 2 12ZM22 12Q19 10 14 12L15 16Q16 19 20 17Q22 16 22 12ZM10 13Q12 11 14 13"}, keys=Object.keys(icons),titles=['Все вещи','Верх','Низ','Платья','Верхняя одежда','Обувь','Сумки','Аксессуары']
const short=['Все','Верх','Низ','Платья','Верхняя','Обувь','Сумки','Аксессуары']
const $=id=>document.getElementById(id), btn=(id,fn)=>$(id).onclick=fn
const svg=(d,fill=false)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>'
const heart=f=>svg('M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.3 1-1a5.5 5.5 0 0 0 0-7.8Z',f)

let own=[],filter=0,favorites=false,editing,db,urls=[],loading=false
const openDB=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('garderob-rose',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('items',{keyPath:'id'})
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
})
function useDB(method,value){
 return new Promise((resolve,reject)=>{
  let t=db.transaction('items',method==='getAll'?'readonly':'readwrite'),o=t.objectStore('items')
  let r=o[method](value)
  t.oncomplete=()=>resolve(r.result);t.onabort=t.onerror=()=>reject(t.error)
 })
}
function photo(url){
 const img=document.createElement('img');img.className='photo';img.alt='';img.src=url;img.loading='lazy';img.style.objectFit='contain';img.style.width='calc(100% - 10px)';return img
}
async function refresh(){
 const rows=await useDB('getAll')
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 own=rows.sort((a,b)=>b.created-a.created).map(row=>{let url=URL.createObjectURL(row.image);urls.push(url);return {...row,url}})
 render()
}
function storageError(){alert('Не удалось сохранить изменения. Проверьте свободное место и доступ Safari к хранилищу.')}
async function favorite(a){
 try{const {url,...row}=a;await useDB('put',{...row,fav:!a.fav});a.fav=!a.fav;render()}catch{storageError()}
}
keys.forEach((key,i)=>{
 let el=document.createElement('button');el.className='cat';el.innerHTML='<i>'+svg(icons[key])+'</i>'+short[i]
 el.onclick=()=>{filter=i;render()}
 $('categories').append(el)
 $('kind').add(new Option(i?titles[i]:'Выберите категорию',i||''))
})
function reset(){favorites=false;filter=0;render()}
function render(){
 let data=own,n=data.length,items=data.filter(a=>(!filter||a.kind===filter)&&(!favorites||a.fav))
 $('total').textContent=n+' '+(n%100>=11&&n%100<=14?'вещей':n%10===1?'вещь':n%10>=2&&n%10<=4?'вещи':'вещей')
 $('favs').innerHTML=heart(favorites);$('favs').setAttribute('aria-pressed',favorites)
 Array.from($('categories').children).forEach((el,i)=>el.setAttribute('aria-pressed',filter===i))
 $('num').textContent=items.length
 let title=favorites?'Избранное'+(filter?' · '+titles[filter]:''):titles[filter]
 $('heading').textContent=title
 $('list').hidden=!items.length;$('empty').hidden=items.length>0
 $('welcome').textContent=filter||favorites?title:'Добавьте первую вещь'
 $('hint').textContent=favorites?'Нажмите на сердечко у вещи, чтобы добавить её в избранное.':filter?'В этой категории пока нет вещей.':'Выберите фото одной вещи. Мы уберём фон и предложим категорию.'
 $('reset').hidden=!favorites&&!filter

 $('grid').replaceChildren()
 for(let a of items){
 let card=document.createElement('article')
 card.innerHTML='<button class="item"><strong></strong><small></small></button><button class="heart"></button>'
 let [body,like]=card.children
 body.prepend(photo(a.url));body.querySelector('strong').textContent=a.name;body.querySelector('small').textContent=titles[a.kind]
 like.innerHTML=heart(a.fav);like.classList.toggle('liked',a.fav);like.setAttribute('aria-label',a.fav?'Убрать из избранного':'В избранное')
 like.onclick=()=>favorite(a)
 body.onclick=()=>edit(a)
 $('grid').append(card)
 }
}
function showPhoto(cut){
 if(editing.preview)URL.revokeObjectURL(editing.preview)
 editing.cut=cut
 editing.preview=URL.createObjectURL(cut?editing.a.isolated:editing.a.original||editing.a.image)
 $('frame').replaceChildren(photo(editing.preview))
 $('cut').classList.toggle('chosen',cut);$('full').classList.toggle('chosen',!cut)
}
function edit(a,isNew=false){
 editing={a,isNew}
 $('editorTitle').textContent=isNew?'Новая вещь':'Моя вещь'
 $('kind').value=a.kind||'';$('name').value=a.name||'';$('remove').hidden=isNew;$('wearItem').hidden=isNew
 $('modes').hidden=!a.isolated;$('info').hidden=!isNew
 $('info').textContent=(!a.isolated?'Не удалось убрать фон. Можно сохранить фото как есть. ':'')+(a.kind?'Проверьте предложенную категорию.':'Выберите категорию вручную.')
 showPhoto(!!a.isolated);change();$('sheet').showModal();$('sheet').scrollTop=0
}
function change(){
 let i=+$('kind').value
 $('save').disabled=!i;$('name').placeholder=['Название вещи','Верх','Низ','Платье','Верхняя одежда','Обувь','Сумка','Аксессуар'][i]
}
$('kind').onchange=change
btn('cut',()=>showPhoto(true));btn('full',()=>showPhoto(false))
btn('save',async()=>{
 const {a,isNew,cut}=editing,k=+$('kind').value
 if(!k)return
 const row={id:a.id||crypto.randomUUID(),created:a.created||Date.now(),name:$('name').value.trim()||$('name').placeholder,kind:k,fav:!!a.fav,image:isNew?(cut?a.isolated:a.original):a.image}
 $('save').disabled=true
 try{
  await useDB('put',row)
  if(isNew)favorites=false
  if(filter)filter=k
  $('sheet').close();await refresh()
  if(isNew){window.scrollTo(0,0);window.dispatchEvent(new CustomEvent('wardrobe-save',{detail:row.id}))}
 }catch{storageError()}finally{$('save').disabled=false}
})
btn('remove',async()=>{
 if(!confirm('Удалить вещь из гардероба?'))return
 try{await useDB('delete',editing.a.id);$('sheet').close();await refresh()}catch{storageError()}
})
btn('cancel',()=>$('sheet').close())
$('sheet').onclose=()=>{if(editing?.preview)URL.revokeObjectURL(editing.preview);editing=null}
btn('help',()=>$('about').showModal());btn('dismiss',()=>$('about').close())
btn('add',()=>$('file').click())
btn('stop',()=>$('busy').close())
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f||loading)return
 loading=true;$('file').value='';$('add').disabled=true
 $('step').textContent='Открываем фото…';$('busy').showModal()
 try{
  const result=await processPhoto(f,msg=>{if(!$('busy').open)throw Error('cancel');$('step').textContent=msg})
  if(!$('busy').open)return
  $('busy').close();edit(result,true)
 }catch(e){if($('busy').open){$('busy').close();alert('Не удалось открыть фото. Попробуйте другой снимок.');console.warn(e)}}
 finally{loading=false;$('add').disabled=false}
}
btn('reset',reset);btn('favs',()=>{favorites=!favorites;render()})
$('add').disabled=true
openDB().then(async d=>{db=d;await refresh();$('add').disabled=false}).catch(()=>{render();$('hint').textContent='Хранилище недоступно. Откройте приложение в обычной вкладке Safari и разрешите хранение данных.'})
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
