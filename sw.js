/* Rayan.TV service worker — index.html network-first؛ الملفات اللي عليها ?v= cache-first
   (بتتغير بس لما الإصدار يتغير)، وأي ملف تاني stale-while-revalidate.
   CACHE version is rewritten on every publish from app.js VER (see tools/publish-data.sh). */
const CACHE = "sahra-v661";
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

/* index.html بس هو اللي network-first: عشان أي نشر جديد يوصل فورًا */
function netFirst(req, fallbackKey) {
  return fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" })).then(function (res) {
    if (res && (res.ok || res.type === "opaque")) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(fallbackKey || req, copy); }).catch(function () {});
    }
    return res;
  }).catch(function () { return caches.match(fallbackKey || req).then(function (hit) { return hit || caches.match("./index.html"); }); });
}
/* ملفات الإصدار (?v=) بتتقرأ من الكاش فورًا — أسرع حاجة، وبتتغير مع رقم الإصدار */
function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    });
  });
}
/* باقي الملفات: هات من الكاش فورًا وحدّث في الخلفية */
function staleWhileRevalidate(req) {
  return caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(netFirst(req, "./index.html")); return; }
  if (url.searchParams.has("v")) { e.respondWith(cacheFirst(req)); return; }
  var path = url.pathname;
  if (/\.(?:png|jpg|jpeg|webp|svg|gif|woff2?|ico)$/.test(path)) { e.respondWith(cacheFirst(req)); return; }
  if (/\.(?:js|css|json|webmanifest)$/.test(path)) { e.respondWith(staleWhileRevalidate(req)); return; }
  e.respondWith(netFirst(req));
});
