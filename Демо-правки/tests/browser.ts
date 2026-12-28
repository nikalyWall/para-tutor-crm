import { chromium, Page } from "playwright";
import assert from "node:assert/strict";
import { State } from "../lib/shared";
const base = "http://127.0.0.1:8866";
const btn = (p: Page, n: string) =>
  p.getByRole("button", { name: n, exact: true }).first();
const request = (p: Page, action: string, data: any = {}) =>
  p.request.post(new URL("/api", p.url()).href, {
    data: { action, key: crypto.randomUUID(), ...data },
  });
async function api(p: Page, action: string, data: any = {}) {
  const r = await request(p, action, data),
    v = await r.json();
  assert(r.ok(), action + ": " + JSON.stringify(v));
  return v;
}
const state = (p: Page): Promise<State> => api(p, "state");
async function tab(p: Page, text: string) {
  await p.locator("main.content").waitFor();
  if (await btn(p, "Меню").isVisible()) await btn(p, "Меню").click();
  await p.locator("nav").getByText(text).click();
}
async function clock(p: Page, stamp: string) {
  await btn(p, "Демо-часы").click();
  await p.locator("[name=time]").fill(stamp);
  await btn(p, "Сохранить").click();
  await p.locator("dialog").waitFor({ state: "hidden" });
}
async function boot(p: Page, name: string) {
  await p.goto(base);
  await p.getByText("Открыть демо-профили").click();
  await p.getByRole("button", { name: new RegExp(name) }).click();
  await p
    .locator("h1")
    .filter({ hasText: /Сегодня|Мои уроки/ })
    .waitFor({ timeout: 15000 });
}
async function test() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  const errors: string[] = [];
  async function page(mobile = false) {
    const c = await b.newContext({
      locale: "ru-RU",
      timezoneId: "Europe/Moscow",
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1400, height: 940 },
    });
    const p = await c.newPage();
    p.setDefaultTimeout(5800);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (
        m.type() === "error" &&
        !m.text().includes("409") &&
        !m.text().includes("ERR_INTERNET_DISCONNECTED")
      )
        errors.push(m.text());
    });
    return p;
  }
  const a = await page(),
    m = await page(true),
    i = await page(),
    guest = await page(true),
    other = await page();
  try {
    await boot(a, "Анна Белова");
    await boot(m, "Максим Соколов");
    await boot(i, "Илья Миронов");
    await clock(a, "2027-01-11T08:00");
    for (const p of [guest, other]) {
      await p.goto(
        "http://site.localhost:8866/t/anna?utm_source=vk&utm_campaign=algebra",
      );
      await p.locator(".days button").nth(1).click();
      await btn(p, p === guest ? "16:00" : "16:30").click();
      await p
        .locator("[name=name]")
        .fill(p === guest ? "Максим Соколов" : "Второй ученик");
      await p.locator("[name=contact]").fill("max@urok.test");
      await p.locator("[name=agree]").check();
    }
    await btn(guest, "Записаться на пробный урок").click();
    await guest.getByText(/Заявка отправлена/).waitFor();
    await guest.getByText(/Резерв до/).waitFor();
    const submitOther = btn(other, "Записаться на пробный урок");
    // The automatic refresh can also pick up the reservation before submission.
    if (await submitOther.isEnabled()) await submitOther.click();
    await other
      .locator("form")
      .getByRole("alert")
      .filter({ hasText: /Это время больше недоступно/ })
      .waitFor();
    assert(await submitOther.isDisabled());
    assert.equal(
      await other.locator("[name=contact]").inputValue(),
      "max@urok.test",
    );
    assert(await other.locator("[name=agree]").isChecked());
    assert.equal(
      await other.locator("[name=name]").inputValue(),
      "Второй ученик",
    );
    const st = await state(a);
    assert.equal(st.lessons.length, 1);
    assert.equal(st.lessons[0].source?.utm_source, "vk");
    assert(st.messages.some((n) => n.kind === "request"));
    console.log(
      "1. Реклама, резерв, уведомление, пересечение и сохранение полей — OK",
    );
    await a.reload();
    await tab(a, "Заявки");
    await btn(a, "Подтвердить заявку").click();
    await a.locator("dialog select").selectOption({ index: 1 });
    await btn(a, "Подтвердить и пригласить").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    await m.reload();
    await tab(m, "Telegram");
    await m.getByText(/приглашает на урок/).waitFor();
    await btn(m, "Подтвердить").click();
    await m.getByText(/Участие подтверждено/).waitFor();
    const l = (await state(m)).lessons[0];
    assert(l && l.reply === "yes");
    assert.equal((await state(a)).lessons.length, 1);
    console.log(
      "2. Авторизация Auth и принятие заявки, приглашение и подтверждение через симулятор — OK",
    );
    await a.reload();
    await btn(a, "К сегодняшним урокам").click();
    await btn(a, "Открыть урок").click();
    await btn(a, "Перенести").click();
    await a.locator(".days button").nth(2).click();
    await btn(a, "17:00").click();
    await btn(a, "Предложить время").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    assert.equal((await state(a)).lessons[0].begins, l.begins);
    await m.reload();
    await tab(m, "Telegram");
    await btn(m, "Согласовать перенос").click();
    await m.getByText(/Перенос согласован/).waitFor();
    await clock(a, "2027-01-12T16:00");
    const reminders = async () =>
      (await state(m)).messages.filter((n) => n.kind.startsWith("before"));
    assert.equal((await reminders()).length, 0);
    await clock(a, "2027-01-12T17:00");
    assert.equal((await reminders()).length, 1);
    await clock(a, "2027-01-13T16:30");
    assert.equal((await reminders()).length, 2);
    await clock(a, "2027-01-13T18:05");
    const before = (await state(a)).lessons[0];
    assert.equal(before.fact, 0);
    assert.equal(before.cost, 0);
    console.log(
      "3. Перенос после согласования, прежние уведомления сняты, доставлены 24 ч и 30 мин — OK",
    );
    await a.getByText(/Как прошёл урок/).waitFor();
    await a.setViewportSize({ width: 390, height: 844 });
    await btn(a, "Изменить время").click();
    await a.locator("[name=fact]").fill("45");
    await btn(a, "Отметить проведённым").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    await api(a, "done", { id: l.id, version: before.version, fact: 45 });
    assert.equal((await state(a)).lessons[0].cost, 90000);
    assert.equal((await state(a)).changes.length, 1);
    const amounts = a.locator(".week-stats .two b");
    assert.deepEqual(
      (await amounts.allTextContents()).map((x) => x.replace(/\s/g, "")),
      ["900₽", "900₽"],
    );
    await a.setViewportSize({ width: 1400, height: 940 });
    console.log(
      "4. 45 минут, 900 ₽, повторная отметка не начисляет деньги — OK",
    );
    await btn(a, "Добавить урок").click();
    await a.locator("[name=start]").fill("2027-01-14T11:00");
    await btn(a, "Проверить время").click();
    await btn(a, "Назначить").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    await clock(a, "2027-01-14T12:05");
    await a.getByText(/Как прошёл урок/).waitFor();
    await btn(a, "Проведён · 60 мин").click();
    await a.getByText("Завершённые сегодня").waitFor();
    assert.deepEqual(
      (await amounts.allTextContents()).map((x) => x.replace(/\s/g, "")),
      ["2100₽", "2100₽"],
    );
    await a
      .locator(".week-stats")
      .getByRole("button", { name: "Табель" })
      .click();
    await btn(a, "Оплата").click();
    await a.locator("[name=amount]").fill("1500");
    await btn(a, "Сохранить оплату").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    const total = (await a.locator(".totals").innerText()).replace(/\s/g, "");
    console.log(total);
    for (const x of [
      "План2ч",
      "Факт1ч45мин",
      "Начислено2100₽",
      "Оплачено1500₽",
      "Остаток600₽",
    ])
      assert(total.includes(x));
    const download = a.waitForEvent("download");
    await a.getByText("Экспорт CSV").click();
    await (await download).saveAs("evidence/acceptance.csv");
    await a.screenshot({ path: "evidence/acceptance.png", fullPage: true });
    await m.reload();
    await btn(m, "К моим урокам").click();
    await m.getByText("2 из 2").waitFor();
    await m.screenshot({ path: "evidence/week-complete.png", fullPage: true });
    console.log("5. Итоги, оплата, прогресс и CSV — OK");
    await tab(a, "Настройки");
    await a.locator("[name=price]").fill("1500");
    await btn(a, "Сохранить настройки").click();
    await a.getByText("Настройки сохранены").waitFor();
    await tab(a, "Сегодня");
    await btn(a, "Добавить урок").click();
    await a.locator("[name=start]").fill("2027-01-15T10:00");
    await btn(a, "Проверить время").click();
    await btn(a, "Назначить").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    const all = await state(a);
    assert.deepEqual(
      all.lessons.map((l) => l.rate),
      [120000, 120000, 150000],
    );
    const denied = {
      action: "correct",
      id: l.id,
      version: all.lessons[0].version,
      reason: "Проверка",
      fact: 1,
    };
    for (const p of [i, m])
      assert.equal((await request(p, "correct", denied)).status(), 403);
    assert.equal((await state(i)).lessons.length, 0);
    assert(!(await state(m)).cards.some((c) => c.notes));
    console.log("6. Смена тарифа, запреты для ученика и другого учителя — OK");
    await btn(a, "Открыть урок").click();
    await tab(m, "Telegram");
    await btn(m, "Свободные окна").click();
    await m
      .getByRole("button", { name: /Подписаться · Анна Белова/ })
      .first()
      .click();
    await m
      .getByText(/Подписка включена/)
      .first()
      .waitFor();
    await btn(a, "Отменить").click();
    await btn(a, "Да, отменить").click();
    await a.locator("dialog").waitFor({ state: "hidden" });
    await m.reload();
    await tab(m, "Telegram");
    const opening = m
      .locator(".bubble")
      .filter({ hasText: "Появилось свободное время!" })
      .first();
    await opening.waitFor();
    await opening
      .getByRole("button", { name: /Записаться ·/ })
      .first()
      .click();
    await m
      .getByText(/Урок подтвердит репетитор/)
      .first()
      .waitFor();
    await opening.getByRole("button", { name: "Отписаться" }).click();
    await m.getByText(/Уведомления об окнах отключены/).waitFor();
    console.log("Подписка, окно после отмены и отписка — OK");
    await btn(m, "Быстрая запись").click();
    await m
      .locator(".bubble")
      .first()
      .getByRole("button", { name: /Анна Белова/ })
      .click();
    await m.getByText("Выберите день", { exact: true }).waitFor();
    await m.locator(".bubble").first().locator("button").first().click();
    await m
      .locator(".bubble")
      .first()
      .getByText(/Выберите время/)
      .waitFor();
    await m.locator(".bubble").first().locator("button").first().click();
    await btn(m, "Отправить заявку").click();
    await m.getByText(/Заявка отправлена/).waitFor();
    await clock(a, "2027-01-14T12:36");
    assert((await state(a)).lessons.some((l) => l.status === "expired"));
    assert((await state(a)).lessons.some((l) => l.status === "cancel"));
    console.log("7. Отмена, быстрая запись и истечение резерва — OK");
    await m.context().setOffline(true);
    await m.getByText(/Нет связи/).waitFor();
    await m.reload();
    await m.getByText("Пока нет связи").waitFor();
    await m.context().setOffline(false);
    await m.getByText("Пока нет связи").waitFor({ state: "hidden" });
    await btn(m, "К моим урокам").click();
    await m.getByText("2 из 2").waitFor();
    await tab(m, "Настройки");
    await btn(m, "Отключить Telegram").click();
    await btn(m, "Подключить Telegram").waitFor();
    assert.equal((await state(m)).me.linked, false);
    console.log("8. Офлайн и возврат, отключение Telegram — OK");
    for (const time of ["10:00", "11:00"]) {
      await btn(a, "Добавить урок").click();
      await a.locator("[name=start]").fill("2027-01-15T" + time);
      await btn(a, "Проверить время").click();
      await btn(a, "Назначить").click();
      await a.locator("dialog").waitFor({ state: "hidden" });
    }
    await clock(a, "2027-01-15T12:05");
    await a.setViewportSize({ width: 390, height: 844 });
    const board = a.locator(".chalk");
    await board.getByText("1 из 2").waitFor();
    assert((await board.innerText()).includes("11:00–12:00"));
    await btn(a, "Следующий урок без отметки").click();
    await board.getByText("2 из 2").waitFor();
    assert((await board.innerText()).includes("10:00–11:00"));
    assert(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await a.screenshot({ path: "evidence/two-pending.png", fullPage: true });
    await btn(a, "Неявка").dblclick({ delay: 120 });
    await board.getByText(/11:00–12:00/).waitFor();
    const marked = (await state(a)).lessons;
    assert.equal(marked.filter((l) => l.status === "planned").length, 1);
    assert.deepEqual(
      marked.filter((l) => l.status === "absent").map((l) => [l.fact, l.cost]),
      [[0, 0]],
    );
    await btn(a, "Отменён").click();
    await btn(a, "Да, отменить").click();
    await board.getByText("Все уроки отмечены").waitFor();
    assert.equal(
      (await state(a)).lessons.filter((l) => l.status === "planned").length,
      0,
    );
    console.log(
      "Мобильная доска 390 px, выбор урока, двойное нажатие, неявка и отмена — OK",
    );
    assert.deepEqual(errors, []);
    console.log("Ошибок JS и неожиданных сообщений об ошибках в консоли нет");
  } catch (e) {
    for (const [name, p] of Object.entries({ a, m, other, guest })) {
      console.log(name, (await p.locator("body").innerText()).slice(0, 480));
      if (await p.locator("dialog").count())
        console.log("DIALOG", await p.locator("dialog").innerText());
    }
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
