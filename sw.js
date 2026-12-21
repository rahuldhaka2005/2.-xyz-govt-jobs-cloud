'use strict';
const CACHE='xyz-portal-2026-12-v1797344307894';
const STATIC=['/','/css/style.css','/manifest.json','/assets/emblem.svg','/assets/icon-192.png','/assets/icon-512.png','/assets/civic.webp','/assets/fonts/inter.woff2','/assets/fonts/plus-jakarta-sans.woff2',...['theme','config','core','db','icons','ui','profile','tools','pages','detail','router','boot'].map(n=>`/js/${n}.js`)];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('xyz-portal-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==location.origin||/^\/(admin|rs-admin|\.netlify|api)/.test(u.pathname))return;
 if(req.mode==='navigate'){e.respondWith(fetch(req).catch(()=>caches.match('/')));return;}
 if(!STATIC.includes(u.pathname))return;
 e.respondWith((async()=>{const cache=await caches.open(CACHE);try{const r=await fetch(req);if(r.ok)await cache.put(u.pathname,r.clone());return r;}catch{return (await cache.match(u.pathname))||Response.error();}})());
});
