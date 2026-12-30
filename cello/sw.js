const V="cello-55e1851f6a",FILES=["./", "index.html", "manifest.webmanifest", "pdf.min.js", "pdf.worker.min.js", "pdf-lib.min.js", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "c0.png", "c1.png", "c2.png", "c3.png", "c4.png", "c5.png", "c6.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("cello-")&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 // Unterordner sind eigene Seiten
 if(new URL(e.request.url).pathname.slice(new URL(self.registration.scope).pathname.length).includes("/"))return;
 e.respondWith(caches.open(V).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==="navigate"&&await c.match("index.html"))||fetch(e.request)))});
