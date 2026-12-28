"use client";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Plus,
  ChevronRight,
  Clock3,
} from "lucide-react";
import { Brand, Avatar } from "../common";
import { Preferences, CopyLink } from "../personal";
import {
  personalURL,
  profilesUrl,
  currentZone,
  familyURL,
} from "../../lib/navigation";
import {
  money,
  cost,
  type Branding,
  formats,
  exampleRoom,
} from "../../lib/shared";
import { anna, localExample, type Profile } from "../demo/lesson";
import "./studio.css";

const storage = "para.created.v1";
type Params = Profile &
  Branding & {
    student: string;
    format: string;
    experience: string;
    audience: string;
    bio: string;
  };
type Entry = {
  family: string;
  access: string;
  site: string;
  owner: string;
  title: string;
};
const defaults = (p: Profile): Params => ({
  ...p,
  brand: "Пара",
  student: "Максим Соколов",
  audience: "Школьники и взрослые",
  format: formats[2],
  experience: "6 лет",
  bio: "На первой встрече определим вашу цель и составим план занятий. Можно принести с собой вопросы и задания.",
  progress: true,
  homework: true,
});
const valid = (s: string) =>
  typeof s === "string" && /^[a-f0-9-]{36}\.[a-zA-Z0-9_-]{32,64}$/.test(s);
function list(): Entry[] {
  const stored = JSON.parse(localStorage.getItem(storage) || "[]");
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (x) =>
      x &&
      valid(x.access) &&
      valid(x.site) &&
      valid(x.owner) &&
      valid(x.family) &&
      typeof x.title === "string",
  );
}
async function request(action: string, data: object = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    cache: "no-store",
  });
  const json = await r.json();
  if (!r.ok) throw Error(json.error || "Проверьте соединение и повторите.");
  return json;
}
function readConfig(form: HTMLFormElement): Params {
  const f = new FormData(form);
  const text = (key: string) => String(f.get(key) || "").trim();
  return {
    telegram: text("telegram"),
    vk: text("vk"),
    teacher: text("teacher"),
    student: text("student"),
    subject: text("subject"),
    brand: text("brand"),
    theme: text("theme") as Params["theme"],
    hourly: Number(text("hourly")),
    length: Number(text("length")),
    format: text("format"),
    audience: text("audience"),
    bio: text("bio"),
    experience: text("experience"),
    auto: f.has("auto"),
    progress: f.has("progress"),
    homework: f.has("homework"),
  };
}
function Preview({ p }: { p: Params }) {
  const [active, set] = useState(0);
  const label = ["Сайт", "Учитель", "Ученик", "Родитель"];
  return (
    <section className="kit-preview">
      <div className="kit-tabs">
        {label.map((x, i) => (
          <button
            type="button"
            key={x}
            aria-pressed={i === active}
            onClick={() => set(i)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="kit-sheet">
        <div className="kit-art">
          <div className="brand">
            <i className="book-mark" />
            {p.brand}
          </div>
          <img
            alt=""
            src={
              active === 3
                ? "/bloom.webp"
                : active === 2 ||
                    !/математ|геометр|физик|алгебр/i.test(p.subject)
                  ? "/pencils.webp"
                  : "/bell.webp"
            }
          />
          <div className="kit-head">
            <small>
              {active === 3
                ? "Посещаемость"
                : active === 2
                  ? "Ближайший урок"
                  : active === 1
                    ? "Сегодня · 11:30"
                    : p.format}
            </small>
            <h2>{p.subject || "Ваш предмет"}</h2>
          </div>
        </div>
        <div className="kit-preview-body">
          <div className="inline">
            <Avatar name={active === 1 ? p.student : p.teacher} />
            <div>
              <b>{active === 1 ? p.student : p.teacher}</b>
              <small>
                {active === 1
                  ? "Ученик"
                  : "Преподаватель · опыт " + p.experience}
              </small>
            </div>
          </div>
          {!active && <p>{p.bio}</p>}
          <div className="spread">
            <span className="inline">
              <Clock3 size={17} />
              {p.length} мин
            </span>
            <strong>{money(cost(p.hourly * 100, p.length))}</strong>
          </div>
          <div className="kit-note">
            {active === 0
              ? p.auto
                ? "Запись сразу в расписание"
                : "Запись после подтверждения"
              : active === 1
                ? "Расписание · Заявки · Табель"
                : active === 3
                  ? "Посещения · Чат с преподавателем"
                  : [
                      "Календарь",
                      p.homework && "Задания",
                      p.progress && "Прогресс",
                      "Оплата",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
          </div>
        </div>
      </div>
      <small>
        Предпросмотр. Готовые кабинеты откроются после создания демо.
      </small>
    </section>
  );
}
export default function Studio() {
  const [initial, setup] = useState<Params>();
  const [data, update] = useState(defaults(anna));
  const [code, need] = useState(false);
  const [entries, save] = useState<Entry[]>([]);
  const [ready, setReady] = useState(false);
  const [warning, warn] = useState("");
  const [error, setError] = useState("");
  const [busy, wait] = useState(false);
  const locked = useRef(false);
  const [confirm, ask] = useState("");
  const [view, change] = useState<"form" | "links">("form");
  useEffect(() => {
    if (currentZone() !== "hub") {
      location.replace(profilesUrl(true));
      return;
    }
    const p = defaults(
      location.hash ? localExample(location.hash).lesson.profile : anna,
    );
    setup(p);
    update(p);
    try {
      save(list());
    } catch {
      warn("История недоступна. Сохраните ссылки до закрытия страницы.");
    }
    request("state")
      .then((r) => {
        need(r.trial && !r.remembered);
        setReady(true);
      })
      .catch(() => {
        need(true);
        setReady(true);
      });
  }, []);
  function go(where: "form" | "links") {
    setError("");
    ask("");
    change(where);
    window.scrollTo(0, 0);
  }
  function keep(next: Entry[]) {
    save(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      warn(
        "Браузер не сохраняет историю. Скопируйте ссылки до закрытия страницы.",
      );
    }
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked.current) return;
    locked.current = true;
    wait(true);
    setError("");
    const p = readConfig(e.currentTarget);
    try {
      const r = await request("sampleCreate", {
        ...p,
        code: new FormData(e.currentTarget).get("code"),
      });
      if (
        !valid(r.access) ||
        !valid(r.site) ||
        !valid(r.owner) ||
        !valid(r.family)
      )
        throw Error("Не получили ссылки. Проверьте соединение.");
      setup(p);
      keep([
        {
          family: r.family,
          access: r.access,
          site: r.site,
          owner: r.owner,
          title: p.teacher + " · " + p.subject,
        },
        ...entries,
      ]);
      go("links");
    } catch (err) {
      const msg =
        err instanceof TypeError
          ? "Проверьте соединение и повторите."
          : (err as Error).message;
      if (msg.includes("код доступа")) need(true);
      setError(msg);
    } finally {
      locked.current = false;
      wait(false);
    }
  }
  async function remove(entry: Entry) {
    if (locked.current) return;
    locked.current = true;
    wait(true);
    setError("");
    try {
      await request("sampleRevoke", { owner: entry.owner });
      keep(entries.filter((x) => x.access !== entry.access));
      ask("");
    } catch {
      setError("Не удалось отключить ссылки. Проверьте соединение.");
    } finally {
      locked.current = false;
      wait(false);
    }
  }
  if (!initial)
    return (
      <div className="centered">
        <Brand />
      </div>
    );
  return (
    <main className="studio" data-kit={data.theme}>
      <header className="studio-top spread">
        <Brand href="/profiles" />
        <a className="link" href="/profiles">
          <ArrowLeft />К профилям
        </a>
      </header>
      <div className="studio-title spread">
        <h1>{view === "form" ? "Персональная CRM" : "Мои демо"}</h1>
        {view === "form" ? (
          <button type="button" onClick={() => go("links")}>
            Мои демо · {entries.length} <ChevronRight />
          </button>
        ) : (
          <button type="button" onClick={() => go("form")}>
            <Plus />
            Новое демо
          </button>
        )}
      </div>
      {warning && <p role="status">{warning}</p>}
      {view === "form" ? (
        <>
          <p className="studio-intro">
            Настройте сайт записи и кабинеты преподавателя, ученика и родителя.
            У каждого демо будут свои ученики, занятия и оплаты.
          </p>
          <div className="studio-grid">
            <form
              className="kit-editor"
              onSubmit={create}
              onChange={(e) => {
                update(readConfig(e.currentTarget));
                setError("");
              }}
            >
              <h2>Преподаватель и занятия</h2>
              <div className="kit-pair">
                <label>
                  Имя преподавателя
                  <input
                    name="teacher"
                    required
                    maxLength={60}
                    defaultValue={initial.teacher}
                  />
                </label>
                <label>
                  Предмет
                  <input
                    name="subject"
                    required
                    maxLength={60}
                    defaultValue={initial.subject}
                  />
                </label>
                <label>
                  Ставка, ₽ в час
                  <input
                    name="hourly"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={100000}
                    required
                    defaultValue={initial.hourly}
                  />
                </label>
                <label>
                  Длительность, мин
                  <input
                    name="length"
                    type="number"
                    inputMode="numeric"
                    required
                    min={30}
                    max={90}
                    defaultValue={initial.length}
                  />
                </label>
              </div>
              <details className="kit-details">
                <summary>Описание, формат и аудитория</summary>
                <div className="kit-pair">
                  <label>
                    Опыт
                    <input
                      name="experience"
                      maxLength={45}
                      required
                      defaultValue={initial.experience}
                    />
                  </label>
                  <label>
                    Формат
                    <select name="format" defaultValue={initial.format}>
                      {formats.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                    <small>Для очных занятий в демо — {exampleRoom}.</small>
                  </label>
                </div>
                <label>
                  Для кого
                  <input
                    name="audience"
                    maxLength={85}
                    required
                    defaultValue={initial.audience}
                  />
                </label>
                <label>
                  О занятиях
                  <textarea
                    name="bio"
                    maxLength={650}
                    required
                    defaultValue={initial.bio}
                  />
                </label>
              </details>
              <h2>Сайт и кабинеты</h2>
              <label>
                Ученик для демо
                <input
                  name="student"
                  required
                  maxLength={60}
                  defaultValue={initial.student}
                />
              </label>
              <Preferences value={initial} />
              {code && (
                <label>
                  Код доступа к общей CRM
                  <input
                    type="password"
                    autoComplete="one-time-code"
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    required
                    maxLength={8}
                    placeholder="8 цифр"
                  />
                  <small>
                    Понадобится только вам. Репетитор откроет демо по ссылке.
                  </small>
                </label>
              )}
              {error && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              <button className="primary" disabled={!ready || busy}>
                {busy ? "Создаём кабинеты…" : "Создать демо и получить ссылки"}
              </button>
            </form>
            <Preview p={data} />
          </div>
        </>
      ) : (
        <>
          <p className="studio-intro">
            Здесь хранятся ссылки, созданные в этом браузере. Передавайте полную
            ссылку только репетитору. Изменения в демо общие для всех его
            участников.
          </p>
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {!entries.length && (
            <p>Пока нет сохранённых ссылок. Нажмите «Новое демо».</p>
          )}
          <div className="kit-links">
            {entries.map((e) => (
              <section key={e.access} className="panel stack">
                <h2>{e.title}</h2>
                <div className="kit-destination">
                  <div>
                    <b>Для репетитора</b>
                    <small>Сайт и все кабинеты с правом изменений</small>
                  </div>
                  <a className="link" href={personalURL("hub", e.access)}>
                    Открыть демо <ArrowUpRight />
                  </a>
                </div>
                <CopyLink url={personalURL("hub", e.access)}>
                  Скопировать ссылку на всю CRM
                </CopyLink>
                <div className="kit-destination">
                  <div>
                    <b>Для записи</b>
                    <small>Только гостевая страница</small>
                  </div>
                  <a className="link" href={personalURL("site", e.site)}>
                    Открыть сайт <ArrowUpRight />
                  </a>
                </div>
                <CopyLink url={personalURL("site", e.site)}>
                  Скопировать ссылку на сайт
                </CopyLink>
                <div className="kit-destination">
                  <div>
                    <b>Для родителя</b>
                    <small>Занятия одного ребёнка и чат</small>
                  </div>
                  <a className="link" href={familyURL(e.family)}>
                    Кабинет родителя <ArrowUpRight />
                  </a>
                </div>
                <CopyLink url={familyURL(e.family)}>
                  Скопировать ссылку для родителя
                </CopyLink>
                {confirm === e.access ? (
                  <div className="stack">
                    <p>
                      Все ссылки этого демо перестанут работать. Отменить это
                      действие нельзя.
                    </p>
                    <div className="inline">
                      <button type="button" onClick={() => ask("")}>
                        Отмена
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={busy}
                        onClick={() => remove(e)}
                      >
                        Отключить все ссылки
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="text" onClick={() => ask(e.access)}>
                    Отозвать доступ
                  </button>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
