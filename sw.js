// The cached app shell and the player's localStorage are independent.
const PREFIX='qwixx-sheet-';
const CACHE=PREFIX+'v6';
const ROOT=self.registration.scope;
const url=name=>new URL(name,ROOT);
const ENTRY=url('index.html');
const ASSETS=['index.html','style.css','app.js','game.js','manifest.webmanifest','dice-icon-180.png','dice-icon-192.png','dice-icon-512.png'].map(name=>url(name).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(asset=>new Request(asset,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const target=new URL(request.url);
  if(target.origin!==url('').origin||!target.href.startsWith(ROOT))return;
  if(target.pathname===url('version.json').pathname)return; // Always fetch current release metadata from the network.
  const navigation=request.mode==='navigate'&&(target.pathname===url('').pathname||target.pathname===ENTRY.pathname);
  const asset=ASSETS.find(href=>new URL(href).pathname===target.pathname);
  if(!navigation&&!asset)return;
  const canonical=navigation?ENTRY.href:asset;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(request,{cache:'no-store'});
      if(response.ok&&!response.redirected){try{await cache.put(canonical,response.clone());}catch{}}
      if(response.ok)return response;
      return await cache.match(canonical)||response;
    }catch{
      return await cache.match(canonical)||new Response('Open Qwixx Scorecard online once to prepare for offline play.',{status:503,headers:{'Content-Type':'text/plain'}});
    }
  })());
});
