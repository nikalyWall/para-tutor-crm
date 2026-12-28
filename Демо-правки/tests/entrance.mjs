import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
const base = process.argv.includes("--cloud")
  ? "https://para-tutor-demo.vercel.app"
  : "http://127.0.0.1:8865";
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push("console");
  });
  for (const [width, path] of [
    [320, "/"],
    [390, "/account"],
    [1366, "/"],
    [375, "/account?role=parent"],
    [1280, "/profiles?demo=1"],
  ]) {
    await p.setViewportSize({ width, height: width > 500 ? 850 : 812 });
    await p.goto(base + path);
    await p.waitForSelector(".kitten img", { timeout: 15000 });
    await p.evaluate(async () => {
      await document.fonts.ready;
      await document.querySelector(".cover img").decode();
    });
    const title = await p.locator("h1").innerText();
    assert.equal(
      title,
      path.includes("parent")
        ? "Родитель"
        : path.includes("demo=1")
          ? "Выберите профиль"
          : "Кто вы?",
    );
    if (title === "Кто вы?")
      assert.equal(await p.locator(".role-start a.account").count(), 3);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width, title);
    await p.screenshot({
      path: "evidence/mint" + width + ".png",
      fullPage: true,
    });
  }
  await p.goto(base + "/");
  const cat = p.locator(".kitten img");
  const pause = p.getByRole("button", { name: "Остановить котёнка" });
  await pause.waitFor();
  await cat.evaluate((img) => img.decode());
  assert.equal(await cat.evaluate((img) => img.naturalWidth), 616);
  const first = await cat.screenshot();
  await p.waitForTimeout(260);
  assert(!first.equals(await cat.screenshot()));
  await pause.click();
  await p.locator('.kitten img[src="/kitten.webp"]').waitFor();
  await cat.evaluate((img) => img.decode());
  await p.mouse.move(0, 0);
  await p.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (a) =>
            a.playState === "running" &&
            a.effect?.getTiming().iterations !== Infinity,
        )
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const still = await cat.screenshot();
  await p.waitForTimeout(260);
  assert(still.equals(await cat.screenshot()));
  await p.getByRole("button", { name: "Запустить котёнка" }).click();
  await pause.waitFor();
  await cat.evaluate((img) => img.decode());
  assert.equal(await cat.evaluate((img) => img.naturalWidth), 616);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.getByRole("button", { name: "Запустить котёнка" }).waitFor();
  assert.equal(await cat.getAttribute("src"), "/kitten.webp");
  console.log("Walk, pause, resume, reduced motion OK");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
