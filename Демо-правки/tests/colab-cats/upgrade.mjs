// Check the cache migration in fresh, disposable Chromium storage.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const site = "http://site.localhost:8865";
  await page.goto(site + "/offline.html");
  await page.evaluate(async () => {
    const old = await caches.open("para-static-v12");
    await old.put("/offline.js", new Response("// previous revision"));
    const other = await caches.open("independent");
    await other.put("/keep", new Response("kept"));
  });
  await page.goto(site + "/t/anna");
  await page.locator(".times button").first().waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const state = await page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = await caches.open("para-static-v13");
    return {
      keys,
      script: await (await cache.match("/offline.js")).text(),
      keep: await (await caches.match("/keep")).text(),
    };
  });
  assert.deepEqual(state.keys.sort(), ["independent", "para-static-v13"]);
  assert.equal(state.keep, "kept");
  assert.equal(state.script, readFileSync("public/offline.js", "utf8"));
  await page.context().setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Пока нет связи").waitFor();
  await page.locator('img[data-motion="live"]').evaluate((img) => img.decode());
  await page.context().setOffline(false);
  await page.locator(".times button").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "v12 retired, v13 script matches source, independent cache kept, offline page restored",
  );
} finally {
  await browser.close();
}
