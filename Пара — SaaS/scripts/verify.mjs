import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import fs from "node:fs";
import assert from "node:assert/strict";

// Build once, test against a disposable database and a separate server.
// Never read the regular deployment settings to determine a test database.
const dbName = "para_qa_" + randomBytes(10).toString("hex");
const { admin, app } = JSON.parse(fs.readFileSync(".local/server.json"));
const local = (user, pw, db) =>
  "postgresql://" + user + ":" + pw + "@127.0.0.1:55439/" + db;
const root = new pg.Client({
  connectionString: local("para_owner", admin, "postgres"),
});
const url = "http://127.0.0.1:8967";
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  PARA_LOCAL_DB: "yes",
  PARA_MIGRATE_URL: local("para_owner", admin, dbName),
  PARA_DATABASE_URL: local("para_app", app, dbName),
  SITE_URL: url,
  QA_URL: url,
  PARA_PLAN_MODE: "pilot",
  BOT_WEBHOOK_SECRET: "",
  BOT_TOKEN: "",
  BOT_USERNAME: "",
};
await root.connect();
let server,
  created = false;
async function launch() {
  if (server) await stop();
  const s = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "8967",
    ],
    { stdio: "inherit", env },
  );
  server = s;
  for (let n = 0; n < 80; n++) {
    await delay(120);
    if (s.exitCode !== null) throw new Error("Сервер проверки не запущен");
    if ((await fetch(url + "/").catch(() => null))?.ok) return;
  }
  throw new Error("Нет ответа от сервера проверки");
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  const exit = once(server, "exit");
  server.kill("SIGTERM");
  const timer = setTimeout(() => server.kill("SIGKILL"), 8000);
  await exit;
  clearTimeout(timer);
}
async function run(args) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [code] = await once(child, "exit");
  assert.equal(code, 0, "Проверка " + args.join(" "));
}
let fulfilled = false;
try {
  const occupied = await fetch(url).catch(() => null);
  if (occupied) throw new Error("Для проверки нужен свободный порт 8967");
  if (!fs.existsSync(".next/BUILD_ID"))
    throw new Error("Выполните npm run build перед проверкой");
  await root.query("create database " + dbName);
  created = true;
  await run(["scripts/migrate.mjs"]);
  await run(["scripts/migrate.mjs"]);
  await launch();
  const tasks = process.argv.slice(2);
  const cases = tasks.length
    ? tasks
    : [
        "promo",
        "mascot",
        "trial",
        "design",
        "onboarding",
        "film",
        "journey",
        "workspace",
        "mobile",
        "notifications",
        "manual",
      ];
  for (const id of cases) {
    assert.ok(
      [
        "journey",
        "workspace",
        "mobile",
        "notifications",
        "manual",
        "promo",
        "mascot",
        "trial",
        "design",
        "onboarding",
        "film",
      ].includes(id),
    );
    if (id === "manual") {
      env.PARA_PLAN_MODE = "manual";
      await launch();
    }
    await run(["--import", "tsx", "tests/" + id + ".mjs"]);
  }
  fulfilled = true;
} finally {
  await stop();
  if (created && /^para_qa_[a-f0-9]{20}$/.test(dbName))
    await root.query("drop database " + dbName + " with (force)");
  await root.end();
  if (fulfilled) console.log("Проверки пройдены. Тестовая база удалена.");
}
