import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.QA_URL + "/";
assert.equal(url, "http://127.0.0.1:8967/");
const browser = await chromium.launch({ channel: "chrome" });

async function run(width, height) {
  const mobile = width === 390;
  const context = await browser.newContext({
    viewport: { width, height },
    offline: false,
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: "reduce",
    locale: "ru-RU",
    serviceWorkers: "block",
  });
  const errors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 200));
  });
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== new URL(url).origin
    )
      errors.push(r.url().slice(0, 150));
  });
  const press = (target) => (mobile ? target.tap() : target.click());
  const opener = page
    .locator("#lesson")
    .getByRole("button", { name: /Смотреть видео/ });
  const dialog = page.getByRole("dialog", { name: "Время между уроками" });
  try {
    await page.goto(url);
    await opener.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => window.scrollY);
    await press(opener);
    await dialog.waitFor();
    await page.waitForFunction(() => {
      const video = document.querySelector("dialog video");
      return video?.currentTime > 0.2 && !video.paused && video.videoWidth > 0;
    });
    await page.waitForFunction(
      () =>
        document.querySelector("dialog video").textTracks[0]?.activeCues
          ?.length,
    );
    const count = await dialog.locator("video").evaluate((v) => {
      const track = v.textTracks[0];
      return track.language === "ru" &&
        track.mode === "showing" &&
        track.activeCues[0].text.trim()
        ? track.cues.length
        : 0;
    });
    assert.equal(count, 42, "Потеряны русские субтитры");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.ok(await opener.isVisible());
    assert.ok(
      Math.abs((await page.evaluate(() => window.scrollY)) - scroll) < 3,
      "Изменилась прокрутка",
    );
    assert.notEqual(
      await page.evaluate(() => getComputedStyle(document.body).overflow),
      "hidden",
    );
    await press(opener);
    await press(dialog.getByRole("button", { name: "Закрыть видео" }));
    await dialog.waitFor({ state: "detached" });
    await press(
      page.locator("#lesson").getByRole("button", { name: "Урок проведён" }),
    );
    await page
      .locator("#lesson")
      .getByRole("button", { name: "Повторить" })
      .waitFor();
    const legacy = await page.goto(url + "film.html");
    assert.equal(legacy.status(), 200);
    assert.equal(page.url(), url + "film");
    const rail = page.getByRole("navigation", { name: "Главы фильма" });
    const player = page.locator("#film");
    assert.equal(await rail.getByRole("button").count(), 7);
    await player.evaluate(
      (video) =>
        video.readyState > 0 ||
        new Promise((resolve) =>
          video.addEventListener("loadedmetadata", resolve, { once: true }),
        ),
    );
    const cc = page.getByRole("button", { name: "Субтитры", exact: true });
    await press(cc);
    await page.waitForFunction(
      () => document.getElementById("film").textTracks[0].cues?.length === 42,
    );
    assert.equal(await cc.getAttribute("aria-pressed"), "true");
    for (const chapter of await rail.getByRole("button").all()) {
      const at = Number(await chapter.getAttribute("data-at"));
      await press(chapter);
      await page.waitForFunction((t) => {
        const player = document.getElementById("film");
        return (
          player.currentTime >= t &&
          player.currentTime < t + 3 &&
          !player.paused &&
          !player.seeking
        );
      }, at);
      assert.equal(await chapter.getAttribute("aria-current"), "true");
      await player.evaluate((video) => video.pause());
    }
    await press(cc);
    await page.locator('#cc[aria-pressed="false"]').waitFor();
    assert.equal(
      await page.locator("script[src*='film.js'], iframe").count(),
      0,
    );
    await page.screenshot({ path: ".local/movie-" + width + ".png" });
    assert.deepEqual(errors, []);
    console.log(
      width +
        "×" +
        height +
        " OK · воспроизведение, " +
        count +
        " реплики с субтитрами, Escape, закрытие, возврат к уроку",
    );
  } catch (e) {
    console.error(width + "×" + height, errors, e.message);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}

try {
  await run(1440, 900);
  await run(390, 844);
} finally {
  await browser.close();
}
