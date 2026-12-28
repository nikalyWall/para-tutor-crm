import fs from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { createHash } from "node:crypto";
process.env.NEXT_TELEMETRY_DISABLED = "1";
const run = (name, ...args) => execFileSync(name, args, { stdio: "inherit" });
const url = "http://127.0.0.1:8965";
const lock = ".local/web.json";
const hashpath = ".local/build.stamp";
const stop = process.argv.includes("--stop");
const launch = process.argv.includes("--open");
const fingerprint = () => {
  const list = ["app", "ui", "practice", "lib", "database"]
    .flatMap((folder) =>
      fs
        .readdirSync(folder, { recursive: true })
        .map((name) => folder + "/" + name),
    )
    .concat([
      "next.config.mjs",
      "scripts/offline.ts",
      "package.json",
      "package-lock.json",
      "tsconfig.json",
    ])
    .sort();
  const h = createHash("sha256");
  for (const file of list)
    if (fs.statSync(file).isFile())
      h.update(file).update(fs.readFileSync(file));
  return h.digest("hex");
};
async function health() {
  const response = await fetch(url + "/api/health", {
    signal: AbortSignal.timeout(2200),
  }).catch(() => null);
  if (!response) return null;
  const data = await response.json().catch(() => null);
  if (data?.service !== "para-studio")
    throw new Error("Порт 8965 занят другой программой.");
  return data.ok;
}
async function stopServer() {
  if (!fs.existsSync(lock)) return;
  const owner = JSON.parse(fs.readFileSync(lock));
  if (owner.root !== process.cwd() || !Number.isInteger(owner.pid))
    throw new Error("Проверьте путь к запущенному серверу");
  let args = "";
  try {
    args = execFileSync("ps", ["-p", String(owner.pid), "-o", "command="], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {}
  if (args) {
    if (!args.includes("next-server") && !args.includes("next/dist/bin/next"))
      throw new Error(
        "Сохранённый номер процесса занят другой программой. Остановка отменена.",
      );
    if (process.platform === "darwin") {
      const dirs = execFileSync(
        "/usr/sbin/lsof",
        ["-a", "-p", String(owner.pid), "-d", "cwd", "-Fn"],
        { encoding: "utf8" },
      );
      const cwd = dirs
        .split("\n")
        .find((line) => line.startsWith("n"))
        ?.slice(1);
      if (!cwd || cwd.normalize("NFC") !== process.cwd().normalize("NFC"))
        throw new Error("Этот процесс работает из другой папки");
    }
    process.kill(owner.pid, "SIGTERM");
    for (let i = 0; i < 80; i++) {
      await delay(150);
      try {
        process.kill(owner.pid, 0);
      } catch {
        break;
      }
      if (i === 79) throw new Error("Не удалось корректно завершить сервер");
    }
  }
  fs.rmSync(lock, { force: true });
}
if (stop) {
  await stopServer();
  if ((await health()) !== null)
    throw new Error(
      "Сайт запущен вручную. Сначала остановите его из терминала.",
    );
  run(process.execPath, "scripts/local.mjs", "stop");
  console.log("Конструктор остановлен. Сайты и черновики сохранены.");
  process.exit(0);
}
if (!fs.existsSync("node_modules/next/dist/bin/next"))
  run("npm", "ci", "--no-audit", "--no-fund");
run(process.execPath, "scripts/local.mjs");
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
if (process.env.SITE_URL !== url || process.env.PARA_LOCAL_DB !== "yes")
  throw new Error("Для другой конфигурации запустите сервер вручную.");
const expected = fingerprint();
const needBuild =
  !fs.existsSync(".next/BUILD_ID") ||
  !fs.existsSync(".generated/offline.html") ||
  !fs.existsSync(hashpath) ||
  fs.readFileSync(hashpath, "utf8") !== expected;
let running = await health();
if (needBuild && running !== null && fs.existsSync(lock)) {
  await stopServer();
  running = await health();
}
if (running === null) {
  if (needBuild) {
    run("npm", "run", "build");
    fs.writeFileSync(hashpath, fingerprint());
  }
  const out = fs.openSync(".local/production.log", "a", 0o600);
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "8965",
    ],
    { stdio: ["ignore", out, out], detached: true },
  );
  fs.closeSync(out);
  fs.writeFileSync(
    lock,
    JSON.stringify({ pid: server.pid, root: process.cwd() }),
    { mode: 0o600 },
  );
  server.unref();
  for (let i = 0; i < 80; i++) {
    await delay(250);
    if (server.exitCode !== null) break;
    running = await health();
    if (running) break;
  }
}
if (!running)
  throw new Error(
    "Не удалось запустить «Пару». Подробности в .local/production.log",
  );
console.log("Конструктор " + url + "/studio");
console.log("Тарифы " + url + "/pricing");
console.log("Лендинг и выбор тарифа " + url + "/");
if (launch && process.platform === "darwin")
  run(
    "/usr/bin/open",
    url + (process.argv.includes("--home") ? "/" : "/studio"),
  );
