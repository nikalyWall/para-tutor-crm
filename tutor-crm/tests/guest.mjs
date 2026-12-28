import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.argv.includes("--cloud")
  ? "https://para-tutor-demo.vercel.app"
  : "http://127.0.0.1:8765";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const check = async () =>
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  for (const width of [320, 390, 820, 1366]) {
    await p.setViewportSize({ width, height: 844 });
    await p.goto(base + "/");
    const link = p.getByRole("link", { name: "Где я нахожусь?" });
    await link.waitFor();
    await check();
    await p.screenshot({ path: "evidence/help" + width + ".png" });
    await link.click();
    await p.waitForURL(base + "/about");
    await p.waitForSelector(".guest-art [data-walking=true]");
    await p.evaluate(() => document.fonts.ready);
    await check();
    await p.screenshot({
      path: "evidence/guest" + width + ".png",
      fullPage: true,
    });
    await p.locator('a[href="#lesson"]').first().click();
    await click("Провести урок");
    const screen = p.locator(".guest-screen");
    assert.match(await screen.innerText(), /Начислено/);
    await click("Ученик");
    assert.match(await screen.innerText(), /знаменатель/);
    await check();
    await click("Родитель");
    assert.match(await screen.innerText(), /Максим был/);
    await check();
    await click("Начать заново");
    assert.match(await screen.innerText(), /Появится/);
    await p.getByText("Цены", { exact: true }).click();
    await click("8");
    assert.match(await p.locator(".guest-total").innerText(), /7\s200/);
    await check();
    await p.locator(".guest-next").click();
    await p.waitForURL(base + "/demo");
    await p.waitForSelector("h1");
    console.log(width, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
