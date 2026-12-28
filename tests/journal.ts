import { chromium, type Page } from "playwright";
import assert from "node:assert/strict";
async function main() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  const ctx = await b.newContext({
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  ctx.setDefaultTimeout(7500);
  const errors: string[] = [];
  ctx.on("page", (p) => {
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400)
        errors.push([r.status(), new URL(r.url()).pathname].join(" "));
    });
  });
  const p = await ctx.newPage();
  async function resize(page: Page, name: string) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    for (const width of [
      320, 360, 375, 390, 412, 430, 480, 600, 680, 768, 771, 820, 920, 921,
      1024, 1091, 1151, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 980 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        name + " overflow " + width,
      );
      if ([320, 390, 820, 1440].includes(width))
        await page.screenshot({
          path: "evidence/" + name + "-" + width + ".png",
        });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    console.log(name + ": 20 widths, no overflow");
  }
  try {
    await p.goto("http://127.0.0.1:8865/profiles?demo=1");
    await p.locator(".account").first().waitFor();
    await resize(p, "login");
    await p.getByRole("button", { name: /Максим Соколов/ }).click();
    await p.locator(".diary").waitFor();
    await resize(p, "journal");
    const btn = (name: string) => p.getByRole("button", { name, exact: true });
    const diary = p.locator(".diary");
    const count = await diary.locator(".lesson").count();
    await p.locator('.weekdays button[aria-current="date"]').tap();
    await diary.locator("button[aria-pressed=true]").waitFor();
    await btn("Следующая неделя").click();
    await btn("Предыдущая неделя").focus();
    await p.keyboard.press("Enter");
    await btn("Все занятия").click();
    assert.equal(await diary.locator(".lesson").count(), count);
    for (const key of ["homework", "bills", "diary"]) {
      await p.locator('.jump a[href="#' + key + '"]').tap();
      await p.waitForFunction((k) => {
        const el = document.getElementById(k)!.getBoundingClientRect();
        return el.top >= 0 && el.top < innerHeight - 65;
      }, key);
      if (key === "bills") {
        await p.locator("summary").first().tap();
        await p.locator(".bills details[open] .hint").waitFor();
      }
    }
    await btn("Запись").tap();
    await p.locator("dialog .picker").waitFor();
    await p.locator("dialog .times button").first().tap();
    assert(await btn("Отправить заявку").isEnabled());
    await p.keyboard.press("Escape");
    await p.locator("dialog").waitFor({ state: "hidden" });
    console.log(
      "Day filter, week paging, sections, bill disclosure, booking and Escape OK",
    );
    const teacher = await ctx.newPage();
    await teacher.goto("http://127.0.0.1:8865/profiles?demo=1");
    await teacher.getByRole("button", { name: /Анна Белова/ }).tap();
    await teacher.locator(".teacher-day").waitFor();
    await resize(teacher, "tutor");
    const bars = teacher.locator(".week-bars button");
    assert.equal(await bars.count(), 7);
    await bars.nth(1).tap();
    await bars.nth(1).locator(".tip").waitFor();
    await teacher.keyboard.press("Escape");
    await bars.nth(1).locator(".tip").waitFor({ state: "hidden" });
    for (const url of ["/schedule", "/requests", "/ledger", "/"]) {
      await teacher.locator('.tutor-jump a[href="' + url + '"]').tap();
      await teacher.waitForURL("http://teacher.localhost:8865" + url);
      await teacher
        .locator('.tutor-jump a[href="' + url + '"][aria-current="page"]')
        .waitFor();
    }
    console.log("Teacher chart and mobile tab bar OK");
    const site = await ctx.newPage();
    await site.goto("http://site.localhost:8865/");
    await site.locator(".days button").first().waitFor();
    await resize(site, "booking");
    await site.locator(".times button").first().click();
    assert(
      (await site.locator(".booking-choice").textContent())!.includes("₽"),
    );
    await site.locator(".days button").nth(1).click();
    assert.equal(await site.locator(".booking-choice").count(), 0);
    assert(await site.locator("form button.primary").isDisabled());
    await site.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await site.reload();
    await site.locator(".days button").first().waitFor();
    await ctx.setOffline(true);
    await site.reload();
    await site.getByText("Пока нет связи").waitFor();
    assert(
      await site
        .locator("img")
        .evaluate((el: HTMLImageElement) => el.naturalWidth > 0),
    );
    await ctx.setOffline(false);
    await site.getByText("Пока нет связи").waitFor({ state: "hidden" });
    await site.locator(".days button").first().waitFor();
    console.log("Slot summary, change of date, offline fallback, recovery OK");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
