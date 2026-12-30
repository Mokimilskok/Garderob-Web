const BUILD='4'
const scope=self.registration.scope
const cacheName='rose-shell-'+scope+'-'+BUILD
const url=file=>new URL(file,scope).href
const home=url('index.html')
const isHome=u=>u===scope||u===home
const files=['app.js','vision.js','studio.css','fit.js','studio.js'].map(x=>x+'?v='+BUILD)
const assets=new Set([...files,'manifest.webmanifest','icon180.png','icon192.png','icon512.png','hanger.jpg','doll.png'].map(url))
const models=new Set(['ort.wasm.min.js','ort-wasm-simd.wasm','mobile.onnx','u2netp.onnx'].map(url))
const legacy=['rose-v1','rose-fitting-v2']
async function download(key,source=key){
 const r=await fetch(source,{cache:'no-store'})
 if(!r.ok||r.redirected)throw Error('Unavailable: '+key)
 if(key===home){
  const html=await r.clone().text()
  if(!html.includes('id="try-on"')||!html.includes('data-build="'+BUILD+'"'))throw Error('Old home')
 }else if((r.headers.get('content-type')||'').includes('text/html'))throw Error('Unexpected HTML')
 const copy=r.clone()
 await caches.open(cacheName).then(c=>c.put(key,copy)).catch(()=>{})
 return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 await Promise.all([download(home,home+'?v='+BUILD),...files.map(x=>download(url(x)))])
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const names=await caches.keys()
 const upgrade=legacy.some(k=>names.includes(k)) && !names.includes('rose-shell-'+scope+'-3')
 const windows=upgrade?await self.clients.matchAll({type:'window'}):[]
 await self.clients.claim()
 // Old pages have no update listener. Switch their home screen once.
 Promise.allSettled(windows.filter(w=>isHome(w.url)&&w.visibilityState==='visible')
  .map(w=>w.navigate(home+'?v='+BUILD)))
 await Promise.allSettled([...assets].filter(x=>!x.includes('?')).map(x=>asset(x)))
})()))
async function asset(key){
 const cache=await caches.open(cacheName)
 const hit=await cache.match(key)
 if(hit)return hit
 if(models.has(key)){
  const old=await caches.match(key)
  if(old)return old
 }
 return download(key)
}
async function navigate(request){
 const fallback=await caches.open(cacheName).then(c=>c.match(home)).catch(()=>null)
 const target=new URL(request.url)
 target.searchParams.set('shell',BUILD)
 const live=download(home,target.href)
 if(!fallback)return live.catch(()=>fetch(request))
 return Promise.race([live.catch(()=>fallback),new Promise(resolve=>setTimeout(()=>resolve(fallback),3500))])
}
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET')return
 const u=new URL(r.url)
 if(r.mode==='navigate'&&isHome(u.origin+u.pathname))e.respondWith(navigate(r))
 else if(assets.has(r.url)||models.has(r.url))e.respondWith(asset(r.url).catch(()=>fetch(r)))
})
