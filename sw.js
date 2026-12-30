const V="horn-1af1267e60",FILES=["./", "index.html", "partitur/index.html", "manifest.webmanifest", "pdf.min.js", "pdf.worker.min.js", "pdf-lib.min.js", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "p0.png", "p1.png", "p2.png", "p3.png", "p4.png", "p5.png", "p6.png", "p7.png", "p8.png", "h0.png", "h1.png", "h2.png", "h3.png", "h4.png", "h5.png", "h6.png", "h7.png", "h8.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("horn-")&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 // Unterordner sind eigene Seiten
 const pfad=new URL(e.request.url).pathname.slice(new URL(self.registration.scope).pathname.length);if(pfad.includes("/")&&!pfad.startsWith("partitur/"))return;
 e.respondWith(caches.open(V).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==="navigate"&&await c.match(pfad.startsWith("partitur")?"partitur/index.html":"index.html"))||fetch(e.request)))});
