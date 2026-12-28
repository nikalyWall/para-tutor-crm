import assert from "node:assert/strict";
import { chromium } from "playwright";

const url = process.env.QA_URL + "/";
assert.equal(url, "http://127.0.0.1:8967/");
const browser = await chromium.launch({ channel: "chrome" });

async function run(width, height) {
  const mobile = width < 768;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: mobile,
    isMobile: mobile,
    offline: false,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
  });
  const errors = [];
  context.on("request", (request) => {
    if (
      /^https?:/.test(request.url()) &&
      new URL(request.url()).origin !== new URL(url).origin
    )
      errors.push(request.url().slice(0, 120));
  });
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 180));
  });
  const button = (name, root = page) =>
    root.getByRole("button", { name, exact: true });
  const press = (target) => (mobile ? target.tap() : target.click());
  const dialog = page.getByRole("dialog", { name: "Пробный кабинет" });
  const frame = dialog.locator(".trial-viewport");
  async function checkCabinet(role, look = "glass") {
    await frame.locator("main h1").waitFor();
    assert.equal(await page.locator("iframe").count(), 0);
    if (look === "glass")
      await page.screenshot({
        path: ".local/demo-" + role + "-" + width + ".png",
      });
    assert.equal(await page.locator("html").getAttribute("data-look"), "glass");
    assert.equal(
      await frame.locator(".trial-scroll").getAttribute("data-look"),
      look,
    );
    assert.equal(
      await button(role, frame.locator(".look-roles")).getAttribute(
        "aria-pressed",
      ),
      "true",
      role,
    );
    assert.equal(
      await frame
        .locator(".trial-scroll")
        .evaluate((root) => root.scrollWidth <= root.clientWidth),
      true,
      "Кабинет шире окна",
    );
  }
  async function close() {
    await press(button("Закрыть демо", dialog));
    await dialog.waitFor({ state: "detached" });
  }
  try {
    await page.goto(url);
    await page.locator("footer").waitFor();
    assert.equal(
      await page
        .locator("html")
        .evaluate((root) => root.scrollWidth <= root.clientWidth),
      true,
      "Лендинг шире окна",
    );
    const header = page.locator("header");
    for (const role of ["Репетитор", "Ученик", "Родитель"]) {
      await press(button("Открыть демо", header));
      await press(button(role, header));
      await checkCabinet(role);
      if (role === "Родитель")
        await frame.getByText(/Здесь появится итог первого/).waitFor();
      if (role === "Репетитор") {
        await frame.locator("main h1").focus();
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
        assert.ok(
          await button("Открыть демо", header).evaluate(
            (el) => el === document.activeElement,
          ),
          "Фокус не вернулся к кнопке",
        );
      } else {
        await close();
      }
    }
    const styles = page.locator("#styles");
    for (const [id, label] of [
      ["mint", "Мята"],
      ["tempo", "Ритм"],
      ["dusk", "Вечер"],
      ["glass", "Стекло"],
    ]) {
      const swatch = button(label, styles);
      await press(swatch);
      assert.equal(await swatch.getAttribute("aria-pressed"), "true");
      await press(button("Открыть «" + label + "»", styles));
      await checkCabinet("Репетитор", id);
      await close();
    }
    const lesson = page.locator("#lesson");
    await press(button("Урок проведён", lesson));
    await lesson.locator('[data-mood="happy"]').waitFor();
    await press(button("Открыть кабинет родителя", page.locator("#family")));
    await checkCabinet("Родитель");
    await frame.getByText(/Последний урок прошёл .* и длился 1\s*ч/).waitFor();
    await close();
    await press(button("Повторить", lesson));
    await lesson.locator('[data-mood="curious"]').waitFor();
    if (mobile) {
      await page.setViewportSize({ width: 667, height: 256 });
      await press(button("Меню", header));
      const menu = header.locator("#nav-mobile");
      assert.ok(
        await menu.evaluate(
          (el) => el.getBoundingClientRect().bottom <= innerHeight,
        ),
      );
      await press(menu.getByText("Оформление", { exact: true }));
      await page.waitForURL(/#styles$/);
    }
    assert.deepEqual(errors, []);
    console.log(
      width + "×" + height,
      "OK · 3 роли, 4 стиля, пробный урок и кабинет родителя, сайт",
    );
  } finally {
    await context.close();
  }
}

try {
  await run(1440, 900);
  await run(390, 844);
} finally {
  await browser.close();
}
