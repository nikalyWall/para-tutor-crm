import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { botName, pilotSession } from "./telegram-lesson";

const host = "127.0.0.1:8778",
  origin = "http://" + host;
const offline = process.argv.includes("--offline");
const page = readFileSync("telegram-mac/pilot.html");
const art = readFileSync("public/bell-live.webp");
const still = readFileSync("public/bell.webp");
const end = Date.now() + 7200000;
const reasons: Record<string, string> = {
  keychain:
    "Связка ключей не разрешила доступ. Проверьте сохранение токена и заново запустите «Проверить Telegram.command».",
  invalid:
    "Telegram не подтвердил @ParaNAparu_bot. Проверьте токен в приложении настройки.",
  webhook: "У бота уже настроен сервер. Тест остановлен, адрес не менялся.",
  conflict: "Бота уже слушает другое приложение. Этот тест остановлен.",
  network: "Не удалось связаться с Telegram. Проверьте интернет.",
  unavailable: "Telegram временно недоступен. Повторите попытку позже.",
  stopped: "Проверка завершена. Закройте вкладку.",
  database:
    "Локальная база недоступна. Запустите «Запустить CRM.command» и повторите проверку.",
};
class Halt extends Error {}
let stage = "database",
  ending = false,
  online = false,
  reconnecting = false;
let pilot: Awaited<ReturnType<typeof pilotSession>> | undefined;
let closeTransport: (() => void) | undefined;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  const reply = (
    status: number,
    body: string | Buffer = "",
    type = "text/plain; charset=utf-8",
  ) => {
    res.writeHead(status, { "Content-Type": type });
    res.end(body);
  };
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== origin)
  )
    return reply(403);
  const route = req.url || "";
  if (req.method === "GET" && route === "/")
    return reply(200, page, "text/html; charset=utf-8");
  if (req.method === "GET" && route === "/bell.webp")
    return reply(200, art, "image/webp");
  if (req.method === "GET" && route === "/still.webp")
    return reply(200, still, "image/webp");
  if (req.headers["x-para"] !== "pilot") return reply(403);
  try {
    if (req.method === "GET" && route === "/state") {
      const data = online && pilot && !ending ? await pilot.state() : {};
      return reply(
        200,
        JSON.stringify({
          ...data,
          offline,
          online,
          reconnecting,
          end,
          problem: ending ? reasons[stage] : undefined,
        }),
        "application/json",
      );
    }
    if (req.method !== "POST" || req.headers.origin !== origin)
      return reply(403);
    if (route === "/stop") {
      reply(200);
      void stop("stopped");
      return;
    }
    if (!online || !pilot || ending) return reply(503);
    if (/^\/accept\/[0-9a-f-]{36}$/.test(route)) {
      const accepted = await pilot.accept(route.slice(8));
      return reply(accepted ? 200 : 409);
    }
    reply(404);
  } catch {
    reply(503);
  }
});
async function stop(why: string) {
  if (ending) return;
  ending = true;
  online = false;
  stage = why;
  console.log(reasons[why] || "Проверка остановлена.");
  closeTransport?.();
  const timer = setTimeout(
    () => {
      server.close();
      process.exit(why === "stopped" ? 0 : 1);
    },
    why === "stopped" ? 1500 : 15000,
  );
  timer.unref();
  await pilot?.close().catch(() => {});
}
function transport() {
  const proc = spawn(
    join(homedir(), "Library/Application Support/Para/ParaTelegramTest"),
    [],
    { stdio: ["pipe", "pipe", "ignore"] },
  );
  closeTransport = () => proc.kill("SIGTERM");
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]();
  proc.on("error", () => {
    void stop("unavailable");
  });
  proc.stdin.on("error", () => {
    void stop("unavailable");
  });
  proc.on("exit", () => {
    if (!ending) void stop("unavailable");
  });
  // One request at a time. Never log bridge responses or incoming updates.
  let tail = Promise.resolve();
  return (method?: string, body: object = {}) => {
    const exchange = tail.then(async () => {
      if (ending) throw new Halt("stopped");
      if (method) proc.stdin.write(JSON.stringify({ method, body }) + "\n");
      const line = await lines.next();
      if (line.done) throw new Halt("unavailable");
      const reply = JSON.parse(line.value);
      if (reply.error) throw new Halt(reply.error);
      return reply;
    });
    tail = exchange.then(
      () => {},
      () => {},
    );
    return exchange;
  };
}
async function run() {
  let api: ReturnType<typeof transport> | undefined;
  pilot = await pilotSession(async (method, message) => {
    if (!api || ending || !(await api(method, message)).ok)
      throw new Halt("unavailable");
  });
  await pilot.state();
  if (offline) {
    online = true;
    console.log("Панель без Telegram готова.");
    return;
  }
  stage = "keychain";
  api = transport();
  if ((await api()).ready !== botName) throw new Halt("invalid");
  console.log("Telegram подтвердил @" + botName + ". Webhook отсутствует.");
  stage = "network";
  let offset: number | undefined,
    failures = 0;
  while (!ending) {
    let updates;
    try {
      const answer = await api("getUpdates", {
        offset,
        timeout: online ? 4 : 1,
        limit: 30,
        allowed_updates: ["message", "callback_query"],
      });
      if (!Array.isArray(answer.updates)) throw new Halt("unavailable");
      updates = answer.updates;
      if (!online)
        console.log("Личный тест запущен. Приём событий Telegram проверен.");
      online = true;
      reconnecting = false;
      failures = 0;
    } catch (e) {
      if (ending) return;
      if (
        !(e instanceof Halt) ||
        !["network", "unavailable"].includes(e.message) ||
        ++failures > 5
      )
        throw e;
      reconnecting = true;
      await sleep(Math.min(30000, 2000 * failures));
      continue;
    }
    for (const u of updates) {
      if (ending) return;
      if (!Number.isSafeInteger(u.update_id)) continue;
      const accepted = await pilot.receive(u);
      if (accepted && u.callback_query?.id) {
        await api("answerCallbackQuery", {
          callback_query_id: u.callback_query.id,
        }).catch(() => {});
      }
      offset = u.update_id + 1;
    }
    if (!ending) await pilot.tick();
  }
}
process.on("SIGTERM", () => void stop("stopped"));
process.on("SIGINT", () => void stop("stopped"));
setTimeout(() => void stop("stopped"), end - Date.now()).unref();
server.on("error", () => {
  console.log("Порт 8778 уже занят. Проверьте открытую панель.");
  process.exit(1);
});
server.listen(8778, "127.0.0.1", () => {
  console.log("Панель доступна на " + origin);
  run().catch((e) => void stop(e instanceof Halt ? e.message : stage));
});
