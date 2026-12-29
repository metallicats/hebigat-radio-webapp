const CACHE_NAME = "hebigat-radio-v9";
const APP_SHELL = [
  "/",
  "/styles.css",
  "/app.js",
  "/manifest.webmanifest",
  "/images/favicon.png",
  "/images/icon-512.png",
  "/images/station-emblem.jpg",
  "/images/hero-banner.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept live audio streams, cross-origin requests, or real-time Subwave API calls
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/persona-avatar/") ||
    url.pathname.startsWith("/stream.") ||
    url.pathname === "/irc" ||
    url.pathname.startsWith("/irc/") ||
    url.pathname === "/chat" ||
    url.pathname.startsWith("/chat/") ||
    url.pathname.startsWith("/nye-admin")
  ) {
    return;
  }

  // Network-first for app shell so deployments arrive immediately, with offline cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/")))
  );
});
