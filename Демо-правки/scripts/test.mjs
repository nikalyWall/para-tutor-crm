import { execFileSync, spawn } from "node:child_process";
import { loadEnvFile } from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";
loadEnvFile(".env.local");
const e2e = process.argv.includes("--browser");
const env = {
  ...process.env,
  CRM_TEST: "1",
  SITE_URL: "http://127.0.0.1:8866",
};
if (
  env.LOCAL_DEMO !== "1" ||
  env.BOT_TOKEN ||
  !env.DATABASE_URL?.includes("@127.0.0.1:55322/")
)
  throw Error("Тесты только с локальной Supabase без BOT_TOKEN");
const guard = createServer();
await new Promise((ok, fail) =>
  guard.on("error", fail).listen(8866, "127.0.0.1", ok),
);
const opts = { stdio: "inherit", env };
execFileSync("tsx", ["scripts/seed.ts", "--fresh-test"], opts);
guard.close();
if (!e2e) execFileSync("tsx", ["--test", "tests/crm.test.ts"], opts);
else
  for (const test of ["tests/browser.ts", "tests/restart.ts"]) {
    const child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "8866",
      ],
      opts,
    );
    const finish = () => child.kill("SIGTERM");
    process.once("SIGINT", finish);
    process.once("SIGTERM", finish);
    try {
      for (let i = 0; i < 60; i++) {
        try {
          if ((await fetch(env.SITE_URL)).ok) break;
        } catch {}
        await delay(200);
      }
      execFileSync("tsx", [test], opts);
    } finally {
      finish();
      if (child.exitCode === null)
        await new Promise((ok) => child.once("exit", ok));
    }
  }
