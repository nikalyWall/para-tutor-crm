import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = process.env.QA_URL || "http://127.0.0.1:8965";
const route = process.argv[2] || "/";
for (const width of process.argv.slice(3).map(Number).length
  ? process.argv.slice(3).map(Number)
  : [1400, 390]) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    locale: "ru-RU",
  });
  page.on("pageerror", (e) => console.log("error " + e.message.slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 170));
  });
  const r = await page.goto(base + route);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(550);
  console.log(
    route,
    width,
    r.status(),
    await page.evaluate(() => ({
      screen: document.body.scrollWidth,
      height: document.body.scrollHeight,
    })),
  );
  await page.screenshot({ path: ".local/page" + width + ".png" });
  await page.close();
}
await browser.close();
