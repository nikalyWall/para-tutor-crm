import { chromium } from "playwright";
import assert from "node:assert/strict";
async function main() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  const base = "http://127.0.0.1:8865";
  const errors: string[] = [];
  try {
    for (const role of ["site", "teacher", "student"]) {
      const ctx = await b.newContext({
        viewport: {
          width: role === "student" ? 390 : 1440,
          height: role === "student" ? 844 : 990,
        },
        locale: "ru-RU",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(7500);
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 200));
      });
      p.on("pageerror", (e) => errors.push(e.message));
      try {
        await p.goto(role === "site" ? "http://site.localhost:8865/" : base);
        if (role !== "site")
          await p
            .getByRole("button", {
              name: role === "teacher" ? /Анна Белова/ : /Максим Соколов/,
            })
            .click();
        await p
          .getByText(
            role === "site"
              ? "Когда удобно заниматься?"
              : role === "teacher"
                ? "Дальше по расписанию"
                : "Ближайший урок",
            { exact: true },
          )
          .first()
          .waitFor();
        const screenshot = async (name: string) => {
          await p.evaluate(() => document.fonts.ready);
          await p.screenshot({
            path: "evidence/" + name + ".png",
            fullPage: true,
          });
          console.log(
            name,
            await p.evaluate(() => [
              document.body.scrollWidth,
              innerWidth,
              document.body.scrollHeight,
            ]),
          );
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
        };
        await screenshot(role);
        if (role !== "student") {
          await p.setViewportSize({ width: 390, height: 844 });
          await screenshot(role + "-mobile");
        }
        if (role === "teacher") {
          for (const width of [
            320, 360, 375, 390, 430, 480, 600, 768, 820, 840, 960, 1024, 1091,
            1151, 1280, 1440, 1920,
          ]) {
            await p.setViewportSize({ width, height: 900 });
            const measured = await p.evaluate(
              () => document.documentElement.scrollWidth,
            );
            assert.equal(
              measured,
              width,
              "Горизонтальная прокрутка при ширине " + width,
            );
            console.log("Сегодня", width, measured);
          }
          await p.setViewportSize({ width: 390, height: 844 });
          await p.getByRole("button", { name: "Меню", exact: true }).click();
          await p
            .getByRole("button", { name: "Закрыть меню", exact: true })
            .click({ position: { x: 367, y: 450 } });
          await p.locator("aside").waitFor({ state: "hidden" });
          for (const [button, file] of [
            ["Расписание", "week"],
            ["Табель", "ledger"],
            ["Настройки", "settings"],
            ["Ученики", "students"],
            ["Заявки", "requests"],
            ["Telegram", "bot"],
          ]) {
            await p.getByRole("button", { name: "Меню" }).click();
            await p.locator("nav").getByText(button).click();
            await p.locator("h1").getByText(button, { exact: true }).waitFor();
            await screenshot(file + "-mobile");
          }
        }
      } catch (e) {
        console.log(
          (await p.locator("body").innerText()).slice(0, 450),
          errors,
        );
        throw e;
      }
      await ctx.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
