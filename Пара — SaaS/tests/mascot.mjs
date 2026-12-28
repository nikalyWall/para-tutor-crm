import { chromium } from "playwright";
import assert from "node:assert/strict";
import { base } from "./api-helper.mjs";
import sharp from "sharp";

async function checkClips() {
  for (const [name, frames] of [
    ["inspect", 72],
    ["meow", 36],
  ]) {
    const file = "public/loupe/" + name + ".webp";
    const meta = await sharp(file, { animated: true }).metadata();
    assert.deepEqual(
      [meta.width, meta.pageHeight, meta.pages, meta.loop, meta.hasAlpha],
      [1200, 960, frames, 1, true],
    );
    assert.ok(
      Math.abs(meta.delay.reduce((a, b) => a + b, 0) - (frames * 1000) / 24) <
        3,
    );
  }
  // The pupil stays on the head after the glass has moved onto the background.
  const frame = await sharp("public/loupe/inspect.webp", { page: 41 })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const pixel = (x, y) => (1200 * y + x) * 4;
  const eye = pixel(750, 392),
    glass = pixel(980, 336);
  assert.ok(frame[eye] < 90 && frame[eye + 3] === 255);
  assert.ok(frame[glass + 3] < 5);
}

async function checkVectorLens(cat) {
  // Sample the small vector version with the wrist at different angles.
  // A view glued to the frame would rotate the pupil by the same angle.
  const samples = await cat.evaluate((el) => {
    const optics = el.querySelector(".kitty-optics");
    const frame = el.querySelector(".kitty-glass");
    const eyes = el.querySelectorAll(".kitty-blink");
    const point = (o, x = 0, y = 0) =>
      new DOMPoint(x, y).matrixTransform(o.getCTM());
    const original = optics.style.cssText;
    optics.style.animation = "none";
    const results = [0, 12, 23, 43].map((angle) => {
      optics.style.setProperty("--kitty-scan", angle + "deg");
      const center = point(frame, 392, 235);
      const eye = point(eyes[1]);
      const zoom = point(eyes[3]);
      const error = Math.hypot(
        zoom.x - center.x - 1.24 * (eye.x - center.x),
        zoom.y - center.y - 1.24 * (eye.y - center.y),
      );
      return { x: center.x, eye: eye.x, error };
    });
    optics.style.cssText = original;
    return results;
  });
  assert.ok(samples[3].x - samples[0].x > 1);
  assert.ok(
    samples.every(
      (p) => p.error < 0.01 && Math.abs(p.eye - samples[0].eye) < 0.01,
    ),
  );
}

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
  const model = pet.locator(".kitty-render");
  const visibleClip = (file) =>
    page.waitForFunction((file) => {
      const img = document.querySelector(".para-pet .kitty-render");
      return (
        img?.dataset.clip === file && img.complete && img.naturalWidth === 1200
      );
    }, file);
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
    await visibleClip("inspect.webp");
    const icon = page.locator(".para-school .emotion-cat");
    assert.equal(await icon.locator("image, img, canvas").count(), 0);
    assert.equal(
      await icon.locator(":scope > svg").getAttribute("viewBox"),
      "0 0 640 512",
    );
    if (await icon.isVisible()) await checkVectorLens(icon);
    const geometry = await pet.evaluate((el) => {
      const box = el.firstElementChild.getBoundingClientRect();
      return [
        box.width,
        box.height,
        document.documentElement.scrollWidth <= innerWidth,
      ];
    });
    assert.ok(
      geometry[0] >= Math.min(250, width - 92) &&
        Math.abs(geometry[0] / geometry[1] - 1.25) < 0.02,
      geometry.join(),
    );
    assert.ok(geometry[2]);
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
    await visibleClip("meow.webp");
    const firstTake = await model.getAttribute("src");
    await page.waitForFunction(
      () => document.querySelector(".para-pet audio").currentTime > 0.45,
    );
    await shot("meow");
    await page.waitForFunction(
      () => document.querySelector(".para-pet audio").ended,
    );
    await page.locator(".para-kitten-button:not([data-speaking])").waitFor();
    if (width === 390) {
      await page.waitForTimeout(550);
      await press(speak);
      await page.waitForFunction(
        (first) =>
          document.querySelector(".para-pet .kitty-render")?.src !== first,
        firstTake,
      );
      await visibleClip("meow.webp");
      await page.waitForFunction(() => {
        const audio = document.querySelector(".para-pet audio");
        return !audio.paused && audio.currentTime > 0.45;
      });
      await shot("replay");
      await page.waitForFunction(
        () => document.querySelector(".para-pet audio").ended,
      );
    }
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
    await visibleClip("rest.png");
    assert.equal(await model.count(), 1);
    await shot("still");
    if (dpr >= 2)
      await pet.screenshot({ path: ".local/kitten-hi-" + width + ".png" });
    // A missing render must restore both the portrait and the moving lens,
    // even on phones where the small header illustration is hidden.
    await model.dispatchEvent("error");
    await pet.locator(".kitty-glass").waitFor();
    await checkVectorLens(pet);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.locator('.para-pet [data-motion="still"]').waitFor();
    assert.deepEqual(issues, []);
    console.log(
      `${width}×${height} @${dpr}x · 3D, оптика SVG, звук по нажатию, смена позы, уменьшение движения и остановка вне экрана`,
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
  await checkClips();
  await check(1440, 900, 2);
  await check(390, 844, 3);
  await check(320, 690, 2);
} finally {
  await browser.close();
}
