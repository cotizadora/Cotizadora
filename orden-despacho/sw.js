const CACHE="orden-despacho-v3";
const ARCHIVOS=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./preview.jpg"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARCHIVOS)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const copia=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copia));return res})))});
