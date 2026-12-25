import { chromium } from "playwright";
import assert from "node:assert/strict";
import { State } from "../lib/shared";
async function main() {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  try {
    const p = await b.newPage();
    await p.goto("http://127.0.0.1:8766");
    await p.getByRole("link", { name: "Открыть демо-профили" }).click();
    await p.getByRole("button", { name: /Анна Белова/ }).click();
    await p
      .getByText("Демо-часы")
      .waitFor({ state: "attached", timeout: 8000 });
    const state: State = await (
      await p.request.post(new URL("/api", p.url()).href, {
        data: { action: "state" },
      })
    ).json();
    assert.deepEqual(
      state.lessons
        .filter((l) => l.status === "done")
        .map((l) => [l.fact, l.cost, l.rate]),
      [
        [45, 90000, 120000],
        [60, 120000, 120000],
      ],
    );
    assert.deepEqual(
      state.payments.map((p) => [p.amount, p.paid]),
      [[150000, "2027-01-14"]],
    );
    assert.equal(state.me.info.price, 150000);
    await p.locator("nav").getByText("Табель").click();
    const totals = (await p.locator(".totals").innerText()).replace(/\s/g, "");
    assert(totals.includes("Остаток600₽"));
    console.log(
      "9. После перезапуска Next.js данные, история и остаток 600 ₽ сохранены — OK",
    );
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
