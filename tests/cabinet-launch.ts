import { chromium, devices, type BrowserContext, type Page } from "playwright";
import assert from "node:assert/strict";

const live = process.argv.includes("--cloud");
const origin = (role: string) =>
  live
    ? "https://para-tutor-" + role + ".vercel.app"
    : role === "demo"
      ? "http://127.0.0.1:8765"
      : "http://" + role + ".localhost:8765";
const profiles = [
  {
    role: "student",
    title: "кабинет ученика",
    name: "Максим Соколов",
    ready: ".diary",
    other: "Анна Белова",
  },
  {
    role: "teacher",
    title: "кабинет преподавателя",
    name: "Анна Белова",
    ready: ".teacher-day",
    other: "Максим Соколов",
  },
];

async function homeScreen(ctx: BrowserContext, url: string) {
  // Exercise the real manifest start URL with iOS's standalone flag.
  // This simulates the launch, not Safari's native installation sheet.
  const page = await ctx.newPage();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.goto(url);
  return page;
}

async function noPrompt(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  assert.equal(await page.locator(".install-link, .install-sheet").count(), 0);
}

async function main() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  const errors: string[] = [];
  async function phone() {
    const ctx = await b.newContext({
      ...devices["iPhone 13"],
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "ru-RU",
      timezoneId: "Europe/Moscow",
      reducedMotion: "reduce",
    });
    ctx.setDefaultTimeout(live ? 20000 : 8000);
    ctx.on("page", (p) => p.on("pageerror", (err) => errors.push(err.name)));
    return ctx;
  }
  try {
    const ctx = await phone();
    const fresh = await phone();
    // Simulate an existing user who already saw the old prompt on all four origins.
    await ctx.addInitScript(() => {
      if (location.protocol === "http:" || location.protocol === "https:") {
        localStorage.setItem("para.installGuide.seen", "1");
      }
    });
    const p = await ctx.newPage();
    const hub = origin("demo");
    await p.goto(hub + "/profiles");
    await p.locator(".account-list").waitFor();
    await noPrompt(p);
    for (const { role, title, name, ready, other } of profiles) {
      await p.getByText("Открыть демо-профили").tap();
      await p.locator("button.account").first().waitFor();
      if (await p.locator("[name=code]").count()) {
        const code = process.env.CRM_TEST_CODE;
        if (!code?.match(/^\d{8}$/))
          throw Error("Provide CRM_TEST_CODE for the demo.");
        await p.locator("[name=code]").fill(code);
      }
      await p.getByRole("button", { name: new RegExp(name) }).tap();
      await p.locator(ready).waitFor();
      const dlg = p.locator("dialog.install-sheet[open]");
      await dlg.waitFor();
      assert((await dlg.innerText()).includes(title));
      assert.equal(
        await dlg.locator(".install-art img").getAttribute("src"),
        await p.locator("link[rel=apple-touch-icon]").getAttribute("href"),
      );
      assert.equal(
        await dlg.locator("h2").innerText(),
        await p
          .locator("meta[name=apple-mobile-web-app-title]")
          .getAttribute("content"),
      );
      assert.equal(p.url(), origin(role) + "/");
      const manifestURL = await p
        .locator("link[rel=manifest]")
        .getAttribute("href");
      assert(manifestURL);
      const manifestAddress = new URL(manifestURL, p.url());
      const response = await ctx.request.get(manifestAddress.href);
      assert(response.ok());
      const manifest = await response.json();
      const start = new URL(manifest.start_url, manifestAddress).href;
      assert.equal(start, origin(role) + "/");
      assert.equal(manifest.display, "standalone");
      assert.equal(new URL(manifest.scope, manifestAddress).href, start);
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      await p.screenshot({
        path: "evidence/" + (live ? "live-" : "") + "add-" + role + ".png",
      });
      await dlg.getByText("Понятно", { exact: true }).tap();
      await dlg.waitFor({ state: "detached" });
      await p.reload();
      await p.locator(ready).waitFor();
      await p.locator(".install-link").waitFor({ state: "attached" });
      assert.equal(await dlg.count(), 0);
      const active = await homeScreen(ctx, start);
      await active.locator(ready).waitFor();
      await noPrompt(active);
      assert.equal(active.url(), start);
      assert.equal(await active.locator(".account-list").count(), 0);
      await active.close();
      const signedOut = await homeScreen(fresh, start);
      await signedOut.locator(".account-list").waitFor();
      await noPrompt(signedOut);
      assert.equal(signedOut.url(), start);
      await signedOut.getByText("Кто вы?").waitFor();
      assert.equal(await signedOut.locator("a.account").count(), 3);
      await signedOut.close();
      console.log(
        role,
        start,
        "— новая подсказка после старой, повторный вход без окна, запуск с сеансом и вход без сеанса проверены",
      );
      await p.getByRole("button", { name: "Меню", exact: true }).tap();
      await p.locator(".switch-profile").tap();
      await p.locator(".account-list").waitFor();
      await noPrompt(p);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e.message.split("#enter")[0].slice(0, 320));
  process.exitCode = 1;
});
