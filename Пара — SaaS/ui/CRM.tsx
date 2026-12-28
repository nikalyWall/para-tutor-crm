"use client";
import { useState, useEffect, useRef } from "react";
import {
  Search,
  Settings,
  Plus,
  PanelTop,
  MessageCircle,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { App, Avatar, useApp } from "../app/common";
import { Modal } from "../app/forms";
import { Schedule, Requests, Roster, Ledger } from "../app/views";
import { useScheduleSelection } from "../app/Schedule";
import { Finder, SearchKeys, useFinderShortcut } from "../app/Finder";
import { Logo, Nav, StudioDay, type Look } from "../practice/Studio";
import { post, message, ApiError } from "../lib/client";
import { type State, local } from "../lib/shared";
import { RegisterApp } from "./Install";
import { FamilyDialog, SettingsView } from "./CRMSettings";
export type Dashboard = State & {
  grants: {
    student: string;
    role: "student" | "parent";
    kind: "invite" | "session";
  }[];
  last: { student: string; body: string; sender: string; created_at: string }[];
};
const screens = {
  today: "Сегодня",
  week: "Расписание",
  requests: "Заявки",
  students: "Ученики",
  ledger: "Табель",
  settings: "Настройки",
  chats: "Сообщения",
};
export const looks = {
  glass: "Стекло",
  mint: "Мята",
  tempo: "Ритм",
  dusk: "Вечер",
};

export function CRM({ initial }: { initial: Dashboard }) {
  const [s, set] = useState(initial),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [info, notice] = useState("");
  const [look, setLook] = useState<Look>("glass");
  const [page, open] = useState<keyof typeof screens>("today");
  const [modal, dialog] = useState({ type: "", id: "" });
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const generation = useRef(0),
    working = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const calendar = useScheduleSelection();
  const full = s.plan === "full";
  const user = s.me.id;
  function toast(text: string) {
    notice(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => notice(""), 3200);
  }
  function show(type: string, id = "") {
    warn("");
    dialog({ type, id });
  }
  function go(name: string, day = "") {
    if (!Object.hasOwn(screens, name) || (!full && name === "chats")) return;
    if (name === "week") calendar.openDay(day);
    show("");
    open(name as keyof typeof screens);
    const hash = "#" + name;
    if (location.hash !== hash) history.pushState(null, "", hash);
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() =>
      heading.current?.focus({ preventScroll: true }),
    );
  }
  function denied(e: unknown) {
    if (e instanceof ApiError) {
      if (e.status === 401) location.replace("/login?to=crm");
      if (e.status === 403) location.reload();
    }
  }
  async function load() {
    const n = ++generation.current;
    try {
      const data = await post<Dashboard>("dashboard", { workspace: user });
      if (n === generation.current) {
        if (data.plan !== s.plan) {
          location.reload();
          return;
        }
        set(data);
      }
    } catch (e) {
      warn(message(e));
      denied(e);
    }
  }
  async function run(
    action: string,
    data: Record<string, unknown> = {},
    note?: string,
  ) {
    if (working.current) return;
    working.current = true;
    wait(true);
    warn("");
    try {
      const r = await post(action, { ...data, workspace: user });
      if (!["preview", "copy", "thread"].includes(action)) {
        if (!["grant", "revoke", "bind", "unlink"].includes(action)) show("");
        await load();
        if (note) toast(note);
      }
      return r;
    } catch (e) {
      warn(message(e));
      if (e instanceof ApiError && e.status === 401) denied(e);
      if (e instanceof ApiError && e.status === 409) await load();
    } finally {
      working.current = false;
      wait(false);
    }
  }
  function choose(k: Look) {
    document.documentElement.dataset.look = k;
    setLook(k);
    try {
      localStorage.setItem("para-look:" + user, k);
    } catch {}
  }
  useEffect(() => {
    try {
      const k = localStorage.getItem("para-look:" + user);
      if (k && Object.hasOwn(looks, k)) choose(k as Look);
    } catch {}
    function sync() {
      const name = location.hash.slice(1) || "today";
      if (Object.hasOwn(screens, name) && (name !== "chats" || full))
        open(name as keyof typeof screens);
      dialog({ type: "", id: "" });
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);
  useEffect(() => {
    function refresh() {
      if (!document.hidden && !working.current && !modal.type) load();
    }
    const timer = setInterval(refresh, 30000);
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", restored);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", restored);
    };
  }, [modal.type]);
  useFinderShortcut(!modal.type, () => show("finder"));
  const day = local(s.now, s.zone);
  const action =
    page === "students"
      ? "Добавить ученика"
      : page === "ledger"
        ? "Внести оплату"
        : "Добавить урок";
  function primary() {
    if (page === "students" || !s.cards.length) show("student");
    else if (page === "ledger") show("pay");
    else
      show(
        "create",
        page === "week" && !calendar.week ? calendar.selected : "",
      );
  }
  const links = (
    <div className="crm-links">
      <a aria-label="Мой сайт" title="Мой сайт" href="/studio">
        <PanelTop />
      </a>
      {full && (
        <button
          aria-label="Сообщения"
          title="Сообщения"
          onClick={() => go("chats")}
        >
          <MessageCircle />
        </button>
      )}
      <button
        aria-label="Настройки"
        title="Настройки"
        onClick={() => go("settings")}
      >
        <Settings />
      </button>
    </div>
  );
  return (
    <App.Provider value={{ s, run, show, go, page, busy, error, toast, load }}>
      <RegisterApp role="crm" enabled={full} />
      <div className="try-app crm-live">
        <a className="studio-skip" href="#studio-main">
          К содержанию
        </a>
        <div className="studio-frame" data-teacher="true">
          <div className="studio-rail">
            <Logo />
            <Nav teacher />
            <div className="rail-foot">
              {links}
              <a
                href="/account"
                title="Аккаунт и тариф"
                aria-label="Аккаунт и тариф"
                className="studio-profile"
              >
                <Avatar name={s.me.name} />
              </a>
            </div>
          </div>
          <main className="studio-main" id="studio-main">
            <div className="studio-utility">
              <Logo />
              <button
                type="button"
                className="desk-search"
                aria-label="Быстрый поиск"
                onClick={() => show("finder")}
              >
                <Search />
                <span>Найти ученика или урок</span>
                <SearchKeys />
              </button>
              <div className="crm-mobile">{links}</div>
            </div>
            <header className="studio-heading">
              <div>
                <small>
                  <span className="day-full">
                    {day.toFormat("cccc, d MMMM")}
                  </span>
                  <span className="day-short">
                    {day.toFormat("ccc, d MMM")}
                  </span>{" "}
                  <i />{" "}
                  <span>
                    {day.toFormat("HH:mm")}{" "}
                    {s.zone === "Europe/Moscow" ? "МСК" : s.zone}
                  </span>
                </small>
                <h1 tabIndex={-1} ref={heading}>
                  {screens[page]}
                </h1>
              </div>
              {["today", "week", "students", "ledger"].includes(page) && (
                <button type="button" className="primary" onClick={primary}>
                  <Plus />
                  {!s.cards.length ? "Добавить ученика" : action}
                </button>
              )}
            </header>
            {error && !modal.type && (
              <div className="error" role="alert">
                {error}{" "}
                <button
                  type="button"
                  onClick={() => {
                    warn("");
                    load();
                  }}
                >
                  Обновить
                </button>
              </div>
            )}
            {page === "today" ? (
              <StudioDay look={look} />
            ) : page === "week" ? (
              <Schedule calendar={calendar} />
            ) : page === "students" ? (
              <Roster />
            ) : page === "requests" ? (
              <Requests />
            ) : page === "ledger" ? (
              <Ledger />
            ) : page === "settings" ? (
              <SettingsView look={look} choose={choose} />
            ) : (
              <Chats data={s} />
            )}
            <footer className="studio-foot">
              <a href="/studio">
                Конструктор сайта <ArrowUpRight size={16} />
              </a>
              <a href="/account">Аккаунт и тариф</a>
              <button
                type="button"
                onClick={() => {
                  warn("");
                  load();
                }}
              >
                <RefreshCw size={16} />
                Обновить
              </button>
            </footer>
          </main>
        </div>
        {modal.type === "finder" ? (
          <Finder />
        ) : modal.type === "family" && full ? (
          <FamilyDialog data={s} student={modal.id} />
        ) : modal.type ? (
          <Modal key={modal.type + modal.id} {...modal} />
        ) : null}
        {info && (
          <div className="toast" role="status">
            {info}
          </div>
        )}
      </div>
    </App.Provider>
  );
}

function Chats({ data: s }: { data: Dashboard }) {
  const { show } = useApp();
  const order = (id: string) => s.last.find((a) => a.student === id);
  const cards = s.cards
    .slice()
    .sort((a, b) =>
      (order(b.student)?.created_at || "").localeCompare(
        order(a.student)?.created_at || "",
      ),
    );
  return (
    <section className="panel stack">
      {!cards.length && (
        <>
          <p>
            Создайте карточку ученика, чтобы открыть чат и пригласить семью.
          </p>
          <button className="primary" onClick={() => show("student")}>
            Добавить ученика
          </button>
        </>
      )}
      {cards.map((c) => (
        <button
          type="button"
          className="crm-chat-item"
          onClick={() => show("family", c.student)}
          key={c.student}
        >
          <Avatar name={c.name} />
          <span>
            <b>{c.name}</b>
            <small>
              {order(c.student)?.body || "Пригласить ученика или родителя"}
            </small>
          </span>
          <MessageCircle />
        </button>
      ))}
    </section>
  );
}
