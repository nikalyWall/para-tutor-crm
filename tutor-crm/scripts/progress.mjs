import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const dir = ".tools/audit/";
fs.mkdirSync(dir, { recursive: true });
const json = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
};
const localOnly = process.argv.includes("--local-only");
const jobs = {
  types: "npm run typecheck",
  core: "npm test",
  pilot: "node --import tsx --test tests/telegram-pilot.ts",
  flow: "npm run e2e",
  practice: "node tests/practice.mjs",
  meetings: "node tests/meetings.mjs",
  offline: "node tests/offline.mjs",
  layout: "node_modules/.bin/tsx tests/journal.ts",
  showcase: "node_modules/.bin/tsx tests/showcase.ts",
  nav: "npm run test:navigation",
  roles: "node tests/account-ui.mjs --roles --erase-test",
  accounts: "node tests/accounts.mjs --erase-test",
  samples: "node tests/samples.mjs",
  personal: "node tests/personal-flow.mjs",
  pwa: "node_modules/.bin/tsx tests/cabinet-launch.ts",
  guide: "node_modules/.bin/tsx tests/install-guide.ts",
  local: "node scripts/health.mjs",
  cloud: "node scripts/health.mjs --cloud",
  guest: "node tests/guest.mjs --cloud",
  intro: "node tests/entrance.mjs --cloud",
  art: "node tests/role-art.mjs --cloud",
  motion: "node tests/school-motion.mjs --cloud",
};
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}
function version() {
  const files = git(
    "ls-files",
    "-co",
    "--exclude-standard",
    "-z",
    "app",
    "lib",
    "cloud",
    "supabase",
    "public",
    "tests",
    "practice",
    "outputs/Пара — пробный кабинет.html",
    "scripts",
    "telegram-mac",
    "Проверить Telegram.command",
    "package*.json",
    "*.config.mjs",
    "tsconfig.json",
  )
    .split("\0")
    .filter((f) => f && f !== "scripts/progress.mjs")
    .sort();
  const hash = createHash("sha256");
  for (const f of files)
    hash.update(f).update(fs.existsSync(f) ? fs.readFileSync(f) : "deleted");
  return hash.digest("hex").slice(0, 12);
}
function save(file, content) {
  fs.writeFileSync(file + "." + process.pid + ".tmp", content);
  fs.renameSync(file + "." + process.pid + ".tmp", file);
}
const onlyTelegram = process.argv.includes("--check-telegram");
const retryFailed = process.argv.includes("--retry-failed");
if (
  retryFailed &&
  (!localOnly || onlyTelegram || !process.argv.includes("--check"))
)
  throw Error("Для повтора используйте --check --local-only --retry-failed");
const jobKeys = (local) =>
  Object.keys(jobs).filter((key) => !local || key !== "cloud");
const commandFor = (key, local) =>
  local ? jobs[key].replace(/ --cloud$/, "") : jobs[key];
if (process.argv.includes("--check") || onlyTelegram) {
  const lock = dir + "running";
  if (fs.existsSync(lock)) {
    let running = false;
    try {
      process.kill(Number(fs.readFileSync(lock, "utf8")), 0);
      running = true;
    } catch {}
    if (running) throw Error("Проверки уже запущены");
    fs.unlinkSync(lock);
  }
  fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
  process.on("exit", () => fs.rmSync(lock, { force: true }));
  const id = version(),
    previous = onlyTelegram || localOnly ? json(dir + "checks.json") : {},
    checks = {
      id: onlyTelegram ? previous.id || id : id,
      localOnly: onlyTelegram ? (previous.localOnly ?? localOnly) : localOnly,
      partial: onlyTelegram,
      startedAt:
        onlyTelegram || retryFailed ? previous.startedAt || 0 : Date.now(),
      results: previous.results || {},
    };
  if (retryFailed) {
    // Keep successful results only within one complete local run on this build.
    const build = fs.statSync(".next/BUILD_ID", { throwIfNoEntry: false });
    const sameRun =
      previous.localOnly &&
      !previous.partial &&
      previous.id === id &&
      build &&
      build.mtimeMs <= previous.startedAt &&
      Date.now() - previous.startedAt < 86400000 &&
      jobKeys(true).every((key) => {
        const r = checks.results[key];
        return (
          r?.id === id &&
          r.at >= previous.startedAt &&
          r.cmd === commandFor(key, true) &&
          typeof r.ok === "boolean"
        );
      });
    if (!sameRun)
      throw Error("Сначала нужен полный локальный прогон текущей сборки");
  }
  let failed = false;
  for (const key of jobKeys(checks.localOnly)) {
    if (onlyTelegram && !["types", "core", "pilot"].includes(key)) continue;
    if (retryFailed && checks.results[key].ok) continue;
    const cmd = commandFor(key, checks.localOnly);
    const [bin, ...args] = cmd.split(" ");
    const picture = "evidence/role-animations.png";
    const original =
      key === "art" && fs.existsSync(picture) ? fs.readFileSync(picture) : null;
    const r = spawnSync(bin, args, {
      encoding: "utf8",
      timeout: 180000,
      maxBuffer: 6000000,
      env: { ...process.env, DEMO_BACKUP: "", CRM_TEST_CODE: "" },
    });
    if (original) fs.writeFileSync(picture, original);
    const out = (r.stdout || "") + (r.stderr || "");
    const data = { ok: r.status === 0, at: Date.now(), cmd, id };
    if (retryFailed) data.lastFailure = checks.results[key].at;
    if (key === "core" || key === "pilot")
      data.passed = Number(out.match(/pass\s+(\d+)/)?.[1] || 0);
    if (key === "cloud" || key === "local") data.probes = jsonResult(r.stdout);
    checks.results[key] = data;
    save(dir + "checks.json", JSON.stringify(checks));
    if (!data.ok) failed = true;
    console.log(key, data.ok ? "OK" : "FAIL", data.passed || "");
    if (!data.ok)
      console.log(
        out
          .split("\n")
          .filter((l) => /Error:|\.mjs:\d+|\.ts:\d+/.test(l))
          .map((l) => l.match(/(?:[\w-]+\.(?:mjs|ts):\d+|\w*Error:)/)?.[0])
          .slice(0, 5),
      );
  }
  if (failed) process.exitCode = 1;
}
function jsonResult(str) {
  try {
    return JSON.parse(str).results.map(({ target, status, ms, level }) => ({
      target,
      status,
      ms,
      level,
    }));
  } catch {
    return [];
  }
}

function snapshot() {
  const checks = json(dir + "checks.json"),
    ops = json(".tools/ops/status.json");
  const id = version(),
    build =
      fs.statSync(".next/BUILD_ID", { throwIfNoEntry: false })?.mtimeMs || 0;
  const newer = git(
    "ls-files",
    "-co",
    "--exclude-standard",
    "-z",
    "app",
    "lib",
    "public",
    "package*.json",
    "*.config.mjs",
  )
    .split("\0")
    .some(
      (f) =>
        f &&
        (fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs || Infinity) >
          build,
    );
  const copy = ops.copies?.at(-1),
    included = jobKeys(checks.localOnly);
  return {
    at: Date.now(),
    rev: git("rev-parse", "--short", "HEAD"),
    id,
    stale: checks.id !== id,
    build,
    newer,
    checks: checks.results || {},
    localOnly: !!checks.localOnly,
    partial: !!checks.partial,
    startedAt: checks.startedAt || 0,
    included,
    totalJobs: included.length,
    opsAt: ops.at,
    ops: ops.results?.map(({ target, status, level }) => ({
      target,
      status,
      level,
    })),
    backup: copy && fs.existsSync(copy) ? ops.lastCopy : 0,
  };
}
function report() {
  const data = snapshot();
  const html = fs
    .readFileSync("audit/template.html", "utf8")
    .replace(
      "../public/bell.webp",
      "data:image/webp;base64," +
        fs.readFileSync("public/bell.webp").toString("base64"),
    )
    .replace("/*DATA*/null", () =>
      JSON.stringify(data).replaceAll("<", "\\u003c"),
    );
  save("audit/index.html", html);
  return html;
}
report();
if (process.argv.includes("--open")) {
  const { createServer } = await import("node:http");
  let last = Date.now();
  const server = createServer((req, res) => {
    if (
      req.headers.host !== "127.0.0.1:" + server.address().port ||
      req.method !== "GET" ||
      !["/", "/status"].includes(req.url)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    last = Date.now();
    try {
      const html = report();
      res.writeHead(200, {
        "Content-Type":
          req.url === "/" ? "text/html; charset=utf-8" : "application/json",
        "Cache-Control": "no-store",
        "X-Frame-Options": "DENY",
      });
      res.end(req.url === "/" ? html : JSON.stringify(snapshot()));
    } catch {
      res.writeHead(503);
      res.end();
    }
  });
  server.listen(0, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + server.address().port + "/";
    console.log(url);
    if (!process.argv.includes("--no-browser")) spawnSync("open", [url]);
  });
  setInterval(() => {
    if (Date.now() - last > 300000) server.close();
  }, 60000).unref();
}
