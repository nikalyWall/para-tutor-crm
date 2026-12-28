import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
const db = path.resolve(".local/db");
const name = "@embedded-postgres/" + process.platform + "-" + process.arch;
const bin = path.resolve(".tools/pgsql/node_modules/" + name + "/native/bin");
const command = (name, args, options = {}) =>
  execFileSync(name, args, { stdio: "inherit", ...options });
const ctl = (...args) => command(bin + "/pg_ctl", ["-D", db, ...args]);
if (process.argv[2] === "stop") {
  if (fs.existsSync(db + "/postmaster.pid")) ctl("stop", "-m", "fast", "-w");
  process.exit(0);
}
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
if (process.env.PARA_DATABASE_URL && process.env.PARA_LOCAL_DB !== "yes") {
  console.log("Для внешней базы выполните npm run migrate отдельно.");
  process.exit(0);
}
if (!fs.existsSync(bin + "/pg_ctl"))
  command("npm", [
    "install",
    "--prefix",
    ".tools/pgsql",
    "--no-audit",
    "--no-fund",
    name + "@17.12.0-beta.19",
  ]);
const random = () => randomBytes(32).toString("hex");
fs.mkdirSync(".local", { mode: 0o700, recursive: true });
const keys = ".local/server.json";
if (!fs.existsSync(keys)) {
  if (fs.existsSync(db + "/PG_VERSION"))
    throw new Error("Нет файла .local/server.json от этой локальной базы");
  fs.writeFileSync(keys, JSON.stringify({ admin: random(), app: random() }), {
    mode: 0o600,
    flag: "wx",
  });
}
const { admin, app } = JSON.parse(fs.readFileSync(keys));
const port = 55439;
const dsn = (user, pass) =>
  "postgresql://" + user + ":" + pass + "@127.0.0.1:" + port + "/postgres";
if (!fs.existsSync(db + "/PG_VERSION")) {
  const pwFile = path.resolve(".local/.init");
  try {
    fs.writeFileSync(pwFile, admin + "\n", { mode: 0o600 });
    command(bin + "/initdb", [
      "-D",
      db,
      "-U",
      "para_owner",
      "--auth-host=scram-sha-256",
      "--auth-local=scram-sha-256",
      "--pwfile=" + pwFile,
      "--encoding=UTF8",
      "--locale=C",
      "--no-instructions",
    ]);
  } finally {
    fs.rmSync(pwFile, { force: true });
  }
}
let up = false;
try {
  execFileSync(bin + "/pg_ctl", ["-D", db, "status"], { stdio: "ignore" });
  up = true;
} catch {}
if (!up)
  ctl(
    "start",
    "-l",
    path.resolve(".local/postgres.log"),
    "-o",
    "-p " +
      port +
      " -h 127.0.0.1 -c unix_socket_directories='' -c shared_buffers=32MB -c max_connections=35",
    "-w",
  );
process.env.PARA_MIGRATE_URL = dsn("para_owner", admin);
process.env.PARA_LOCAL_DB = "yes";
const c = new pg.Client({ connectionString: process.env.PARA_MIGRATE_URL });
await c.connect();
try {
  if (
    !(await c.query("select 1 from pg_roles where rolname='para_app'")).rowCount
  ) {
    if (!/^[a-f0-9]{64}$/.test(app))
      throw new Error("Проверьте параметры базы");
    await c.query("create role para_app login password '" + app + "'");
  }
} finally {
  await c.end();
}
if (!fs.existsSync(".env.local")) {
  fs.writeFileSync(
    ".env.local",
    [
      "PARA_LOCAL_DB=yes",
      "PARA_DATABASE_URL=" + dsn("para_app", app),
      "SITE_URL=http://127.0.0.1:8965",
      "PARA_PLAN_MODE=pilot",
      "BOT_USERNAME=ParaNAparu_bot",
      "BOT_TOKEN=",
      "BOT_WEBHOOK_SECRET=",
      "",
    ].join("\n"),
    { mode: 0o600, flag: "wx" },
  );
} else if (process.env.PARA_DATABASE_URL !== dsn("para_app", app))
  throw new Error(
    "В .env.local указана другая база. Файл сохранён без изменений.",
  );
await import("./migrate.mjs");
console.log("Локальная база «Пары» готова");
