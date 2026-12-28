// Exercise real browser OFFLINE -> HEAD -> navigation -> API -> booking UI.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const output = resolve(process.env.CAT_OUTPUT || ".cat-qa/results");
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const results = [];
try {
  for (const [width, height] of [
    [430, 932],
    [390, 844],
    [1366, 768],
  ]) {
    const mobile = width < 600;
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1,
      locale: "ru-RU",
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const url = "http://site.localhost:8765/t/anna";
    let log = [];
    page.on("response", (response) => {
      const r = response.request();
      if (
        ["/api", "/offline.html", "/t/anna"].includes(new URL(r.url()).pathname)
      )
        log.push([
          r.method(),
          new URL(r.url()).pathname,
          response.status(),
          response.fromServiceWorker(),
        ]);
    });
    page.on("pageerror", (err) =>
      log.push(["error", err.message.slice(0, 120)]),
    );
    await page.goto(url);
    const times = page.locator(".times button").first();
    await times.waitFor();
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    for (let i = 1; i <= 20; i++) {
      log = [];
      await context.setOffline(true);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByText("Пока нет связи").waitFor();
      const cat = page.locator('[data-motion="live"][data-mood="offline"]');
      await cat.evaluate((img) => img.decode());
      if (i % 2 === 0) {
        const retry = page.getByRole("button", { name: "Попробовать снова" });
        if (mobile) await retry.tap();
        else await retry.click();
        await page.getByText(/Связи пока нет/).waitFor();
      }
      // A brief reconnection should not start a premature reload and
      // strand the visitor on the fallback document again.
      const unstable = i % 5 === 0;
      let premature = false;
      if (unstable) {
        const from = log.length;
        await context.setOffline(false);
        await page.waitForTimeout(80);
        await context.setOffline(true);
        await page.waitForTimeout(420);
        premature = log
          .slice(from)
          .some(([method, path]) => method === "GET" && path === "/t/anna");
      }
      const start = Date.now();
      await context.setOffline(false);
      let ok = true;
      try {
        await times.waitFor({ timeout: 5500 });
      } catch {
        ok = false;
      }
      const ms = Date.now() - start;
      const record = {
        width,
        height,
        attempt: i,
        retry: i % 2 === 0,
        unstable,
        premature,
        ms,
        ok: ok && !premature,
        log,
      };
      if (!record.ok) {
        record.state = await page.evaluate(() => [
          navigator.onLine,
          document.title,
          document.body.innerText.slice(0, 130),
        ]);
        console.log("FAIL", JSON.stringify(record));
        await context.setOffline(false);
        await page.goto(url);
        await times.waitFor();
      }
      results.push(record);
      writeFileSync(
        join(output, "network.json"),
        JSON.stringify(results, null, 2),
      );
    }
    await context.close();
    console.log(
      "Restored",
      width,
      results.filter((r) => r.width === width && r.ok).length,
      "/ 20",
    );
  }
  assert(results.every((r) => r.ok));
} finally {
  await browser.close();
}
