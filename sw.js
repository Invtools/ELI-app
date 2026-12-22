/* Invtools 離線殼 service worker
   - HTML：network-first（有網永遠拎最新版，唔會俾舊版困住），離線先用 cache
   - 靜態檔（圖／manifest）：cache-first＋背景更新
   - 跨站數據 API：完全唔攔截，離線時由各頁自己顯示最後更新／快照標示 */
var CACHE = "invtools-shell-v1";
var SHELL = [
  "./",
  "index.html",
  "record.html",
  "screener.html",
  "fx-guide.html",
  "fx-record.html",
  "markets.html",
  "rates.html",
  "reports.html",
  "manifest.webmanifest",
  "image.png",
  "tutorial/step1-home.jpg",
  "tutorial/step2-password.jpg",
  "tutorial/step3-backup.jpg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.allSettled(SHELL.map(function (u) { return c.add(u); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; /* 數據 API 直通 */

  var isHtml = req.mode === "navigate" ||
    /\.html$/.test(url.pathname) || /\/$/.test(url.pathname);

  if (isHtml) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match("index.html");
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
