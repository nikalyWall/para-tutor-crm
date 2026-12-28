"use client";
import { useEffect, useState, useRef } from "react";
import {
  CalendarDays,
  Inbox,
  Users,
  Notebook,
  Settings,
  Sun,
  Send,
  LogOut,
  Menu,
  X,
  Plus,
  Clock3,
  ArrowUpRight,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { local } from "../lib/shared";
import { App, Brand, Avatar, Data, Login, Public, Status, uid } from "./common";
import { Today, Student, Schedule, Requests, Roster, Ledger } from "./views";
import { Modal, SettingsPage, Messenger } from "./forms";

async function api(action: string, params: Data = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action, key: uid(), ...params }),
  });
  const v = await response.json();
  if (!response.ok) throw Error(v.error || "Обновите страницу");
  return v;
}
const tabs = [
  ["today", "Сегодня", Sun],
  ["week", "Расписание", CalendarDays],
  ["requests", "Заявки", Inbox],
  ["students", "Ученики", Users],
  ["ledger", "Табель", Notebook],
  ["settings", "Настройки", Settings],
  ["bot", "Telegram", Send],
] as const;
export default function CRM() {
  const [s, set] = useState<any>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [msg, toast] = useState(""),
    [offline, off] = useState(false);
  const [page, goTo] = useState("today"),
    [modal, open] = useState({ type: "", id: "" }),
    [drawer, toggle] = useState(false);
  const running = useRef(false),
    init = useRef(false),
    serial = useRef(0);
  const path = typeof location === "undefined" ? "" : location.pathname;
  const pub = path.startsWith("/t/"),
    status = path === "/status",
    connect = path === "/connect";
  const token = typeof location === "undefined" ? "" : location.hash.slice(1);
  function show(type: string, id = "") {
    fail("");
    open({ type, id });
    toggle(false);
  }
  function go(p: string) {
    show("");
    goTo(p);
    window.scrollTo(0, 0);
  }
  async function load() {
    const seq = ++serial.current;
    const data = await (pub
      ? api("public", { slug: decodeURIComponent(path.split("/")[2]) })
      : status
        ? api("status", { token })
        : api("state"));
    if (seq === serial.current) set(data);
  }
  async function run(action: string, data: Data = {}, note = "") {
    if (running.current) return;
    running.current = true;
    wait(true);
    fail("");
    try {
      const result = await api(action, data);
      if (["login", "logout", "connect"].includes(action)) {
        location.replace(action === "connect" ? "/?bot=1" : "/");
        return result;
      }
      if (!["preview", "copy", "bind", "statusBind"].includes(action) && !pub) {
        await load();
        show("");
      }
      if (note) toast(note);
      return result;
    } catch (e: any) {
      fail(
        e instanceof TypeError
          ? "Нет связи с сервером. Проверьте сеть и повторите."
          : e.message,
      );
      if (navigator.onLine) load().catch(() => {});
    } finally {
      running.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (location.search.includes("bot=1")) goTo("bot");
    async function start() {
      if (path === "/mini") {
        const data = new URLSearchParams(location.hash.slice(1)).get(
          "tgWebAppData",
        );
        if (data) await api("mini", { initData: data });
      }
      await load();
    }
    start().catch((e) => fail(e.message));
  }, []);
  useEffect(() => {
    function online() {
      off(!navigator.onLine);
      if (navigator.onLine) {
        fail("");
        load().catch(() => {});
      }
    }
    function refresh() {
      if (
        document.visibilityState === "visible" &&
        navigator.onLine &&
        !running.current
      )
        load().catch(() => {});
    }
    const timer = setInterval(refresh, 20000);
    off(!navigator.onLine);
    window.addEventListener("offline", online);
    window.addEventListener("online", online);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("offline", online);
      window.removeEventListener("online", online);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => toast(""), 3100);
    return () => clearTimeout(timer);
  }, [msg]);
  const err = error && (
    <div className="error" role="alert">
      {error}
    </div>
  );
  const notices = (
    <>
      {offline && (
        <div className="toast bad">
          <WifiOff />
          Нет сети. Изменения не отправлены.
          <button
            onClick={() =>
              load()
                .then(() => off(false))
                .catch(() => {})
            }
          >
            Повторить
          </button>
        </div>
      )}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
      {busy && <div className="loading" />}
    </>
  );
  if (!s)
    return (
      <div className="centered">
        <Brand />
        {err || "Загружаем расписание…"}
        {error && <button onClick={() => location.reload()}>Повторить</button>}
      </div>
    );
  if (pub)
    return (
      <>
        {notices}
        <Public data={s} {...{ run, busy, error }} />
      </>
    );
  if (status)
    return (
      <>
        {notices}
        {err}
        <Status {...{ s, run, token }} />
      </>
    );
  if (connect && s.sim)
    return (
      <div className="centered">
        <div className="panel stack">
          <Brand />
          <h2>Учебный бот</h2>Эта ссылка привяжет демочат к кабинету и выполнит
          вход.
          <button
            className="primary"
            onClick={() => run("connect", { code: token })}
          >
            Запустить бота
          </button>
          {err}
        </div>
      </div>
    );
  if (!s.me)
    return (
      <>
        {notices}
        <Login demo={s.demo} {...{ run, busy, error }} />
      </>
    );
  const teacher = s.me.role === "teacher";
  const day = page === "today" && teacher;
  const createLabel =
    page === "students"
      ? "Ученик"
      : page === "ledger"
        ? "Оплата"
        : "Добавить урок";
  const date = local(s.now, s.zone);
  const items = tabs.filter(
    ([p]) =>
      (teacher || ["today", "settings", "bot"].includes(p)) &&
      (p !== "bot" || s.sim),
  );
  const count = s.lessons.filter((l: Data) => l.status === "request").length;
  const name = items.find((a) => a[0] === page)?.[1];
  return (
    <App.Provider value={{ s, run, show, go, page, busy, error, toast }}>
      {notices}
      <div className={"shell " + (teacher ? "tutor" : "pupil")}>
        <header className="mobile spread">
          <Brand />
          <button
            className="round"
            aria-label="Меню"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
        </header>
        {drawer && (
          <button
            className="veil"
            aria-label="Закрыть меню"
            onClick={() => toggle(false)}
          />
        )}
        <aside className={drawer ? "visible" : ""}>
          <div className="spread">
            <Brand />
            <button
              onClick={() => toggle(false)}
              className="mobile round"
              aria-label="Закрыть"
            >
              <X />
            </button>
          </div>
          <nav>
            {items.map(([p, label, Icon]) => (
              <button
                key={p}
                className={page === p ? "active" : ""}
                onClick={() => go(p)}
              >
                <Icon />
                {!teacher && p === "today" ? "Мои уроки" : label}
                {p === "requests" && count > 0 && <em>{count}</em>}
              </button>
            ))}
          </nav>
          <div className="sidefoot">
            {teacher && (
              <a href={"/t/" + s.me.slug} className="navlink">
                <ArrowUpRight />
                Моя страница
              </a>
            )}
            {s.demo && teacher && (
              <button onClick={() => show("clock")}>
                <Clock3 />
                Демо-часы
              </button>
            )}
            <div className="user">
              <Avatar name={s.me.name} />
              <div>
                <b>{s.me.name}</b>
                <small>{teacher ? "Преподаватель" : "Ученик"}</small>
              </div>
              <button
                className="round"
                title="Выйти"
                onClick={() => run("logout")}
              >
                <LogOut />
              </button>
            </div>
          </div>
        </aside>
        <main className="content">
          <div className="pagehead spread">
            <div>
              <h1>
                {page === "today"
                  ? teacher
                    ? "Сегодня, " + date.toFormat("d MMMM")
                    : "Мои уроки"
                  : name}
              </h1>
              {page === "today" && (
                <small className="cap">
                  {day
                    ? date.toFormat("cccc · HH:mm") +
                      " " +
                      (s.zone === "Europe/Moscow" ? "МСК" : s.zone)
                    : new Intl.DateTimeFormat("ru", {
                        timeZone: s.zone,
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      }).format(new Date(s.now))}
                  {s.demo ? " · Демо" : ""}
                </small>
              )}
            </div>
            <div className="inline">
              {!day && (
                <button
                  aria-label="Обновить"
                  title="Обновить"
                  className="round refresh"
                  onClick={() =>
                    load()
                      .then(() => toast("Обновлено"))
                      .catch(() => fail("Проверьте соединение"))
                  }
                >
                  <RefreshCw />
                </button>
              )}
              {teacher &&
                ["today", "week", "students", "ledger"].includes(page) && (
                  <button
                    className="primary"
                    title={createLabel}
                    onClick={() =>
                      show(
                        page === "students"
                          ? "student"
                          : page === "ledger"
                            ? "pay"
                            : "create",
                      )
                    }
                  >
                    <Plus />
                    {createLabel}
                  </button>
                )}
            </div>
          </div>
          {!modal.type && err}
          {page === "today" ? (
            teacher ? (
              <Today />
            ) : (
              <Student />
            )
          ) : page === "week" ? (
            <Schedule />
          ) : page === "requests" ? (
            <Requests />
          ) : page === "students" ? (
            <Roster />
          ) : page === "ledger" ? (
            <Ledger />
          ) : page === "bot" ? (
            <Messenger />
          ) : (
            <SettingsPage />
          )}
        </main>
        {modal.type && <Modal key={modal.type + modal.id} {...modal} />}
      </div>
    </App.Provider>
  );
}
