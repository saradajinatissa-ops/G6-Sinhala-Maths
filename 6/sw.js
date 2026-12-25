const CACHE_NAME = 'g6-maths-v5';
const ASSET_LIST_URL = new URL('offline-assets.json', self.registration.scope);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(ASSET_LIST_URL);
    if (!response.ok) {
      throw new Error(`Could not load offline asset list: ${response.status}`);
    }
    const assets = await response.json();
    const cache = await caches.open(CACHE_NAME);
    const urls = assets.map(path => new URL(path, self.registration.scope).href);
    await cache.addAll(urls);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith('g6-maths-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach(client => client.postMessage({ type: 'APP_UPDATED' }));
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) {
        return cached;
      }
      if (request.mode === 'navigate') {
        const appShell = await caches.match(new URL('./', self.registration.scope));
        if (appShell) {
          return appShell;
        }
      }
      throw error;
    }
  })());
});
