import { chromium, devices, type Page } from "playwright";
import assert from "node:assert/strict";
const remote = process.argv.includes("--cloud");
const origin = (key: string) =>
  remote
    ? "https://para-tutor-" + key + ".vercel.app"
    : key === "demo"
      ? "http://127.0.0.1:8765"
      : "http://" + key + ".localhost:8765";
const ios = devices["iPhone 13"];
const selector = ".install-sheet[open]";
async function main() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  const errors: string[] = [];
  async function phone(ua = ios.userAgent) {
    const c = await b.newContext({
      ...ios,
      userAgent: ua,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "ru-RU",
      timezoneId: "Europe/Moscow",
      reducedMotion: "reduce",
    });
    c.setDefaultTimeout(remote ? 20000 : 8000);
    const p = await c.newPage();
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400)
        errors.push([r.status(), new URL(r.url()).pathname].join(" "));
    });
    return p;
  }
  const open = async (p: Page, name: string) => {
    await p.goto(origin(name) + "/");
    await p.locator(name === "site" ? ".pubgrid" : ".account-list").waitFor();
    if (name === "demo") {
      await p.getByText("Открыть демо-профили").tap();
      await p.locator("button.account").first().waitFor();
    }
  };
  const noGuide = async (p: Page) => {
    assert.equal(await p.locator(".install-link, .install-sheet").count(), 0);
  };
  const enterTeacher = async (p: Page) => {
    await open(p, "demo");
    await noGuide(p);
    if (remote) {
      const pin = process.env.CRM_TEST_CODE;
      if (!pin?.match(/^\d{8}$/)) throw Error("Provide trial code");
      await p.locator("[name=code]").fill(pin);
    }
    await p.getByRole("button", { name: /Анна Белова/ }).tap();
    await p.locator(".teacher-day").waitFor();
  };
  const close = async (p: Page) => {
    await p.locator(".guide-done").tap();
    await p.locator(".install-sheet").waitFor({ state: "detached" });
  };
  const noAuto = async (p: Page) => {
    await p.locator(".install-link").first().waitFor({ state: "attached" });
    assert.equal(await p.locator(selector).count(), 0);
  };
  async function photo(p: Page, name: string) {
    const d = p.locator(selector);
    await d.waitFor();
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    assert.equal(await d.locator("li").count(), 3);
    assert(await d.evaluate((el) => el.clientWidth === el.scrollWidth));
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    // Let the browser finish the native highlight from the preceding tap.
    await p.waitForTimeout(220);
    await p.screenshot({
      path: "evidence/" + (remote ? "cloud-" : "") + "iphone-" + name + ".png",
    });
  }
  try {
    {
      const p = await phone();
      await enterTeacher(p);
      await photo(p, "first");
      const dialog = p.locator(selector);
      assert.equal(await dialog.locator(".safari-note").count(), 0);
      for (const [width, height] of [
        [320, 568],
        [375, 667],
        [390, 664],
        [430, 932],
        [844, 390],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        assert(
          await dialog.evaluate(
            (el) =>
              el.scrollWidth === el.clientWidth &&
              el.getBoundingClientRect().top >= 0 &&
              el.getBoundingClientRect().bottom <= innerHeight + 1,
          ),
        );
        if (width === 320) await photo(p, "compact");
      }
      await dialog.locator("summary").tap();
      await dialog.getByText(/Редактировать действия/).waitFor();
      await close(p);
      await p.reload();
      await noAuto(p);
      await p.getByRole("button", { name: "Меню", exact: true }).tap();
      await p.locator(".install-link").tap();
      await dialog.getByLabel("Закрыть подсказку").tap();
      await p.locator(".install-sheet").waitFor({ state: "detached" });
      await p.locator(".install-link").tap();
      await p.keyboard.press("Escape");
      await p.locator(".install-sheet").waitFor({ state: "detached" });
      await p.locator(".install-link").tap();
      await p.touchscreen.tap(22, 45);
      await p.locator(".install-sheet").waitFor({ state: "detached" });
      console.log(
        "Первый визит, 6 размеров, раскрытие справки, повторное открытие, 4 способа закрытия и перезагрузка — OK",
      );
      await p.context().close();
    }
    const p = await phone();
    await open(p, "demo");
    await noGuide(p);
    await p.locator(".trial-link").tap();
    await p.locator(".pubgrid").waitFor();
    await noGuide(p);
    assert.equal(new URL(p.url()).hash, "");
    assert.equal(new URL(p.url()).searchParams.get("utm_campaign"), "algebra");
    await p.locator("[name=name]").fill("Тест");
    await noGuide(p);
    assert.equal(await p.locator("[name=name]").inputValue(), "Тест");
    await p.locator(".return-link").tap();
    await p.locator(".account-list").waitFor();
    await p.getByText("Открыть демо-профили").tap();
    await p.locator("button.account").first().waitFor();
    await noGuide(p);
    if (remote) {
      const pin = process.env.CRM_TEST_CODE;
      if (!pin?.match(/^\d{8}$/)) throw Error("Provide trial code");
      await p.locator("[name=code]").fill(pin);
    }
    for (const [role, name, ready] of [
      ["teacher", "Анна Белова", ".teacher-day"],
      ["student", "Максим Соколов", ".diary"],
    ]) {
      await p.getByRole("button", { name: new RegExp(name) }).tap();
      await p.locator(ready).waitFor();
      assert.equal(p.url(), origin(role) + "/");
      await p
        .locator(selector)
        .getByText(
          role === "teacher" ? /кабинет преподавателя/ : /кабинет ученика/,
        )
        .waitFor();
      await close(p);
      await p.goto(origin(role) + "/");
      await p.locator(ready).waitFor();
      await noAuto(p);
      await p.getByRole("button", { name: "Меню", exact: true }).tap();
      await p.locator(".install-link").tap();
      await photo(p, role);
      await close(p);
      await p.locator(".switch-profile").tap();
      await p.locator(".account-list").waitFor();
      await p.getByText("Открыть демо-профили").tap();
      await p.locator("button.account").first().waitFor();
      await noGuide(p);
    }
    console.log(
      "Подсказка после выбора каждой роли, форма записи и меню двух ролей — OK",
    );
    await p.context().close();
    for (const name of ["site", "student", "teacher"]) {
      const direct = await phone();
      await open(direct, name);
      await noGuide(direct);
      await direct.context().close();
    }
    console.log("Первая прямая ссылка на каждый поддомен — OK");
    if (!remote) {
      const other = await phone(ios.userAgent.replace("Version/", "CriOS/"));
      await enterTeacher(other);
      await photo(other, "browser");
      await other
        .context()
        .grantPermissions(["clipboard-read", "clipboard-write"]);
      await other.getByRole("button", { name: "Скопировать ссылку" }).tap();
      await other.getByText("Ссылка скопирована").waitFor();
      assert.equal(
        await other.evaluate(() => navigator.clipboard.readText()),
        origin("teacher") + "/",
      );
      await other.context().close();
      const denied = await phone(ios.userAgent.replace("Version/", "FxiOS/"));
      await denied.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new Error("disabled");
          },
        });
        Object.defineProperty(navigator, "clipboard", { value: undefined });
      });
      await enterTeacher(denied);
      await denied.getByRole("button", { name: "Скопировать ссылку" }).tap();
      assert.equal(
        await denied.getByLabel("Ссылка для Safari").inputValue(),
        origin("teacher") + "/",
      );
      await close(denied);
      await denied.reload();
      await noAuto(denied);
      await denied.context().close();
      console.log(
        "Другой браузер на iPhone, копирование без параметров и фрагмента, отказ локального хранилища и буфера обмена — OK",
      );
    }
    for (const kind of [
      "ios-standalone",
      "display-standalone",
      "android",
      "desktop",
    ]) {
      const q = await phone(
        kind === "android"
          ? devices["Pixel 7"].userAgent
          : kind === "desktop"
            ? devices["Desktop Chrome"].userAgent
            : ios.userAgent,
      );
      if (kind === "ios-standalone")
        await q.addInitScript(() =>
          Object.defineProperty(navigator, "standalone", { value: true }),
        );
      if (kind === "display-standalone")
        await q.addInitScript(() => {
          const mq = window.matchMedia.bind(window);
          window.matchMedia = (query) =>
            mq(query === "(display-mode: standalone)" ? "all" : query);
        });
      await enterTeacher(q);
      await q.evaluate(
        () =>
          new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
      assert.equal(
        await q.locator(".install-link, .install-sheet").count(),
        0,
        kind,
      );
      await q.context().close();
    }
    console.log(
      "Запуск с экрана «Домой» по обоим признакам, Android и компьютер без подсказки — OK",
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e.message.split("#enter")[0].slice(0, 540));
  process.exit(1);
});
