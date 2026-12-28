import { chromium, devices } from "playwright";
import { strict as assert } from "node:assert";
import sharp from "sharp";
const live = process.argv.includes("--cloud");
const origin = (key: string) =>
  live
    ? "https://para-tutor-" + key + ".vercel.app"
    : key === "demo"
      ? "http://127.0.0.1:8765"
      : "http://" + key + ".localhost:8765";
async function main() {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const c = await b.newContext({
      ...devices["iPhone 13"],
      javaScriptEnabled: false,
    });
    const page = await c.newPage();
    const files = new Set<string>();
    for (const [role, label] of [
      ["teacher", "Пара Учитель"],
      ["student", "Пара Ученик"],
      ["site", "Пара"],
      ["demo", "Пара"],
    ]) {
      const own = role === "teacher" || role === "student";
      const host = origin(role);
      const base = own ? "/" + role : "";
      for (const path of own ? ["/", "/settings"] : ["/"]) {
        const r = await page.goto(host + path);
        assert.equal(r?.status(), 200);
        const name = await page
          .locator("head meta[name=apple-mobile-web-app-title]")
          .getAttribute("content");
        assert.equal(name, label);
        const touch = await page
          .locator("head link[rel=apple-touch-icon]")
          .getAttribute("href");
        assert.equal(touch, base + "/180.png" + (own ? "" : "?v=2"));
        if (path !== "/") continue;
        const manifestHref = await page
          .locator("head link[rel=manifest]")
          .getAttribute("href");
        assert(manifestHref);
        const result = await c.request.get(host + manifestHref);
        assert(result.ok());
        const m = await result.json();
        assert.equal(m.short_name, label);
        if (own) assert.equal(m.name, label);
        assert.equal(new URL(m.start_url, result.url()).href, host + "/");
        assert.equal(m.display, "standalone");
        const images = [
          touch,
          ...m.icons.map((icon: { src: string }) => icon.src),
        ];
        for (const [i, src] of images.entries()) {
          const n = [180, 192, 512][i];
          assert.equal(new URL(src, host).pathname, base + "/" + n + ".png");
          const res = await c.request.get(host + src);
          assert(res.ok());
          const body = await res.body();
          const meta = await sharp(body).metadata();
          assert.equal(meta.width, n);
          assert.equal(meta.height, n);
          assert.equal(meta.hasAlpha, false);
          if (i === 0) files.add(body.toString("base64"));
        }
      }
      console.log(
        role,
        label,
        "— начальный HTML, Apple, манифест, запуск и PNG 180, 192, 512 — OK",
      );
    }
    assert.equal(files.size, 3);
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 320));
  process.exitCode = 1;
});
