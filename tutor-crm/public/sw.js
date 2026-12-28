const name = "para-static-v13";
const animations = [
  "/cat-offline-live.webp",
  "/cat-happy-live.webp",
  "/cat-curious-live.webp",
];
const files = [
  "/offline.html",
  "/offline.js",
  "/brand.svg",
  "/mark.svg",
  "/favicon.svg",
  "/32.png",
  "/kitten.webp",
  "/cat-offline.webp",
  "/cat-happy.webp",
  "/cat-curious.webp",
  "/bell.webp",
  "/bell-live.webp",
  "/pencils-live.webp",
  "/bloom-live.webp",
  "/pencils.webp",
  "/bloom.webp",
  "/anna.svg",
  "/ilya.svg",
  "/max.svg",
  "/180.png",
  "/192.png",
  "/512.png",
  ...["student", "teacher"].flatMap((role) =>
    ["180.png", "192.png", "512.png", "32.png", "favicon.svg"].map(
      (file) => "/" + role + "/" + file,
    ),
  ),
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then(async (cache) => {
        await cache.addAll(files);
        // A missing animation must not prevent the offline page from installing.
        await Promise.allSettled(animations.map((src) => cache.add(src)));
      })
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    Promise.all(
      [
        "para-static-v1",
        "para-static-v2",
        "para-static-v3",
        "para-static-v4",
        "para-static-v5",
        "para-static-v6",
        "para-static-v7",
        "para-static-v8",
        "para-static-v9",
        "para-static-v10",
        "para-static-v11",
        "para-static-v12",
      ].map((v) => caches.delete(v)),
    ).then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || e.request.method !== "GET") return;
  if (u.pathname === "/api" || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate")
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(name).then((c) => c.match("/offline.html")),
      ),
    );
  else if (files.includes(u.pathname) || animations.includes(u.pathname))
    e.respondWith(
      caches
        .open(name)
        .then((c) => c.match(u.pathname))
        .then((r) => r || fetch(e.request)),
    );
});
