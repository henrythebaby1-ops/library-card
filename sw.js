// Network first, so updates arrive right away; the saved copy is used offline.
const CACHE = "library-card-v2";
const FILES = ["./", "index.html", "styles.css?v=2", "mode.js", "app.js?v=2", "scenes.js?v=2", "themes.js?v=2", "vault.json", "manifest.webmanifest", "icons/icon.svg", "icons/icon-180.png", "icons/icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("library-card-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.url.includes("/media/")) return; // background clips are large, so they aren't saved
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
