import { loadEnvFile } from "node:process";
if (!process.env.SITE_URL) loadEnvFile(".env.local");
const { SITE_URL, CRON_SECRET } = process.env;
if (!SITE_URL || !CRON_SECRET) throw Error("Missing SITE_URL or CRON_SECRET");
async function run() {
  try {
    const r = await fetch(SITE_URL + "/api", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: "Bearer " + CRON_SECRET,
      },
      body: '{"action":"tick"}',
      signal: AbortSignal.timeout(45000),
    });
    if (!r.ok) console.error("Worker status", r.status);
  } catch {
    console.error("Сервер пока недоступен");
  }
  setTimeout(run, 30000);
}
run();
