// Resize an existing, touch-enabled session, including crossing the layout breakpoint.
import { chromium } from "playwright-core";
import { resolve, join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const out = resolve(process.env.CAT_OUTPUT || ".cat-qa/results");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const results = [];
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    locale: "ru-RU",
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
  await page.goto("http://127.0.0.1:8865/");
  const kitten = page.locator(".kitten");
  await page.locator('.kitten[data-walking="true"]').waitFor();
  const control = kitten.locator("button");
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [932, 430],
    [896, 414],
    [812, 375],
    [780, 360],
    [771, 340],
    [770, 340],
    [740, 360],
    [667, 375],
    [568, 320],
    [320, 568],
    [360, 800],
    [430, 932],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await kitten.locator("img").evaluate(async (img) => {
      await document.fonts.ready;
      await img.decode();
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });
    const info = await kitten.evaluate((el) => {
      const image = el.querySelector("img").getBoundingClientRect();
      const button = el.querySelector("button");
      const b = button.getBoundingClientRect();
      const at = document.elementFromPoint(
        b.x + b.width / 2,
        b.y + b.height / 2,
      );
      return {
        margin: Math.min(
          image.top,
          innerHeight - image.bottom,
          image.left,
          innerWidth - image.right,
          b.top,
          innerHeight - b.bottom,
          b.left,
          innerWidth - b.right,
        ),
        width: b.width,
        height: b.height,
        hit: button.contains(at),
        scroll: scrollY,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    const ok =
      info.margin >= -1 &&
      info.width >= 44 &&
      info.height >= 44 &&
      info.hit &&
      info.scroll === 0 &&
      info.overflow <= 1;
    results.push({ width, height, ok, control: info });
    if (!ok || [844, 667, 812].includes(width))
      await page.screenshot({
        path: join(out, "rotate-" + width + ".jpg"),
        quality: 90,
        scale: "css",
      });
    console.log(
      width,
      height,
      "edge",
      Math.round(info.margin),
      ok ? "OK" : "FAIL",
    );
    if (ok) {
      await control.tap();
      await page.locator('.kitten[data-walking="false"]').waitFor();
      await control.tap();
      await page.locator('.kitten[data-walking="true"]').waitFor();
    }
  }
  writeFileSync(join(out, "rotate.json"), JSON.stringify(results, null, 2));
  assert.deepEqual(errors, []);
  assert(results.every((r) => r.ok));
} finally {
  await browser.close();
}
