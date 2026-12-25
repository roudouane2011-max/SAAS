/* EL GOLEA CLOUD — Phase 8A Service Worker (Offline-First PWA)
 * Strategies:
 *  - Navigations: network-first, fallback to cached app shell (/index.html).
 *  - Static assets (/assets/, /icons/): cache-first (hashed, immutable).
 *  - GET /api/*: network-first, fallback to cache (last known state, offline read).
 *  - Mutations (POST/PUT/PATCH/DELETE): network only — offline writes are queued
 *    by the app layer (IndexedDB) and pushed idempotently via /api/sync/push.
 */
const SHELL_CACHE = 'elgolea-shell-v1';
const ASSET_CACHE = 'elgolea-assets-v1';
const API_CACHE = 'elgolea-api-v1';
const CACHES = [SHELL_CACHE, ASSET_CACHE, API_CACHE];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(['/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']))
      .then(() => self.skipWaiting())
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !CACHES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res && res.status === 200 && request.method === 'GET') {
      cache.put(request, res.clone());
    }
    return res;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res && res.status === 200) {
    cache.put(request, res.clone());
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // mutations: network only (app-layer offline queue handles them)

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return; // fonts/CDN: default handling

  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(request, SHELL_CACHE).catch(async () => {
        const cache = await caches.open(SHELL_CACHE);
        const shell = await cache.match('/index.html');
        if (shell) return shell;
        return Response.error();
      })
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    // Auth endpoints must never be served stale from cache.
    if (url.pathname.startsWith('/api/auth/')) return;
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }
});
