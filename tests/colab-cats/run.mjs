// Run from the project root against serve.mjs in the isolated Colab runtime.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";

const output = resolve(process.env.CAT_OUTPUT || ".cat-qa/results");
const practice = pathToFileURL(
  resolve("outputs/Пара — пробный кабинет.html"),
).href;
const URLS = {
  hub: "http://127.0.0.1:8865/",
  pupils: "http://teacher.localhost:8865/students",
  teacher: "http://teacher.localhost:8865/",
  guest: "http://site.localhost:8865/t/anna",
  student: "http://student.localhost:8865/",
};
const devices = {
  compact: [320, 568, 2],
  android: [360, 800, 3],
  phone: [390, 844, 3],
  large: [430, 932, 3],
  landscape: [844, 390, 2],
  laptop: [1366, 768, 1],
  desktop: [1920, 1080, 1],
};
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  headless: true,
});
const results = { chrome: browser.version(), devices: {}, failures: [] };
const record = () =>
  writeFileSync(output + "/run.json", JSON.stringify(results, null, 2));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function exercise(name) {
  const [width, height, dpr] = devices[name];
  const touch = dpr > 1;
  const details = {
    width,
    height,
    dpr,
    touch,
    checks: [],
    traces: [],
    errors: [],
    missing: [],
    expectedConsole: [],
  };
  const ctx = await browser.newContext({
    viewport: { width, height },
    screen: { width, height },
    deviceScaleFactor: dpr,
    hasTouch: touch,
    isMobile: touch,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9500);
  let phase = "";
  const missingURL = new URL("/cat-offline-live.webp", URLS.guest).href;
  page.on("requestfailed", (r) => {
    if (phase === "missing-file" && r.url() === missingURL) {
      details.missing.push({
        path: new URL(r.url()).pathname,
        error: r.failure()?.errorText,
      });
    }
  });
  page.on("pageerror", (err) => details.errors.push(String(err).slice(0, 200)));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const url = msg.location().url;
    if (
      phase === "missing-file" &&
      url === missingURL &&
      /net::ERR_(FAILED|INTERNET_DISCONNECTED)/.test(msg.text())
    ) {
      details.expectedConsole.push({
        path: new URL(url).pathname,
        message: msg.text().slice(0, 160),
      });
      return;
    }
    if (!/ERR_INTERNET_DISCONNECTED/.test(msg.text()))
      details.errors.push([
        phase,
        msg.text().slice(0, 160),
        url.startsWith("http://") ? new URL(url).pathname : "",
      ]);
  });
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      !/^http:\/\/(127\.0\.0\.1|(?:teacher|site|student)\.localhost):8865\//.test(
        r.url(),
      )
    )
      details.errors.push("Unexpected external request");
  });
  results.devices[name] = details;
  const save = async (label) => {
    await page.screenshot({
      path: output + "/" + name + "-" + label + ".jpg",
      type: "jpeg",
      quality: 86,
      scale: "css",
      timeout: 6000,
    });
  };
  const button = (label, scope = page) =>
    scope.getByRole("button", { name: label, exact: true });
  const press = async (target) => (touch ? target.tap() : target.click());
  const cat = (mood, live = true) =>
    page.locator(
      'img[data-mood="' +
        mood +
        '"][data-motion="' +
        (live ? "live" : "still") +
        '"]',
    );
  const ok = (label) => {
    details.checks.push(label);
    record();
    console.log(name, label);
  };
  const ready = async (url, target) => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.locator(target).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (url.startsWith("http"))
      await page.waitForFunction(() => navigator.serviceWorker.controller);
  };
  async function measure(locator, requireVisible = true) {
    await locator.waitFor({ state: "visible" });
    const box = await locator.evaluate(async (img) => {
      await img.decode();
      const bounds = img.getBoundingClientRect();
      let { x, y, width: w, height: h } = bounds;
      const vw = innerWidth,
        vh = innerHeight;
      const host = img.closest(
        ".connection,.roster-empty,.try-finish,.kitten,header",
      );
      const parent = host?.getBoundingClientRect();
      const overlap = host
        ? [...host.querySelectorAll("button,a,span,p")].some((other) => {
            if (other.closest(".kitten")) return false;
            const b = other.getBoundingClientRect();
            return (
              b.width &&
              b.height &&
              Math.min(b.right, bounds.right) - Math.max(b.left, x) > 1 &&
              Math.min(b.bottom, bounds.bottom) - Math.max(b.top, y) > 1
            );
          })
        : false;
      const over = document.documentElement.scrollWidth - vw;
      const margins = [x, y, vw - x - w, vh - y - h];
      let cut = false;
      for (
        let node = img.parentElement;
        node && node !== document.body;
        node = node.parentElement
      ) {
        const r = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (
          /hidden|clip|auto|scroll/.test(style.overflowX) &&
          (x < r.left - 1 || x + w > r.right + 1)
        )
          cut = true;
        if (
          /hidden|clip|auto|scroll/.test(style.overflowY) &&
          (y < r.top - 1 || y + h > r.bottom + 1)
        )
          cut = true;
      }
      return {
        x,
        y,
        w,
        h,
        over,
        overlap,
        cut,
        margins,
        natural: [img.naturalWidth, img.naturalHeight],
        viewport: [vw, vh],
        touch: navigator.maxTouchPoints,
        inline: img.src.startsWith("data:"),
        path: img.src.startsWith("data:")
          ? "embedded"
          : new URL(img.src).pathname,
        host: parent ? [parent.width, parent.height] : null,
      };
    });
    if (requireVisible)
      assert(
        Math.min(...box.margins) >= -1,
        "cat outside viewport " + JSON.stringify(box),
      );
    assert(
      box.over <= 1 && !box.overlap && !box.cut,
      "layout " + JSON.stringify(box),
    );
    assert.equal(box.touch > 0, touch);
    assert.deepEqual(box.viewport, [width, height]);
    return box;
  }
  async function trace(label, loc, expected = "motion", opts = {}) {
    const moving = expected === "motion",
      walking = label.startsWith("walk");
    const box = await measure(loc);
    if (!walking) {
      assert.deepEqual(box.natural, moving ? [320, 256] : [640, 512]);
      assert(box.w >= 54 && Math.abs(box.w * 0.8 - box.h) < 1.1);
    }
    const start = performance.now();
    const id = name + "-" + label;
    const track = { id, label, expected, box, ms: [] };
    details.traces.push(track);
    const clip = {
      x: Math.max(0, Math.floor(box.x)),
      y: Math.max(0, Math.floor(box.y)),
      width: Math.min(
        Math.floor(box.w),
        width - Math.max(0, Math.floor(box.x)),
      ),
      height: Math.min(
        Math.floor(box.h),
        height - Math.max(0, Math.floor(box.y)),
      ),
    };
    // Exclude the overlapping play button from the stillness test.
    if (walking) {
      const control = await page.locator(".kitten-toggle").boundingBox();
      track.control = [
        Math.floor(control.x - clip.x) - 3,
        Math.floor(control.y - clip.y) - 3,
      ];
    }
    const scroll = await page.evaluate(() => [scrollX, scrollY]);
    track.scroll = scroll;
    const times = opts.short
      ? [0, 390, 790, 1280, 1650, 2150, 2650]
      : moving
        ? [0, 320, 620, 960, 1310, 1670, 2110, 2470, 2750, 3150, 3680]
        : [0, 460, 1000, 1480];
    for (let i = 0; i < times.length; i++) {
      await wait(Math.max(0, start + times[i] - performance.now()));
      if (i === 2 && !opts.skipFull) await save(label);
      const now = await loc.boundingBox({ timeout: 1100 });
      assert(
        now && Math.abs(now.x - box.x) < 1.1 && Math.abs(now.y - box.y) < 1.1,
        "cat position shifted during " + label,
      );
      track.ms.push(Math.round(performance.now() - start));
      await page.screenshot({
        path: output + "/" + id + "-" + i + ".png",
        clip,
        scale: "css",
        timeout: 4000,
      });
    }
    record();
    console.log("trace", id, track.ms.join(","));
  }
  async function scenario(label, fn) {
    phase = label;
    try {
      await fn();
      ok(label);
    } catch (err) {
      const reason = String(err).slice(0, 430);
      console.log("FAIL", name, phase, reason);
      results.failures.push({ name, phase, reason });
      await save("problem-" + phase).catch(() => {});
      await ctx.setOffline(false).catch(() => {});
      await page
        .emulateMedia({ reducedMotion: "no-preference" })
        .catch(() => {});
      record();
    }
  }
  const motion = (allow) =>
    page.emulateMedia({ reducedMotion: allow ? "no-preference" : "reduce" });
  const show = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
  };
  const inspectCache = async () => {
    const cache = await page.evaluate(async () => {
      const keys = await caches.keys();
      return {
        keys,
        paths: (
          await (
            await caches.open(keys.find((k) => k.startsWith("para-static-")))
          ).keys()
        ).map((q) => new URL(q.url).pathname),
      };
    });
    assert.equal(cache.keys.length, 1);
    for (const mood of ["curious", "offline", "happy"])
      for (const suffix of [".webp", "-live.webp"])
        assert(cache.paths.includes("/cat-" + mood + suffix));
    assert(!cache.paths.some((x) => x.startsWith("/api")));
    details.cache = cache.keys[0];
  };
  const deep = ["phone", "laptop"].includes(name);
  try {
    await scenario("search", async () => {
      await ready(URLS.pupils, ".requestrow");
      const search = page.getByRole("textbox", { name: "Поиск" });
      if (touch) await search.tap();
      await search.fill("Нет такого ученика");
      const image = cat("curious");
      await image.waitFor();
      if (name === "landscape") await show(image);
      await trace("curious", image);
      await press(button("Очистить поиск"));
      assert.equal(await image.count(), 0);
      assert.equal(await search.inputValue(), "");
      await search.fill("Второй поиск");
      if (name === "landscape") await show(image);
      await trace("curious-again", image);
      await motion(false);
      if (deep) await trace("curious-reduced", cat("curious", false), "static");
      else await measure(cat("curious", false));
      await motion(true);
      await image.waitFor();
      await image.dispatchEvent("error");
      await measure(cat("curious", false));
      await inspectCache();
    });
    await scenario("network", async () => {
      await ready(URLS.guest, ".times button");
      const draft = page.locator("[name=name]");
      await draft.fill("Учебный черновик");
      await press(page.locator(".times button").first());
      await inspectCache();
      await ctx.setOffline(true);
      await trace("offline", cat("offline"));
      const retry = button("Повторить");
      await retry.waitFor();
      const bounds = await retry.boundingBox();
      assert(
        bounds.height >= 43 &&
          bounds.y >= 0 &&
          bounds.y + bounds.height <= height + 1,
      );
      const submitted = page.locator("form button.primary").last();
      const clear = await submitted.evaluate((el) => {
        el.scrollIntoView({ block: "end", behavior: "instant" });
        const btn = el.getBoundingClientRect();
        const notice = document
          .querySelector(".connection")
          .getBoundingClientRect();
        return btn.top >= 0 && btn.bottom <= notice.top + 1;
      });
      assert(clear, "the booking button is covered after scrolling");
      await ctx.setOffline(false);
      await trace("restored", cat("happy"), "motion", { short: true });
      await page.locator(".connection").waitFor({ state: "detached" });
      assert.equal(await draft.inputValue(), "Учебный черновик");
      assert(await page.locator(".booking-choice").isVisible());
      if (deep) {
        // A second interruption in the same page reuses both decoded WebPs.
        await ctx.setOffline(true);
        await trace("offline-again", cat("offline"));
        await ctx.setOffline(false);
        await trace("restored-again", cat("happy"), "motion", { short: true });
        await page.locator(".connection").waitFor({ state: "detached" });
        assert.equal(await draft.inputValue(), "Учебный черновик");
        await motion(false);
        await ctx.setOffline(true);
        await trace("offline-reduced", cat("offline", false), "static");
        await ctx.setOffline(false);
        await trace("restored-reduced", cat("happy", false), "static");
        await motion(true);
      }
    });
    await scenario("pwa", async () => {
      await ready(URLS.guest, ".times button");
      await inspectCache();
      await ctx.setOffline(true);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByText("Пока нет связи").waitFor();
      if (deep) await trace("offline-page", cat("offline"));
      else {
        await measure(cat("offline"));
        await save("offline-page");
      }
      await motion(false);
      await measure(cat("offline", false));
      await motion(true);
      await cat("offline").waitFor();
      await cat("offline").dispatchEvent("error");
      await measure(cat("offline", false));
      await press(button("Попробовать снова"));
      await page.getByText(/Связи пока нет/).waitFor();
      await ctx.setOffline(false);
      await page.locator(".times button").first().waitFor();
      assert.equal(page.url(), URLS.guest);
    });
    await scenario("draft", async () => {
      await ready(URLS.teacher, ".teacher-day");
      await press(page.locator(".openings button").first());
      const dialog = page.getByRole("dialog");
      const duration = dialog.locator("[name=minutes]");
      await duration.fill("35");
      // Simulate losing the network while editing an already open form.
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)),
      );
      await ctx.setOffline(true);
      await dialog.getByText(/Оставьте форму открытой/).waitFor();
      const image = cat("offline");
      if (name === "landscape") await show(image);
      if (deep) await trace("form-offline", image);
      else {
        await measure(image);
        await save("form-offline");
      }
      await ctx.setOffline(false);
      if (deep)
        await trace("form-restored", cat("happy"), "motion", { short: true });
      else await measure(cat("happy"));
      assert.equal(await duration.inputValue(), "35");
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
    });
    await scenario("walk", async () => {
      await ready(URLS.hub, ".role-start");
      const walking = page.locator('.kitten[data-walking="true"] img');
      const paused = page.locator('.kitten[data-walking="false"] img');
      await walking.waitFor();
      await save("entrance");
      const bounds = await button("Остановить котёнка").boundingBox();
      assert(
        bounds.width >= 44 &&
          bounds.height >= 44 &&
          bounds.y >= 0 &&
          bounds.y + bounds.height <= height + 1,
      );
      if (deep) await trace("walk", walking);
      else await measure(walking);
      await press(button("Остановить котёнка"));
      if (deep) await trace("walk-paused", paused, "static");
      else await measure(paused);
      await press(button("Запустить котёнка"));
      await walking.waitFor();
      await motion(false);
      await paused.waitFor();
      await motion(true);
    });
    await scenario("practice", async () => {
      await ctx.setOffline(true);
      await ready(practice, ".try-start");
      const click = (label) => press(button(label).first());
      const dialog = page.getByRole("dialog");
      const submit = (label) => press(button(label, dialog));
      await click("Начать пробный день");
      await page.locator(".teacher-day").waitFor();
      await click("Ученики");
      await page.getByRole("textbox", { name: "Поиск" }).fill("Нет совпадений");
      const curious = cat("curious");
      await curious.waitFor();
      await show(curious);
      if (deep) await trace("practice-search", curious);
      else await measure(curious);
      await click("Очистить поиск");
      if (deep) {
        await page
          .getByRole("textbox", { name: "Поиск" })
          .fill("Ещё один запрос");
        await show(curious);
        await trace("practice-search-again", curious);
        await click("Очистить поиск");
      }
      await click("Сегодня");
      await click("Отметьте урок Максима");
      await submit("Проведён · 60 мин");
      await click("Разберите заявку");
      await submit("Подтвердить заявку");
      await submit("Принять заявку");
      await click("Внесите оплату");
      await submit("Сохранить оплату");
      await click("Задайте домашнюю работу");
      await dialog.locator("[name=homework]").selectOption({ index: 2 });
      await submit("Сохранить карточку");
      await page.getByText("4 из 4").waitFor();
      await cat("happy").waitFor();
      const initial = await cat("happy").boundingBox();
      details.finishInitial = [
        initial.x,
        initial.y,
        initial.width,
        initial.height,
      ];
      if (name === "landscape") await show(cat("happy"));
      if (deep) await trace("finished", cat("happy"));
      else {
        await measure(cat("happy"));
        await save("finished");
      }
      await motion(false);
      await measure(cat("happy", false));
      await click("Результат в кабинете ученика");
      await page.locator(".hero").waitFor();
      await motion(true);
      await ctx.setOffline(false);
    });
    if (deep)
      await scenario("student", async () => {
        await ready(URLS.student, ".hero");
        await ctx.setOffline(true);
        await measure(cat("offline"));
        await save("student-offline");
        await ctx.setOffline(false);
        await measure(cat("happy"));
        await page.locator(".connection").waitFor({ state: "detached" });
      });
    if (deep)
      await scenario("missing-file", async () => {
        await ready(URLS.guest, ".times button");
        await inspectCache();
        // Remove only this optional file in the disposable browser context.
        // Both the live form and the offline document must still work.
        const removed = await page.evaluate(async (key) => {
          const cache = await caches.open(key);
          return cache.delete("/cat-offline-live.webp");
        }, details.cache);
        assert(removed);
        await ctx.setOffline(true);
        await trace("fallback-form", cat("offline", false), "static");
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.getByText("Пока нет связи").waitFor();
        await trace("fallback-page", cat("offline", false), "static");
        assert.equal(
          details.missing.length,
          2,
          "both fallback images must follow a failed animation request",
        );
        await ctx.setOffline(false);
        await page.locator(".times button").first().waitFor();
      });
  } finally {
    await ctx.close();
    record();
    console.log("DONE", name, details.checks.length, "errors", details.errors);
  }
}
try {
  const cases = process.argv.slice(2);
  for (const name of cases.length ? cases : Object.keys(devices))
    await exercise(name);
  if (
    results.failures.length ||
    Object.values(results.devices).some((d) => d.errors.length)
  )
    process.exitCode = 1;
} finally {
  record();
  await browser.close();
}
