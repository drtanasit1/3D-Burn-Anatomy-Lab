const VERSION = "1cf298f91eaf4ff3d16c"
const ASSETS = [{"path":"assets/index-DUqICVGi.js","bytes":52991,"sha256":"557419419d7228b1d2435d483bc65b392a02d0cdbd45b05afc72a19909538536","group":"shell"},{"path":"assets/index-DwRZjhz_.css","bytes":11863,"sha256":"05e55097f7456ff09d344d6458746376c665cdb77b45a752c0a1defb1b1b8b2d","group":"shell"},{"path":"assets/vision_bundle-CO-jHA3f.js","bytes":134878,"sha256":"1ea4b23785fc4bc9ef9d1c7b6b4374053c2255ea3ae9062659935a09ab4c733c","group":"ai"},{"path":"icons/app-192.png","bytes":1055,"sha256":"8215ae299961e3937ac907b0c658e6469902b15457541ccf8620ba78455a3393","group":"shell"},{"path":"icons/app-512.png","bytes":3842,"sha256":"e7392ffa7551f3de10f35df19ff4ab1217dce9560053498dc5a10b5c0252da4e","group":"shell"},{"path":"icons/apple-touch-180.png","bytes":1018,"sha256":"9896a063108efddbbe452cba1a760dae591f1cfcfd8ccb149429141b473f0768","group":"shell"},{"path":"icons/maskable-512.png","bytes":3842,"sha256":"e7392ffa7551f3de10f35df19ff4ab1217dce9560053498dc5a10b5c0252da4e","group":"shell"},{"path":"index.html","bytes":10699,"sha256":"9714bf8c2d8c3cd26131067c9790f732a4ec1266ff0c30aa2aa33fabe31d8e5c","group":"shell"},{"path":"manifest.webmanifest","bytes":644,"sha256":"4a452174d2f3ffdbca8bb7d81492204aea025973ed2676cb037d50bb93831818","group":"shell"},{"path":"mediapipe/vision_wasm_internal.js","bytes":322044,"sha256":"e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c","group":"ai"},{"path":"mediapipe/vision_wasm_internal.wasm","bytes":11153617,"sha256":"6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc","group":"ai"},{"path":"mediapipe/vision_wasm_nosimd_internal.js","bytes":321847,"sha256":"438d1fe8ff7f4d946025bc211c291543c037d8a3785ed4eee60f1f521b236296","group":"ai"},{"path":"mediapipe/vision_wasm_nosimd_internal.wasm","bytes":10481398,"sha256":"8a3092d34c79d3f57e6ba8592105e8a90f6b07c27891ffecd14cca428bfd3e31","group":"ai"},{"path":"models/face_landmarker.task","bytes":3758596,"sha256":"64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff","group":"ai"},{"path":"models/hand_landmarker.task","bytes":7819105,"sha256":"fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1","group":"ai"},{"path":"models/pose_landmarker_lite.task","bytes":5777746,"sha256":"59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a","group":"ai"}]
const PREVIOUS_VERSION = "39bce8337afb5b99edd5"
const LEGACY = [{"path":"assets/index-Peyi7BjJ.css","bytes":7031,"sha256":"474a6e60993ab1deed5617bc851c1bf24238ff9284d7c5d6bb67dc4a69f0312f"},{"path":"assets/index-yuTVV6oY.js","bytes":47682,"sha256":"8b355035676f2b33e91a71b26159fa2514dad4cb3fa1dd837a7cbf4f2a2ff892"}]
const scope=self.registration.scope
const prefix='anatomy-lab-pwa:'+scope+':'
const cacheName=prefix+VERSION
const previousName=prefix+PREVIOUS_VERSION
const legacy=new Map(LEGACY.map(asset=>[new URL(asset.path,scope).href,asset]))
const allowed=new Map(ASSETS.map(asset=>[new URL(asset.path,scope).href,asset]))
const entry=new URL('index.html',scope).href
let preparation

async function verify(response,asset){
 if(!response?.ok)return false
 const bytes=await response.arrayBuffer()
 if(bytes.byteLength!==asset.bytes)return false
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('')===asset.sha256
}

async function verifiedPrevious(url,asset){
 const response=await caches.match(url,{cacheName:previousName})
 return await verify(response?.clone(),asset)?response:undefined
}

async function ensure(cache,asset){
 const url=new URL(asset.path,scope).href
 const existing=await cache.match(url)
 if(await verify(existing,asset))return
 if(existing)await cache.delete(url)
 const previous=await verifiedPrevious(url,asset)
 if(previous){await cache.put(url,previous);return}
 const fresh=await fetch(url,{cache:'reload',redirect:'error',credentials:'omit'})
 if(!await verify(fresh.clone(),asset))throw Error('Asset integrity check failed')
 await cache.put(url,fresh)
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  for(const asset of ASSETS.filter(item=>item.group==='shell'))await ensure(cache,asset)
 })())
})
// E tabs can remain open after a different tab accepts the upgrade.
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('message',event=>{
 if(event.data==='activate-update'){event.waitUntil(self.skipWaiting());return}
 if(event.data!=='prepare-offline' || !event.ports[0])return
 const port=event.ports[0]
 const ports=preparation?.ports??new Set()
 ports.add(port)
 if(!preparation){
  const publish=(state,completed,total)=>{for(const client of ports)client.postMessage({state,completed,total})}
  const done=(async()=>{
   const cache=await caches.open(cacheName)
   for(const [state,group] of [['shell','shell'],['ai','ai']]){
    const assets=ASSETS.filter(asset=>asset.group===group)
    publish(state,0,assets.length)
    for(const [index,asset] of assets.entries()){
     await ensure(cache,asset)
     publish(state,index+1,assets.length)
    }
   }
   publish('verify',0,ASSETS.length)
   const keys=await cache.keys()
   if(keys.length!==allowed.size || keys.some(key=>!allowed.has(key.url)))throw Error('Unexpected cache entries')
   for(const [index,asset] of ASSETS.entries()){
    if(!await verify(await cache.match(new URL(asset.path,scope).href),asset))throw Error('Cached asset integrity check failed')
    publish('verify',index+1,ASSETS.length)
   }
   publish('ready')
  })().catch(()=>publish('failed')).finally(()=>{preparation=undefined})
  preparation={ports,done}
 }
 event.waitUntil(preparation.done)
})
self.addEventListener('fetch',event=>{
 const {request}=event
 if(request.method!=='GET')return
 const url=request.mode==='navigate' && request.url===scope?entry:request.url
 const current=allowed.get(url)
 const asset=current??legacy.get(url)
 if(!asset)return
 event.respondWith((async()=>{
  const response=current && await (await caches.open(cacheName)).match(url)
  return response || await verifiedPrevious(url,asset) || fetch(request)
 })())
})

