"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Layers3,
  Palette,
  Send,
  Globe2,
  ExternalLink,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Monitor,
  Smartphone,
  Undo2,
  Redo2,
  Eye,
  CloudCheck,
  History,
  ArrowUpRight,
  LockKeyhole,
  CalendarDays,
  UserRound,
  Menu,
} from "lucide-react";
import { type Space, type Theme, publicationError, slugify } from "../lib/site";
import { type Plan, plans, planIds, entitled, rub } from "../lib/plans";
import { message, post } from "../lib/client";
import { Logo, Sheet, CopyLink, Alert, Pass, Field } from "./Basics";
import { TeacherSite } from "./TeacherSite";
import { Inspector, type Tab } from "./Inspector";
import { useDraft } from "./useDraft";
import "./builder.css";

type Props = {
  initial: Space | null;
  theme: Theme | null;
  plan: Plan | null;
  contact: boolean;
  pilot: boolean;
};
type WindowKind =
  | "signup"
  | "pricing"
  | "done"
  | "takeDown"
  | "restore"
  | "menu"
  | "upgrade"
  | "conflict"
  | null;
const panels = [
  ["blocks", "Блоки", Layers3],
  ["theme", "Стиль", Palette],
  ["contact", "Запись", Send],
  ["publish", "Сайт", Globe2],
] as const;

export function Builder({
  initial,
  theme,
  plan: requested,
  contact,
  pilot,
}: Props) {
  const ctrl = useDraft(initial, theme, requested);
  const { model: space, draft: s, plan, change } = ctrl;
  const [tab, setTab] = useState<Tab>(contact ? "contact" : "blocks");
  const [selected, setSelected] = useState(contact ? "contact" : "hero");
  const [mobilePanel, setPanel] = useState(contact);
  const [phone, setPhone] = useState(false),
    [preview, setPreview] = useState(false);
  const [modal, setModal] = useState<WindowKind>(null),
    [busy, setBusy] = useState(false);
  const [error, warn] = useState(""),
    [feedback, notify] = useState("");
  const [version, setVersion] = useState(0);
  const [origin, setOrigin] = useState("");
  const [check, setCheck] = useState("");
  const localOnly = /^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(origin);
  const canvas = useRef<HTMLDivElement>(null),
    sidebar = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const promo = space?.slug ? origin + "/t/" + space.slug : "";
  const dirty =
    space?.published !== ctrl.revision || ctrl.state !== "Сохранено";
  function popup(m: WindowKind) {
    if (!busy) {
      warn("");
      setModal(m);
    }
  }
  function note(text: string) {
    if (timer.current) clearTimeout(timer.current);
    notify(text);
    timer.current = setTimeout(() => notify(""), 3500);
  }
  function focus(id: string) {
    requestAnimationFrame(() => {
      const area = canvas.current;
      const el = Array.from(
        area?.querySelectorAll<HTMLElement>("[data-part]") || [],
      ).find((e) => e.dataset.part === id);
      if (!area || !el) return;
      const delta =
        el.getBoundingClientRect().top - area.getBoundingClientRect().top;
      area.scrollTo({
        top: area.scrollTop + delta - 16,
        behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "instant"
          : "smooth",
      });
    });
  }
  function panel(next: Tab, id = "") {
    setSelected(id);
    setTab(next);
    setPanel(true);
    warn("");
    sidebar.current?.scrollTo(0, 0);
    if (next === "contact") focus(s.blocks.at(-1)!.id);
    else if (next === "theme") focus(s.blocks[0].id);
    else if (id) focus(id);
  }
  function select(id: string) {
    panel(id === s.blocks.at(-1)!.id ? "contact" : "blocks", id);
  }
  function move(id: string, by: number) {
    const blocks = [...s.blocks],
      i = blocks.findIndex((b) => b.id === id);
    if (
      !by ||
      i < 1 ||
      i >= blocks.length - 1 ||
      i + by < 1 ||
      i + by >= blocks.length - 1
    )
      return;
    blocks.splice(i + by, 0, ...blocks.splice(i, 1));
    change({ ...s, blocks });
    focus(id);
  }
  async function visit(url: string) {
    try {
      await ctrl.flush();
      location.assign(url);
    } catch (e) {
      warn(message(e));
    }
  }
  function pickPlan() {
    if (space) visit("/account#plans");
    else popup("pricing");
  }
  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    warn("");
    try {
      const name = String(form.name).trim();
      await post("register", {
        ...form,
        plan,
        draft: { ...s, name, slug: s.slug || slugify(name) },
      });
      await ctrl.refresh();
      setModal(null);
      note("Аккаунт создан. Черновик сохранён.");
    } catch (e) {
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function act(action: "publish" | "unpublish" | "restore") {
    if (busy) return;
    if (!space) {
      popup("signup");
      return;
    }
    setBusy(true);
    warn("");
    try {
      if (action === "publish") {
        const issue = publicationError(s, plan);
        if (issue) throw new Error(issue);
      }
      await ctrl.commit(action, version);
      if (action === "publish") setModal("done");
      else {
        setModal(null);
        note(
          action === "restore"
            ? "Версия восстановлена в черновик"
            : "Сайт снят с публикации",
        );
      }
    } catch (e) {
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    setOrigin(location.origin);
    if (contact) focus(s.blocks.at(-1)!.id);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (modal) return;
      if (e.key === "Escape") {
        if (preview) setPreview(false);
        else setPanel(false);
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.code === "KeyS") {
        e.preventDefault();
        ctrl
          .flush()
          .then(() =>
            note(
              space ? "Черновик сохранён" : "Черновик доступен в этой вкладке",
            ),
          )
          .catch(() => {});
        return;
      }
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (!preview && e.code === "KeyZ") {
        e.preventDefault();
        ctrl.undo(e.shiftKey);
      }
    }
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  });
  useEffect(() => {
    setCheck("");
    if (
      !space ||
      tab !== "publish" ||
      !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s.slug)
    )
      return;
    let dead = false;
    const timer = setTimeout(
      () =>
        post("slug", { slug: s.slug, workspace: space.teacher })
          .then((r) => {
            if (!dead)
              setCheck(r.available ? "Адрес доступен" : "Этот адрес уже занят");
          })
          .catch(() => {}),
      300,
    );
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [space, tab, s.slug]);
  const issue = publicationError(s, plan);
  const selectedBlock = s.blocks.find((b) => b.id === selected);
  const openPublish = () => {
    setPreview(false);
    panel("publish");
  };
  const goCRM = () =>
    space && entitled(plan, "crm")
      ? visit("/cabinet/crm")
      : !space && entitled(plan, "crm")
        ? popup("signup")
        : popup("upgrade");
  const displaySite = { ...s, booking: entitled(plan, "booking") && s.booking };
  const auth = () => (space ? visit("/account") : popup("signup"));
  const central = (
    <div className="ed-tools">
      {!preview && (
        <div className="ed-commands">
          <button
            className="w-icon"
            type="button"
            aria-label="Отменить"
            title="Отменить ⌘Z"
            disabled={!ctrl.canUndo}
            onClick={() => ctrl.undo()}
          >
            <Undo2 />
          </button>
          <button
            className="w-icon"
            type="button"
            aria-label="Повторить"
            title="Повторить ⇧⌘Z"
            disabled={!ctrl.canRedo}
            onClick={() => ctrl.undo(true)}
          >
            <Redo2 />
          </button>
        </div>
      )}
      <div className="ed-devices">
        <button
          className="w-icon"
          type="button"
          title="Компьютер"
          aria-label="Компьютер"
          aria-pressed={!phone}
          onClick={() => setPhone(false)}
        >
          <Monitor />
        </button>
        <button
          className="w-icon"
          type="button"
          title="Телефон"
          aria-label="Телефон"
          aria-pressed={phone}
          onClick={() => setPhone(true)}
        >
          <Smartphone />
        </button>
      </div>
    </div>
  );
  return (
    <div className="work">
      <div className="ed-shell" data-preview={preview} data-open={mobilePanel}>
        <header className="ed-bar">
          <div className="w-flex ed-brand">
            {preview ? (
              <button
                className="w-button quiet"
                onClick={() => setPreview(false)}
              >
                <ChevronLeft />В редактор
              </button>
            ) : (
              <>
                <Logo />
                <i />
                <button
                  className="ed-title"
                  type="button"
                  onClick={() => popup("menu")}
                >
                  Мой сайт <ChevronDown />
                </button>
                <span className="ed-saved" role="status">
                  {space && ctrl.state === "Сохранено" && <CloudCheck />}
                  {ctrl.state}
                </span>
              </>
            )}
          </div>
          {central}
          <div className="ed-actions">
            {!preview && (
              <button
                type="button"
                className="w-button quiet ed-show"
                aria-label="Предпросмотр"
                onClick={() => {
                  setPreview(true);
                  setPanel(false);
                }}
              >
                <Eye />
                <span>Просмотр</span>
              </button>
            )}
            <button
              type="button"
              className="w-button bright ed-publish"
              onClick={openPublish}
            >
              {space?.published && !dirty ? "Мой адрес" : "Опубликовать"}
            </button>
            {!preview && (
              <button
                className="w-icon ed-menu"
                type="button"
                aria-label="Меню сайта"
                onClick={() => popup("menu")}
              >
                <Menu />
              </button>
            )}
          </div>
        </header>
        {!preview && (
          <aside className="ed-inspector">
            <nav aria-label="Редактор" className="ed-tabs">
              {panels.map(([key, name, Icon]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={tab === key}
                  onClick={() => panel(key)}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </nav>
            <div className="ed-panel-head">
              <span className="w-hint">{ctrl.state}</span>
              <div className="w-flex">
                <button
                  type="button"
                  aria-label="Отменить правку"
                  className="w-icon"
                  disabled={!ctrl.canUndo}
                  onClick={() => ctrl.undo()}
                >
                  <Undo2 />
                </button>
                <button
                  type="button"
                  aria-label="Вернуть правку"
                  className="w-icon"
                  disabled={!ctrl.canRedo}
                  onClick={() => ctrl.undo(true)}
                >
                  <Redo2 />
                </button>
                <button
                  type="button"
                  className="w-link"
                  onClick={() => setPanel(false)}
                >
                  Готово
                </button>
              </div>
            </div>
            <div className="ed-fields" ref={sidebar}>
              {!modal && error && <Alert error={error} />}
              {tab !== "publish" ? (
                <Inspector
                  key={tab}
                  site={s}
                  selected={selected}
                  select={select}
                  tab={tab}
                  change={change}
                  move={move}
                  plan={plan}
                  signed={!!space}
                  register={() => popup("signup")}
                  upgrade={pickPlan}
                />
              ) : (
                <div className="w-stack">
                  <div className="ed-section">
                    <h2>Публикация</h2>
                    <p className="w-hint">
                      {promo
                        ? dirty
                          ? "На сайте пока предыдущая версия"
                          : "Изменения опубликованы"
                        : "Страница видна только вам"}
                    </p>
                  </div>
                  {promo && (
                    <>
                      <CopyLink url={promo} open />
                      <button
                        type="button"
                        className="w-link"
                        onClick={() => popup("takeDown")}
                      >
                        Снять с публикации
                      </button>
                    </>
                  )}
                  <div className="ed-section">
                    <Field
                      title="Адрес сайта"
                      value={s.slug}
                      placeholder="anna-math"
                      maxLength={40}
                      onChange={(e) => {
                        warn("");
                        change(
                          {
                            ...s,
                            slug: e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, ""),
                          },
                          "slug",
                        );
                      }}
                    />
                    <p className="w-hint">
                      {origin}/t/{s.slug || "…"}
                    </p>
                    {check && <p className="w-hint">{check}</p>}
                  </div>
                  {localOnly && (
                    <p className="w-hint">
                      Локальный режим. Ссылка откроется только на этом
                      компьютере.
                    </p>
                  )}
                  {issue && (
                    <div className="ed-issue">
                      <p>{issue}</p>
                      {!issue.includes("адрес") && (
                        <button
                          type="button"
                          className="w-link"
                          onClick={() => {
                            if (/запис|Telegram|ВКонтакте|MAX/.test(issue))
                              panel("contact");
                            else if (/обложке|имя на/.test(issue))
                              select(s.blocks[0].id);
                            else if (/цену/.test(issue))
                              select(
                                s.blocks.find((b) => b.kind === "lesson")?.id ||
                                  "",
                              );
                            else panel("blocks");
                          }}
                        >
                          Исправить <ChevronRight />
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    className="w-button bright"
                    disabled={
                      busy ||
                      (!!space &&
                        (!dirty || !!issue || check === "Этот адрес уже занят"))
                    }
                    onClick={() => act("publish")}
                  >
                    {busy
                      ? "Сохраняем…"
                      : !space
                        ? "Создать аккаунт"
                        : !dirty
                          ? "Опубликовано"
                          : promo
                            ? "Обновить сайт"
                            : "Опубликовать сайт"}
                    <ArrowUpRight />
                  </button>
                  {!space && (
                    <>
                      <p className="w-hint">
                        Сохраните черновик в аккаунте. После этого вы сможете
                        опубликовать сайт.
                      </p>
                      <a className="w-link" href="/login">
                        У меня уже есть аккаунт
                      </a>
                    </>
                  )}
                  {!!space?.releases.length && (
                    <div className="ed-history">
                      <h3>
                        <History /> Версии сайта
                      </h3>
                      {space.releases.map((row) => (
                        <button
                          key={row.revision}
                          type="button"
                          onClick={() => {
                            setVersion(row.revision);
                            popup("restore");
                          }}
                        >
                          <span>
                            {row.title}
                            <small>
                              {new Date(row.created).toLocaleString("ru-RU", {
                                dateStyle: "short",
                                timeStyle: "short",
                              })}
                            </small>
                          </span>
                          <History />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="ed-foot">
              <button onClick={pickPlan} type="button">
                {plans[plan].title} <span>{rub(plans[plan].monthly)}/мес.</span>
              </button>
              <button
                type="button"
                className="w-icon"
                title="Кабинет CRM"
                aria-label="Кабинет CRM"
                onClick={goCRM}
              >
                <CalendarDays />
              </button>
              <button
                type="button"
                className="w-icon"
                title="Аккаунт"
                aria-label="Аккаунт"
                onClick={auth}
              >
                <UserRound />
              </button>
            </div>
          </aside>
        )}
        <main className="ed-stage" ref={canvas}>
          <div className="ed-canvas" data-phone={phone}>
            <TeacherSite
              site={displaySite}
              mode={preview ? "preview" : "edit"}
              selected={selectedBlock?.id}
              onSelect={preview ? undefined : select}
              onMove={move}
            />
          </div>
        </main>
        {!preview && (
          <div className="ed-mobile-tabs">
            {panels.slice(0, 3).map(([key, name, Icon]) => (
              <button key={key} type="button" onClick={() => panel(key)}>
                <Icon />
                {name}
              </button>
            ))}
            <button type="button" onClick={() => setPreview(true)}>
              <Eye />
              Просмотр
            </button>
          </div>
        )}
        {mobilePanel && !preview && (
          <button
            className="ed-dimmer"
            aria-label="Закрыть редактирование"
            type="button"
            onClick={() => setPanel(false)}
          />
        )}
        {ctrl.error && (
          <div className="ed-warning">
            <span>{ctrl.error}</span>
            <button
              className="w-button"
              type="button"
              onClick={() =>
                ctrl.conflict ? popup("conflict") : ctrl.flush().catch(() => {})
              }
            >
              {ctrl.conflict ? "Разобраться" : "Повторить"}
            </button>
          </div>
        )}
        {feedback && (
          <div className="ed-toast" role="status">
            <Check />
            {feedback}
          </div>
        )}
      </div>
      {modal && (
        <Sheet
          close={() => popup(null)}
          title={
            {
              signup: "Сохранить сайт",
              done: "Сайт опубликован",
              pricing: "Выберите тариф",
              upgrade: "Кабинет репетитора",
              restore: "Вернуть версию в черновик?",
              takeDown: "Снять сайт с публикации?",
              menu: "Мой сайт",
              conflict: "Две версии черновика",
            }[modal]
          }
        >
          <Alert error={error} />
          {modal === "signup" && (
            <form className="w-stack" onSubmit={register}>
              <p>
                Создайте аккаунт, чтобы продолжить работу на другом устройстве
                или опубликовать страницу.
              </p>
              <Field
                title="Ваше имя"
                name="name"
                defaultValue={s.name}
                required
                autoComplete="name"
                minLength={2}
                maxLength={65}
              />
              <Field
                title="Электронная почта"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={250}
              />
              <Pass newPass />
              <label className="w-label">
                Тариф
                <select
                  className="w-input"
                  value={plan}
                  onChange={(e) => ctrl.planChange(e.target.value as Plan)}
                >
                  {planIds.map((p) => (
                    <option value={p} key={p}>
                      {plans[p].title} · {rub(plans[p].monthly)}/мес.
                    </option>
                  ))}
                </select>
              </label>
              <p className="w-hint">
                {pilot
                  ? "Локальный пилот. Любой тариф доступен без списаний."
                  : plan === "site"
                    ? "Онлайн-оплата отключена."
                    : "До подтверждения заявки действует тариф «Сайт». Списаний нет."}
              </p>
              <button className="w-button bright" disabled={busy}>
                {busy ? "Сохраняем…" : "Создать аккаунт и сохранить"}
              </button>
              <a className="w-link" href="/login">
                Уже есть аккаунт? Войти
              </a>
            </form>
          )}
          {modal === "pricing" && (
            <>
              <p>
                {pilot
                  ? "В пилоте все тарифы можно попробовать без оплаты."
                  : "Подключение тарифа с CRM по заявке."}
              </p>
              <div className="ed-plans">
                {planIds.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={plan === p}
                    onClick={() => {
                      ctrl.planChange(p);
                      popup(null);
                      note("Выбран тариф «" + plans[p].title + "»");
                    }}
                  >
                    <span>
                      {plans[p].title} {plan === p && <Check />}
                      <b>{rub(plans[p].monthly)}/мес.</b>
                    </span>
                    <small>{plans[p].includes.join(" · ")}</small>
                  </button>
                ))}
              </div>
              <a className="w-link" href="/pricing">
                Сравнить возможности <ChevronRight />
              </a>
            </>
          )}
          {modal === "done" && (
            <>
              <p>
                {localOnly
                  ? "Страница готова к просмотру на этом компьютере. Для отправки ученикам понадобится сервер с публичным адресом."
                  : "Отправьте эту ссылку тем, кто хочет записаться на занятие."}
              </p>
              <CopyLink url={promo} />
              <a
                className="w-button bright"
                href={promo}
                target="_blank"
                rel="noreferrer"
              >
                Открыть сайт <ExternalLink />
              </a>
            </>
          )}
          {modal === "restore" && (
            <>
              <p>
                Текущий черновик заменится выбранной версией. Посетители увидят
                её только после публикации.
              </p>
              <button
                className="w-button bright"
                disabled={busy}
                onClick={() => act("restore")}
              >
                Восстановить черновик
              </button>
            </>
          )}
          {modal === "takeDown" && (
            <>
              <p>
                Страница и запись по ссылке перестанут открываться. Черновик,
                адрес и уже принятые заявки сохранятся.
              </p>
              <button
                className="w-button danger"
                disabled={busy}
                onClick={() => act("unpublish")}
              >
                Снять с публикации
              </button>
            </>
          )}
          {modal === "upgrade" && (
            <>
              <p>
                Расписание, заявки, ученики и учёт оплат доступны на тарифах
                «Сайт и CRM» и «Вся Пара».
              </p>
              <button className="w-button bright" onClick={pickPlan}>
                Посмотреть тарифы
              </button>
            </>
          )}
          {modal === "conflict" && (
            <>
              <p>
                Черновик уже сохранён из другой вкладки. Можно скачать свои
                правки перед загрузкой последней версии.
              </p>
              <a
                className="w-link"
                download="para-draft.json"
                href={
                  "data:application/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(s, null, 2))
                }
              >
                Скачать свои правки
              </a>
              <button
                className="w-button"
                onClick={() =>
                  ctrl
                    .refresh()
                    .then(() => popup(null))
                    .catch((e) => warn(message(e)))
                }
              >
                Загрузить версию с сервера
              </button>
            </>
          )}
          {modal === "menu" && (
            <div className="ed-list">
              <button
                type="button"
                onClick={() => {
                  popup(null);
                  openPublish();
                }}
              >
                <Globe2 />
                Адрес и публикация <ChevronRight />
              </button>
              {promo && (
                <a target="_blank" rel="noreferrer" href={promo}>
                  <ExternalLink />
                  Открыть сайт <ArrowUpRight />
                </a>
              )}
              <button type="button" onClick={goCRM}>
                <CalendarDays />
                Кабинет репетитора{" "}
                {entitled(plan, "crm") ? <ChevronRight /> : <LockKeyhole />}
              </button>
              <button type="button" onClick={pickPlan}>
                <Layers3 />
                Тарифы <ChevronRight />
              </button>
              <button type="button" onClick={auth}>
                <UserRound />
                {space ? "Аккаунт" : "Создать аккаунт"} <ChevronRight />
              </button>
              {!space && (
                <a href="/login">
                  <UserRound />
                  Войти
                  <ChevronRight />
                </a>
              )}
              <a href="/" target="_blank" rel="noreferrer">
                <ArrowUpRight />
                Открыть «Пару»
                <ArrowUpRight />
              </a>
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
