const VERSION='rose-fitting-v2'
const core=['./','./index.html','./app.js','./vision.js','./manifest.webmanifest','./icon180.png','./icon192.png','./icon512.png','./hanger.jpg','./studio.css','./studio.js','./fit.js','./doll.png']
const models=['./ort.wasm.min.js','./ort-wasm-simd.wasm','./mobile.onnx','./u2netp.onnx']
const known=new Set([...core,...models].map(x=>new URL(x,self.location).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{let c=await caches.open(VERSION);await c.addAll(core.map(x=>new Request(x,{cache:'reload'})));await self.skipWaiting()})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(let x of await caches.keys())if(x.startsWith('rose-')&&x!==VERSION)await caches.delete(x);await self.clients.claim()})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!known.has(e.request.url))return
 e.respondWith((async()=>{
  let c=await caches.open(VERSION),hit=await c.match(e.request)
  if(hit)return hit
  let r=await fetch(e.request)
  if(r.ok&&!r.redirected)await c.put(e.request,r.clone()).catch(()=>{})
  return r
 })())
})
