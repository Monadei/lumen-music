/* Lumen · service worker: network-first with offline fallback */
const CACHE_NAME = "lumen-shell-v46";
const V = "20261130.10";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  `./css/base.css?v=${V}`,
  `./css/app.css?v=${V}`,
  `./css/player.css?v=${V}`,
  `./css/desktop.css?v=${V}`,
  `./css/appearance.css?v=${V}`,
  `./css/features.css?v=${V}`,
  `./css/m3.css?v=${V}`,
  `./css/spotify.css?v=${V}`,
  `./css/lumen16.css?v=${V}`,
  `./css/spotify2.css?v=${V}`,
  `./js/material-color.js?v=${V}`,
  `./js/core.js?v=${V}`,
  "./js/vendor/hls.min.js?v=1.5.17",
  `./js/app.js?v=${V}`,
  "./assets/fonts/roboto-cyrillic.woff2",
  "./assets/fonts/roboto-latin.woff2",
  "./assets/fonts/material-symbols-rounded.woff2?v=20261129.8",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/covers/night-transit.svg",
  "./assets/covers/weightless.svg",
  "./assets/covers/afterglow.svg",
  "./assets/covers/placeholder.svg",
  "./assets/audio/night-transit.wav",
  "./assets/audio/weightless.wav",
  "./assets/audio/afterglow.wav"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Native launcher endpoints are network-only: never cached or served by the shell.
  if (url.pathname.startsWith("/__lumen") || url.pathname.startsWith("/__proxy")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Only full responses belong in the offline shell. Media range
        // requests (206) would corrupt the cached audio file.
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      }),
  );
});
