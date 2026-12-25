const name = "para-static-v9";
const files = [
  "/offline.html",
  "/brand.svg",
  "/mark.svg",
  "/favicon.svg",
  "/32.png",
  "/study.svg",
  "/kitten.webp",
  "/geometry.svg",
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
      .then((c) => c.addAll(files))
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
      ].map((v) => caches.delete(v)),
    ).then(() => self.clients.claim()),
  ),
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
