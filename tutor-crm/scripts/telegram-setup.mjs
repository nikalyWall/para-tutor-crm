import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
if (existsSync(".env.local")) loadEnvFile(".env.local");
const {
  BOT_TOKEN: token,
  BOT_USERNAME: user,
  WEBHOOK_SECRET: secret,
  SITE_URL: site,
  CRON_SECRET: cron,
} = process.env;
async function setup() {
  const missing = [];
  if (!/^\d+:[\w-]{25,}$/.test(token || "")) missing.push("BOT_TOKEN");
  if (!/^[a-z0-9_]{2,29}bot$/i.test(user || "")) missing.push("BOT_USERNAME");
  if (!/^[A-Za-z0-9_-]{32,256}$/.test(secret || ""))
    missing.push("WEBHOOK_SECRET");
  if (!cron || cron.length < 32 || cron === secret) missing.push("CRON_SECRET");
  let url;
  try {
    url = new URL(site);
  } catch {}
  if (
    !url ||
    url.protocol !== "https:" ||
    url.origin !== site ||
    url.port ||
    url.hostname.endsWith(".vercel.app") ||
    url.hostname === "localhost" ||
    process.env.CRM_PUBLIC_TRIAL === "1" ||
    process.env.LOCAL_DEMO === "1"
  )
    missing.push("SITE_URL отдельного HTTPS-сервера без демо-режима");
  if (missing.length) {
    console.log(
      "Telegram не подключён. Проверьте настройки:",
      missing.join(", "),
    );
    process.exitCode = 1;
    return;
  }
  const verify = process.argv.includes("--verify"),
    register = process.argv.includes("--register");
  if (!verify && !register) {
    console.log("Формат настроек проверен. Запросов в Telegram не было.");
    return;
  }
  async function api(method, body = {}) {
    const r = await fetch(
      "https://api.telegram.org/bot" + token + "/" + method,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    const v = await r.json();
    if (!r.ok || !v.ok) throw Error(method);
    return v.result;
  }
  const me = await api("getMe");
  if (!me.is_bot || me.username?.toLowerCase() !== user.toLowerCase())
    throw Error("wrong bot");
  const hook = site + "/api?telegram=1";
  let info = await api("getWebhookInfo");
  if (info.url && info.url !== hook) {
    console.error("Бот уже подключён к другому адресу. Настройки не изменены.");
    process.exitCode = 1;
    return;
  }
  if (register) {
    await api("setWebhook", {
      url: hook,
      secret_token: secret,
      allowed_updates: ["message", "callback_query"],
      max_connections: 2,
    });
    info = await api("getWebhookInfo");
  }
  console.log(
    "Бот подтверждён. Адрес webhook",
    info.url === hook ? "совпадает" : "не установлен",
  );
  if (info.url !== hook) process.exitCode = 1;
}
setup().catch(() => {
  console.error(
    "Проверка Telegram не завершена. Проверьте имя бота, параметры и соединение.",
  );
  process.exitCode = 1;
});
