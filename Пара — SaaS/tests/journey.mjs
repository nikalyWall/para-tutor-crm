import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.QA_URL;
assert.equal(base, "http://127.0.0.1:8967");
const tag = "class-" + randomBytes(5).toString("hex"),
  mail = tag + "@example.invalid",
  password = randomBytes(18).toString("base64url");
fs.mkdirSync(".local", { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
async function windowOf(width = 1366) {
  const page = await browser.newPage({
    baseURL: base,
    viewport: { width, height: width > 800 ? 930 : 844 },
    locale: "ru-RU",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5500);
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 150)));
  page.on("response", async (r) => {
    if (r.status() >= 400 && r.url().startsWith(base + "/api"))
      console.log(
        "API",
        r.status(),
        (await r.text().catch(() => "")).slice(0, 130),
      );
  });
  return page;
}
const p = await windowOf();
const guest = await windowOf(390);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const click = (name, page = p) => button(page, name).click();
const field = (name, value, page = p) =>
  page.getByLabel(name, { exact: true }).fill(value);
async function shot(page, key) {
  await page.screenshot({ path: ".local/" + key + ".png" });
}
async function api(page, action, fields = {}, as = "owner", status = 200) {
  const r = await page.request.post(base + "/api", {
    headers: { origin: base },
    data: { ...fields, action, as },
  });
  const res = await r.json();
  assert.equal(r.status(), status, action + " " + res.error);
  return res;
}
function assertScreen(page) {
  return page
    .evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    .then((v) => assert.ok(v, "Нет горизонтальной прокрутки " + page.url()));
}
try {
  await p.goto("/");
  await p
    .locator("header")
    .getByRole("link", { name: "Создать сайт", exact: true })
    .click();
  await p.waitForURL("**/#pricing");
  await p.locator(".p-choose").nth(1).click();
  await p.waitForURL("**/register?plan=crm");
  assert.equal(
    await p.getByLabel("Тариф", { exact: true }).inputValue(),
    "crm",
  );
  await field("Ваше имя", "Анна Соколова");
  await field("Электронная почта", mail);
  await field("Пароль", password);
  await p.locator("input[name=terms]").check();
  await p.locator("input[name=processing]").check();
  await click("Зарегистрироваться");
  await p.waitForURL("**/studio");
  await p.getByLabel("Ваше имя", { exact: true }).waitFor();
  assert.equal(
    await p.getByLabel("Ваше имя", { exact: true }).inputValue(),
    "Анна Соколова",
  );
  assert.equal((await api(p, "space")).plan, "crm");
  const gallery = p.locator(".ed-grid-art");
  for (const [label, mood] of [
    ["Котёнок", "curious"],
    ["Чтение", "reading"],
    ["Котёнок машет лапой", "happy"],
  ]) {
    await click(label, gallery);
    const cat = p.locator(
      '.t-hero .emotion-cat[data-mood="' + mood + '"] > svg',
    );
    await cat.waitFor();
    const ratio = await cat.evaluate(
      (el) =>
        el.getBoundingClientRect().width /
        el.parentElement.getBoundingClientRect().width,
    );
    assert.ok(
      Math.abs(ratio - 1) < 0.01,
      "Проверьте размер иллюстрации преподавателя",
    );
    await shot(p, "studio-" + mood);
  }
  await field("Предмет", "Физика");
  await field("Заголовок", "Физика в примерах");
  await click("Запись", p.locator(".ed-tabs"));
  await field("Telegram", "@example_tutor");
  await p.getByLabel("Показывать календарь").check();
  await click("Опубликовать");
  await field("Адрес сайта", tag);
  await p.getByText("Адрес доступен", { exact: true }).waitFor();
  await p.locator("input[name=distribute]").check();
  await click("Опубликовать сайт");
  await p.getByText("Сайт опубликован", { exact: true }).waitFor();
  await shot(p, "published");
  await click("Закрыть");
  console.log("Регистрация и публикация", tag);
  await guest.goto("/t/" + tag);
  await guest.getByRole("heading", { name: "Физика в примерах" }).waitFor();
  await assertScreen(guest);
  await guest.locator('.t-hero .emotion-cat[data-mood="happy"] svg').waitFor();
  assert.equal(await guest.locator("audio").count(), 0);
  await shot(guest, "published-mobile");
  await click("Выбрать время", guest);
  await guest.locator(".time-grid button").first().click();
  await field("Имя", "Роман Примеров", guest);
  await field("Телефон, почта или Telegram", "roman@example.invalid", guest);
  await guest.locator("input[name=agree]").check();
  await click("Отправить заявку", guest);
  await guest.getByText("Заявка отправлена", { exact: true }).waitFor();
  await shot(guest, "receipt");
  await guest.reload();
  await guest.getByText("Заявка отправлена", { exact: true }).waitFor();
  const state = await api(p, "dashboard");
  assert.equal(state.lessons[0].sname, "Роман Примеров");
  assert.equal(state.lessons[0].status, "request");
  console.log("Мобильная заявка попала в CRM");
  await click("Блоки");
  await p.locator(".ed-pick").first().click();
  await field("Заголовок", "Будет в новой версии");
  await p.getByText("Сохранено", { exact: true }).first().waitFor();
  const space = await api(p, "space");
  assert.equal(space.draft.blocks[0].title, "Будет в новой версии");
  const raw = await (await p.request.get(base + "/t/" + tag)).text();
  assert.equal(raw.includes("Будет в новой версии"), false);
  console.log("Черновик скрыт от посетителя");
  await p.goto("/cabinet/crm");
  await p.getByRole("heading", { name: "Сегодня", exact: true }).waitFor();
  await shot(p, "crm");
  await p
    .getByRole("navigation", { name: "Кабинет репетитора" })
    .getByText("Заявки")
    .click();
  await click("Подтвердить заявку");
  await p.locator("dialog .primary").click();
  await p.locator("dialog").waitFor({ state: "hidden" });
  if (!(await guest.getByText("Урок подтверждён").isVisible()))
    await click("Проверить статус", guest);
  await guest.getByText("Урок подтверждён").waitFor();
  await click("Ученики", p.locator(".studio-tabs"));
  await p.locator(".directory-entry .requestrow").first().click();
  await field("Домашнее задание", "Страница 8, номер 4");
  await field("Заметки · видны только вам", "Заметка преподавателя");
  await click("Сохранить", p.locator("dialog"));
  await p.locator("dialog").waitFor({ state: "hidden" });
  const roster = await api(p, "dashboard");
  assert.equal(roster.cards[0].notes, "Заметка преподавателя");
  const student = roster.cards[0].student;
  await api(p, "grant", { student, role: "parent" }, "owner", 403);
  await click("Настройки", p.locator(".studio-rail"));
  await shot(p, "settings");
  await click("Сохранить настройки");
  await p.getByText("Настройки сохранены", { exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Сегодня", p.locator(".studio-tabs"));
  await shot(p, "crm-mobile");
  await assertScreen(p);
  await p.setViewportSize({ width: 1366, height: 900 });
  console.log(
    "Подтверждение преподавателем, карточка, приватное примечание и настройки сохранены",
  );
  await p.goto("/account");
  await p.locator(".p-choose").last().click();
  await click("Подключить без оплаты");
  await p.getByText("Тариф «Вся Пара» подключён. Списаний нет.").waitFor();
  await p.goto("/cabinet/crm#chats");
  await p.locator(".crm-chat-item").first().click();
  await click("Пригласить ученика");
  const studentInput = p.getByLabel("Одноразовая ссылка");
  const studentUrl = await studentInput.inputValue();
  await click("Пригласить родителя");
  await p.waitForFunction(
    (old) =>
      document.querySelector('input[aria-label="Одноразовая ссылка"]')
        ?.value !== old,
    studentUrl,
  );
  const parentUrl = await studentInput.inputValue();
  assert.notEqual(studentUrl, parentUrl);
  await shot(p, "access");
  console.log("Отдельные приглашения созданы");

  const child = await windowOf(390),
    parent = await windowOf(1050);
  for (const [page, link, role] of [
    [child, studentUrl, "Ученик"],
    [parent, parentUrl, "Родитель"],
  ]) {
    await page.goto(link);
    await click("Принять приглашение", page);
    await page.waitForURL("**/cabinet/learn");
    await page.getByText("Страница 8, номер 4", { exact: true }).waitFor();
    await assertScreen(page);
    await shot(page, role === "Ученик" ? "student" : "parent");
    const data = await api(page, "portal", {}, "family");
    assert.ok(!JSON.stringify(data).includes("Заметка преподавателя"));
    assert.ok(!JSON.stringify(data).includes("roman@example.invalid"));
    if (role === "Родитель") assert.ok(!data.lessons.some((l) => l.place));
    await api(
      page,
      "exchange",
      { token: new URL(link).hash.slice(1) },
      "owner",
      410,
    );
  }
  await click("Подтвердить", child);
  await child.getByText("Участие подтверждено").waitFor();
  await child
    .getByLabel("Сообщение", { exact: true })
    .fill("Какой номер задачи?");
  await click("Отправить сообщение", child);
  await child.getByText("Какой номер задачи?", { exact: true }).waitFor();
  await parent.reload();
  await parent.getByText("Какой номер задачи?", { exact: true }).waitFor();
  await api(
    parent,
    "cancel",
    { id: state.lessons[0].id, version: 2 },
    "family",
    403,
  );
  await api(p, "pay", {
    student,
    amount: 1500,
    paid: "2026-12-28",
    key: crypto.randomUUID(),
  });
  const after = await api(child, "portal", {}, "family");
  assert.equal(after.payments[0].amount, 150000);
  assert.equal(after.lessons[0].reply, "yes");
  console.log(
    "Ученик и родитель видят задание и чат, личные заметки скрыты. Оплата учтена вручную",
  );
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await child.waitForFunction(
    () => navigator.serviceWorker.controller !== null,
  );
  for (const [page, role] of [
    [p, "crm"],
    [child, "learn"],
  ]) {
    const response = await page.request.get(
      base + "/cabinet/" + role + "/manifest.webmanifest",
    );
    assert.equal(response.status(), 200);
    assert.equal((await response.json()).start_url, "/cabinet/" + role);
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
  }
  await child.context().setOffline(true);
  await child.reload();
  await child.getByText("Нет связи", { exact: true }).waitFor();
  assert.ok(!(await child.content()).includes("Роман Примеров"));
  await child.locator('.emotion-cat[data-mood="offline"] svg').waitFor();
  assert.equal(
    await child.locator('img, script, iframe, link[rel="stylesheet"]').count(),
    0,
  );
  await child.screenshot({ path: ".local/offline.png" });
  await child.context().setOffline(false);
  await child.getByRole("link", { name: "Повторить" }).click();
  await child.getByText("Страница 8, номер 4", { exact: true }).waitFor();
  console.log("Установка PWA доступна, офлайн-экран без данных учеников");

  assert.deepEqual(errors, []);
  console.log("Браузерная проверка пройдена.");
} catch (e) {
  console.error(e.message, errors);
  for (const page of [p, guest]) {
    try {
      await shot(page, page === p ? "failure" : "guest-failure");
      console.log(
        page.url(),
        (await page.locator("body").innerText()).slice(-450),
      );
    } catch {}
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
