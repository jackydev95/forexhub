// Service worker: cho phep cai web thanh app (PWA) va mo nhanh nhu app.
// - js/css/anh/thu vien chart: lay tu bo nho may truoc (file co ?v= khong bao gio doi noi dung), tai mang sau
// - trang HTML: luon lay ban moi tu mang; mat mang moi dung ban da luu
// - /api/*: khong bao gio luu (gia realtime, du lieu tai khoan)
const CACHE = "btf-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return;
  const isPage = req.mode === "navigate";
  const isAsset = url.origin === location.origin ? /^\/(js|css|img)\//.test(url.pathname) : /unpkg\.com|jsdelivr\.net/.test(url.host);
  if (isPage) {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return r; })
      .catch(() => caches.match(req).then((r) => r || caches.match("/"))));
    return;
  }
  if (!isAsset) return;
  const save = (r) => { if (r.ok || r.type === "opaque") { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return r; };
  if (url.searchParams.has("v") || url.origin !== location.origin) {
    // co phien ban co dinh -> lay bo nho truoc, mo app gan nhu tuc thi
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(save)));
  } else {
    // khong co phien ban (logo, icon...) -> lay mang truoc de luon moi, mat mang thi dung ban luu
    e.respondWith(fetch(req).then(save).catch(() => caches.match(req)));
  }
});
