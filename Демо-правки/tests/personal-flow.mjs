import { chromium } from "playwright";
import assert from "node:assert/strict";
const live = process.argv.includes("--cloud"),
  base = live ? "https://para-tutor-demo.vercel.app" : "http://127.0.0.1:8865";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
async function page(width = 390) {
  const p = await browser.newPage({
    viewport: { width, height: 844 },
    isMobile: width < 600,
    hasTouch: true,
  });
  p.setDefaultTimeout(16000);
  p.on("pageerror", (e) => errors.push(e.name));
  await p.addLocatorHandler(p.locator(".guide-done"), async () =>
    p.locator(".guide-done").click(),
  );
  return p;
}
async function shot(p, n) {
  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(n, p.viewportSize().width, width);
  await p.screenshot({ path: "evidence/personal-" + n + ".png" });
  assert(width <= p.viewportSize().width + 1);
}
const studio = await page(),
  hub = await page(),
  parent = await page(320),
  teacher = await page(1360),
  student = await page(),
  site = await page();
const name = "Александра Константинопольская",
  child = "Михаил Александровский",
  subject = "Испанский язык";
const links = studio.locator(".kit-links section").first();
const wait = (p, t) => p.getByText(t, { exact: false }).first().waitFor();
const click = (p, t) => p.getByText(t, { exact: true }).first().click();
async function send(p, t) {
  await p.locator(".family-chat textarea").fill(t);
  await click(p, "Отправить");
  await wait(p, t);
}
try {
  await studio.goto(base + "/studio");
  await studio.locator("[name=teacher]").waitFor();
  await studio.waitForTimeout(500);
  for (const [k, v] of Object.entries({
    teacher: name,
    student: child,
    subject,
    brand: "Линия",
    hourly: "1800",
    ...(live ? { code: process.env.CRM_TEST_CODE } : {}),
  }))
    await studio.locator("[name=" + k + "]").fill(v);
  await studio.selectOption("[name=theme]", "sea");
  await shot(studio, "studio");
  await click(studio, "Создать демо и получить ссылки");
  await links.waitFor();
  const [full, guest, family] = await links
    .locator("a")
    .evaluateAll((a) => a.map((x) => x.href));
  await hub.goto(full);
  await wait(hub, name);
  await shot(hub, "hub");
  const roles = await hub
    .locator(".account")
    .evaluateAll((a) => a.map((x) => x.href));
  assert.equal(roles[3], family + "&from=hub");
  await hub.locator(".account").last().click();
  await click(hub, "← К выбору кабинета");
  await wait(hub, name);
  await Promise.all([
    teacher.goto(roles[1]),
    student.goto(roles[2]),
    parent.goto(family),
    site.goto(guest),
  ]);
  await wait(parent, "Посещаемость");
  await shot(parent, "parent");
  assert.equal(await parent.getByText("← К выбору кабинета").count(), 0);
  await wait(site, name);
  await shot(site, "site");
  await wait(student, subject);
  await shot(student, "student");
  await wait(teacher, "Проведён");
  await shot(teacher, "teacher");
  await teacher
    .getByText(/Неявка|Ученик не пришёл/)
    .first()
    .click();
  await wait(teacher, "Сохранено");
  await parent.reload();
  await parent.locator("[data-status=absent]").waitFor();
  await send(parent, "Как прошёл урок?");
  await click(teacher, "Родители");
  await wait(teacher, "Как прошёл урок?");
  await send(teacher, "Сегодня ждали ученика.");
  await parent.getByLabel("Обновить сообщения").click();
  await wait(parent, "Сегодня ждали ученика.");
  await shot(parent, "chat");
  await teacher.setViewportSize({ width: 390, height: 844 });
  await teacher.getByLabel("Меню", { exact: true }).click();
  await click(teacher, "Настройки");
  await teacher.locator("[name=brand]").waitFor();
  await shot(teacher, "settings");
  assert.equal(await teacher.locator("[name=brand]").inputValue(), "Линия");
  await teacher.locator("[name=brand]").fill("Вторая линия");
  await teacher.selectOption("[name=theme]", "clay");
  await click(teacher, "Сохранить настройки");
  await wait(teacher, "Настройки сохранены");
  await Promise.all(
    [site, parent, student].map(async (p) => {
      await p.reload();
      await wait(p, "Вторая линия");
    }),
  );
  assert.equal(
    await parent
      .locator("link[rel=manifest]")
      .last()
      .getAttribute("href")
      .then((x) => x.includes("parent.webmanifest")),
    true,
  );
  assert.deepEqual(errors, []);
  console.log("OK");
} catch (e) {
  console.log(
    e.stack
      .split("\n")
      .filter((l) => l.includes("personal-flow.mjs"))
      .slice(-3),
    e.name,
  );
  for (const p of [studio, hub, parent, teacher, student, site])
    console.log(
      (await p.locator("body").innerText())
        .slice(0, 145)
        .replace(/https?:\S+/g, "…"),
    );
  process.exitCode = 1;
} finally {
  try {
    if (await links.count()) {
      await click(studio, "Отозвать доступ");
      await click(studio, "Отключить все ссылки");
      await links.waitFor({ state: "hidden" });
      console.log("revoked");
    }
  } finally {
    await browser.close();
  }
}
