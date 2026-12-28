import { chromium } from "playwright";
import assert from "node:assert/strict";
import { base } from "./api-helper.mjs";

const browser = await chromium.launch({ channel: "chrome" });

async function check(width, height, dpr) {
  const mobile = width < 800;
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: "block",
    reducedMotion: "no-preference",
    locale: "ru-RU",
  });
  const issues = [];
  const files = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => issues.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 220));
  });
  page.on("request", (request) => {
    if (!/^https?:/.test(request.url())) return;
    const url = new URL(request.url());
    if (url.origin !== base) issues.push(url.host);
    files.push(url.pathname);
  });
  const pet = page.locator(".para-pet .emotion-cat");
  const sound = page.locator(".para-pet audio");
  const speak = page.getByRole("button", { name: /Погладить котёнка/ });
  const shot = (name) =>
    page.screenshot({
      path: ".local/" + name + "-" + width + ".png",
      scale: "css",
    });
  const press = (el) => (mobile ? el.tap() : el.click());
  try {
    await page.goto(base + "/");
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator("#lesson")
      .evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    await page.locator('.para-pet [data-motion="live"]').waitFor();
    assert.equal(
      await page
        .locator(".para-school .emotion-cat, .para-pet .emotion-cat")
        .count(),
      2,
    );
    assert.equal(await pet.locator("image, img, canvas").count(), 0);
    assert.equal(
      await pet.locator(":scope > svg").getAttribute("viewBox"),
      "0 0 640 512",
    );
    const geometry = await pet.evaluate((el) => {
      const svg = el.firstElementChild.getBoundingClientRect();
      return [
        svg.width,
        svg.height,
        document.documentElement.scrollWidth <= innerWidth,
        el.getAnimations({ subtree: true }).length,
      ];
    });
    assert.ok(
      geometry[0] >= Math.min(250, width - 92) &&
        Math.abs(geometry[0] / geometry[1] - 1.25) < 0.02,
      geometry.join(),
    );
    assert.ok(geometry[2] && geometry[3] >= 5);
    assert.equal(await sound.evaluate((el) => el.paused), true);
    await shot("curious");
    assert.ok(
      !files.some((file) => /\/cat-.*\.webp|\/guest\.js|\/film\.js/.test(file)),
    );
    await press(speak);
    await page.waitForFunction(
      () => document.querySelector(".para-pet audio").currentTime > 0.07,
    );
    assert.equal(await speak.getAttribute("data-speaking"), "true");
    await shot("meow");
    await page.waitForFunction(
      () => document.querySelector(".para-pet audio").ended,
    );
    await page.locator(".para-kitten-button:not([data-speaking])").waitFor();
    await press(
      page.getByRole("button", { name: "Урок проведён", exact: true }),
    );
    await pet.locator(".kitty-wave").waitFor();
    assert.equal(await pet.getAttribute("data-mood"), "happy");
    const before = await pet
      .locator(".kitty-wave")
      .evaluate((el) => getComputedStyle(el).transform);
    await page.waitForTimeout(120);
    assert.notEqual(
      await pet
        .locator(".kitty-wave")
        .evaluate((el) => getComputedStyle(el).transform),
      before,
    );
    await shot("happy");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator('.para-pet [data-motion="still"]').waitFor();
    assert.equal(
      await pet.evaluate((el) => el.getAnimations({ subtree: true }).length),
      0,
    );
    await press(page.getByRole("button", { name: "Повторить", exact: true }));
    await pet.locator(".kitty-glass").waitFor();
    await shot("still");
    if (dpr >= 2)
      await pet.screenshot({ path: ".local/kitten-hi-" + width + ".png" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator('.para-pet [data-motion="still"]').waitFor();
    assert.deepEqual(issues, []);
    console.log(
      `${width}×${height} @${dpr}x · вектор, звук по нажатию, смена позы, уменьшение движения и остановка вне экрана`,
    );
  } catch (error) {
    await shot("failure").catch(() => {});
    console.error(issues);
    throw error;
  } finally {
    await page.close();
  }
}
try {
  await check(1440, 900, 2);
  await check(390, 844, 3);
  await check(320, 690, 2);
} finally {
  await browser.close();
}
