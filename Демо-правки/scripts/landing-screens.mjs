import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const html = readFileSync(".tools/preview/Пара — четыре стиля.html", "utf8");
const out = "public/landing";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mobile of [false, true]) {
    const width = mobile ? 390 : 1376,
      height = mobile ? 844 : 812;
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: mobile ? 2 : 1.5,
      reducedMotion: "reduce",
      locale: "ru-RU",
      timezoneId: "Europe/Moscow",
      offline: true,
    });
    await p.clock.setFixedTime(new Date("2026-12-28T07:20:00Z"));
    for (const look of mobile
      ? ["glass"]
      : ["glass", "mint", "tempo", "dusk"]) {
      for (const role of look === "glass"
        ? ["today", "student", "family"]
        : ["today"]) {
        for (const completed of look === "glass" ? [false, true] : [false]) {
          const name =
            look +
            "-" +
            role +
            (completed ? "-done" : "") +
            (mobile ? "-mobile" : "");
          await p.goto("about:blank");
          await p.setContent(
            html.replace(
              '<html lang="ru"',
              '<html lang="ru" data-lesson="' +
                (completed ? "done" : "planned") +
                '" data-landing-role="' +
                role +
                '" data-landing-look="' +
                look +
                '"',
            ),
          );
          await p.waitForSelector(".studio-main", { timeout: 6000 });
          await p.addStyleTag({
            content:
              ".look-bar{display:none!important}.try-app{padding-top:0!important} .studio-frame{margin-top:0!important}",
          });
          await p.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all(
              [...document.images].map((x) => x.decode().catch(() => {})),
            );
          });
          console.log(name, await p.locator("h1").first().textContent());
          await sharp(await p.screenshot({ animations: "disabled" }))
            .webp({ quality: 92, smartSubsample: true })
            .toFile(out + "/" + name + ".webp");
        }
      }
    }
    await p.close();
  }
} finally {
  await browser.close();
}
