const { chromium } = require("playwright"),
  sharp = require("sharp"),
  { pathToFileURL } = require("url");
(async () => {
  require("node:fs").mkdirSync(".tools/sana", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: true,
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (e) => console.log("error", e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 120));
    });
    await page.addInitScript(() => {
      window.setInterval = () => 0;
      HTMLMediaElement.prototype.play = async () => {};
    });
    await page.goto(
      pathToFileURL(process.cwd() + "/.tools/reference/Sana.html").href,
    );
    await page.waitForSelector("footer", { timeout: 6000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((x) => x.decode()));
    });
    console.log(
      await page.evaluate(() => [
        document.body.scrollWidth,
        ...[...document.querySelectorAll("#root>div")].map((e) => [
          e.className,
          e.offsetHeight,
          getComputedStyle(e).isolation,
        ]),
      ]),
    );
    const session = await page.context().newCDPSession(page);
    const dir = ".tools/sana/",
      original = "design/sana/";
    for (let i = 1; i <= 7; i++) {
      await page.evaluate((i) => {
        document
          .querySelectorAll("#root>div")
          .forEach(
            (el, j) =>
              (el.style.display =
                j === i - 1 || (i === 3 && j === 0) ? "block" : "none"),
          );
        document.querySelector(".hero").style.display = i === 3 ? "none" : "";
        document.querySelector(".sana-card").classList.add("active");
        const v = document.querySelector("video");
        if (i === 6) {
          v.pause();
          v.currentTime = 1.85;
        }
      }, i);
      const ref = await sharp(original + i + ".png").metadata();
      const box =
        i === 4
          ? { x: 32, y: 32, width: 1376, height: 498 }
          : { x: 0, y: 0, width: 1440, height: ref.height };
      await page.setViewportSize({
        width: 1440,
        height: i === 4 ? 562 : i === 3 ? 900 : ref.height,
      });
      if (i === 6) {
        await page.waitForTimeout(240);
        await page.evaluate(() => {
          let v = document.querySelector("video");
          v.pause();
          v.currentTime = 1.85;
        });
        await page.waitForTimeout(200);
      }
      // Capture the entire document without scrolling sticky layers into a second tile.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const shot = await session.send("Page.captureScreenshot", {
        format: "png",
        clip: { ...box, scale: 1 },
        captureBeyondViewport: true,
      });
      const actual = Buffer.from(shot.data, "base64");
      require("node:fs").writeFileSync(dir + "actual" + i + ".png", actual);
      const a = await sharp(actual).removeAlpha().raw().toBuffer(),
        b = await sharp(original + i + ".png")
          .removeAlpha()
          .raw()
          .toBuffer();
      let error = 0,
        diff = 0;
      for (let n = 0; n < a.length; n += 3) {
        const d =
          (Math.abs(a[n] - b[n]) +
            Math.abs(a[n + 1] - b[n + 1]) +
            Math.abs(a[n + 2] - b[n + 2])) /
          3;
        error += d;
        if (d > 12) diff++;
      }
      console.log(
        i,
        "mean abs diff",
        ((error * 3) / a.length).toFixed(2),
        "% pixels >12",
        ((diff * 300) / a.length).toFixed(2),
      );
    }
  } finally {
    await browser.close();
  }
})();
