import { chromium, devices, type Page } from "playwright";
import assert from "node:assert/strict";
import { storageKey } from "../app/demo/lesson";

const live = process.argv.includes("--cloud");
const origin = live
  ? "https://para-tutor-demo.vercel.app"
  : "http://127.0.0.1:8865";
const url = origin + "/demo";
const capture = async (p: Page, name: string) => {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((x) => x.decode()));
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "horizontal overflow " + name,
  );
  await p.screenshot({
    path: "evidence/" + (live ? "live-" : "") + "demo-" + name + ".png",
    fullPage: true,
  });
};
async function main() {
  const b = await chromium.launch({ channel: "chrome" });
  const errors: string[] = [];
  const ctx = await b.newContext({
    ...devices["iPhone 13"],
    deviceScaleFactor: 1,
    locale: "ru-RU",
    reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api")
      errors.push("demo called shared API");
  });
  p.setDefaultTimeout(9000);
  const press = async (name: string) =>
    p.getByRole("button", { name, exact: true }).tap();
  const body = async () =>
    (await p.locator(".try-example").innerText()).replaceAll(/\s/g, " ");
  const ready = async () =>
    p.locator(".try-example>div:not([inert]) .try-paper").waitFor();
  try {
    await p.goto(url);
    await ready();
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [430, 932],
      [820, 1180],
      [1024, 768],
      [1440, 900],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await capture(p, String(width));
    }
    console.log(
      "7 размеров от 320 до 1440 px, без горизонтальной прокрутки — OK",
    );
    await press("У репетитора");
    await press("14:00");
    await press("Отправить заявку");
    assert((await body()).includes("14:00–15:00"));
    assert(!(await body()).includes("кабинет 12"));
    await press("Подтвердить запись");
    assert((await body()).includes("кабинет 12"));
    await press("Перенести урок");
    await press("16:00");
    await press("Предложить перенос");
    assert(
      (await body()).includes("14:00–15:00") &&
        (await body()).includes("16:00–17:00"),
    );
    await press("Подтвердить перенос");
    assert((await body()).includes("кабинет 12"));
    await capture(p, "student");
    await press("Урок прошёл");
    await p.getByLabel("Минут за урок").fill("0");
    assert(await p.locator(".try-content .try-solid").isDisabled());
    await press("45 мин");
    assert((await body()).includes("900 ₽"));
    await p.locator(".try-content .try-solid").tap();
    await capture(p, "ledger");
    await press("Отметить оплату");
    assert((await body()).includes("0 ₽"));
    await p.reload();
    await ready();
    await press("Отменить отметку об оплате");
    assert((await body()).includes("900 ₽"));
    console.log(
      "Запись, подтверждение, перенос, 45 из 60 минут, 900 ₽, оплата, перезагрузка и отмена оплаты — OK",
    );
    await press("Настроить под себя");
    await p.locator("[name=teacher]").fill("Лена Смирнова");
    await p.locator("[name=subject]").fill("Английский язык");
    await p.locator("[name=hourly]").fill("1750");
    await p.locator("[name=length]").selectOption("45");
    await press("Индиго");
    await p.locator(".try-check").tap();
    await capture(p, "config");
    await press("Скопировать ссылку на пример");
    await p.getByText("Ссылка скопирована", { exact: true }).waitFor();
    const share = await p.evaluate(() => navigator.clipboard.readText());
    assert(share.startsWith(url + "#example="));
    const guest = await ctx.newPage();
    await guest.goto(share);
    await guest.locator(".try-example>div:not([inert]) .try-paper").waitFor();
    assert(
      (await guest.locator(".try-cover").innerText()).includes("Лена Смирнова"),
    );
    await guest.getByRole("button", { name: "Записаться", exact: true }).tap();
    await guest
      .getByRole("button", { name: "Урок прошёл", exact: true })
      .waitFor();
    await guest.reload();
    await guest
      .getByRole("button", { name: "Урок прошёл", exact: true })
      .waitFor();
    await guest.goto(url);
    await guest
      .getByRole("button", { name: "Отменить отметку об оплате", exact: true })
      .or(guest.getByRole("button", { name: "Отметить оплату", exact: true }))
      .waitFor();
    await guest.close();
    await p.bringToFront();
    console.log(
      "Отдельная ссылка переносит настройки без сессии, чужой оплаты и результата урока — OK",
    );
    await press("Открыть мою страницу");
    await capture(p, "custom");
    assert((await body()).includes("1 312,5 ₽"));
    await press("Записаться");
    await press("Урок прошёл");
    await press("30 мин");
    assert((await body()).includes("875 ₽"));
    await p.locator(".try-content .try-solid").tap();
    await press("Отметить оплату");
    await press("Собрать пожелания");
    await p.locator("textarea").fill("Разговорный клуб по пятницам");
    await press("Скопировать пожелания");
    await p.getByText("Скопировано", { exact: true }).waitFor();
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    assert(
      clip.includes("Английский язык") &&
        clip.includes("Разговорный клуб") &&
        clip.includes("сразу"),
    );
    await press("Закрыть");
    await press("Ещё урок");
    assert((await body()).includes("Английский язык"));
    console.log(
      "Свой профиль, цвет, предмет, длительность, ставка, автозапись и копирование пожеланий — OK",
    );
    const before = await p.evaluate((k) => localStorage.getItem(k), storageKey);
    await p.locator(".try-listen").tap();
    await p.waitForFunction(
      () => document.querySelector("audio")!.currentTime > 0.18,
    );
    await press("Пауза");
    const player = p.locator("audio");
    assert(
      await player.evaluate(
        (a) =>
          a instanceof HTMLAudioElement &&
          a.paused &&
          a.duration > 51 &&
          a.duration < 53,
      ),
    );
    for (let k = 0; k < 6; k++) {
      await press("Следующий фрагмент");
      await p.waitForTimeout(100);
      await capture(p, "voice-" + k);
    }
    assert((await body()).includes("900 ₽"));
    await press("Предыдущий фрагмент");
    await press("Выйти из показа");
    assert.equal(
      await p.evaluate((k) => localStorage.getItem(k), storageKey),
      before,
    );
    await press("Сбросить");
    await press("Сбросить пример");
    assert((await body()).includes("Математика"));
    assert.deepEqual(errors, []);
    console.log(
      "Озвучка, пауза, главы, изоляция от личного примера, сброс без запросов к общей базе — OK",
    );
    await p.goto(origin + "/profiles?demo=1");
    await p.locator(".account-list").waitFor();
    await capture(p, "entry");
    await p.locator(".quick-showcase").tap();
    await p.waitForURL(url);
    await ready();
    console.log("Переход без кода с экрана выбора профиля — OK");
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 480));
  process.exitCode = 1;
});
