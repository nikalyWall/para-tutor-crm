const name = "para-static-v2";
const files = [
  "/offline.html",
  "/brand.svg",
  "/mark.svg",
  "/favicon.svg",
  "/32.png",
  "/study.svg",
  "/geometry.svg",
  "/anna.svg",
  "/ilya.svg",
  "/max.svg",
  "/180.png",
  "/192.png",
  "/512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.delete("para-static-v1").then(() => self.clients.claim())),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || e.request.method !== "GET") return;
  if (e.request.mode === "navigate")
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(name).then((c) => c.match("/offline.html")),
      ),
    );
  else if (files.includes(u.pathname))
    e.respondWith(
      caches
        .open(name)
        .then((c) => c.match(u.pathname))
        .then((r) => r || fetch(e.request)),
    );
});
