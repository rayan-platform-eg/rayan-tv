/* Rayan.TV service worker — network-first for code and data, cache only as offline fallback.
   CACHE version is rewritten on every publish from app.js VER (see tools/publish-data.sh). */
const CACHE = "sahra-v535";
const ASSETS = ["./", "./index.html", "./app.css", "./app.js", "./data.js", "./manifest.webmanifest", "./fonts/cairo-400.woff2", "./icons/icon-192.png", "./icons/rayan-tv-wordmark.png"];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS).catch(function () {}); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isCodeOrData(path) {
  return /\.(?:html|js|css|json|webmanifest)$/.test(path) || path === "/" || /\/$/.test(path);
}
/* network-first: always try the network, bypassing the HTTP cache, and refresh the stored copy. */
function netFirst(req, fallbackKey) {
  return fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" })).then(function (res) {
    if (res && (res.ok || res.type === "opaque")) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(fallbackKey || req, copy); }).catch(function () {});
    }
    return res;
  }).catch(function () { return caches.match(fallbackKey || req).then(function (hit) { return hit || caches.match("./index.html"); }); });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(netFirst(req, "./index.html")); return; }
  var path = url.pathname;
  if (isCodeOrData(path)) { e.respondWith(netFirst(req)); return; }
  if (/\.(png|jpg|jpeg|webp|svg|gif|woff2?|ico)$/.test(path)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        return res;
      });
    }));
    return;
  }
  e.respondWith(netFirst(req));
});
