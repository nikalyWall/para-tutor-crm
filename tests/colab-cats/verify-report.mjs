// Check the self-contained report with no network and touch or mouse input.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const report = pathToFileURL(resolve(process.argv[2])).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1366, 768],
  ]) {
    const mobile = width < 1000;
    const context = await browser.newContext({
      viewport: { width, height },
      offline: true,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push("external request");
    });
    await page.goto(report);
    await page.evaluate(async () => {
      await document.fonts.ready;
      if (!document.fonts.check("16px Manrope", "Пара"))
        throw Error("Font missing");
      await Promise.all(
        [...document.querySelectorAll("main img")].map((img) => img.decode()),
      );
    });
    assert.equal(await page.locator("tbody tr").count(), 7);
    const choices = page.locator("nav button");
    assert.equal(await choices.count(), 7);
    const press = async (target) => (mobile ? target.tap() : target.click());
    for (const choice of await choices.all()) {
      await press(choice);
      const article = page.locator(".panel:visible");
      assert.equal(await article.count(), 1);
      assert.equal(
        await article.getAttribute("id"),
        await choice.getAttribute("aria-controls"),
      );
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      assert.equal(await article.locator("img").count(), 2);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert(overflow <= 1, width + " overflow by " + overflow);
    }
    const photo = page.locator(".panel:visible .zoom").last();
    await press(photo);
    const dialog = page.getByRole("dialog");
    await dialog.locator("img").evaluate((img) => img.decode());
    assert.equal(
      await dialog.locator("img").evaluate((img) => img.naturalWidth),
      1366,
    );
    await press(dialog.locator("img"));
    assert.equal(
      await dialog.locator("img").evaluate((img) => img.clientWidth),
      1366,
    );
    const close = dialog.getByRole("button", { name: "Закрыть" });
    const bounds = await close.boundingBox();
    assert(
      bounds &&
        bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= width + 1,
    );
    await press(close);
    await dialog.waitFor({ state: "hidden" });
    await press(page.locator(".twocol .zoom"));
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log(
      "Report",
      width,
      "7 scenes, images, zoom, touch/mouse, offline OK",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
