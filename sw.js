const CACHE_NAME = 'dimiy-cache-v39';
const BASE_PATH = '/dimiy/';
const ASSETS = [
  `${BASE_PATH}`,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}manifest.json`,
  `${BASE_PATH}icon-192.png`,
  `${BASE_PATH}icon-512.png`,
  `${BASE_PATH}icon.png.jpg`,
  `${BASE_PATH}dimiy_manual_v2.1.pdf`,
  `${BASE_PATH}privacy.html`
];

const BYPASS_HOSTS = [
  'accounts.google.com',
  'www.googleapis.com',
  'oauth2.googleapis.com',
  'content.googleapis.com',
  'script.google.com',
  'script.googleusercontent.com'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.add(`${BASE_PATH}index.html`);
      const rest = ASSETS.filter(url => url !== `${BASE_PATH}index.html`);
      await Promise.allSettled(rest.map(url => cache.add(url)));
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k.startsWith('dimiy-cache-') && k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  let parsedUrl;
  try {
    parsedUrl = new URL(event.request.url);
  } catch (_) {
    return;
  }

  // Ніколи не кешуємо і не перехоплюємо Google Identity Services та Drive API
  if (BYPASS_HOSTS.some(host => parsedUrl.hostname === host || parsedUrl.hostname.endsWith('.' + host))) {
    return;
  }

  // Network-first для актуальних оновлень із надійним офлайн-кешем (ігноруючи query-параметри)
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && (response.ok || response.type === 'opaque')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;

        if (event.request.mode === 'navigate') {
          return (
            (await caches.match(`${BASE_PATH}index.html`, { ignoreSearch: true })) ||
            (await caches.match(`${BASE_PATH}`, { ignoreSearch: true })) ||
            Response.error()
          );
        }

        return Response.error();
      })
  );
});
