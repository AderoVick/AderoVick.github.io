const CACHE = 'aderovick-hub-v23';
const ASSETS = ['./','index.html','services/','apps/','contact/','assets/css/layout.css?v=2','assets/css/consulting.css','assets/js/scenarios.js','order.html','portal.html','checkout.html','assets/css/styles.css','assets/js/config.js?v=public-1','assets/brand/pages.css?v=1','assets/brand/utility.css?v=1','assets/brand/evenfield-logo-compact.svg','assets/brand/evenfield-logo-compact-dark.svg','assets/js/app.js','data/projects.json','data/services.json','data/posts.json','assets/icons/favicon.svg','assets/icons/ridge.svg','assets/brand/favicon.svg','assets/css/home.css','portfolio/fonts/inter.woff2','assets/fonts/newsreader-normal-400.woff2','assets/fonts/newsreader-italic-400.woff2','research/','assets/css/studio.css?v=evenfield-2','assets/css/research.css','assets/css/brief.css','assets/css/experiment.css','assets/js/navigation.js','assets/js/study-art.js','assets/js/surface.js?v=2','assets/js/research.js','assets/js/brief.js','assets/js/experiment.js','data/research/index.json','data/research/nowcast.csv','data/research/datacenter.csv','data/research/trials.csv','data/research/survey-interviewers.csv','data/research/retail-discount.csv','data/research/urban-capacity.csv','data/research/bitcoin-nasdaq.csv','data/research/textpulse.csv','data/research/reserve.csv','data/research/flips.csv','data/research/privacy.csv','data/research/insurance.csv','data/research/mules.csv','data/research/reasoning.csv','data/research/linkage.csv'];
// Revalidate the new offline bundle instead of copying old HTTP cache entries.
self.addEventListener('install', event => {
  const requests = ASSETS.map(url => new Request(url, {cache: 'no-cache'}));
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(requests)));
});
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('aderovick-hub-') && key !== CACHE).map(key => caches.delete(key))))));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Do not persist legacy order details in browser cache keys.
  if (url.search && /^\/(?:order|portal|checkout|success)\.html$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const page = request.mode === 'navigate';
      const response = page ? await fetch(request, {cache: 'no-cache'}) : await fetch(request);
      if (response.ok && response.status !== 206) cache.put(request,response.clone()).catch(() => {});
      return response;
    } catch {
      const hit = await cache.match(request);
      if (hit) return hit;
      if (request.mode !== 'navigate') return Response.error();
      // Cache the study on demand. Never substitute the homepage for a missing paper or download.
      if (url.pathname.startsWith('/ai-datacenter-energy/') || url.pathname.startsWith('/bitcoin-nasdaq-spillover/') || url.pathname.startsWith('/urban-analytics-suite/') || url.pathname.startsWith('/victor-analytics-portfolio/') || url.pathname.startsWith('/survey-data-check/')) {
        const path = url.pathname.replace(/\/index\.html$/, '/');
        const cached = await cache.match(path);
        if (cached) return cached;
        if (path.endsWith('/')) return await cache.match(path + 'index.html') || Response.error();
        return Response.error();
      }
      const section = url.pathname.match(/^\/(research|services|apps|contact)\/(?:index\.html)?$/);
      if (section) return cache.match(`./${section[1]}/`);
      return url.pathname === '/' ? cache.match('./index.html') : Response.error();
    }
  })());
});
