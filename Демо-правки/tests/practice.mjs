import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
const source = pathToFileURL(
  process.cwd() + "/outputs/Пара — пробный кабинет.html",
).href;
const html = readFileSync(new URL(source), "utf8");
const embedded = html.match(/data:image\/[\w+]+;base64,[A-Za-z0-9+/=]+/g) || [];
assert.equal(
  new Set(embedded).size,
  embedded.length,
  "Duplicate illustrations",
);
assert(!html.includes("cat-offline"), "Server fallback in standalone file");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
mkdirSync(".tools/launch", { recursive: true });
try {
  for (const width of [390, 1280, 320]) {
    const motion = width === 1280;
    const context = await browser.newContext({
      viewport: { width, height: width === 320 ? 660 : 844 },
      offline: true,
      reducedMotion: motion ? "no-preference" : "reduce",
    });
    const p = await context.newPage();
    p.setDefaultTimeout(2800);
    const b = (name) => p.getByRole("button", { name, exact: true }).first();
    const click = async (name) => await b(name).click();
    const dialog = p.getByRole("dialog");
    const submit = async (name) =>
      dialog.getByRole("button", { name, exact: true }).click();
    const checkCat = async (mood, animate = motion) => {
      const state = animate ? "live" : "still";
      const cat = p.locator(`img[data-mood="${mood}"][data-motion="${state}"]`);
      await cat.waitFor();
      const name = `cat-${mood}${animate ? "-live" : ""}.webp`;
      const bytes = readFileSync("public/" + name);
      if (animate) {
        const chunk = bytes.indexOf("ANIM");
        assert(chunk >= 0 && bytes.includes("ANMF"), "Missing motion: " + name);
        assert.equal(
          bytes.readUInt16LE(chunk + 12),
          1,
          "Expected one play: " + name,
        );
      }
      const src = "data:image/webp;base64," + bytes.toString("base64");
      assert((await cat.getAttribute("src")) === src, "Wrong artwork: " + name);
      assert(
        await cat.evaluate(async (img) => {
          await img.decode();
          return (
            (img.dataset.motion === "live"
              ? img.naturalWidth > 0
              : img.naturalWidth === 640) &&
            img.naturalWidth * 4 === img.naturalHeight * 5 &&
            img.getBoundingClientRect().width >= 80
          );
        }),
        name + " illustration at " + width,
      );
    };
    const check = async (k) => {
      await p.evaluate(() => document.fonts.ready);
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (process.env.CAPTURE && [390, 1280].includes(width))
        await p.screenshot({
          path: ".tools/launch/try-" + k + "-" + width + ".png",
          animations: "disabled",
        });
      assert(overflow <= 1, k + " overflow " + width + " " + overflow);
    };
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 100)));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push("Network request");
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 96));
    });
    try {
      await p.goto(source);
      await b("Начать пробный день").waitFor();
      await check("welcome");
      await b("Начать пробный день").focus();
      await p.keyboard.press("Enter");
      await p.locator(".teacher-day").waitFor();
      await check("today");
      assert(
        await p.evaluate(
          () =>
            getComputedStyle(
              document.querySelector(".chalk"),
              "::before",
            ).backgroundImage.includes("data:image/webp;base64,") &&
            getComputedStyle(
              document.querySelector(".book-mark"),
            ).maskImage.includes("data:image/svg+xml;base64,"),
        ),
        "Embedded clock and logo",
      );
      assert.equal(await p.locator(".try-finish").count(), 0);
      await click("Ученики");
      const search = p.getByRole("textbox", { name: "Поиск" });
      await search.fill("Без совпадений");
      await checkCat("curious");
      await check("empty");
      if (motion) {
        await p.emulateMedia({ reducedMotion: "reduce" });
        await checkCat("curious", false);
        await p.emulateMedia({ reducedMotion: "no-preference" });
        await checkCat("curious", true);
      }
      await click("Очистить поиск");
      assert.equal(await search.inputValue(), "");
      assert(await search.evaluate((el) => el === document.activeElement));
      assert.equal(await p.locator(".roster-empty").count(), 0);
      await p.locator(".requestrow").first().waitFor();
      await click("Сегодня");
      const room = "Учебная ул., 7";
      assert.match(await p.locator(".chalk").innerText(), /Онлайн/);
      assert.match(await p.locator(".next-class").innerText(), /У репетитора/);
      const windows = p.locator(".openings button");
      assert.deepEqual(await windows.locator("b").allTextContents(), [
        "12:00",
        "15:00",
        "16:00",
      ]);
      await click("Ученик");
      assert(!(await p.locator("body").innerText()).includes(room));
      await click("Записаться");
      await dialog.getByLabel("У репетитора").check();
      assert(!(await dialog.innerText()).includes(room));
      await dialog.locator(".times button").first().click();
      await submit("Отправить заявку");
      assert(!(await p.locator("body").innerText()).includes(room));
      await click("Репетитор");
      assert(!(await windows.locator("b").allTextContents()).includes("12:00"));
      await click("Добавить урок");
      const startField = dialog.locator("[name=start]");
      await startField.fill(
        (await startField.inputValue()).slice(0, 11) + "12:00",
      );
      await submit("Проверить время");
      await dialog.getByText(/занято или уже прошло/).waitFor();
      await startField.fill(
        (await startField.inputValue()).slice(0, 11) + "15:00",
      );
      await submit("Проверить время");
      await dialog.getByText(/Время свободно/).waitFor();
      assert.equal(await dialog.getByRole("alert").count(), 0);
      await p.keyboard.press("Escape");
      await click("Отменить последнее действие");
      await click("Отметьте урок Максима");
      await submit("Проведён · 60 мин");
      await click("Разберите заявку");
      await submit("Подтвердить заявку");
      await submit("Принять заявку");
      await click("Внесите оплату");
      assert.equal(await dialog.locator("[name=amount]").inputValue(), "1200");
      await submit("Сохранить оплату");
      await click("Задайте домашнюю работу");
      await dialog.locator("[name=homework]").selectOption({ index: 2 });
      await dialog.locator("[name=notes]").selectOption({ index: 1 });
      await submit("Сохранить карточку");
      await p.getByText("4 из 4").waitFor();
      await checkCat("happy");
      await p.reload();
      await p.getByText("4 из 4").waitFor();
      await checkCat("happy");
      await check("finish");
      await click("Результат в кабинете ученика");
      await check("student");
      assert((await p.locator("body").innerText()).includes("Решить задания"));
      assert(
        !(await p.locator("body").innerText()).includes("Разобрать ошибки"),
      );
      assert((await p.locator(".hero").innerText()).includes(room));
      const invitation = p.locator(".lesson-tools");
      assert.equal(
        await invitation.locator(".badge").innerText(),
        "Нужен ваш ответ",
      );
      await invitation
        .getByRole("button", { name: "Подтвердить", exact: true })
        .click();
      assert.equal(
        await invitation.locator(".badge").innerText(),
        "Подтверждён",
      );
      assert((await p.locator(".hero").innerText()).includes(room));
      await click("Перенести");
      await dialog.locator(".times button").first().click();
      await submit("Перенести урок");
      assert((await p.locator(".hero").innerText()).includes(room));
      await click("Отменить последнее действие");
      await click("Родитель");
      await check("parent");
      assert.match(await p.locator(".try-family").innerText(), /У репетитора/);
      assert(!(await p.locator("body").innerText()).includes(room));
      assert(
        !(await p.locator("body").innerText()).includes("Разобрать ошибки"),
      );
      assert((await p.locator("body").innerText()).includes("Решить задания"));
      await click("Репетитор");
      assert.equal(await p.locator(".try-finish").count(), 0);
      for (const [name, key] of [
        ["Расписание", "week"],
        ["Заявки", "requests"],
        ["Ученики", "roster"],
        ["Табель", "ledger"],
      ]) {
        await click(name);
        await check(key);
      }
      await click("Сегодня");
      await windows.first().click();
      assert((await startField.inputValue()).endsWith("T12:00"));
      await dialog.getByLabel("У репетитора").check();
      await dialog.locator("[name=count]").fill("2");
      await submit("Проверить время");
      await submit("Назначить");
      assert(!(await windows.locator("b").allTextContents()).includes("12:00"));
      await click("Ученик");
      assert.match(await p.locator(".hero").innerText(), /кабинет 12/);
      await click("Репетитор");
      await click("Отменить последнее действие");
      await click("Оставить отзыв");
      await dialog.locator("select").first().selectOption("Удобно");
      await dialog
        .locator("select")
        .last()
        .selectOption("Очные и онлайн-уроки");
      const feedback = dialog.getByRole("link", { name: "Сохранить отзыв" });
      const data = decodeURIComponent(
        (await feedback.getAttribute("href")).split(",")[1],
      );
      assert.match(data, /Очные и онлайн-уроки/);
      assert(!/Максим|Учебная ул|кабинет 12|Разобрать ошибки/.test(data));
      const saved = p.waitForEvent("download");
      await feedback.click();
      const download = await saved;
      assert.equal(download.suggestedFilename(), "Пара — отзыв.txt");
      await download.delete();
      await p.keyboard.press("Escape");
      assert(await b("Оставить отзыв").isVisible());
      await click("Начать заново");
      await submit("Сбросить пробный день");
      await b("Начать пробный день").waitFor();
      await p.reload();
      await b("Начать пробный день").waitFor();
      assert.deepEqual(errors, []);
      console.log("Offline workflow OK", width);
    } catch (e) {
      console.log(errors.slice(0, 3));
      console.log((await p.locator("body").innerText()).slice(-470));
      throw e;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
