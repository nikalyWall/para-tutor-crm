// Rebuild the vertical walkthrough from the working page and its spoken cues.
// Run on the project host with the current demo running on 8765 and FFMPEG set.
import { chromium, devices } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const root = ".tools/film/";
mkdirSync(root, { recursive: true });
mkdirSync("outputs", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const list = [];
try {
  const p = await browser.newPage({
    ...devices["iPhone 13"],
    viewport: { width: 432, height: 768 },
    deviceScaleFactor: 2.5,
    reducedMotion: "reduce",
    locale: "ru-RU",
  });
  await p.goto("http://127.0.0.1:8765/demo");
  await p.locator(".try-example>div:not([inert]) .try-paper").waitFor();
  await p.locator(".try-listen").click();
  await p.waitForFunction(
    () => document.querySelector("audio").currentTime > 0.1,
  );
  await p.getByLabel("Пауза", { exact: true }).click();
  await p.addStyleTag({
    content: `
 .try-player,.try-resume,.try-tools,.try-footer button,.try-base,.try-listen{display:none!important}
 .showcase{padding:0 24px}
 .try-stage{justify-content:flex-start;gap:12px;padding:12px 0}
 .try-kicker{font-size:13px}
 .try-top{min-height:74px;border-bottom:1px solid #163f3421}
 .try-top .brand{font-size:30px}
 .try-lead{height:178px;display:block}
 .try-copy{font-size:16px;line-height:1.45}
 .try-lead h1:not(:has(span)){font-size:34px;margin:12px 0}
 .try-lead h1:has(span){font-size:39px}
 .try-paper button{transition:none!important}
 .try-footer{padding:15px 0 24px}
 .try-enter{font-size:14px;color:var(--tone)}
 .try-apps{font-size:13px}
 .try-example{margin-top:0}
 .try-content {gap:13px}
 .try-heading {font-size:17px}
 .try-line{font-size:14px}
 .try-subject h2{font-size:33px}
 .try-paper:has(.try-line input) .try-subject h2{font-size:26px;white-space:nowrap}
 .try-paper:has(.try-line input) .try-art{width:39%}
 .try-paper:has(.try-line input) .try-person{margin-bottom:12px}
 .try-paper:has(.try-line input) .try-content{gap:11px}
 .try-form input:focus{outline:none}
 .try-dialog button:focus-visible{outline:none}
 .try-lead h1{letter-spacing:-.043em}
 .try-dialog{width:100%;margin-inline:auto;max-height:unset;box-shadow:none;background:#fffefa;border:1px solid var(--mist);border-radius:20px}
 .try-dialog::backdrop{background:none;backdrop-filter:none}
 .try-dialog .try-fields>small,.try-dialog #share-example,.try-dialog .round{display:none}
 .try-dialog .try-form{padding:18px}
 .try-dialog .try-fields,.try-dialog .try-form{gap:10px}
 .try-dialog h2{font-size:24px}
`,
  });
  await p
    .locator(".try-enter")
    .evaluate((el) => (el.textContent = "Демо для преподавателей"));
  const go = async (time) => {
    await p.locator("audio").evaluate((audio, t) => {
      audio.currentTime = t;
    }, time);
    await p.waitForFunction(
      (s) =>
        Math.abs(+document.querySelector("input[type=range]").value - s) < 0.13,
      time,
    );
    await p.waitForTimeout(100);
  };
  async function frame(start) {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((x) => x.decode()));
    });
    const pos = await p.evaluate(() => [
      document.body.scrollWidth,
      document.body.scrollHeight,
      document.querySelector(".try-paper").getBoundingClientRect().bottom,
    ]);
    const path = "frame-" + String(list.length).padStart(2, "0") + ".png";
    console.log(path, start, pos);
    await p.screenshot({ path: root + path, animations: "disabled" });
    list.push({ start, path });
  }
  await go(0.5);
  await p.locator(".try-lead h1").evaluate((h) => {
    h.innerHTML = "Ваши уроки <span>в «Паре»</span>";
  });
  await frame(0);
  for (const [start, seek] of [
    [8.62, 9],
    [12.72, 13.2],
    [17.02, 17.4],
    [24.12, 24.5],
    [28.54, 29],
    [33.68, 34.4],
    [36.55, 37],
    [44.76, 46],
  ]) {
    await go(seek);
    await p.locator(".try-lead h1").evaluate((h) => {
      h.textContent = [
        "Запись на урок",
        "Кабинет преподавателя",
        "Кабинет ученика",
        "Итог урока",
        "Табель",
        "Ваши занятия",
      ][
        [0, 0, 1, 2, 3, 4, 5][
          Number(
            document
              .querySelector(".try-kicker")
              .textContent.match(/(\d+) \/ /)?.[1],
          ) - 1
        ]
      ];
    });
    if (start === 44.76) {
      // Use the real settings form for the final invitation.
      await p
        .getByText("Настроить под себя", { exact: true })
        .evaluate((el) => el.click());
      await p.locator(".try-dialog").waitFor();
      await p.addStyleTag({
        content: `.try-example,.try-footer,.try-kicker,.try-dialog h2{display:none!important}.try-stage{padding:2px 0}.try-dialog{position:fixed;inset:auto 0 22px;margin:0 auto;width:90%}.try-lead .try-copy{font-size:16px}.try-lead h1:not(:has(span)){font-size:38px;margin-block:16px 10px}`,
      });
      await p
        .locator(".try-enter")
        .evaluate((e) => (e.textContent = "para-tutor-demo.vercel.app/demo"));
      await p
        .locator(".try-lead h1")
        .evaluate((e) => (e.textContent = "Теперь попробуйте сами"));
      await p
        .locator(".try-copy")
        .evaluate(
          (e) =>
            (e.textContent =
              "Выберите оформление, укажите свой предмет и ставку за час."),
        );
    }
    await frame(start);
    if (start === 44.76) {
      await p.getByText("Индиго", { exact: true }).click();
      await frame(47.54);
      await p.locator("[name=subject]").fill("Английский язык");
      await p.locator("[name=subject]").blur();
      await frame(49.02);
      await p.locator("[name=hourly]").fill("1800");
      await p.locator("[name=hourly]").blur();
      await frame(50.28);
    }
  }
} finally {
  await browser.close();
}
const filelist =
  list
    .map(
      (f, i) =>
        "file '" +
        f.path +
        "'\nduration " +
        ((list[i + 1]?.start ?? 51.84) - f.start).toFixed(3),
    )
    .join("\n") +
  "\nfile '" +
  list.at(-1).path +
  "'\n";
writeFileSync(root + "frames.txt", filelist);
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const cmd = spawnSync(
  ffmpeg,
  [
    "-v",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    root + "frames.txt",
    "-i",
    "public/para-tour.m4a",
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-vf",
    "fps=25,format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "16",
    "-threads",
    "3",
    "-c:a",
    "copy",
    "-t",
    "51.84",
    "-movflags",
    "+faststart",
    "outputs/Пара — пробный урок.mp4",
  ],
  { stdio: "inherit" },
);
if (cmd.status !== 0) throw Error("Video encoding failed");
