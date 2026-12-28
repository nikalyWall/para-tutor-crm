import { chromium, Page } from "playwright";
import assert from "node:assert/strict";

const root = "http://127.0.0.1:8865";
const teacher = "http://teacher.localhost:8865";
const student = "http://student.localhost:8865";
const site = "http://site.localhost:8865";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const link = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true });
async function heading(p: Page, name: RegExp) {
  await p.locator("h1").filter({ hasText: name }).waitFor();
}
async function test() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  const c = await b.newContext({
    locale: "ru-RU",
    viewport: { width: 1440, height: 990 },
  });
  c.setDefaultTimeout(6500);
  const a = await c.newPage(),
    m = await c.newPage();
  const errors: string[] = [];
  for (const p of [a, m]) {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 160));
    });
  }
  try {
    await a.goto(root + "/profiles");
    await heading(a, /Кто вы/);
    await link(a, "Открыть демо-профили").click();
    await heading(a, /Выберите профиль/);
    await a.screenshot({ path: "evidence/profiles.png" });
    await a.getByRole("button", { name: /Анна Белова/ }).click();
    await heading(a, /Сегодня/);
    assert.equal(a.url(), teacher + "/");
    await a.locator("nav").getByText("Расписание").click();
    await heading(a, /Расписание/);
    assert.equal(a.url(), teacher + "/schedule");
    await a.locator("nav").getByText("Табель").click();
    await heading(a, /Табель/);
    assert.equal(a.url(), teacher + "/ledger");
    await a.goBack();
    await heading(a, /Расписание/);
    await a.goForward();
    await heading(a, /Табель/);
    await a.reload();
    await heading(a, /Табель/);
    assert.equal(a.url(), teacher + "/ledger");
    console.log(
      "Преподаватель, адреса разделов, назад, вперёд и обновление — OK",
    );
    await link(a, "Моя страница").click();
    await link(a, "Вернуться в кабинет").waitFor();
    assert.equal(new URL(a.url()).origin, site);
    await a.screenshot({ path: "evidence/return-site.png" });
    await link(a, "Вернуться в кабинет").click();
    await heading(a, /Табель/);
    assert.equal(a.url(), teacher + "/ledger");
    await button(a, "К сегодняшним урокам").click();
    await heading(a, /Сегодня/);
    console.log("Табель → Моя страница → Вернуться в кабинет → Табель — OK");
    await m.goto(student);
    await heading(m, /Кто вы/);
    await m.goto(student + "/?demo=1");
    await heading(m, /Кабинет ученика/);
    assert.equal(await m.locator(".account").count(), 1);
    await link(m, "Все профили").click();
    await link(m, "Открыть демо-профили").click();
    await m.getByRole("button", { name: /Максим Соколов/ }).click();
    await heading(m, /Мои уроки/);
    assert.equal(m.url(), student + "/");
    await a.reload();
    await heading(a, /Сегодня/);
    await m.reload();
    await heading(m, /Мои уроки/);
    console.log("Один профиль Chrome, два одновременных сеанса — OK");
    await a.setViewportSize({ width: 390, height: 844 });
    await button(a, "Меню").click();
    await link(a, "Сменить профиль").waitFor();
    await a.screenshot({ path: "evidence/menu-switch.png" });
    await link(a, "Сменить профиль").click();
    await heading(a, /Кто вы/);
    assert.equal(a.url(), root + "/profiles");
    await link(a, "Открыть демо-профили").click();
    await heading(a, /Выберите профиль/);
    await link(a, "Записаться на пробный урок").click();
    await link(a, "К выбору профиля").waitFor();
    assert.equal(new URL(a.url()).origin, site);
    await link(a, "К выбору профиля").click();
    await link(a, "Открыть демо-профили").click();
    await heading(a, /Выберите профиль/);
    await a.goto(teacher + "/requests");
    await heading(a, /Заявки/);
    await button(a, "Меню").click();
    await link(a, "Моя страница").click();
    await link(a, "Вернуться в кабинет").click();
    await heading(a, /Заявки/);
    assert.equal(a.url(), teacher + "/requests");
    console.log("Меню 390 px, смена профиля и возврат из записи — OK");
    await m.locator("nav").getByText("Настройки").click();
    await heading(m, /Настройки/);
    await button(m, "К моим урокам").click();
    await heading(m, /Мои уроки/);
    await button(m, "Выйти").click();
    await heading(m, /Кто вы/);
    await m.goto(student);
    await heading(m, /Кто вы/);
    await m.goto(student + "/?demo=1");
    await heading(m, /Кабинет ученика/);
    await a.reload();
    await heading(a, /Заявки/);
    console.log("Выход ученика не прерывает работу преподавателя — OK");
    const denied = await c.request.post(teacher + "/api", {
      headers: { origin: student },
      data: { action: "state" },
    });
    assert.equal(denied.status(), 403);
    const restricted = await c.request.post(site + "/api", {
      data: { action: "state" },
    });
    assert.equal(restricted.status(), 403);
    assert.equal(
      (await c.cookies(site)).filter((x) => x.name === "urok").length,
      0,
    );
    await button(a, "Меню").click();
    await link(a, "Сменить профиль").click();
    await link(a, "Открыть демо-профили").click();
    await a.getByRole("button", { name: /Максим Соколов/ }).click();
    await heading(a, /Мои уроки/);
    assert.equal(a.url(), student + "/");
    await a.goBack();
    await heading(a, /Выберите профиль/);
    await a.getByRole("button", { name: /Илья Миронов/ }).click();
    await heading(a, /Сегодня/);
    await button(a, "Меню").click();
    await a.locator(".user").getByText("Илья Миронов").waitFor();
    assert.equal(a.url(), teacher + "/");
    console.log(
      "Смена профиля в одной вкладке и возврат к выбору кнопкой браузера — OK",
    );
    const login = await c.request.post(root + "/api", {
      data: {
        action: "login",
        split: true,
        email: "max@urok.test",
        password: "Urok!2026demo",
      },
    });
    assert.equal(login.status(), 200);
    const { ticket } = await login.json();
    assert(ticket);
    const enter = (origin: string) =>
      c.request.post(origin + "/api", { data: { action: "enter", ticket } });
    assert.equal((await enter(teacher)).status(), 401);
    assert.equal((await enter(student)).status(), 200);
    assert.equal((await enter(student)).status(), 401);
    console.log(
      "Код входа работает один раз и только на поддомене своей роли — OK",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Проверка источника запроса и отсутствие доступа к кабинету с сайта записи — OK",
    );
  } catch (e) {
    for (const p of [a, m])
      console.log(
        p.url().split("#")[0],
        (await p.locator("body").innerText()).slice(0, 300),
      );
    console.log(errors);
    throw e;
  } finally {
    await b.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exit(1);
});
