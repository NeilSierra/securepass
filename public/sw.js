const VERSION = '1.3.2';
const SHELL_CACHE = `securepass-shell-v${VERSION}`;
const STATIC_CACHE = `securepass-static-v${VERSION}`;

const APP_SHELL_ROUTES = [
  '/',
  '/vault',
  '/api-keys',
  '/recovery-codes',
  '/qr-transfer',
  '/add',
  '/icon.png',
  '/securepass-logo.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll(
          APP_SHELL_ROUTES.map((url) => new Request(url, { cache: 'reload' }))
        )
      )
      .catch(() => {
        // Ignore individual precache failures in dev
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const activeCaches = new Set([SHELL_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !activeCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname === '/icon.png' ||
    pathname === '/securepass-logo.png' ||
    pathname === '/manifest.webmanifest' ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|css|js)$/i.test(pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Live security APIs: never serve stale cached results
  if (
    url.pathname === '/api/health' ||
    url.pathname === '/api/security/check'
  ) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            JSON.stringify({
              error: 'Offline',
              offline: true,
              message:
                'No internet connection. Live security APIs cannot be reached.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }
          )
      )
    );
    return;
  }

  // Favicon proxy: cache-first with clean 404 when offline and uncached
  if (url.pathname === '/api/favicon') {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return new Response(null, { status: 404 });
        }
      })
    );
    return;
  }

  // Next.js static chunks & app icons/manifest: cache-first
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
    );
    return;
  }

  // Page navigations (and RSC / route transitions): network-first, fall back to cached shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          const exactMatch =
            (await cache.match(url.pathname)) || (await cache.match(request));
          if (exactMatch) return exactMatch;
          const rootShell = await cache.match('/');
          if (rootShell) return rootShell;
          return new Response(
            '<!doctype html><html><body style="font-family:sans-serif;padding:24px;"><h1>SecurePass Offline</h1><p>Please reload once cached.</p></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html' } }
          );
        })
    );
    return;
  }
});
