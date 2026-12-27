const retry = document.querySelector("button");
async function reconnect() {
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
window.addEventListener("online", reconnect);
retry.addEventListener("click", reconnect);
