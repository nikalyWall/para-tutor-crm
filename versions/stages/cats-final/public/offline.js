const retry = document.querySelector("button");
let resumeTimer;
async function reconnect() {
  clearTimeout(resumeTimer);
  if (retry.disabled) return;
  retry.disabled = true;
  const status = document.querySelector('[role="status"]');
  status.textContent = "Проверяем связь…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch("/offline.html", {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw Error();
    location.reload();
  } catch {
    status.textContent =
      "Связи пока нет. Проверьте подключение и попробуйте ещё раз.";
    retry.disabled = false;
  } finally {
    clearTimeout(timeout);
  }
}
// The page can receive "online" before its service worker can fetch the
// original navigation. Let the connection settle before reloading via the
// worker. A manual retry stays immediate, even during that short interval.
window.addEventListener("online", () => {
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    if (navigator.onLine) reconnect();
  }, 350);
});
window.addEventListener("offline", () => clearTimeout(resumeTimer));
retry.addEventListener("click", reconnect);

const cat = document.querySelector('img[data-mood="offline"]');
if (cat && window.matchMedia) {
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  function updateCat() {
    const mode = motion.matches ? "live" : "still";
    if (cat.dataset.motion === mode) return;
    cat.dataset.motion = mode;
    cat.src = mode === "live" ? "/cat-offline-live.webp" : "/cat-offline.webp";
  }
  cat.addEventListener("error", () => {
    if (cat.dataset.motion !== "live") return;
    cat.dataset.motion = "still";
    cat.src = "/cat-offline.webp";
  });
  motion.addEventListener("change", updateCat);
  updateCat();
}
