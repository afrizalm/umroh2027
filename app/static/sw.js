// Service worker for the Umrah guide PWA.
//
// Strategy:
// - Cache-first for the app shell, content JSON (via /api/*), and vendored
//   Three.js — the PRECACHE_URLS list below. These work offline.
// - Network-first for /api/chat/* and /api/translate — live data must
//   never be served stale from cache.
// - Navigation with an empty cache and no network gets a minimal inline
//   page saying the app needs internet on first open, never a blank page.
//
// Bump CACHE_VERSION on each release so a new worker replaces the old
// cache; the page shows the update prompt on `controllerchange`
// (see static/js/pwa.js).

const CACHE_VERSION = "v1";
const CACHE_NAME = `umrah-${CACHE_VERSION}`;

// App shell + content + vendor. "/" and "/index.html" are both listed:
// ServeDir serves index.html for "/", and a direct /index.html request
// must hit the same cached shell.
const PRECACHE_URLS = [
  "/",
  "/index.html",
  "/style.css",
  "/app.js",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/js/tts.js",
  "/js/map3d.js",
  "/js/scenes3d.js",
  "/js/countdown.js",
  "/js/distance.js",
  "/js/pwa.js",
  "/js/sender.js",
  "/vendor/three.min.js",
  "/api/guide",
  "/api/itinerary",
  "/api/doors",
  "/api/phrasebook",
];

const OFFLINE_FIRST_VISIT_MESSAGE =
  "Butuh internet saat pertama membuka aplikasi";

function offlineFallbackResponse() {
  const html =
    "<!doctype html><html lang=\"id\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<title>Panduan Umroh</title></head><body><main><h1>Panduan Umroh</h1>" +
    "<p>" + OFFLINE_FIRST_VISIT_MESSAGE + "</p>" +
    "<p>Hubungkan perangkat ke internet, lalu muat ulang halaman ini.</p>" +
    "</main></body></html>";
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("umrah-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isLiveApi(url) {
  return url.pathname.startsWith("/api/chat") || url.pathname.startsWith("/api/translate");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Live data: network-first, never cached, never served stale.
  if (isLiveApi(url)) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    return;
  }

  // Cross-origin requests (e.g. translation provider via the server is
  // same-origin; anything else is not ours to cache): network only.
  if (url.origin !== self.location.origin) return;

  const isNavigation = request.mode === "navigate";

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          // Cache-first set only: store a fresh copy of a precached URL
          // when the network serves it (e.g. after a version bump).
          if (
            PRECACHE_URLS.includes(url.pathname) &&
            response.ok
          ) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          // Navigation with no cache and no network: the first-visit
          // message instead of a blank page. This branch is unreachable
          // while the shell is cached, because the cached response is
          // returned above.
          if (isNavigation) return offlineFallbackResponse();
          return new Response("offline", { status: 503 });
        });
    }),
  );
});
