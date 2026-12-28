import { spawn, spawnSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  existsSync,
  mkdirSync,
  openSync,
} from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { basename } from "node:path";
const selftest = process.argv.includes("--selftest");
const root = selftest ? ".tools/ops-test" : ".tools/ops",
  pidfile = root + "/pid",
  statefile = root + "/status.json";
mkdirSync(root, { recursive: true, mode: 0o700 });
const get = () => {
  try {
    return JSON.parse(readFileSync(statefile, "utf8"));
  } catch {
    return { history: [], copies: [] };
  }
};
function save(file, data) {
  const temp = file + "." + process.pid;
  writeFileSync(temp, data, { mode: 0o600 });
  renameSync(temp, file);
}
function alive() {
  try {
    const pid = Number(readFileSync(pidfile, "utf8"));
    if (!Number.isSafeInteger(pid) || pid < 2) return false;
    return (
      spawnSync("ps", ["-p", String(pid), "-o", "command="], {
        encoding: "utf8",
      }).stdout.includes("scripts/ops.mjs --watch") && pid
    );
  } catch {
    return false;
  }
}
function task(script, timeout) {
  const r = spawnSync(process.execPath, ["scripts/" + script], {
    encoding: "utf8",
    timeout,
    maxBuffer: 1024 * 1024,
  });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
}
function probe(mock) {
  const s = get(),
    now = Date.now(),
    report = mock ?? task("health.mjs", 20000);
  const results = report?.results ?? [
    { target: "monitor", status: 0, level: "error", ms: 0 },
  ];
  if (
    !selftest &&
    (!s.lastCopy ||
      now - s.lastCopy >= 86400000 ||
      !existsSync(s.copies.at(-1) || ""))
  ) {
    const backup = task("rehearse-backup.mjs", 120000);
    if (
      backup?.restored &&
      backup.metricsMatch &&
      /^\.tools\/backups\/\d+\.gcm$/.test(backup.file)
    ) {
      const path = ".tools/backups/auto-" + basename(backup.file);
      renameSync(backup.file, path);
      s.copies.push(path);
      s.lastCopy = now;
      while (s.copies.length > 7) {
        const expired = s.copies.shift();
        if (
          /^\.tools\/backups\/auto-\d+\.gcm$/.test(expired) &&
          existsSync(expired)
        )
          unlinkSync(expired);
      }
    } else results.push({ target: "backup", level: "error", status: 0, ms: 0 });
  }
  const issues = results
    .filter((r) => r.level !== "ok")
    .map((r) => r.target + " " + r.level);
  const event = issues.length
    ? issues.join(", ")
    : s.issues?.length
      ? "Восстановлено"
      : "В норме";
  s.issues = issues;
  s.at = now;
  s.results = results;
  if (s.history.at(-1)?.event !== event) s.history.push({ at: now, event });
  s.history = s.history.slice(-100);
  const fmt = (n) => (n ? new Date(n).toLocaleString("ru-RU") : "ожидается");
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>Пара · Состояние</title>
 <style>body{font:17px/1.6 system-ui;color:#123e36;background:#f6f7f3;max-width:680px;margin:6vh auto;padding:20px}section{background:white;border-radius:20px;padding:24px;margin:20px 0}h1{line-height:1.15}p{border-top:1px solid #e6ece9;padding-top:10px}strong{color:#aa3526}span{float:right}small{color:#506862}</style>
 <small>ПАРА · ЛОКАЛЬНАЯ CRM</small><h1 id="status">${issues.length ? "Требуется проверка" : "Сервисы доступны"}</h1>
 Проверка ${fmt(now)}<section>${results.map((r) => "<p>" + ({ hub: "Регистрация", session: "API", teacher: "Преподаватель", student: "Ученик", site: "Сайт", backup: "Копия", monitor: "Мониторинг" }[r.target] || "Сервис") + "<span>" + (r.level === "ok" ? r.ms + " мс" : r.level === "slow" ? "<strong>Медленно</strong>" : "<strong>Сбой</strong>") + "</span></p>").join("")}</section>
 <b>Последняя проверенная копия</b><br>${fmt(s.lastCopy)} · ${s.copies.length} из 7
 <section><b>Изменения состояния</b>${s.history
   .slice(-12)
   .reverse()
   .map(
     (e) => "<p>" + fmt(e.at) + " · " + e.event.replace(/[<>&]/g, "") + "</p>",
   )
   .join("")}</section>
 <small>Проверка каждые 5 минут при запущенной локальной CRM. Внешних уведомлений нет.</small>
 <script>if(Date.now()-${now}>420000)document.getElementById("status").innerText="Проверка устарела · проверьте запуск CRM"</script></html>`;
  save(statefile, JSON.stringify(s));
  save(root + "/status.html", html);
  return s;
}
if (selftest) {
  probe({ results: [{ target: "site", level: "error", ms: 0 }] });
  assert(get().issues.length === 1);
  probe({ results: [{ target: "site", level: "ok", ms: 1 }] });
  assert.equal(get().history.at(-1).event, "Восстановлено");
  console.log("Локальная тревога и восстановление — OK");
} else if (process.argv.includes("--start")) {
  if (!alive()) {
    const log = openSync(root + "/ops.log", "a", 0o600);
    const child = spawn(process.execPath, ["scripts/ops.mjs", "--watch"], {
      stdio: ["ignore", log, log],
      detached: true,
    });
    child.unref();
  }
} else if (process.argv.includes("--stop")) {
  const pid = alive();
  if (pid) process.kill(pid, "SIGTERM");
} else if (process.argv.includes("--watch")) {
  if (alive()) process.exit(0);
  save(pidfile, String(process.pid));
  if (alive() !== process.pid) process.exit(1);
  for (;;) {
    try {
      probe();
    } catch {
      console.error(new Date().toISOString(), "Не удалось обновить отчёт");
    }
    await delay(300000);
  }
} else console.log(probe());
