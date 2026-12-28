import { chromium, devices } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("https://para-tutor-demo.vercel.app/demo");
  await p.locator(".try-example>div:not([inert]) .try-paper").waitFor();
  await p.locator(".try-listen").tap();
  const chapters = await p.evaluate(async () => {
    const a = document.querySelector("audio");
    let states = new Set();
    const step = () => {
      states.add(document.querySelector(".try-kicker")?.textContent);
    };
    const timer = setInterval(step, 300);
    await new Promise((ok, fail) => {
      a.addEventListener("ended", ok, { once: true });
      a.addEventListener("error", fail, { once: true });
      setTimeout(() => fail(Error("timeout")), 67000);
    });
    clearInterval(timer);
    return { chapters: Array.from(states), length: a.duration };
  });
  console.log(chapters);
  assert.equal(chapters.chapters.length, 7);
  await p.getByText("Рассказ завершён").waitFor();
  await p.getByText("Настроить под себя", { exact: true }).tap();
  await p.locator("dialog").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "7 глав, автоматическая смена экранов, завершение и переход в настройки — OK",
  );
} finally {
  await b.close();
}
