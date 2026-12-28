"use client";
import { useEffect, useState, useRef } from "react";
import {
  CalendarDays,
  Inbox,
  Users,
  Notebook,
  Settings,
  Sun,
  MessageCircle,
  LogOut,
  Menu,
  X,
  Plus,
  Clock3,
  ArrowUpRight,
  ArrowLeft,
  Repeat2,
  RefreshCw,
  Search,
} from "lucide-react";
import { local, type Slot } from "../lib/shared";
import {
  bookingUrl,
  currentZone,
  zoneOrigin,
  pageAt,
  pagePath,
  profilesUrl,
  bookingReturn,
  sampleAccess,
  personalURL,
  withSample,
} from "../lib/navigation";
import { App, Brand, Avatar, Data, Login, Public, Status, uid } from "./common";
import { TeacherFamily } from "./family";
import { EmotionCat } from "./EmotionCat";
import { useScheduleSelection } from "./Schedule";
import { Finder, SearchKeys, useFinderShortcut } from "./Finder";
import { RoleStart } from "./roles";
import { KitMenu } from "./personal";
import { InstallGuide } from "./install-guide";
import { Today, Student, Schedule, Requests, Roster, Ledger } from "./views";
import { Modal, SettingsPage, Messenger } from "./forms";

async function api(action: string, params: Data = {}) {
  const response = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      action,
      key: uid(),
      ...params,
      ...(sampleAccess() ? { access: sampleAccess() } : {}),
    }),
  });
  const v = await response.json();
  if (!response.ok) {
    if (
      action === "state" &&
      [401, 403].includes(response.status) &&
      sampleAccess().startsWith("device-")
    ) {
      location.replace(zoneOrigin("hub") + "/account#login");
    }
    throw Object.assign(Error(v.error || "Обновите страницу"), {
      status: response.status,
    });
  }
  return v;
}
const tabs = [
  ["today", "Сегодня", Sun],
  ["week", "Расписание", CalendarDays],
  ["requests", "Заявки", Inbox],
  ["students", "Ученики", Users],
  ["ledger", "Табель", Notebook],
  ["family", "Родители", MessageCircle],
  ["settings", "Настройки", Settings],
  ["bot", "Telegram", MessageCircle],
] as const;
export default function CRM() {
  const [s, set] = useState<any>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [msg, toast] = useState(""),
    [network, setNetwork] = useState<"online" | "offline" | "restored">(
      "online",
    );
  const offline = network === "offline";
  function disconnected() {
    setNetwork("offline");
    toast("");
  }
  const path = typeof location === "undefined" ? "" : location.pathname;
  const zone = currentZone();
  const [tab, goTo] = useState(() => pageAt(path)),
    [modal, open] = useState({ type: "", id: "" }),
    [drawer, toggle] = useState(false);
  const running = useRef(false),
    init = useRef(false),
    serial = useRef(0);
  const status = path === "/status",
    pub = path.startsWith("/t/") || (zone === "site" && !status),
    connect = path === "/connect";
  const token =
    typeof location === "undefined"
      ? ""
      : sampleAccess()
        ? new URLSearchParams(location.hash.slice(1)).get("receipt") || ""
        : location.hash.slice(1);
  useEffect(() => {
    const root = document.documentElement;
    if (s?.personal) {
      root.dataset.kit = s.personal.theme;
      document.title = s.personal.brand + " · " + s.personal.subject;
    }
    return () => {
      delete root.dataset.kit;
    };
  }, [s?.personal?.theme, s?.personal?.brand, s?.personal?.subject]);
  const calendar = useScheduleSelection();
  function show(type: string, id = "") {
    if (type === "create" && !id && tab === "week" && calendar.selected) {
      id = calendar.selected;
    }
    fail("");
    open({ type, id });
    toggle(false);
  }
  function go(p: string, day = "") {
    if (p === "week") calendar.openDay(day);
    show("");
    const next = pagePath(p);
    if (location.pathname !== next)
      history.pushState(null, "", withSample(next));
    goTo(p);
    window.scrollTo(0, 0);
  }
  useFinderShortcut(
    s?.me?.role === "teacher" && !pub && !connect && !status && path !== "/profiles" && !busy,
    () => show("finder"),
  );
  useEffect(() => {
    function restore() {
      if (pageAt(location.pathname) === "week") calendar.openDay();
      goTo(pageAt(location.pathname));
      open({ type: "", id: "" });
      fail("");
      toggle(false);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  async function load() {
    const seq = ++serial.current;
    const data = await (pub
      ? api("public", {
          slug: decodeURIComponent(
            path.split("/")[2] || (zone === "site" ? "anna" : ""),
          ),
        })
      : status
        ? api("status", { token })
        : api("state"));
    if (seq === serial.current) {
      if (navigator.onLine)
        setNetwork((state) => (state === "offline" ? "restored" : state));
      set(data);
      if (zone === "teacher" || zone === "student") {
        try {
          if (data.personal?.full)
            localStorage.setItem("para.lastSample", sampleAccess());
          else if (data.me) localStorage.removeItem("para.lastSample");
        } catch {}
      }
      return data;
    }
  }
  async function run(action: string, data: Data = {}, note = "") {
    if (offline && action !== "logout") {
      fail("Нет связи. Проверьте подключение и повторите действие.");
      return;
    }
    if (sampleAccess() && action === "logout") {
      try {
        localStorage.removeItem("para.lastSample");
      } catch {}
      if (s?.personal?.scoped) {
        try {
          await api("accountLogout");
        } catch {
          fail("Не удалось выйти. Повторите попытку.");
          return;
        }
        location.replace(zoneOrigin("hub") + "/account#login");
        return;
      }
      location.replace(zoneOrigin("hub") + "/profiles");
      return;
    }
    if (running.current) return;
    running.current = true;
    wait(true);
    fail("");
    try {
      const split = action === "login" && s?.demo && zone === "hub";
      const result = await api(action, split ? { ...data, split: true } : data);
      if (split && result.ticket) {
        location.assign(
          zoneOrigin(result.role) +
            "/#enter=" +
            encodeURIComponent(result.ticket),
        );
        return result;
      }
      if (["login", "logout", "connect"].includes(action)) {
        location.replace(
          action === "connect"
            ? "/telegram"
            : action === "logout" && s?.demo && zone !== "hub"
              ? profilesUrl(true)
              : action === "login"
                ? pagePath(tab)
                : "/",
        );
        return result;
      }
      if (!["preview", "copy", "bind", "statusBind"].includes(action) && !pub) {
        await load();
        show("");
      }
      if (note) toast(note);
      return result;
    } catch (e: any) {
      if (pub && action === "apply" && e.status === 409 && navigator.onLine) {
        const fresh = await load().catch(() => {
          disconnected();
        });
        // Public ties the warning to the selected time when it disappears.
        // Keep other conflicts (e.g. a format change) visible.
        if (
          !fresh ||
          fresh.slots.some((slot: Slot) => slot.start === data.start)
        )
          fail(e.message);
        return;
      }
      if (e instanceof TypeError) disconnected();
      fail(
        e instanceof TypeError
          ? "Не удалось получить ответ. Проверьте запись после восстановления связи."
          : e.message,
      );
      if (navigator.onLine) load().catch(disconnected);
    } finally {
      running.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    if (
      !location.hash &&
      (path === "/" || pageAt(path) !== "today") &&
      (zone === "teacher" || zone === "student") &&
      ((navigator as Navigator & { standalone?: boolean }).standalone ||
        matchMedia("(display-mode: standalone)").matches)
    ) {
      try {
        const saved = localStorage.getItem("para.lastSample");
        if (saved) history.replaceState(null, "", withSample(path, saved));
      } catch {}
    }
    const original = sampleAccess();
    const onHash = () => {
      if (original !== sampleAccess()) location.reload();
    };
    window.addEventListener("hashchange", onHash);
    if (new URLSearchParams(location.search).get("bot") === "1") {
      history.replaceState(null, "", "/telegram");
      goTo("bot");
    }
    async function start() {
      if (
        (zone === "teacher" || zone === "student") &&
        path === "/" &&
        token.startsWith("enter=")
      ) {
        history.replaceState(null, "", "/");
        await api("enter", { ticket: token.slice(6) });
      }
      if (path === "/mini") {
        const data = new URLSearchParams(location.hash.slice(1)).get(
          "tgWebAppData",
        );
        if (data) await api("mini", { initData: data });
      }
      await load();
    }
    start().catch((e) => fail(e.message));
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    function online() {
      if (!navigator.onLine) disconnected();
      else
        load()
          .then(() => fail(""))
          .catch(disconnected);
    }
    function refresh() {
      if (
        document.visibilityState === "visible" &&
        navigator.onLine &&
        !running.current
      )
        load().catch((e) => {
          if (e instanceof TypeError) disconnected();
        });
    }
    const timer = setInterval(refresh, 20000);
    if (!navigator.onLine) disconnected();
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
    if (!msg && network !== "restored") return;
    const timer = setTimeout(() => {
      toast("");
      setNetwork((state) => (state === "restored" ? "online" : state));
    }, 3100);
    return () => clearTimeout(timer);
  }, [msg, network]);
  const err = error && (
    <div className="error" role="alert">
      {error}
    </div>
  );
  const connectionNotice = (offline || (network === "restored" && !msg)) && (
    <div
      role="status"
      className={`connection ${network}${modal.type ? "" : " toast"}`}
    >
      <EmotionCat mood={offline ? "offline" : "happy"} />
      <span>
        {!offline
          ? "Связь восстановлена"
          : modal.type
            ? "Нет связи. Оставьте форму открытой и отправьте её после подключения."
            : "Нет связи. Данные могут устареть. Автоотправки нет."}
      </span>
      {offline && (
        <button
          type="button"
          onClick={() =>
            load()
              .then(() => fail(""))
              .catch(disconnected)
          }
        >
          Повторить
        </button>
      )}
    </div>
  );
  const notices = (
    <>
      {!modal.type && connectionNotice}
      {msg && !offline && (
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
        {error && (
          <>
            <button onClick={() => location.reload()}>Повторить</button>
            <a
              className="link"
              href={
                sampleAccess()
                  ? zoneOrigin("hub") + "/profiles"
                  : bookingReturn(!!zone).href
              }
            >
              <ArrowLeft /> {bookingReturn(!!zone).label}
            </a>
          </>
        )}
      </div>
    );
  if (zone === "hub" && s.personal) return <KitMenu kit={s.personal} />;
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
          <Brand brand={s.personal?.brand} />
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
  if (
    s.demo &&
    !s.personal &&
    (!s.me || path === "/profiles") &&
    new URLSearchParams(location.search).get("demo") !== "1"
  )
    return <RoleStart />;
  if (!s.me || (s.demo && path === "/profiles"))
    return (
      <>
        {notices}
        <Login
          demo={s.demo}
          trial={s.trial}
          remembered={s.remembered}
          signedIn={!!s.me}
          {...{ run, busy, error }}
        />
      </>
    );
  const teacher = s.me.role === "teacher";
  const page =
    (!teacher && !["today", "settings", "bot"].includes(tab)) ||
    (tab === "family" && !s.personal) ||
    (tab === "bot" && !s.sim)
      ? "today"
      : tab;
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
      (p !== "family" || !!s.personal) &&
      (p !== "bot" || s.sim),
  );
  const count = s.lessons.filter((l: Data) => l.status === "request").length;
  const unread = s.cards.reduce((n: number, c: Data) => n + (c.unread || 0), 0);
  const name = items.find((a) => a[0] === page)?.[1];
  return (
    <App.Provider
      value={{
        s,
        run,
        show,
        go,
        page,
        busy,
        connectionNotice,
        error,
        toast,
        load,
      }}
    >
      {notices}
      <div className={"shell " + (teacher ? "tutor" : "pupil")}>
        <header className="mobile spread">
          <Brand brand={s.personal?.brand} />
          <div className="inline">
            {teacher && <button className="round desk-mobile" aria-label="Быстрый поиск" onClick={()=>show("finder")}><Search/></button>}
            <Avatar name={s.me.name} />
            <button
              className="round"
              aria-label="Меню"
              aria-expanded={drawer}
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
          </div>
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
            <Brand brand={s.personal?.brand} />
            <button
              onClick={() => toggle(false)}
              className="mobile round"
              aria-label="Закрыть"
            >
              <X />
            </button>
          </div>
          <nav aria-label="Разделы">
            {teacher && <button className="desk-sidebar" aria-label="Быстрый поиск" title="Быстрый поиск · ⌘ K или Ctrl K" onClick={()=>show("finder")}><Search/>Поиск <SearchKeys/></button>}
            {items.map(([p, label, Icon]) => (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                className={page === p ? "active" : ""}
                onClick={() => go(p)}
              >
                <Icon />
                {!teacher && p === "today" ? "Мои уроки" : label}
                {p === "requests" && count > 0 && <em>{count}</em>}
                {p === "family" && unread > 0 && <em>{unread}</em>}
              </button>
            ))}
          </nav>
          <div className="sidefoot">
            <InstallGuide teacher={teacher} />

            {teacher && (!s.personal || s.personal.published) && (
              <a
                href={
                  s.personal?.scoped
                    ? personalURL("site", s.personal.site)
                    : bookingUrl(s.demo, s.me.slug, page)
                }
                className="navlink"
              >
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
            {s.demo && !s.personal?.scoped && (
              <a className="navlink switch-profile" href={profilesUrl(s.demo)}>
                <Repeat2 />
                Сменить профиль
              </a>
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
          {page !== "today" && (
            <button
              type="button"
              className="text to-home"
              onClick={() => go("today")}
            >
              <ArrowLeft />
              {teacher ? "К сегодняшним урокам" : "К моим урокам"}
            </button>
          )}
          <div className="pagehead spread">
            <div className={page === "today" ? undefined : "section-heading"}>
              {page !== "today" && (
                <img
                  alt=""
                  width="80"
                  height="56"
                  src={
                    page === "week" || page === "requests"
                      ? "/bell.webp"
                      : page === "students" || page === "family"
                        ? "/bloom.webp"
                        : "/pencils.webp"
                  }
                />
              )}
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
              {!teacher && page === "today" && (
                <button
                  className="primary new-lesson"
                  onClick={() => show("book")}
                >
                  <Plus />
                  Записаться ещё
                </button>
              )}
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
          {teacher && s.waitingJoins > 0 && page !== "family" && (
            <button className="kit-alert" onClick={() => go("family")}>
              Запросы на доступ · {s.waitingJoins}
            </button>
          )}
          {teacher && s.personal && unread > 0 && page !== "family" && (
            <button className="kit-alert" onClick={() => go("family")}>
              <MessageCircle />
              Сообщения от родителей · {unread}
            </button>
          )}
          {!modal.type && err}
          {page === "today" ? (
            teacher ? (
              <Today />
            ) : (
              <Student />
            )
          ) : page === "week" ? (
            <Schedule key={calendar.navigation} calendar={calendar} />
          ) : page === "requests" ? (
            <Requests />
          ) : page === "students" ? (
            <Roster />
          ) : page === "ledger" ? (
            <Ledger />
          ) : page === "family" ? (
            <TeacherFamily />
          ) : page === "bot" ? (
            <Messenger />
          ) : (
            <SettingsPage />
          )}
        </main>
        {teacher && (
          <div
            role="navigation"
            aria-label="Быстрый доступ"
            className="jump tutor-jump"
          >
            {items
              .filter(([key]) =>
                ["today", "week", "requests", "ledger"].includes(key),
              )
              .map(([key, title, Icon]) => (
                <a
                  key={key}
                  href={withSample(pagePath(key))}
                  aria-current={page === key ? "page" : undefined}
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.shiftKey ||
                      e.ctrlKey ||
                      e.altKey ||
                      e.button !== 0
                    )
                      return;
                    e.preventDefault();
                    go(key);
                  }}
                >
                  <Icon />
                  {title}
                  {key === "requests" && count > 0 && <em>{count}</em>}
                </a>
              ))}
          </div>
        )}
        {modal.type === "finder" && teacher ? <Finder /> :
          modal.type && <Modal key={modal.type + modal.id} {...modal} />}
      </div>
    </App.Provider>
  );
}
