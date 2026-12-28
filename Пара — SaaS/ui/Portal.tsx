"use client";
import { EmotionCat } from "../app/EmotionCat";
import { useEffect, useState, useRef } from "react";
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  Clock3,
  MessageCircle,
  RefreshCw,
  Settings,
  Wallet,
  ArrowUpRight,
} from "lucide-react";
import {
  local,
  money,
  meetingName,
  duration,
  type Meeting,
} from "../lib/shared";
import { post, message, ApiError } from "../lib/client";
import { Logo, Sheet, Exit, Alert } from "./Basics";
import { RegisterApp, InstallButton } from "./Install";
import { BotPanel, Thread } from "./FamilyTools";
import { Times } from "./Times";
import "./portal.css";
type Entry = {
  id: string;
  subject: string;
  begins: string;
  ends: string;
  minutes: number;
  fact: number;
  cost: number;
  status: string;
  meeting: Meeting;
  reply: string;
  proposal: string | null;
  proposed_by_me: boolean;
  place: string;
  version: number;
};
type Data = {
  workspace: string;
  student: string;
  teacher: string;
  role: "student" | "parent";
  subject: string;
  now: string;
  zone: string;
  homework: string;
  lessons: Entry[];
  payments: { amount: number; paid: string }[];
  options: Meeting[];
  starts: string[];
  minutes: number;
  amount: number;
  botReady: boolean;
  linked: boolean;
};
type Popup = "settings" | "book" | "move" | "cancel" | "balance" | "history";
export function Portal({ initial }: { initial: Data }) {
  const [s, set] = useState(initial);
  const [modal, toggle] = useState<Popup | null>(null),
    [active, choose] = useState<Entry>();
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [notice, notify] = useState("");
  const [start, pick] = useState(""),
    [meeting, mode] = useState(s.options[0]);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const student = s.role === "student";
  const fmt = (iso: string) =>
    local(iso, s.zone).toFormat("ccc, d MMMM в HH:mm");
  const time = Date.parse(s.now);
  const ahead = s.lessons
    .filter(
      (v) =>
        ["planned", "request"].includes(v.status) && Date.parse(v.ends) > time,
    )
    .reverse();
  const history = s.lessons.filter(
    (l) => !ahead.includes(l) && !["expired", "declined"].includes(l.status),
  );
  const settled = history.filter((l) => l.status === "done");
  const missed = history.filter((l) => l.status === "absent").length;
  const cost = settled.reduce((sum, l) => sum + l.cost, 0);
  const paid = s.payments.reduce((sum, p) => sum + p.amount, 0);
  function open(which: Popup | null, l?: Entry) {
    if (busy) return;
    toggle(which);
    warn("");
    choose(l);
    pick("");
    mode(s.options[0]);
  }
  function toast(text: string) {
    notify(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3500);
  }
  function problem(e: unknown) {
    if (e instanceof ApiError && [401, 403].includes(e.status)) {
      location.reload();
      return;
    }
    warn(message(e));
  }
  async function load() {
    try {
      const data = await post<Data>("portal", {}, "family");
      if (
        data.workspace !== s.workspace ||
        data.role !== s.role ||
        data.student !== s.student ||
        data.teacher !== s.teacher
      ) {
        location.reload();
        return;
      }
      set(data);
    } catch (e) {
      problem(e);
    }
  }
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden && !busy && !modal) load();
    };
    const t = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [busy, modal]);
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener("pageshow", reset);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  async function act(action: string, note: string, l?: Entry) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await post(
        action,
        {
          id: l?.id,
          version: l?.version,
          start,
          meeting,
          workspace: s.workspace,
        },
        "family",
      );
      toggle(null);
      await load();
      toast(note);
    } catch (e) {
      problem(e);
      if (e instanceof ApiError && e.status === 409) await load();
    } finally {
      wait(false);
    }
  }
  function row(l: Entry) {
    const request = l.status === "request";
    return (
      <article className="w-card f-lesson" key={l.id}>
        <div className="w-flex spread wrap">
          <span className="f-date">
            <Clock3 />
            {fmt(l.begins)}
          </span>
          <span className="w-hint">
            {request
              ? "Ожидает подтверждения"
              : l.reply === "yes"
                ? "Подтверждено"
                : "В расписании"}
          </span>
        </div>
        <h2>{l.subject}</h2>
        <p>
          {meetingName(l.meeting)} · {duration(l.minutes)}
        </p>
        {!!l.place && (
          <p>
            {/^https:\/\//i.test(l.place) && l.meeting === "online" ? (
              <a
                href={l.place}
                target="_blank"
                rel="noopener noreferrer"
                className="w-link"
              >
                Открыть урок <ArrowUpRight />
              </a>
            ) : (
              l.place
            )}
          </p>
        )}
        {l.proposal && (
          <div className="f-offer">
            <p>
              {l.proposed_by_me
                ? "Предложили перенос"
                : "Предложено другое время"}{" "}
              · {fmt(l.proposal)}
            </p>
            {student && !l.proposed_by_me && (
              <div className="w-flex wrap">
                <button
                  className="w-button bright"
                  disabled={busy}
                  onClick={() => act("move", "Перенос подтверждён", l)}
                >
                  Согласиться
                </button>
                <button
                  className="w-button"
                  disabled={busy}
                  onClick={() => act("keep", "Время сохранено", l)}
                >
                  Оставить как было
                </button>
              </div>
            )}
          </div>
        )}
        {student && (
          <div className="f-actions w-flex wrap">
            {!request && l.reply !== "yes" && !l.proposal && (
              <button
                className="w-button bright"
                disabled={busy}
                onClick={() => act("yes", "Участие подтверждено", l)}
              >
                <Check />
                Подтвердить
              </button>
            )}
            {!l.proposal &&
              s.starts.length > 0 &&
              Date.parse(l.begins) > time && (
                <button className="w-button" onClick={() => open("move", l)}>
                  Перенести
                </button>
              )}
            {Date.parse(l.begins) > time && (
              <button
                className="w-button quiet"
                onClick={() => open("cancel", l)}
              >
                Отменить
              </button>
            )}
          </div>
        )}
      </article>
    );
  }
  return (
    <main className="work">
      <RegisterApp role="learn" enabled />
      <div className="family">
        <header className="w-flex spread">
          <Logo />
          <div className="w-flex">
            <a href="#chat" className="w-icon" aria-label="К чату">
              <MessageCircle />
            </a>
            <button
              className="w-icon"
              aria-label="Обновить"
              onClick={() => {
                warn("");
                load();
              }}
            >
              <RefreshCw />
            </button>
            <button
              className="w-icon"
              aria-label="Настройки"
              onClick={() => open("settings")}
            >
              <Settings />
            </button>
          </div>
        </header>
        <div className="f-name">
          <div>
            <p>{student ? "Кабинет ученика" : "Кабинет родителя"}</p>
            <h1>{s.student}</h1>
            <p>
              {s.teacher} · {s.subject}
            </p>
          </div>
          <EmotionCat mood="happy" />
        </div>
        {!modal && <Alert error={error} />}
        <div className="f-grid">
          <div className="w-stack">
            <div className="w-flex spread wrap">
              <h2>
                <CalendarDays /> Занятия
              </h2>
              {student && s.starts.length > 0 && (
                <button className="w-button" onClick={() => open("book")}>
                  <CalendarPlus />
                  Записаться
                </button>
              )}
            </div>
            <p className="w-hint">
              Время преподавателя ·{" "}
              {s.zone === "Europe/Moscow" ? "Москва" : s.zone}
            </p>
            {ahead.length ? (
              ahead.map(row)
            ) : (
              <p className="w-card">Пока нет запланированных уроков.</p>
            )}
            <section className="w-card w-stack">
              <h2>Посещаемость</h2>
              <p>
                Проведено занятий · {settled.length}
                <br />
                Пропуски · {missed}
              </p>
              <button
                className="w-link"
                type="button"
                onClick={() => open("history")}
              >
                Дневник занятий <ArrowUpRight />
              </button>
            </section>
          </div>
          <div className="w-stack">
            <section className="w-card w-stack">
              <h2>
                <BookOpen /> Домашнее задание
              </h2>
              <p className="f-task">
                {s.homework || "Преподаватель пока не добавил задание."}
              </p>
            </section>
            <section className="w-card w-stack">
              <h2>
                <Wallet /> Расчёты
              </h2>
              <p>
                {cost > paid
                  ? "Осталось оплатить " + money(cost - paid)
                  : paid > cost
                    ? "Аванс " + money(paid - cost)
                    : "Долга нет"}
              </p>
              <button className="w-link" onClick={() => open("balance")}>
                История оплат <ArrowUpRight />
              </button>
            </section>
            <div className="w-card" id="chat">
              <Thread who={s.role} workspace={s.workspace} />
            </div>
          </div>
        </div>
      </div>
      {modal && (
        <Sheet
          title={
            {
              settings: "Настройки",
              move: "Предложить перенос",
              cancel: "Отменить запись?",
              book: "Записаться на урок",
              balance: "История оплат",
              history: "Дневник занятий",
            }[modal]
          }
          close={() => open(null)}
        >
          <Alert error={error} />
          {modal === "settings" && (
            <>
              <InstallButton />
              {student && (
                <BotPanel
                  workspace={s.workspace}
                  available={s.botReady}
                  connected={s.linked}
                  family
                  reload={load}
                />
              )}
              <p className="w-hint">
                Для повторного входа потребуется новое приглашение
                преподавателя.
              </p>
              <Exit family workspace={s.workspace} />
            </>
          )}
          {modal === "cancel" && active && (
            <>
              <p>
                {active.subject} · {fmt(active.begins)}. Время снова станет
                свободным.
              </p>
              <button
                className="w-button danger"
                disabled={busy}
                onClick={() => act("cancel", "Запись отменена", active)}
              >
                Отменить запись
              </button>
            </>
          )}
          {(modal === "book" || modal === "move") && (
            <>
              <p>
                {modal === "book"
                  ? s.subject +
                    " · " +
                    duration(s.minutes) +
                    " · " +
                    money(s.amount)
                  : "Урок останется в расписании до подтверждения переноса."}
              </p>
              <Times
                starts={s.starts}
                start={start}
                pick={pick}
                zone={s.zone}
                meeting={meeting}
                onMeeting={mode}
                options={modal === "book" ? s.options : undefined}
              />
              {modal === "book" && (
                <p className="w-hint">
                  Резерв действует 30 минут. Преподаватель подтвердит заявку.
                </p>
              )}
              <button
                className="w-button bright"
                disabled={busy || !start}
                onClick={() =>
                  modal === "move"
                    ? act("propose", "Время предложено", active)
                    : act("apply", "Заявка отправлена")
                }
              >
                {modal === "move" ? "Предложить время" : "Отправить заявку"}
              </button>
            </>
          )}
          {modal === "balance" && (
            <>
              <p>
                За проведённые занятия · {money(cost)}
                <br />
                Получено · {money(paid)}
              </p>
              {s.payments.map((p, i) => (
                <div key={i} className="w-flex spread">
                  <span>{local(p.paid, s.zone).toFormat("d MMMM yyyy")}</span>
                  <strong>{money(p.amount)}</strong>
                </div>
              ))}
              {!s.payments.length && <p className="w-hint">Оплат пока нет.</p>}
            </>
          )}
          {modal === "history" && (
            <>
              {!history.length && <p>Здесь появится история занятий.</p>}
              {history.map((l) => (
                <div key={l.id} className="f-log">
                  <b>
                    {fmt(l.begins)} · {l.subject}
                  </b>
                  <p>
                    {l.status === "done"
                      ? "Проведено · " +
                        duration(l.fact) +
                        " · " +
                        money(l.cost)
                      : l.status === "absent"
                        ? "Пропуск"
                        : l.status === "cancel"
                          ? "Отменено"
                          : "Без отметки"}
                  </p>
                </div>
              ))}
            </>
          )}
        </Sheet>
      )}
      {notice && (
        <div className="f-toast" role="status">
          {notice}
        </div>
      )}
    </main>
  );
}
