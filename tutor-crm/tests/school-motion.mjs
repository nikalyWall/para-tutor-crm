import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
    deviceScaleFactor: 2,
  });
  const base = process.argv.includes("--cloud")
    ? "https://para-tutor-demo.vercel.app"
    : "http://127.0.0.1:8765";
  await p.goto(base + "/about");
  await p.waitForSelector(".guest-art [data-walking=true]");
  for (const [role, id] of [
    ["Репетитор", "bell"],
    ["Ученик", "pencils"],
    ["Родитель", "bloom"],
  ]) {
    await p.getByRole("button", { name: role, exact: true }).click();
    const img = p.locator('.guest-subject img[src="/' + id + '.webp"]');
    await img.waitFor({ timeout: 5000 });
    await img.scrollIntoViewIfNeeded();
    const moving = await img.evaluate((i) => getComputedStyle(i).content);
    assert(moving.includes(id + "-live"));
    await p.evaluate(async (url) => {
      const test = new Image();
      test.src = url.split('"')[1];
      await test.decode();
    }, moving);
    await p.waitForTimeout(650);
    const first = await img.screenshot({
      path: "evidence/" + id + "-live.png",
    });
    await p.waitForTimeout(1400);
    assert(!first.equals(await img.screenshot()), id + " should move");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForSelector(".guest-art [data-walking=false]");
    await img.evaluate(async (el) => {
      await el.decode();
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    assert.equal(
      await img.evaluate((el) => getComputedStyle(el).content),
      "normal",
    );
    const still = await img.screenshot();
    await p.waitForTimeout(380);
    assert(still.equals(await img.screenshot()));
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForSelector(".guest-art [data-walking=true]");
    console.log(role, "OK");
  }
} finally {
  await b.close();
}
