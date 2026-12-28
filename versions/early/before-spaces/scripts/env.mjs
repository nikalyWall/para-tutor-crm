import { execFileSync } from "node:child_process";
import { writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env.local"))
  throw Error(".env.local уже есть. Проверьте конфигурацию вручную.");
const raw = execFileSync("supabase", ["status", "-o", "env"], {
  encoding: "utf8",
});
const data = Object.fromEntries(
  raw
    .split("\n")
    .map((l) => l.match(/^([A-Z_]+)="?([^"]*)"?$/)?.slice(1))
    .filter(Boolean),
);
if (
  !data.DB_URL ||
  !data.API_URL ||
  !(data.ANON_KEY || data.PUBLISHABLE_KEY) ||
  !(data.SERVICE_ROLE_KEY || data.SECRET_KEY)
)
  throw Error("Проверьте supabase status");
const vars = {
  SITE_URL: "http://127.0.0.1:8765",
  LOCAL_DEMO: 1,
  DATABASE_URL: data.DB_URL,
  SUPABASE_URL: data.API_URL,
  SUPABASE_ANON_KEY: data.ANON_KEY || data.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: data.SERVICE_ROLE_KEY || data.SECRET_KEY,
  CRON_SECRET: randomBytes(32).toString("hex"),
};
writeFileSync(
  ".env.local",
  Object.entries(vars)
    .map(([k, v]) => k + "=" + v)
    .join("\n") + "\n",
  { mode: 0o600 },
);
