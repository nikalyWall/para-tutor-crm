import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
ctx.setDefaultTimeout(9500);
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (err) => errors.push(err.name));
const root = "http://127.0.0.1:8765";
const site = "http://site.localhost:8765";
const ready = () => p.waitForFunction(() => navigator.serviceWorker.controller);
const cats = ["/cat-offline.webp", "/cat-happy.webp", "/cat-curious.webp"];
const liveCats = cats.map((src) => src.replace(".webp", "-live.webp"));
const checkCat = async (parent, mood, motion) => {
  const img = parent.locator(
    `img[data-mood="${mood}"][data-motion="${motion}"]`,
  );
  const src = "/cat-" + mood + (motion === "live" ? "-live" : "") + ".webp";
  assert.equal(await img.getAttribute("src"), src);
  await img.evaluate((el) => el.decode());
};
const checkNotice = async (state, container = p, motion = "still") => {
  const notice = container.locator(".connection." + state);
  await notice.waitFor();
  assert.equal(await p.locator(".connection").count(), 1);
  assert.equal(await notice.getAttribute("role"), "status");
  assert.match(
    await notice.innerText(),
    state === "offline" ? /Нет связи/ : /Связь восстановлена/,
  );
  await checkCat(notice, state === "offline" ? "offline" : "happy", motion);
  await notice.scrollIntoViewIfNeeded();
  const fits = await notice.evaluate((box) => {
    const bounds = box.getBoundingClientRect();
    const parts = [...box.children].map((el) => el.getBoundingClientRect());
    return (
      bounds.left >= 0 &&
      bounds.right <= innerWidth + 1 &&
      box.scrollWidth <= box.clientWidth + 1 &&
      parts[0].width >= 56 &&
      parts.every(
        (a, i) =>
          a.left >= bounds.left &&
          a.right <= bounds.right + 1 &&
          a.top >= bounds.top &&
          a.bottom <= bounds.bottom + 1 &&
          parts
            .slice(i + 1)
            .every(
              (b) =>
                a.right <= b.left ||
                b.right <= a.left ||
                a.bottom <= b.top ||
                b.bottom <= a.top,
            ),
      )
    );
  });
  assert(fits, "Плашка связи и её элементы должны помещаться без наложений");
  if (state === "offline")
    assert(await notice.getByRole("button", { name: "Повторить" }).isVisible());
};
const save = async (key) => {
  if (process.env.CAPTURE) {
    mkdirSync(".tools/launch", { recursive: true });
    await p.screenshot({ path: ".tools/launch/pwa-" + key + ".png" });
  }
};
const checkCache = async () => {
  const entries = await p.evaluate(async () => {
    const keys = await caches.keys();
    return Promise.all(
      keys.map(async (key) => ({
        key,
        paths: (await (await caches.open(key)).keys()).map(
          (q) => new URL(q.url).pathname,
        ),
      })),
    );
  });
  assert.deepEqual(
    entries.map((c) => c.key),
    ["para-static-v13"],
  );
  const paths = entries[0].paths;
  assert(
    paths.includes("/offline.html") &&
      paths.includes("/kitten.webp") &&
      [...cats, ...liveCats].every((src) => paths.includes(src)) &&
      paths.includes("/offline.js"),
  );
  assert(
    paths.every((path) =>
      /^\/(?:offline\.(html|js)|(?:teacher\/|student\/)?[\w-]+\.(?:png|svg|webp))$/.test(
        path,
      ),
    ),
  );
};
try {
  for (const [role, path] of [
    ["hub", "/manifest.webmanifest"],
    ["teacher", "/teacher/manifest.webmanifest"],
    ["student", "/student/manifest.webmanifest"],
    ["parent", "/parent.webmanifest"],
  ]) {
    const manifest = await (await ctx.request.get(root + path)).json();
    assert.equal(manifest.id, role === "parent" ? "/parent" : "/");
    assert(manifest.description);
    assert.equal(manifest.start_url, manifest.id);
    for (const item of [...manifest.icons, ...(manifest.shortcuts ?? [])]) {
      const url = new URL(item.src ?? item.url, root);
      assert.equal(url.origin, root);
      assert.equal((await ctx.request.get(url.href)).status(), 200);
    }
  }
  await p.goto(site + "/t/anna");
  await p.locator(".times button").first().waitFor();
  await ready();
  await checkCache();
  assert.equal(await p.locator(".connection").count(), 0);
  await p.locator("[name=name]").fill("Учебный черновик");
  await p.locator(".times button").first().click();
  await ctx.setOffline(true);
  await checkNotice("offline");
  await save("draft");
  const images = await p.evaluate(
    (paths) =>
      Promise.all(
        paths.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return [img.naturalWidth, img.naturalHeight];
        }),
      ),
    [...cats, ...liveCats],
  );
  assert.deepEqual(
    images.slice(0, cats.length),
    cats.map(() => [640, 512]),
  );
  for (const [width, height] of images.slice(cats.length))
    assert(width > 0 && width * 4 === height * 5);
  for (const src of liveCats) {
    const { loops, frames } = await p.evaluate(async (url) => {
      const response = await caches.match(url);
      const data = new DataView(await response.arrayBuffer());
      let loops = 0,
        frames = 0;
      // Walk RIFF chunks, including the padding byte after odd-sized payloads.
      for (let pos = 12; pos + 8 <= data.byteLength;) {
        const tag = new TextDecoder().decode(
          new Uint8Array(data.buffer, pos, 4),
        );
        const size = data.getUint32(pos + 4, true);
        if (tag === "ANIM") loops = data.getUint16(pos + 12, true);
        if (tag === "ANMF") frames++;
        pos += 8 + size + (size % 2);
      }
      return { loops, frames };
    }, src);
    assert.equal(loops, 1, src);
    assert(frames > 1, src);
  }
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await checkNotice("offline", p, "live");
  await p.locator(".connection img").dispatchEvent("error");
  await checkNotice("offline");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 320, height: 640 });
  await checkNotice("offline");
  assert(
    await p.locator("form button.primary").evaluate((el) => {
      el.scrollIntoView({ block: "end", behavior: "instant" });
      const box = el.getBoundingClientRect();
      return (
        box.bottom <=
        document.querySelector(".connection").getBoundingClientRect().top
      );
    }),
    "Кнопка записи должна оставаться доступной при прокрутке",
  );
  await save("draft-small");
  await ctx.setOffline(false);
  await checkNotice("restored");
  assert(
    await p.locator("form button.primary").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.top >= 0 &&
        box.bottom <=
          document.querySelector(".connection").getBoundingClientRect().top
      );
    }),
    "Уведомление о восстановлении связи должно оставлять кнопку записи видимой",
  );
  await save("restored");
  assert.equal(await p.locator("[name=name]").inputValue(), "Учебный черновик");
  assert(await p.locator(".booking-choice").isVisible());
  await ctx.setOffline(true);
  await p.reload();
  await p.getByText("Пока нет связи").waitFor();
  await checkCat(p, "offline", "still");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert(!(await p.locator("body").innerText()).includes("Учебный черновик"));
  await save("offline");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await checkCat(p, "offline", "live");
  await p.locator("header img").dispatchEvent("error");
  await checkCat(p, "offline", "still");
  await p.getByRole("button", { name: "Попробовать снова" }).click();
  await p.getByText(/Связи пока нет/).waitFor();
  await ctx.setOffline(false);
  await p.locator(".times button").first().waitFor();
  assert.equal(p.url(), site + "/t/anna");
  assert.equal(await p.locator(".connection").count(), 0);
  assert.equal(await p.locator("[name=name]").inputValue(), "");
  await checkCache();
  await p.goto(root + "/profiles?demo=1");
  await p
    .getByRole("button", { name: /Анна Белова/ })
    .first()
    .click();
  await p.locator(".teacher-day").waitFor();
  await ready();
  assert.equal(await p.locator(".connection").count(), 0);
  await p.locator(".openings button").first().click();
  const dialog = p.getByRole("dialog");
  await dialog.locator("[name=minutes]").fill("35");
  await ctx.setOffline(true);
  await dialog.getByText(/Оставьте форму открытой/).waitFor();
  await checkNotice("offline", dialog, "live");
  await save("dialog");
  await dialog.getByRole("button", { name: "Проверить время" }).click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(await dialog.getByRole("alert").locator("img").count(), 0);
  await ctx.setOffline(false);
  await checkNotice("restored", dialog, "live");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await checkNotice("restored", dialog);
  await dialog
    .getByText(/Оставьте форму открытой/)
    .waitFor({ state: "hidden" });
  assert.equal(await dialog.locator("[name=minutes]").inputValue(), "35");
  await p.keyboard.press("Escape");
  await p.locator(".connection").waitFor({ state: "detached" });
  await checkCache();
  await ctx.setOffline(true);
  await p.reload();
  await p.getByText("Пока нет связи").waitFor();
  assert(!/Белова|Соколов|Заявки/.test(await p.locator("body").innerText()));
  await ctx.setOffline(false);
  await p.locator(".teacher-day").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "4 манифеста, три однократные анимации, статичные варианты, плашки связи, сохранение формы, ручной повтор и возврат — OK",
  );
} finally {
  await browser.close();
}
