const F=['./','index.html','manifest.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open('cyber3').then(c=>c.addAll(F))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!='cyber3').map(n=>caches.delete(n))))));
