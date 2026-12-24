const CACHE = 'otr-v3';
const LIBS = [
  'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://fastly.jsdelivr.net/npm/barcode-detector@3/dist/iife/ponyfill.min.js',
  'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'
];

async function fetchAny(request) {
  try { return await fetch(request.url, { mode: 'cors' }); }
  catch (_) { return fetch(request); }
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(['./', './index.html']);
    await Promise.allSettled(LIBS.map(async url => cache.put(url, await fetchAny(new Request(url)))));
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // الصفحة: من النت الأول عشان التحديثات توصل، ولو مفيش نت من النسخة المحفوظة
  if (url.origin === location.origin) {
    event.respondWith(fetch(request.url, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(request, copy)); }
      return res;
    }).catch(async () => (await caches.match(request, { ignoreSearch: true })) || caches.match('./index.html')));
    return;
  }

  // المكتبات وصور المنتجات: من المحفوظ الأول
  const cacheable = /(^|\.)(jsdelivr\.net|unpkg\.com|sheetjs\.com|projectnaptha\.com)$/.test(url.hostname)
    || url.pathname.includes('/storage/v1/object/public/otr-products/');
  if (!cacheable) return;
  event.respondWith(caches.match(request.url).then(hit => hit || fetchAny(request).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(request.url, copy)); }
    return res;
  })));
});
