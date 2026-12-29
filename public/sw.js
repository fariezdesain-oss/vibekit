const HASHED_CACHE_NAME = "vibekit-static-v2";
const RUNTIME_CACHE_NAME = "vibekit-assets-v2";
const VALID_CACHE_NAMES = new Set([HASHED_CACHE_NAME, RUNTIME_CACHE_NAME]);
const MAX_HASHED_CACHE_ENTRIES = 120;
const OFFLINE_URL = "/offline.html";
const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/pwa/icon-192.png",
  "/pwa/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(RUNTIME_CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) =>
            VALID_CACHE_NAMES.has(key) ? Promise.resolve() : caches.delete(key),
          ),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isHashedStaticPath(pathname) {
  return pathname.startsWith("/_next/static/");
}

function isCacheableStaticPath(pathname) {
  return (
    isHashedStaticPath(pathname) ||
    pathname.startsWith("/pwa/") ||
    pathname === "/icon.svg" ||
    pathname === "/apple-icon.png" ||
    pathname === "/favicon.ico" ||
    pathname === OFFLINE_URL
  );
}

async function putWithLruLimit(cacheName, request, response, maxEntries) {
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  if (typeof maxEntries === "number" && maxEntries > 0) {
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflow = keys.length - maxEntries;
      for (let i = 0; i < overflow; i += 1) {
        await cache.delete(keys[i]);
      }
    }
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, auth, OAuth, or well-known metadata requests.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/oauth/") ||
    url.pathname.startsWith("/.well-known/")
  ) {
    return;
  }

  // Never cache authenticated or dynamic document HTML; fall back to static offline.html on network loss.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match(OFFLINE_URL);
        return (
          cachedOffline ||
          new Response("VibeKit sedang offline.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
    return;
  }

  if (!isCacheableStaticPath(url.pathname)) return;

  if (isHashedStaticPath(url.pathname)) {
    const responsePromise = caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          return putWithLruLimit(
            HASHED_CACHE_NAME,
            request,
            copy,
            MAX_HASHED_CACHE_ENTRIES,
          )
            .catch(() => {})
            .then(() => response);
        }
        return response;
      });
    });
    event.respondWith(responsePromise);
    return;
  }

  const swrPromise = caches.open(RUNTIME_CACHE_NAME).then((cache) =>
    cache.match(request).then((cached) => {
      const networkPromise = fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            return cache
              .put(request, response.clone())
              .catch(() => {})
              .then(() => response);
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return { cached, networkPromise };
    }),
  );

  event.respondWith(
    swrPromise.then(({ cached, networkPromise }) => cached || networkPromise),
  );
  event.waitUntil(
    swrPromise.then(({ networkPromise }) => networkPromise.catch(() => {})),
  );
});
