import { chromium, type Page } from "playwright";
import assert from "node:assert/strict";
const origin = (key: string) => "https://para-tutor-" + key + ".vercel.app";
const hub = origin("demo"),
  teacher = origin("teacher"),
  student = origin("student"),
  site = origin("site");
const pin = process.env.CRM_TEST_CODE;
if (!pin?.match(/^\d{8}$/)) throw Error("Provide trial code");
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const link = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true });
async function screen(p: Page, name: string) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
    await Promise.all(
      [
        "/brand.svg",
        "/mark.svg",
        "/favicon.svg",
        "/study.svg",
        "/geometry.svg",
        "/180.png",
        "/192.png",
        "/512.png",
      ].map((src) => {
        const img = new Image();
        img.src = src;
        return img.decode();
      }),
    );
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert(
    await p
      .locator(".brand:visible .book-mark")
      .first()
      .evaluate((el) => getComputedStyle(el).maskImage.includes("mark.svg")),
  );
  assert(
    (await p
      .locator('link[rel="apple-touch-icon"]')
      .first()
      .getAttribute("href")) ===
      (p.url().startsWith(teacher)
        ? "/teacher/180.png"
        : p.url().startsWith(student)
          ? "/student/180.png"
          : "/180.png?v=2"),
  );
  assert(await p.locator('link[rel=icon][type="image/svg+xml"]').count());
  await p.screenshot({
    path: "evidence/cloud-" + name + ".png",
    fullPage: false,
  });
}
async function tab(p: Page, name: string) {
  await btn(p, "Меню").click();
  await p.locator("nav").getByText(name, { exact: true }).click();
  await p.locator("h1").filter({ hasText: name }).waitFor();
}
async function main() {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  const c = await b.newContext({
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  c.setDefaultTimeout(20000);
  const a = await c.newPage(),
    m = await c.newPage(),
    g = await c.newPage();
  const errs: string[] = [];
  for (const p of [a, m, g]) {
    p.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
    p.on("response", (r) => {
      if (r.status() >= 400)
        errs.push(r.status() + " " + new URL(r.url()).pathname);
    });
  }
  try {
    await a.goto(hub);
    await a.getByText("Открыть демо-профили").click();
    await a.locator("[name=code]").waitFor();
    await screen(a, "profiles");
    await a.locator("[name=code]").fill(pin!);
    await a.getByRole("button", { name: /Анна Белова/ }).click();
    await a.locator(".teacher-day").waitFor();
    assert.equal(a.url(), teacher + "/");
    await screen(a, "teacher");
    console.log("Преподаватель, 390 px, HTTPS, вход по коду — OK");
    await btn(a, "Меню").click();
    await link(a, "Моя страница").click();
    await link(a, "Вернуться в кабинет").waitFor();
    assert.equal(new URL(a.url()).origin, site);
    await link(a, "Вернуться в кабинет").click();
    await a.locator(".teacher-day").waitFor();
    await m.goto(hub + "/profiles?demo=1");
    await m.getByRole("button", { name: /Максим Соколов/ }).click();
    await m
      .locator("h1")
      .filter({ hasText: /Мои уроки/ })
      .waitFor();
    assert.equal(m.url(), student + "/");
    await screen(m, "student");
    await a.reload();
    await a.locator(".teacher-day").waitFor();
    console.log("Возврат с сайта на доску и ученик в другой вкладке — OK");
    await g.goto(site);
    await g.locator(".days button").first().waitFor();
    await screen(g, "site");
    assert.equal(
      (await c.cookies(site)).filter((x) => x.name === "urok").length,
      0,
    );
    const manifest = await g.request.get(site + "/manifest.webmanifest");
    assert.equal((await manifest.json()).display, "standalone");
    assert(
      await g.evaluate(async () =>
        Boolean(await navigator.serviceWorker.ready),
      ),
    );
    console.log(
      "Гостевая запись, ширина 390 px, манифест PWA и service worker — OK",
    );
    await tab(a, "Табель");
    await a.reload();
    await a.locator("h1").filter({ hasText: "Табель" }).waitFor();
    assert.equal(a.url(), teacher + "/ledger");
    console.log("Прямая ссылка на табель, обновление страницы — OK");
    if (process.argv.includes("--book")) {
      const tag = "Тест записи " + Date.now().toString().slice(-6);
      await g.locator(".days button").nth(3).click();
      await btn(g, "10:00").click();
      await g.locator("[name=name]").fill(tag);
      await g.locator("[name=contact]").fill("trial@urok.test");
      await g.locator("[name=agree]").check();
      await btn(g, "Записаться на пробный урок").click();
      await g.getByText(/Заявка отправлена/).waitFor();
      await a.goto(teacher + "/requests");
      await a.getByText(tag, { exact: false }).first().waitFor();
      const card = a.locator("section.panel").filter({ hasText: tag }).first();
      await card.getByRole("button", { name: /Отклонить/ }).click();
      await a
        .locator("dialog [name=reason]")
        .fill("Проверка завершена. Время снова свободно.");
      await a
        .locator("dialog button.primary,dialog button.danger")
        .last()
        .click();
      await a.locator("dialog").waitFor({ state: "hidden" });
      await g.reload();
      await g.getByText(/Проверка завершена/).waitFor();
      console.log(
        "Заявка с сайта → кабинет преподавателя → ответ по приватной ссылке, слот освобождён — OK",
      );
    }
    assert.deepEqual(errs, []);
  } catch (e: any) {
    for (const p of [a, m, g])
      console.error(
        new URL(p.url()).hostname,
        (await p.locator("body").innerText())
          .slice(0, 320)
          .replaceAll(pin!, "***"),
      );
    console.error(errs);
    throw e;
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e.message.split("#enter")[0].slice(0, 360));
  process.exit(1);
});
