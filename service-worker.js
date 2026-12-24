const CACHE = 'aderovick-hub-v3';
const ASSETS = ['./','index.html','order.html','portal.html','checkout.html','assets/css/styles.css','assets/js/config.js','assets/js/app.js','data/projects.json','data/services.json','data/posts.json','assets/icons/favicon.svg','assets/icons/ridge.svg','assets/css/home.css','portfolio/fonts/inter.woff2','assets/fonts/newsreader-normal-400.woff2','assets/fonts/newsreader-italic-400.woff2','assets/img/highlands.webp','assets/img/highlands-sm.webp','assets/img/money.webp','assets/img/reasoning.webp','assets/img/lift.webp'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('aderovick-hub-') && key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin || new URL(event.request.url).pathname.startsWith('/api/')) return;
  event.respondWith(fetch(event.request).then(response => { if(!response.ok || response.status === 206) return response; const copy=response.clone(); caches.open(CACHE).then(cache=>cache.put(event.request,copy)); return response; }).catch(()=>caches.match(event.request).then(hit=>hit || (event.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
