/* Service Worker for M.H Chocolate Shop PWA (Android & iOS support). */
var CACHE_NAME = "mh-chocolate-shell-v2";
var SHELL_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/cart.js",
  "./js/app.js",
  "./js/runtime-admin.js",
  "./js/luxury-animations.js",
  "./js/pwa.js",
  "./manifest.webmanifest",
  "./assets/images/icon-192.png",
  "./assets/images/icon-512.png",
  "./assets/images/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_ASSETS).catch(function () { /* ignore partial cache errors */ });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key.indexOf("mh-chocolate-") === 0 && key !== CACHE_NAME; }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try {
    url = new URL(req.url);
  } catch (err) {
    return;
  }

  // Only handle same-origin requests; never intercept GitHub API or external URLs.
  if (url.origin !== self.location.origin) return;

  // Network-first for data.json and app code so product & code updates are always fresh.
  var isDataOrApp = /\/(data\.json|index\.html)?$/i.test(url.pathname) ||
    /\.(html|js|css|json|webmanifest)$/i.test(url.pathname);

  if (isDataOrApp) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy).catch(function () {});
          });
        }
        return res;
      }).catch(function () {
        return caches.match(req);
      })
    );
    return;
  }

  // Cache-first for static images & icons.
  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy).catch(function () {});
          });
        }
        return res;
      });
    })
  );
});
