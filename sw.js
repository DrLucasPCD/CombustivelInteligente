const CACHE_PREFIX = 'combustivel-inteligente-';
const CACHE = `${CACHE_PREFIX}v6`;
const MODEL_CACHE = `${CACHE_PREFIX}3d-v1`;
const MODEL_ASSETS = ['./assets/models/polo-gti-2023.glb', './assets/vendor/model-viewer-4.4.0.min.js'];
const ASSETS = ['./', './index.html', './styles.css', './src/app.js', './src/calculator.js', './src/fuel-log.js', './src/fuel-log-model.js', './src/daily-fuel.js', './src/daily-fuel-model.js',
  './src/vehicles.js', './src/maintenance.js', './src/maintenance-model.js', './src/maintenance-planner.js', './src/maintenance-schedule.js', './src/polo-viewer.js', './assets/models/polo-preview.webp', './manifest.webmanifest', './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  ...[400, 500, 600, 700].map(weight => `./assets/fonts/dm-sans-${weight}.ttf`),
  ...[400, 500, 600, 700, 800].map(weight => `./assets/fonts/manrope-${weight}.ttf`)];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE && key !== MODEL_CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.href.startsWith(self.registration.scope)) return;
  // Cache only the app shell. Source/API links remain ordinary network requests.
  const known = ASSETS.some(asset => new URL(asset, self.registration.scope).href === url.href);
  const modelAsset = MODEL_ASSETS.some(asset => new URL(asset, self.registration.scope).pathname === url.pathname);
  if ((!known && !modelAsset && event.request.mode !== 'navigate') || event.request.headers.has('range')) return;
  event.respondWith(caches.open(modelAsset ? MODEL_CACHE : CACHE).then(async cache => {
    const cacheKey = modelAsset ? `${url.origin}${url.pathname}` : event.request;
    const cached = await cache.match(cacheKey);
    try {
      const response = await fetch(event.request);
      if (response.ok) {
        try { await cache.put(cacheKey, response.clone()); } catch { /* Quota failures must not discard a successful network response. */ }
      }
      return response;
    } catch {
      return cached || (event.request.mode === 'navigate' ? cache.match('./index.html') : Response.error());
    }
  }));
});
