const name = "para-static-v1",
  files = [
    "/offline.html",
    "/brand.svg",
    "/chip.svg",
    "/sky.svg",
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
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || e.request.method !== "GET") return;
  if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  else if (files.includes(u.pathname))
    e.respondWith(caches.match(u.pathname).then((r) => r || fetch(e.request)));
});
