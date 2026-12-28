import { chromium, request } from "playwright";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const hub = "http://127.0.0.1:8865",
  host = (role) => "http://" + role + ".localhost:8865";
const api = await request.newContext({ timeout: 15000 });
const post = async (origin, action, params = {}) => {
  const response = await api.post(origin + "/api", {
    headers: { Origin: origin },
    data: { action, key: randomUUID(), ...params },
  });
  assert(response.ok(), action + " " + response.status());
  assert(response.headers()["cache-control"].includes("no-store"));
  return response.json();
};
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const context = await browser.newContext({
  reducedMotion: "reduce",
  locale: "ru-RU",
  timezoneId: "Europe/Moscow",
});
context.setDefaultTimeout(7500);
const open = async (url, width = 390) => {
  const p = await context.newPage();
  await p.setViewportSize({ width, height: 844 });
  p.on("pageerror", (e) => errors.push(e.name));
  await p.addLocatorHandler(p.locator(".guide-done"), async () =>
    p.locator(".guide-done").click(),
  );
  await p.goto(url);
  return p;
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready);
  assert(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    name,
  );
  if (process.env.CAPTURE) {
    mkdirSync(".tools/launch", { recursive: true });
    await p.screenshot({
      path: ".tools/launch/meeting-" + name + ".png",
      animations: "disabled",
      fullPage: true,
    });
  }
};
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const text = async (p) => p.locator("body").innerText();
const address = "Учебная ул., 7";
async function chooseAnotherTime(page, name) {
  const form = page.locator("form");
  const warning = form.getByRole("alert");
  await warning.filter({ hasText: /больше недоступно/ }).waitFor();
  assert(await form.locator("button.primary").isDisabled());
  assert.equal(await form.locator(".booking-choice").count(), 0);
  const next = form.locator(".times button").first();
  const time = await next.innerText();
  await next.click();
  await warning.waitFor({ state: "detached" });
  assert(await form.locator("button.primary").isEnabled());
  assert.equal(await form.locator("[name=name]").inputValue(), name);
  assert.equal(await next.getAttribute("aria-pressed"), "true");
  assert((await form.locator(".booking-choice").innerText()).includes(time));
  return time;
}
let sample;
try {
  sample = await post(hub, "sampleCreate", {
    brand: "Практика",
    theme: "pine",
    teacher: "Ирина Примерова",
    student: "Иван Учебный",
    subject: "Геометрия",
    audience: "Старшие классы",
    experience: "6 лет",
    bio: "Учебная встреча по геометрии.",
    hourly: 1200,
    length: 60,
    auto: false,
    homework: true,
    progress: true,
    format: "Онлайн или у репетитора",
  });
  const access = sample.access,
    full = "#crm=" + encodeURIComponent(access);
  const pub = await post(host("site"), "public", { access: sample.site });
  assert(!("address" in pub.teacher.info || "place" in pub.teacher.info));
  const site = await open(
    host("site") + "/t/lesson#crm=" + encodeURIComponent(sample.site),
  );
  const second = await open(
    host("site") + "/t/lesson#crm=" + encodeURIComponent(sample.site),
  );
  await second.locator(".times button").first().click();
  await second.locator("[name=name]").fill("Второй пример");
  await site.getByLabel("У репетитора").check();
  await site.locator(".times button").first().click();
  assert(!(await text(site)).includes(address));
  assert.match(
    await site.locator(".booking-choice").innerText(),
    /У репетитора/,
  );
  await shot(site, "site");
  await site.locator("[name=name]").fill("Олег Примеров");
  await site.locator("[name=contact]").fill("lesson@example.test");
  await site.locator("[name=agree]").check();
  await click(site, "Записаться на пробный урок");
  await site
    .getByText(/Заявка отправлена/)
    .first()
    .waitFor();
  assert(!(await text(site)).includes(address));
  assert.match(await text(site), /У репетитора/);
  await second.bringToFront();
  await second.evaluate(() => window.dispatchEvent(new Event("focus")));
  await chooseAnotherTime(second, "Второй пример");
  await second.close();
  const teacher = await open(host("teacher") + "/requests" + full, 1280);
  await teacher.getByText("Олег Примеров", { exact: true }).first().waitFor();
  assert((await text(teacher)).includes(address));
  await click(teacher, "Подтвердить заявку");
  await click(teacher, "Подтвердить и пригласить");
  await teacher.getByRole("dialog").waitFor({ state: "hidden" });
  await click(site, "Обновить статус");
  await site.getByText(/Учебная ул/).waitFor();
  await shot(site, "receipt");
  const pupil = await open(host("student") + "/" + full, 320);
  await pupil.locator(".hero").waitFor();
  assert.match(await pupil.locator(".hero").innerText(), /кабинет 12/);
  await shot(pupil, "student");
  const parent = await post(hub, "familyState", { access: sample.family });
  assert(parent.lessons.some((l) => l.meeting === "in_person"));
  assert(parent.lessons.every((l) => !("place" in l)));
  const state = () => post(host("student"), "state", { access });
  const s = await state();
  assert(!("address" in s.teachers[0].info || "place" in s.teachers[0].info));
  assert(!s.slots.some((v) => v.start === pub.slots[0].start));
  assert(!s.lessons.some((l) => l.sname === "Олег Примеров"));
  await pupil
    .locator(".jump button")
    .filter({ hasText: /Запись/ })
    .first()
    .click();
  const dlg = pupil.getByRole("dialog");
  await dlg.getByLabel("Онлайн", { exact: true }).check();
  await dlg.locator(".times button").first().click();
  await shot(pupil, "booking");
  await click(dlg, "Отправить заявку");
  await dlg.waitFor({ state: "hidden" });
  const pending = (await state()).lessons.find((l) => l.status === "request");
  assert.equal(pending.meeting, "online");
  assert.equal(pending.place, "");
  await teacher.reload();
  await click(teacher, "Подтвердить заявку");
  await click(teacher, "Подтвердить и пригласить");
  await teacher.getByRole("dialog").waitFor({ state: "hidden" });
  const confirmed = (await state()).lessons.find((l) => l.id === pending.id);
  assert.equal(confirmed.status, "planned");
  assert.match(confirmed.place, /Онлайн/);
  await teacher.goto(host("teacher") + "/settings" + full);
  const format = teacher.locator("[name=format]");
  await format.selectOption("У репетитора");
  assert(!(await teacher.locator("[name=place]").isVisible()));
  await teacher.locator("[name=address]").fill("Учебный переулок, 4");
  await click(teacher, "Сохранить настройки");
  await teacher.getByText("Настройки сохранены").waitFor();
  const single = await open(
    host("site") + "/t/lesson#crm=" + encodeURIComponent(sample.site),
    320,
  );
  await single.getByText("Формат · У репетитора").waitFor();
  assert.equal(
    await single.locator("[name=meeting]").inputValue(),
    "in_person",
  );
  assert(!(await text(single)).includes("Учебный переулок"));
  await shot(single, "single");

  // Someone else books the selected slot before the next refresh.
  await single.locator(".times button").first().click();
  await single.locator("[name=name]").fill("Третий пример");
  await single.locator("[name=contact]").fill("third@example.test");
  await single.locator("[name=agree]").check();
  const available = await post(host("site"), "public", { access: sample.site });
  await post(host("site"), "apply", {
    access: sample.site,
    teacher: available.teacher.id,
    start: available.slots[0].start,
    meeting: "in_person",
    guest: true,
    agree: true,
    name: "Другой ученик",
    contact: "other@example.test",
  });
  const [conflict] = await Promise.all([
    single.waitForResponse(
      (r) =>
        r.url().endsWith("/api") &&
        r.request().postDataJSON().action === "apply",
    ),
    click(single, "Записаться на пробный урок"),
  ]);
  assert.equal(conflict.status(), 409);
  assert.equal(
    conflict.request().postDataJSON().start,
    available.slots[0].start,
  );
  assert.match((await conflict.json()).error, /уже занят/);
  const retryTime = await chooseAnotherTime(single, "Третий пример");
  assert.equal(
    await single.locator("[name=contact]").inputValue(),
    "third@example.test",
  );
  assert(await single.locator("[name=agree]").isChecked());
  await click(single, "Записаться на пробный урок");
  await single
    .getByText(/Заявка отправлена/)
    .first()
    .waitFor();
  assert(
    (await single.locator(".panel b").first().innerText()).includes(retryTime),
  );
  assert(!(await text(single)).includes("Учебный переулок"));
  await pupil.reload();
  await pupil.locator(".hero").waitFor();
  assert((await pupil.locator(".hero").innerText()).includes(address));
  assert.deepEqual(errors, []);
  console.log(
    "Локальная запись, два формата, повтор после занятого времени, адрес по подтверждению, семья и смена места — OK",
  );
} catch (e) {
  console.error(
    e.name,
    e.stack
      .split("\n")
      .filter((l) => l.includes("tests/meetings.mjs"))
      .at(-1),
  );
  process.exitCode = 1;
} finally {
  try {
    if (sample) await post(hub, "sampleRevoke", { owner: sample.owner });
  } finally {
    await api.dispose();
    await browser.close();
  }
}
