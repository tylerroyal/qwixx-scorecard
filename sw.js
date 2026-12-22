// Offline-first app shell. Game progress is stored separately in localStorage.
const PREFIX='qwixx-sheet-';
const BUILD=7;
const CACHE=PREFIX+'v'+BUILD;
const ROOT=new URL(self.registration.scope);
const url=name=>new URL(name,ROOT).href;
const ENTRY=url('index.html');
const scriptPaths=['style.css','app.js','game.js'];
const CORE=[ROOT.href,ENTRY,...scriptPaths.map(name=>url(name+'?v='+BUILD))];
const OPTIONAL=['manifest.webmanifest','dice-icon-180.png','dice-icon-192.png','dice-icon-512.png'].map(url);
const requiredPaths=new Set([...CORE,...OPTIONAL].map(value=>new URL(value).pathname));

async function download(address,timeout=10000){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const request=new Request(address,{cache:'reload',signal:controller.signal});
    const response=await fetch(request);
    if(!response.ok)throw new Error('Could not cache '+new URL(address).pathname+' ('+response.status+')');
    // Complete the small response before clearing the network deadline.
    await response.clone().arrayBuffer();
    return response;
  }finally{clearTimeout(timer);}
}
async function cacheApp(){
  const cache=await caches.open(CACHE);
  // Fetch the actual installed launch URL as well as the exact versioned JS/CSS.
  // Only activate after the entire essential shell has been fetched successfully.
  const files=await Promise.all([download(ROOT.href),...CORE.slice(2).map(download)]);
  const html=await files[0].clone().text();
  if(!html.includes('B'+String(BUILD).padStart(3,'0'))||!html.includes('app.js?v='+BUILD))throw new Error('Release not available yet');
  await Promise.all([
    cache.put(ROOT.href,files[0].clone()),cache.put(ENTRY,files[0]),
    ...CORE.slice(2).map((address,i)=>cache.put(address,files[i+1]))
  ]);
  // Nonessential artwork must never prevent the app shell from working offline.
  await Promise.allSettled(OPTIONAL.map(async address=>cache.put(address,await download(address,4000))));
}
async function isReady(){
  try{
    const cache=await caches.open(CACHE);
    const found=await Promise.all(CORE.map(address=>cache.match(address)));
    return found.every(response=>!!response&&response.ok);
  }catch{return false;}
}
self.addEventListener('install',event=>{
  event.waitUntil(cacheApp().then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  // Retain the immediately previous cache during upgrade; never touch other apps.
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE&&key!==PREFIX+'v'+(BUILD-1)).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',event=>{
  const kind=event.data?.type,port=event.ports?.[0];
  if(!port||!['CHECK_OFFLINE','PREPARE_OFFLINE'].includes(kind))return;
  event.waitUntil((async()=>{
    let error='';
    try{if(kind==='PREPARE_OFFLINE'&&!(await isReady()))await cacheApp();}catch(e){error=e.message||'Offline preparation failed';}
    port.postMessage({type:'OFFLINE_STATUS',build:BUILD,ready:await isReady(),error});
  })());
});
function offlinePage(){
  return new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Qwixx Scorecard</title><body style="font:16px system-ui;background:#101925;color:#fff;padding:28px"><h1>Qwixx is not cached yet</h1><p>Connect to the internet once, open the installed scorecard, and check App options → Prepare offline.</p><button onclick="location.reload()">Retry</button></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const target=new URL(request.url);
  if(target.origin!==ROOT.origin||!target.pathname.startsWith(ROOT.pathname))return;
  if(target.pathname===new URL(url('version.json')).pathname)return;
  const shellPath=target.pathname===ROOT.pathname||target.pathname===new URL(ENTRY).pathname;
  // Recognize launch URLs even with query strings and on browsers that expose
  // a nonstandard navigation mode. The exact root and /index.html are cached.
  if(!shellPath&&!requiredPaths.has(target.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(shellPath){
      const cached=await cache.match(target.pathname===ROOT.pathname?ROOT.href:ENTRY)||await cache.match(ROOT.href)||await cache.match(ENTRY);
      if(cached)return cached;
      try{
        const response=await fetch(request);
        if(response.ok)return response;
      }catch{}
      return offlinePage();
    }
    // Serve exact versioned assets from the installed release, not a mixture
    // of the online release and a stale local release.
    const known=scriptPaths.find(name=>target.pathname===new URL(url(name)).pathname);
    const key=known?(target.search?target.href:url(known+'?v='+BUILD)):url(target.pathname.slice(ROOT.pathname.length));
    const cached=await cache.match(key)||await caches.match(key);
    if(cached)return cached;
    try{
      const response=await fetch(request);
      if(response.ok&&OPTIONAL.includes(key))await cache.put(key,response.clone()).catch(()=>{});
      return response;
    }catch{return new Response('Offline resource unavailable',{status:503,headers:{'Content-Type':'text/plain'}});}
  })());
});
