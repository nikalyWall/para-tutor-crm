import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
async function run() {
  if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { tx, pool, botReady } = await import("../lib/db");
  const { deliver } = await import("../lib/notices");
  const { scanWindows } = await import("../lib/windows");
  const stop = new AbortController();
  process.on("SIGTERM", () => stop.abort());
  process.on("SIGINT", () => stop.abort());
  let next = 0;
  console.log(
    botReady()
      ? "Обработка уведомлений Telegram включена"
      : "Telegram не настроен. Доступно только обслуживание базы.",
  );
  do {
    try {
      if (Date.now() > next) {
        await tx(async (d) => {
          await d.rows(
            "update lessons set status='expired',version=version+1 where status='request' and expires<=now()",
          );
          await d.rows("delete from tokens where until_ts<=now()");
          await d.rows("delete from access_keys where expires<=now()");
          await d.rows(
            "delete from limits where created_at<now()-interval '1 day'",
          );
          await d.rows(
            "delete from processed where created<now()-interval '7 days'",
          );
          if (botReady()) await scanWindows(d);
        });
        next = Date.now() + 60000;
      }
      if (botReady())
        for (let i = 0; i < 20 && !stop.signal.aborted; i++) {
          if (!(await tx((d) => deliver(d, true)))) break;
        }
    } catch (e: any) {
      console.error("Ошибка обработки очереди", e.code || e.name);
      if (process.argv.includes("--once")) process.exitCode = 1;
    }
    if (process.argv.includes("--once")) break;
    await delay(5000, null, { signal: stop.signal }).catch(() => {});
  } while (!stop.signal.aborted);
  await pool.end();
}
run().catch(() => {
  console.error("Проверьте конфигурацию рабочего процесса");
  process.exitCode = 1;
});
