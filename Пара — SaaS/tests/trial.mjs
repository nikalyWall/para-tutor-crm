import { chromium } from "playwright";
import assert from "node:assert/strict";
import { base } from "./api-helper.mjs";
import { assignments, notes } from "../practice/session.ts";

const browser = await chromium.launch({ channel: "chrome" });
async function run(width, height) {
  const mobile = width < 768;
  const page = await browser.newPage({
    viewport: { width, height },
    locale: "ru-RU",
    hasTouch: mobile,
    isMobile: mobile,
    timezoneId: "Europe/Moscow",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(6000);
  const issues = [];
  const scope = page.locator(".trial-scroll");
  const modal = scope.locator("dialog[open]");
  const button = (name, within = scope) =>
    within.getByRole("button", { name, exact: true });
  const press = (el) => (mobile ? el.tap() : el.click());
  const choose = async (name) =>
    press(button(name, scope.locator(".look-roles")));
  const finish = async (name) => {
    await press(button(name, modal));
    await modal.waitFor({ state: "detached" });
  };
  const next = async (label) =>
    press(button(label, scope.locator(".studio-foot")));
  page.on("pageerror", (error) => issues.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 200));
  });
  page.on("request", (r) => {
    if (!/^https?:/.test(r.url())) return;
    const u = new URL(r.url());
    if (
      r.method() !== "GET" ||
      u.origin !== base ||
      /^\/api(\/|$)/.test(u.pathname) ||
      u.pathname === "/guest.js"
    )
      issues.push(u.pathname);
  });
  try {
    await page.goto(base + "/#demo");
    await scope.locator(".studio-main h1").waitFor();
    for (const [look, title] of [
      ["dusk", "Вечер"],
      ["tempo", "Ритм"],
      ["mint", "Мята"],
      ["glass", "Стекло"],
    ]) {
      await press(button(title, scope.locator(".look-tabs")));
      assert.equal(await scope.getAttribute("data-look"), look);
      assert.equal(
        await page.locator("html").getAttribute("data-look"),
        "glass",
      );
      assert.equal(
        await scope.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        true,
        look,
      );
      await page.screenshot({
        path: ".local/trial-" + look + "-" + width + ".png",
      });
    }
    if (!mobile) {
      await page.keyboard.press("Control+k");
      await modal.getByLabel("Поиск по кабинету").fill("Ненайденная фамилия");
      await modal.locator('.emotion-cat[data-mood="curious"] svg').waitFor();
      await page.keyboard.press("Escape");
      await modal.waitFor({ state: "detached" });
      await scope.locator("main h1").waitFor();
    }
    await press(button(/Проведён · 60 мин/));
    await scope
      .locator('.studio-art .emotion-cat[data-mood="happy"]')
      .waitFor();
    await choose("Родитель");
    await scope.getByText(/Последний урок прошёл/).waitFor();
    await choose("Репетитор");
    await next("Разберите заявку");
    await press(button("Подтвердить заявку", modal));
    await finish("Подтвердить запись");
    await next("Внесите оплату");
    await modal.locator('input[name="amount"]').fill("1000");
    await finish("Сохранить оплату");
    await next("Задайте домашнюю работу");
    await modal.locator("select[name=homework]").selectOption({ index: 1 });
    await modal.locator("select[name=notes]").selectOption({ index: 1 });
    await finish("Сохранить карточку");
    await scope.getByText("Пробный день пройден").waitFor();
    await press(button("К ученику", scope.locator(".studio-finish")));
    await scope.getByText(assignments[0], { exact: true }).waitFor();
    assert.equal(await scope.getByText(notes[1], { exact: true }).count(), 0);
    await press(button("Записаться", scope.locator(".studio-heading")));
    await press(modal.locator(".times button").first());
    await finish("Отправить заявку");
    await choose("Родитель");
    await scope.getByText(assignments[0], { exact: true }).waitFor();
    assert.equal(await scope.getByText(notes[1], { exact: true }).count(), 0);
    await choose("Репетитор");
    await press(button("Отменить последнее действие"));
    await scope.getByText("Последнее действие отменено").waitFor();
    for (const title of ["Расписание", "Ученики", "Табель", "Сегодня"]) {
      await press(button(title, scope.locator(".studio-tabs")));
      await scope
        .getByRole("heading", { level: 1, name: title, exact: true })
        .waitFor();
    }
    await press(button("Закрыть демо", page));
    await page.goto(base + "/#demo");
    await scope.locator(".studio-main h1").waitFor();
    await choose("Ученик");
    await scope.getByText(assignments[0], { exact: true }).waitFor();
    await choose("Репетитор");
    await press(button("Начать заново"));
    await finish("Сбросить пробный день");
    await scope.locator(".try-start select").selectOption({ index: 2 });
    await press(button("Начать пробный день"));
    await scope.locator(".studio-main h1").waitFor();
    assert.ok((await scope.innerText()).includes("Физика"));
    assert.deepEqual(issues, []);
    console.log(
      width,
      "· пробный день, четыре темы, платежи, заявка, домашнее задание, отмена, перезапуск и изоляция от API",
    );
  } catch (e) {
    console.error(
      issues,
      (await scope.innerText({ timeout: 500 }).catch(() => "")).slice(0, 470),
    );
    await page.screenshot({ path: ".local/trial-failure-" + width + ".png" });
    throw e;
  } finally {
    await page.close();
  }
}
try {
  await run(1440, 900);
  await run(390, 844);
} finally {
  await browser.close();
}
