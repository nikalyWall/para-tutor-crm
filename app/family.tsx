"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Clock3,
  MessageCircle,
  RefreshCw,
  Send,
} from "lucide-react";
import { Brand, uid, useApp } from "./common";
import { RoleStart, displayCode } from "./roles";
import {
  AccountExit,
  AccessPanel,
  Privacy,
  JoinDecision,
} from "./access-panel";
import { CopyLink } from "./personal";
import {
  local,
  duration,
  type Branding,
  meetingName,
  type Meeting,
} from "../lib/shared";
import { sampleAccess, familyURL } from "../lib/navigation";

type Message = {
  message: string;
  body: string;
  sender: "parent" | "teacher";
  sent: string;
  seen: boolean;
};
type Conversation = {
  feedback: string;
  updated: string | null;
  messages: Message[];
  zone: string;
  child: string;
  tutor: string;
};
type Entry = {
  meeting?: Meeting | null;
  id: string;
  status: string;
  subject: string;
  begins: string;
  ends: string;
  fact: number;
  minutes: number;
  reply: string;
  proposal: string;
};
type FamilyData = Conversation &
  Omit<Branding, "homework"> & {
    scoped?: boolean;
    profileCode?: string;
    lessons: Entry[];
    now: string;
    homework?: string;
    subject: string;
  };
const invalid =
  "Ссылка на кабинет не работает. Попросите преподавателя прислать новую.";
function useThread(student?: string) {
  const [s, set] = useState<FamilyData>();
  const [error, warn] = useState("");
  const [pending, wait] = useState(false);
  const serial = useRef(0);
  const running = useRef(false);
  const [stamp, time] = useState("");
  async function refresh(
    payload?:
      { body: string; key: string } | { note: string; version: string | null },
  ) {
    if (running.current) return;
    if (payload) {
      running.current = true;
      wait(true);
    }
    const seq = ++serial.current;
    try {
      if (
        !student &&
        !location.hash &&
        ((navigator as Navigator & { standalone?: boolean }).standalone ||
          matchMedia("(display-mode: standalone)").matches)
      ) {
        try {
          const saved = localStorage.getItem("para.parentDevice");
          if (saved) history.replaceState(null, "", familyURL(saved));
        } catch {}
      }
      const access = sampleAccess();
      if (!access) {
        warn(invalid);
        set(undefined);
        return;
      }
      const r = await fetch("/api", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: payload
            ? "note" in payload
              ? "familyProgress"
              : "familySend"
            : "familyState",
          student,
          access,
          read: document.visibilityState === "visible",
          ...payload,
        }),
      });
      const data = await r.json();
      if (seq !== serial.current) return;
      if (!r.ok) {
        if ([401, 403, 404].includes(r.status)) {
          warn(invalid);
          set(undefined);
        } else warn(data.error || "Обновите страницу.");
        return;
      }
      if (!student) {
        try {
          localStorage.setItem("para.parentDevice", access);
        } catch {}
      }
      set(data);
      warn("");
      time(
        new Date().toLocaleTimeString("ru-RU", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      return true;
    } catch {
      if (seq === serial.current)
        warn("Нет связи. Проверьте сеть и обновите данные.");
    } finally {
      if (payload) {
        running.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    const load = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const reload = () => location.reload();
    load();
    const timer = setInterval(load, 12000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("focus", load);
    window.addEventListener("hashchange", reload);
    return () => {
      ++serial.current;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("focus", load);
      window.removeEventListener("hashchange", reload);
    };
  }, [student]);
  return { s, error, refresh, pending, stamp };
}
function Chat({
  thread,
  teacher = false,
}: {
  thread: ReturnType<typeof useThread>;
  teacher?: boolean;
}) {
  const { s, error, pending, refresh } = thread;
  const [body, edit] = useState("");
  const key = useRef("");
  const container = useRef<HTMLDivElement>(null);
  const count = s?.messages.length || 0;
  useEffect(() => {
    const el = container.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s?.messages.at(-1)?.message]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim() || pending) return;
    if (!key.current) key.current = uid();
    if (await refresh({ body: body.trim(), key: key.current })) {
      edit("");
      key.current = "";
    }
  }
  if (!s) return <p>{error || "Открываем чат…"}</p>;
  return (
    <section className="panel stack family-chat" id="chat">
      <div className="spread">
        <div>
          <h2>{teacher ? "Чат с родителем" : "Чат с преподавателем"}</h2>
          <small>{teacher ? s.child : s.tutor}</small>
        </div>
        <button
          className="round"
          onClick={() => refresh()}
          aria-label="Обновить сообщения"
        >
          <RefreshCw />
        </button>
      </div>
      {!teacher && (s.telegram || s.vk) && (
        <div className="actions">
          {s.telegram && (
            <a
              href={s.telegram}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Telegram <ArrowUpRight />
            </a>
          )}
          {s.vk && (
            <a href={s.vk} target="_blank" rel="noreferrer" className="btn">
              ВКонтакте <ArrowUpRight />
            </a>
          )}
        </div>
      )}
      {count ? (
        <div
          className="family-messages"
          ref={container}
          role="log"
          aria-label="Сообщения"
        >
          {s.messages.map((m) => {
            const mine = m.sender === (teacher ? "teacher" : "parent");
            return (
              <div key={m.message} className={mine ? "sent" : ""}>
                <span>{m.body}</span>
                <small>
                  {mine ? "Вы" : teacher ? "Родитель" : s.tutor} ·{" "}
                  {local(m.sent, s.zone).toFormat("dd.MM, HH:mm")}
                </small>
              </div>
            );
          })}
        </div>
      ) : (
        <p>
          {teacher
            ? "Здесь можно обсудить занятия с родителем."
            : "Спросите, как прошёл урок, или предупредите об отсутствии."}
        </p>
      )}
      <form className="stack" onSubmit={submit}>
        <textarea
          aria-label="Сообщение"
          maxLength={1500}
          placeholder="Ваше сообщение"
          value={body}
          disabled={pending}
          onChange={(e) => {
            key.current = "";
            edit(e.target.value);
          }}
        />
        {error && <small role="alert">{error}</small>}
        <button className="primary" disabled={!body.trim() || pending}>
          <Send />
          {pending ? "Отправляем…" : "Отправить"}
        </button>
      </form>
      <small>
        Демо-чат внутри «Пары». Пишите только учебные сообщения. Их видят
        участники этого диалога и владельцы полной ссылки.
      </small>
    </section>
  );
}

export function TeacherFamily() {
  const { s, load } = useApp();
  const [chosen, pick] = useState("");
  const c =
    s.cards.find((x) => x.student === chosen) ||
    s.cards.find((x) => x.joins?.length) ||
    s.cards.find((x) => x.unread) ||
    s.cards[0];
  useEffect(() => {
    if (!chosen && c) pick(c.student);
  }, [chosen, c]);
  if (!c || (!c.family && !s.personal?.scoped))
    return <p>Добавьте ученика, чтобы открыть чат с его родителем.</p>;
  return (
    <div className="dash family-teacher">
      <section className="panel stack">
        <h2>
          {s.personal?.scoped ? "Доступ к кабинетам" : "Кабинет родителя"}
        </h2>
        <label>
          Ученик
          <select value={c.student} onChange={(e) => pick(e.target.value)}>
            {s.cards.map((x) => (
              <option key={x.student} value={x.student}>
                {x.name}
                {x.joins?.length ? " · Запрос доступа" : ""}
                {x.unread ? " · " + x.unread + " новых" : ""}
              </option>
            ))}
          </select>
        </label>
        {c.profileCode && (
          <>
            <div className="code-box">
              <small>Код ученика</small>
              <b data-child-code>{displayCode(c.profileCode)}</b>
              <CopyLink url={displayCode(c.profileCode)}>
                Скопировать код ученика
              </CopyLink>
            </div>
            <small>
              Ученик и родитель вводят этот код при регистрации. Сверьте номер
              запроса перед подтверждением.
            </small>
            <button onClick={() => load().catch(() => {})}>
              Обновить запросы
            </button>
            {c.joins?.map((j) => (
              <JoinDecision
                key={j.number}
                student={c.student}
                number={j.number}
                role={j.role}
                refresh={load}
              />
            ))}
          </>
        )}
        {c.family ? (
          <>
            <p>
              Владелец ссылки увидит посещаемость и переписку только по этому
              ученику. Передайте её лично родителю.
            </p>
            <CopyLink key={c.student} url={familyURL(c.family)}>
              Скопировать ссылку для родителя
            </CopyLink>
            <a
              className="link"
              href={familyURL(c.family)}
              target="_blank"
              rel="noreferrer"
            >
              Посмотреть глазами родителя <ArrowUpRight />
            </a>
          </>
        ) : (
          <AccessPanel key={c.student} student={c.student} />
        )}
      </section>
      <TeacherThread key={c.student} student={c.student} />
    </div>
  );
}
function TeacherThread({ student }: { student: string }) {
  const t = useThread(student);
  const [saved, done] = useState(false);
  const [draft, edit] = useState<{ note: string; version: string | null }>();
  return (
    <div className="stack">
      {t.s && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (draft && (await t.refresh(draft))) {
              edit(undefined);
              done(true);
            }
          }}
        >
          <h2>Успехи ученика</h2>
          <label>
            Комментарий для родителя
            <textarea
              maxLength={1000}
              placeholder="Что уже получается и что стоит повторить"
              value={draft?.note ?? t.s.feedback}
              onChange={(e) => {
                done(false);
                edit({
                  note: e.target.value,
                  version: draft ? draft.version : t.s!.updated,
                });
              }}
            />
          </label>
          <button disabled={!draft || t.pending}>Сохранить комментарий</button>
          {saved && <small role="status">Комментарий сохранён</small>}
          {t.error && <p role="alert">{t.error}</p>}
        </form>
      )}
      <Chat thread={t} teacher />
    </div>
  );
}

function status(l: Entry, now: number) {
  if (l.status === "done") return "Посещено";
  if (l.status === "absent") return "Пропуск";
  if (l.status === "cancel") return "Отменено";
  if (l.status === "request") return "Заявка";
  if (Date.parse(l.ends) <= now) return "Ждём отметку";
  if (Date.parse(l.begins) <= now) return "По расписанию сейчас";
  return "Запланировано";
}
export function Parent() {
  const thread = useThread();
  const { s, error, stamp, refresh } = thread;
  useEffect(() => {
    if (!s) return;
    document.documentElement.dataset.kit = s.theme;
    document.title = s.brand + " · Кабинет родителя";
    return () => {
      delete document.documentElement.dataset.kit;
    };
  }, [s?.theme, s?.brand]);
  if (!s && error && !sampleAccess()) return <RoleStart />;
  if (!s)
    return (
      <main className="centered">
        <div className="panel stack">
          <h1>Кабинет родителя</h1>
          <p>{error || "Загружаем занятия…"}</p>
          {error && <button onClick={() => refresh()}>Обновить</button>}
          {error && sampleAccess().startsWith("device-") && (
            <a href="/account#login">Повторить вход</a>
          )}
        </div>
      </main>
    );
  const now = Date.parse(s.now);
  const next = s.lessons
    .filter((l) => l.status === "planned" && Date.parse(l.ends) > now)
    .reverse();
  const history = s.lessons.filter(
    (l) => l.status !== "request" && !next.includes(l),
  );
  const done = history.filter((l) => l.status === "done").length;
  const missed = history.filter((l) => l.status === "absent").length;
  const waiting = history.filter((l) => l.status === "planned").length;
  const fmt = (l: Entry) =>
    local(l.begins, s.zone).toFormat("d MMMM, HH:mm") +
    "–" +
    local(l.ends, s.zone).toFormat("HH:mm");
  const current = next[0];
  return (
    <main className="parent-home">
      <header className="spread">
        <Brand brand={s.brand} href={familyURL(sampleAccess())} />
        <a
          className="link"
          href={familyURL(sampleAccess())}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("chat")?.scrollIntoView();
          }}
        >
          <MessageCircle />
          Чат
        </a>
      </header>
      {s.scoped && (
        <>
          {s.profileCode && (
            <small>Мой код · {displayCode(s.profileCode)}</small>
          )}
          <AccountExit />
          <Privacy />
        </>
      )}
      {location.hash.endsWith("&from=hub") && window.history.length > 1 && (
        <button className="text" onClick={() => window.history.back()}>
          ← К выбору кабинета
        </button>
      )}
      <div className="family-intro">
        <div>
          <small>Кабинет родителя · Демо</small>
          <h1>{s.child}</h1>
        </div>
        <button className="text" onClick={() => refresh()}>
          <RefreshCw size={16} />
          Обновлено в {stamp}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="family-grid">
        <div className="stack">
          <section className="family-next">
            <img
              className="family-flower"
              alt=""
              width="136"
              height="94"
              src="/bloom.webp"
            />
            <span>
              <Clock3 />
              {current && Date.parse(current.begins) <= now
                ? "По расписанию сейчас"
                : "Ближайшее занятие"}
            </span>
            <h2>{current ? fmt(current) : "Новых занятий пока нет"}</h2>
            <div>
              {current?.subject || s.subject} · {s.tutor}
              {current?.meeting && " · " + meetingName(current.meeting)}
            </div>
            {current?.proposal && (
              <p>
                Предложен перенос на{" "}
                {local(current.proposal, s.zone).toFormat("d MMMM, HH:mm")}.
                Время пока не изменилось.
              </p>
            )}
          </section>
          <section className="panel stack">
            <h2>Как идут занятия</h2>
            <b>
              {done
                ? "Время занятий · " +
                  duration(
                    history
                      .filter((l) => l.status === "done")
                      .reduce((n, l) => n + l.fact, 0),
                  )
                : "Пока нет проведённых занятий"}
            </b>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {s.feedback ||
                "Здесь появится комментарий репетитора об успехах ребёнка."}
            </p>
            {s.feedback && s.updated && (
              <small>
                {s.tutor} · {local(s.updated, s.zone).toFormat("d MMMM, HH:mm")}
              </small>
            )}
          </section>
          <section className="panel stack attendance">
            <h2>Посещаемость</h2>
            <div className="family-counts">
              <div>
                <b>{done}</b>Посещено
              </div>
              <div>
                <b>{missed}</b>Пропущено
              </div>
              <div>
                <b>{waiting}</b>Без отметки
              </div>
            </div>
            <small>
              Пропуск учитывается только после отметки преподавателя. Отменённые
              уроки не считаются пропусками.
            </small>
            {history.map((l) => (
              <div key={l.id} className="family-row">
                <div>
                  <b>{fmt(l)}</b>
                  <small>
                    {l.subject}
                    {l.meeting && " · " + meetingName(l.meeting)}
                    {l.status === "done" ? " · " + duration(l.fact) : ""}
                  </small>
                </div>
                <strong data-status={l.status}>{status(l, now)}</strong>
              </div>
            ))}
            {!history.length && (
              <p>Здесь появятся отметки после первого урока.</p>
            )}
          </section>
          {next.length > 1 && (
            <section className="panel stack">
              <h2>Дальше по расписанию</h2>
              {next.slice(1).map((l) => (
                <div key={l.id} className="family-row">
                  <b>{fmt(l)}</b>
                  <span>
                    {l.subject}
                    {l.meeting && " · " + meetingName(l.meeting)}
                  </span>
                </div>
              ))}
            </section>
          )}
          <small>
            Учебная дата — {local(s.now, s.zone).toFormat("d MMMM, HH:mm")}.
            Часовой пояс — {s.zone === "Europe/Moscow" ? "Москва" : s.zone}.
          </small>
        </div>
        <div className="stack">
          <Chat thread={thread} />
          {s.homework !== undefined && (
            <section className="panel stack">
              <h2>Домашнее задание</h2>
              <p>{s.homework || "Преподаватель пока не оставил задание."}</p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
