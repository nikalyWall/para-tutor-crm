import { chromium } from "playwright";
import assert from "node:assert/strict";
const live = process.argv.includes("--cloud"),
  base = live ? "https://para-tutor-demo.vercel.app" : "http://127.0.0.1:8765";
const b = await chromium.launch({ channel: "chrome" });
const page = async () => {
  const p = await b.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(15000);
  await p.addLocatorHandler(p.locator(".guide-done"), () =>
    p.locator(".guide-done").click(),
  );
  return p;
};
const click = (p, t) => p.getByText(t, { exact: true }).first().click();
const p = await page();
let session;
async function verify(p) {
  await click(p, "Открыть учебное письмо");
  await p.fill("[name=pin]", await p.locator("[data-demo-code]").innerText());
  await click(p, "Подтвердить код");
}
try {
  await p.goto(base + "/");
  await p.getByText("Кто вы?").waitFor();
  await p.screenshot({ path: "evidence/role-start.png" });
  await p.getByRole("link", { name: /Репетитор/ }).click();
  await p.locator("button.primary:enabled").waitFor();
  await p.screenshot({ path: "evidence/signup.png" });
  if (process.env.DEMO_BACKUP) {
    await p
      .getByRole("button", { name: "Восстановить доступ", exact: true })
      .click();
    await p.locator("[name=access]").fill(process.env.DEMO_BACKUP);
    await p
      .getByRole("button", { name: "Восстановить доступ", exact: true })
      .click();
  } else {
    await p.fill("[name=teacher]", "Лидия Зимина");
    await p.fill("[name=subject]", "Физика");
    await p.fill("[name=hourly]", "2350");
    if (live) await p.fill("[name=code]", process.env.CRM_TEST_CODE);
    await click(p, "Создать кабинет");
  }
  await verify(p);
  const open = p.getByText("Открыть кабинет", { exact: true });
  await open.waitFor();

  assert.equal(await p.locator("input[readonly]").count(), 2);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  const teacherCode = await p.locator(".code-box b").innerText();
  const login = await p.locator("input[readonly]").first().inputValue();
  await open.click();
  for (let i = 0; i < 2; i++) {
    const link = p
      .getByText("Открыть страницу записи", { exact: true })
      .first();
    const url = await link.getAttribute("href");
    assert(!url.includes("device-"));
    const site = await page();
    await site.goto(url);
    await site
      .getByText("Когда удобно заниматься", { exact: false })
      .first()
      .waitFor();
    await site.close();
    if (!i) await p.getByText("Заявки", { exact: true }).last().click();
  }
  console.log("booking OK");
  await p.getByLabel("Меню", { exact: true }).click();
  session = new URL(p.url()).hash.split("#crm=")[1];
  assert(session.startsWith("device-"));
  await click(p, "Родители");
  await p.getByText("Создать тестовое приглашение").waitFor();
  await p.screenshot({ path: "evidence/invite-controls.png" });
  for (const role of ["student", "parent"]) {
    const q = await page();
    if (process.argv.includes("--roles")) {
      const code = await p.locator("[data-child-code]").innerText();
      assert.notEqual(code, teacherCode);
      await q.goto(base + "/account");
      await q.locator('a[href$="role=' + role + '"]').click();
      await q.locator("button.primary:enabled").waitFor();
      if (role === "parent")
        await q.screenshot({ path: "evidence/role-parent.png" });
      await q.fill("[name=code]", code.toLowerCase());
      await click(q, "Запросить доступ");
      const number = await q.locator(".join-number").innerText();
      if (!live) {
        await q.route("**/api", async (route) => {
          if (route.request().postDataJSON().action === "accountJoinPoll")
            await route.abort();
          else await route.continue();
        });
        await q.reload();
        await q.getByText(/Связь прервалась/).waitFor();
        assert.equal(await q.locator(".join-number").innerText(), number);
        await q.unroute("**/api");
      }
      assert(!(await q.locator("body").innerText()).includes("Артём"));
      await click(p, "Обновить запросы");
      await p.getByText(number, { exact: true }).waitFor();
      await p.getByRole("checkbox").first().check();
      await click(p, "Разрешить доступ");
      await q.getByText("Открыть кабинет", { exact: true }).waitFor();
      assert.equal(
        await q.evaluate((r) => sessionStorage.getItem("para.join." + r), role),
        null,
      );
      const own = await q.locator(".code-box b").innerText();
      assert.equal(own === code, role === "student");
      assert.notEqual(own, teacherCode);
    } else {
      await p.getByLabel("Для кого").selectOption(role);
      if (role === "parent") await p.getByRole("checkbox").check();
      await click(p, "Создать тестовое приглашение");
      const url = await p
        .getByText("Проверить приглашение", { exact: false })
        .getAttribute("href");

      await q.goto(url);
      if (role === "parent")
        await q.fill(
          "[name=approval]",
          await p.getByLabel("Отдельный код родителя").inputValue(),
        );
      await q.locator("button.primary:enabled").click();
      await verify(q);
    }
    await click(q, "Открыть кабинет");
    await q
      .getByText(role === "student" ? "Мои уроки" : "Посещаемость", {
        exact: true,
      })
      .first()
      .waitFor();
    if (role === "parent") {
      await click(q, "Выйти");
      await q.locator("[name=access]").waitFor();
    }
    console.log(role, "OK");
  }
  await p.getByLabel("Меню", { exact: true }).click();
  await click(p, "Настройки");
  await click(p, "Журнал действий");
  await p.getByText(/Активных сеансов/).waitFor();
  if (process.argv.includes("--erase-test")) {
    assert(!process.env.DEMO_BACKUP || process.env.FRESH_DISPOSABLE === "yes");
    await click(p, "Мои данные");
    await click(p, "Запросить удаление");
    await click(p, "Записать заявку");
    await p.fill("[name=login]", login);
    await click(p, "Удалить безвозвратно");
    await p.waitForURL(base + "/account#erased");
    await p.getByText(/Учебные данные удалены/).waitFor();
    console.log("erase OK");
  } else {
    await click(p, "Закрыть демо");
    await click(p, "Отключить все кабинеты");
    await p.waitForURL(base + "/account");
  }
  session = undefined;
  console.log("close OK");
} catch (e) {
  console.error(
    e.name,
    e.stack.split("\n").filter((l) => l.includes("account-ui.mjs:")),
  );
  process.exitCode = 1;
} finally {
  if (session) {
    const origin = live
      ? "https://para-tutor-teacher.vercel.app"
      : "http://teacher.localhost:8765";
    const r = await p.request.post(origin + "/api", {
      headers: { Origin: origin },
      data: { action: "accountClose", access: session, confirm: true },
    });
    console.log("cleanup", r.status());
  }
  await b.close();
}
