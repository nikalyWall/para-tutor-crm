import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  await p.goto(
    process.argv.includes("--cloud")
      ? "https://para-tutor-demo.vercel.app/"
      : "http://127.0.0.1:8865/",
  );
  await p.waitForSelector(".kitten[data-walking=true]");
  const icons = p.locator(".role-icon img");
  await icons.first().waitFor();
  const active = () =>
    icons.evaluateAll((images) =>
      images.map((i) => getComputedStyle(i).content),
    );
  const urls = await active();
  for (const [i, name] of ["bloom", "pencils", "bell"].entries())
    assert(urls[i].includes("/" + name + "-live.webp"));
  await p.evaluate(
    async (urls) =>
      Promise.all(
        urls.map(async (u) => {
          const img = new Image();
          img.src = u.split('"')[1];
          await img.decode();
        }),
      ),
    urls,
  );
  await p.waitForTimeout(500);
  const shot = () =>
    Promise.all([0, 1, 2].map((i) => icons.nth(i).screenshot()));
  const a = await shot();
  await p.screenshot({ path: "evidence/role-animations.png" });
  await p.waitForTimeout(1450);
  const c = await shot();
  a.forEach((v, i) => assert(!v.equals(c[i]), urls[i]));
  await p.locator(".kitten-toggle").click();
  assert.deepEqual(await active(), ["normal", "normal", "normal"]);
  await p.locator(".kitten-toggle").click();
  assert.deepEqual(await active(), urls);
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual(await active(), ["normal", "normal", "normal"]);
  console.log("Roles, motion, pause and reduced motion OK");
} finally {
  await b.close();
}
