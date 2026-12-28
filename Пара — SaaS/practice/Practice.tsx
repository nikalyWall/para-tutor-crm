"use client";
import { useMemo, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  CalendarDays,
  BookOpen,
  ClipboardList,
  CreditCard,
  Users,
  Download,
  CheckCircle2,
} from "lucide-react";
import { App, Avatar, Dialog, fields, type Data } from "../app/common";
import { EmotionCat } from "../app/EmotionCat";
import { Studio } from "./TrialStudio";
import { Student } from "./Student";
import type { DemoRole, DemoLook } from "../ui/landing/types";
import { useApp, MeetingField, Picker } from "../app/common";
import { useScheduleSelection } from "../app/Schedule";
import { Finder } from "../app/Finder";
import { Attendance, FamilyRequests } from "./Attendance";
import { familyDiary } from "../lib/diary";
import { Modal } from "../app/forms";
import { Requests, Roster, Ledger, Schedule, LessonRow } from "../app/views";
import {
  local,
  money,
  duration,
  lessonFormat,
  type State,
} from "../lib/shared";
import {
  type Session,
  available,
  balance,
  change,
  recordAction,
  restore,
  startDay,
  subjects,
  assignments,
  notes,
  studentView,
} from "./session";
const panes = [
  ["today", "Сегодня", Clock3],
  ["week", "Расписание", CalendarDays],
  ["requests", "Заявки", ClipboardList],
  ["students", "Ученики", Users],
  ["ledger", "Табель", CreditCard],
] as const;
const enter = (cache: string) => {
  try {
    const raw = localStorage.getItem(cache);
    if (raw) {
      const record = JSON.parse(raw);
      return { record, data: restore(record) };
    }
  } catch {}
  return null;
};
type RunState = { record: Session; data: State };
function logo() {
  return (
    <span className="brand">
      <span className="book-mark" aria-hidden="true" />
      <span className="brand-title">Пара</span>
    </span>
  );
}
function Welcome({ begin }: { begin: (index: number) => void }) {
  const [index, choose] = useState(0);
  return (
    <main className="try-start">
      <header>
        {logo()}
        <span>Пробный кабинет репетитора</span>
      </header>
      <div className="try-paper">
        <section>
          <h1>
            Один день
            <br />в «Паре»
          </h1>
          <p>
            Ведите очные и онлайн-уроки в одном расписании. Подтвердите встречу
            и посмотрите, что увидят ученик и родитель.
          </p>
          <label>
            Что вы преподаёте?
            <select
              value={index}
              onChange={(e) => choose(Number(e.target.value))}
            >
              {subjects.map((s, i) => (
                <option value={i} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button className="primary try-open" onClick={() => begin(index)}>
            Начать пробный день <ArrowRight />
          </button>
          <small>Без регистрации · около 5 минут</small>
        </section>
        <div className="try-scene">
          <div className="kitten">
            <EmotionCat mood="happy" />
          </div>
          <div className="try-agenda">
            <div>
              <strong>Расписание Анны</strong>
              <span>Сегодня</span>
            </div>
            {["Максим Соколов", "София Орлова", "Мария Ким"].map((n, i) => (
              <div key={n}>
                <time>{["09:00", "11:00", "14:00"][i]}</time>
                <Avatar name={n} />
                <div>
                  <b>{n}</b>
                  <small>
                    {subjects[index]} · {i === 1 ? "У репетитора" : "Онлайн"}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer>
        Все ученики вымышлены. Действия остаются в этом браузере. Сообщения не
        отправляются. Настоящие контакты не нужны.
      </footer>
    </main>
  );
}
type Show = (kind: string, id?: string) => void;
function TrialCard({
  t,
  id,
  run,
  show,
}: {
  t: State;
  id: string;
  run: Handler;
  show: Show;
}) {
  const c = t.cards.find((a) => a.student === id)!;
  const due = balance(t, id);
  return (
    <Dialog title={c.name}>
      <small>{c.subject} · Учебная карточка</small>
      <div className="spread">
        <b>{due < 0 ? "Аванс" : "К оплате"}</b>
        <b>{money(Math.abs(due))}</b>
      </div>
      <div className="actions">
        <button onClick={() => show("create", id)}>Назначить урок</button>
        <button onClick={() => show("pay", id)}>Внести оплату</button>
      </div>
      <form
        className="stack"
        onSubmit={(e) =>
          run("card", { ...fields(e), student: id }, "Карточка сохранена")
        }
      >
        <label>
          Ставка за час, ₽
          <input
            type="number"
            step="0.01"
            min="0.01"
            max="1000000"
            name="price"
            placeholder={String(t.me.info.price / 100)}
            defaultValue={c.price ? c.price / 100 : ""}
          />
        </label>
        <label>
          Домашнее задание
          <select name="homework" defaultValue={c.homework}>
            <option value="">Не задано</option>
            {assignments.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Личная заметка
          <select name="notes" defaultValue={c.notes}>
            {notes.map((s) => (
              <option key={s} value={s}>
                {s || "Без заметки"}
              </option>
            ))}
          </select>
        </label>
        <small>
          Задание увидят ученик и родитель. Заметка останется у репетитора.
        </small>
        <button className="primary">Сохранить карточку</button>
      </form>
      <h3>Занятия</h3>
      {t.lessons
        .filter((l) => l.student === id)
        .map((l) => (
          <LessonRow l={l} key={l.id} date />
        ))}
    </Dialog>
  );
}
type Handler = (action: string, data?: Data, note?: string) => Promise<any>;
function Family({ s }: { s: State }) {
  const c = s.cards[0];
  const { next, history, requests } = familyDiary(s.lessons, s.now);
  const last = history.find((l) => l.status === "done");
  const current = next[0];
  const stamp = (date: string) =>
    local(date, s.zone).toFormat("ccc, d MMMM в HH:mm");
  return (
    <section className="try-family">
      <div className="stack">
        <section className="panel stack family-summary">
          <div className="spread">
            <h2>Как идут занятия</h2>
            <img src="/bloom.webp" width="70" height="70" alt="" />
          </div>
          <p>
            {last
              ? "Последний урок прошёл " +
                local(last.begins, s.zone).toFormat("d MMMM") +
                " и длился " +
                duration(last.fact).replaceAll(" ", "\u00a0") +
                "."
              : "Здесь появится итог первого проведённого урока."}
          </p>
          <div className="hint">
            <b>
              {current && Date.parse(current.begins) <= Date.parse(s.now)
                ? "Урок идёт"
                : "Следующая встреча"}
            </b>
            <p>
              {current
                ? stamp(current.begins) +
                  " · " +
                  current.subject +
                  " · " +
                  lessonFormat(current)
                : "Пока не назначена"}
            </p>
            {current?.proposal && (
              <p>
                Предложен перенос на {stamp(current.proposal)}. Время пока не
                изменилось.
              </p>
            )}
          </div>
          {next.length > 1 && (
            <details className="att-future">
              <summary>Дальше по расписанию · {next.length - 1}</summary>
              {next.slice(1).map((l) => (
                <div key={l.id} className="att-item">
                  <div>
                    <b>{stamp(l.begins)}</b>
                    <small>
                      {l.subject} · {lessonFormat(l)} · {duration(l.minutes)}
                    </small>
                  </div>
                </div>
              ))}
            </details>
          )}
          <h3>Что потренировать дома</h3>
          <p className="assignment-body">
            {c.homework || "Репетитор пока не задал домашнюю работу."}
          </p>
          <small>Личные заметки репетитора остаются в его кабинете.</small>
        </section>
        <FamilyRequests requests={requests} zone={s.zone} />
      </div>
      <Attendance history={history} zone={s.zone} />
    </section>
  );
}
function Feedback({ passed }: { passed: number }) {
  const [score, setScore] = useState(""),
    [focus, setFocus] = useState("");
  const choices = [
    "Расписание",
    "Очные и онлайн-уроки",
    "Учёт уроков",
    "Заявки",
    "Оплаты",
    "Работа с семьёй",
  ];
  const text = [
    "Пара · отзыв о пробном занятии",
    "Шагов пройдено: " + passed + " из 4",
    "Работать в кабинете: " + score,
    "Доработать в первую очередь: " + focus,
  ].join("\n");
  return (
    <Dialog title="Как прошла проба?">
      <p>
        Ответьте на два вопроса. Файл с отзывом можно передать тому, кто
        пригласил вас попробовать «Пару».
      </p>
      <label>
        Работать в кабинете
        <select value={score} onChange={(e) => setScore(e.target.value)}>
          <option value="">Выберите ответ</option>
          {["Удобно", "Нужно привыкнуть", "Сложно"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Что доработать в первую очередь?
        <select value={focus} onChange={(e) => setFocus(e.target.value)}>
          <option value="">Выберите раздел</option>
          {choices.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {focus && score && (
        <>
          <pre className="try-text">{text}</pre>
          <a
            className="btn primary"
            download="Пара — отзыв.txt"
            href={
              "data:text/plain;charset=utf-8," +
              encodeURIComponent("\ufeff" + text)
            }
          >
            <Download />
            Сохранить отзыв
          </a>
        </>
      )}
      <small>
        В отзыве нет контактов и данных учеников. Автоматической отправки нет.
      </small>
    </Dialog>
  );
}
type TrialProps = {
  role: DemoRole;
  look: DemoLook;
  setLook: (v: DemoLook) => void;
  done: boolean;
};
export default function Practice({
  role,
  look,
  setLook,
  done: completedExample,
}: TrialProps) {
  const cache = completedExample ? "para-landing-done-v1" : "para-landing-v1";
  const [trial, put] = useState<RunState | null>(() => {
      const saved = enter(cache);
      if (saved) return saved;
      const data = startDay(0, undefined, true);
      const events: Session["events"] = completedExample
        ? [{ action: "done", fields: { id: "lesson-0", version: 1, fact: 60 } }]
        : [];
      if (events.length) change(data, events[0]);
      return {
        data,
        record: {
          subject: 0,
          day: local(data.now).toISODate()!,
          events,
          showcase: true,
        },
      };
    }),
    [mode, modeTo] = useState<string>(role),
    [finishSeen, setFinishSeen] = useState(false),
    [who, select] = useState("p0");
  const [modal, open] = useState({ type: "", id: "" }),
    [error, fail] = useState(""),
    [msg, notify] = useState(""),
    [memory, setMemory] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!msg) return;
    const timeout = setTimeout(() => notify(""), 2700);
    return () => clearTimeout(timeout);
  }, [msg]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".trial-scroll")?.scrollTo(0, 0);
  }, [mode, !!trial]);
  function save(next: RunState | null) {
    put(next);
    try {
      if (next) localStorage.setItem(cache, JSON.stringify(next.record));
      else localStorage.removeItem(cache);
      setMemory(false);
    } catch {
      setMemory(true);
    }
  }
  const calendar = useScheduleSelection();
  function show(type: string, id = "") {
    if (type === "create" && !id && mode === "week" && calendar.selected) {
      id = calendar.selected;
    }
    fail("");
    open({ type, id });
  }
  function go(to: string, day = "") {
    if (to === "week") calendar.openDay(day);
    notify("");
    if (to === "settings") {
      show("hours");
      return;
    }
    show("");
    setFinishSeen(!next);
    modeTo(to);
    heading.current?.closest(".trial-scroll")?.scrollTo(0, 0);
  }
  const slots = useMemo(() => {
    if (!trial) return [];
    const moving =
      modal.type === "propose"
        ? trial.data.lessons.find((l) => l.id === modal.id)
        : null;
    return available(trial.data, moving?.minutes, moving?.id);
  }, [trial, modal.type === "propose" ? modal.id : ""]);
  if (!trial)
    return (
      <Welcome
        begin={(subject) => {
          const data = startDay(subject, undefined, true);
          save({
            record: {
              subject,
              day: local(data.now).toISODate()!,
              events: [],
              showcase: true,
            },
            data,
          });
          modeTo("today");
          setFinishSeen(false);
          select("p0");
        }}
      />
    );
  const { data: t, record } = trial,
    events = record.events;
  const student = mode === "student",
    family = mode === "family",
    teacher = !student && !family;
  const person = t.cards.find((c) => c.student === who) ?? t.cards[0];
  const display = teacher ? t : studentView(t, person.student, family);
  const { type, id } = modal;
  const s = { ...display, slots };
  const undo = () => {
    if (!events.length) return;
    const next = { ...record, events: events.slice(0, -1) };
    save({ record: next, data: restore(next) });
    setFinishSeen(false);
    show("");
    notify("Последнее действие отменено");
  };
  const run: Handler = async (action, values = {}, note = "") => {
    fail("");
    try {
      if (events.length >= 500)
        throw Error("Пробный день заполнен. Начните новый день.");
      const event = recordAction(
        action === "confirmed" ? "yes" : action,
        values,
        student ? person.student : undefined,
      );
      const data = structuredClone(t);
      const result = change(data, event);
      if (action === "preview") return result;
      save({ record: { ...record, events: [...events, event] }, data });
      show("");
      notify(
        action === "propose"
          ? "Занятие перенесено в обоих расписаниях"
          : note || "Сохранено в пробном кабинете",
      );
      return result || {};
    } catch (e) {
      fail(e instanceof Error ? e.message : "Не удалось сохранить");
      return undefined;
    }
  };
  const lesson = t.lessons.find((l) => l.id === "lesson-0")!;
  const first = t.lessons.find((l) => l.id === "lesson-4")!;
  const steps = [
    {
      name: "Отметьте урок Максима",
      detail: "Поставьте отметку за 09:00 и проверьте сумму в табеле.",
      done: lesson.status !== "planned",
      act: () => show("lesson", lesson.id),
    },
    {
      name: "Разберите заявку",
      detail:
        "Максим хочет прийти к вам. Подтвердите встречу, и он увидит адрес кабинета.",
      done: first.status !== "request",
      act: () => show("lesson", first.id),
    },
    {
      name: "Внесите оплату",
      detail:
        "Внесите оплату или аванс за занятия Максима. Реальных списаний нет.",
      done: t.payments.some((p) => p.student === "p0"),
      act: () => show("pay", "p0"),
    },
    {
      name: "Задайте домашнюю работу",
      detail: "Выберите задание для Максима и загляните в кабинет ученика.",
      done: !!t.cards[0].homework,
      act: () => show("card", "p0"),
    },
  ];
  const passed = steps.filter((s) => s.done).length,
    next = steps.find((s) => !s.done),
    celebrate = !next && !finishSeen;
  const name = panes.find(([k]) => k === mode)?.[1];
  function act(type: string) {
    if (type === "student") {
      void run("student", {}, "Добавлена учебная карточка");
      return;
    }
    show(type);
  }
  const primary = student
    ? "book"
    : mode === "ledger"
      ? "pay"
      : mode === "students"
        ? "student"
        : "create";
  const workspace = (
    <>
      {memory && (
        <div className="hint" role="status">
          Браузер ограничил сохранение. Прогресс доступен, пока эта вкладка
          открыта.
        </div>
      )}
      {error && !type && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="try-work" key={mode + person.student}>
        {mode === "today" ? null : mode === "week" ? (
          <Schedule key={calendar.navigation} calendar={calendar} />
        ) : mode === "requests" ? (
          <Requests />
        ) : mode === "students" ? (
          <Roster key={t.cards.length} />
        ) : mode === "ledger" ? (
          <Ledger />
        ) : student ? (
          <Student />
        ) : (
          <Family s={s} />
        )}
      </div>
    </>
  );
  const advance = () => {
    if (next) next.act();
    else {
      select("p0");
      go("student");
    }
  };
  return (
    <App.Provider
      value={{
        s,
        show: (type, id) => (type === "student" ? act(type) : show(type, id)),
        run,
        go,
        page: mode,
        busy: false,
        error,
        toast: notify,
        load: async () => {},
      }}
    >
      <div className={"try-app " + (teacher ? "tutor" : "pupil")}>
        <Studio
          look={look}
          setLook={setLook}
          teacher={t}
          person={person.student}
          onSelect={select}
          heading={heading}
          canUndo={!!events.length}
          onUndo={undo}
          onPrimary={() => act(primary)}
          title={name || (family ? "Кабинет родителя" : "Мои занятия")}
          progress={passed}
          onStep={advance}
          stepName={next?.name}
          celebrate={celebrate}
          message={error && !type ? error : ""}
          memory={memory}
        >
          {workspace}
        </Studio>
        {msg && (
          <div className="toast" role="status">
            {msg}
          </div>
        )}
        {type === "finder" && teacher ? (
          <Finder />
        ) : type === "feedback" ? (
          <Feedback passed={passed} />
        ) : type === "reset" ? (
          <Dialog title="Начать заново?">
            <p>
              Уроки и оплаты из этого пробного дня будут удалены в этом
              браузере. Вы снова сможете выбрать предмет.
            </p>
            <div className="actions">
              <button onClick={() => show("")}>Вернуться</button>
              <button
                className="danger"
                onClick={() => {
                  show("");
                  save(null);
                }}
              >
                Сбросить пробный день
              </button>
            </div>
          </Dialog>
        ) : type === "guide" ? (
          <Dialog title="Задачи пробного дня">
            {steps.map((step) => (
              <button className="try-guide" key={step.name} onClick={step.act}>
                {step.done ? <CheckCircle2 /> : <BookOpen />}
                <span>
                  <b>{step.name}</b>
                  <small>{step.detail}</small>
                </span>
                <ChevronRight />
              </button>
            ))}
            <button
              className="primary"
              onClick={() => {
                select("p0");
                go("student");
              }}
            >
              Заглянуть к ученику
            </button>
          </Dialog>
        ) : type === "hours" ? (
          <Dialog title="Расписание Анны">
            <p>
              Учебные занятия проходят ежедневно с 09:00 до 20:00 по Москве.
              Перерыв с 13:00 до 14:00.
            </p>
            <button className="primary" onClick={() => show("create")}>
              Назначить урок
            </button>
          </Dialog>
        ) : type === "book" || type === "propose" ? (
          <TrialSlots id={id} booking={type === "book"} />
        ) : type === "card" ? (
          <TrialCard t={t} id={id} run={run} show={show} />
        ) : type === "decline" ? (
          <Dialog title="Отклонить заявку?">
            <p>
              Ученик увидит, что в расписании произошла накладка. Время снова
              станет свободным.
            </p>
            <button
              className="danger"
              onClick={() =>
                run(type, {
                  id,
                  version: s.lessons.find((l) => l.id === id)?.version,
                })
              }
            >
              Отклонить заявку
            </button>
          </Dialog>
        ) : (
          type && <Modal key={type + id} type={type} id={id} />
        )}
      </div>
    </App.Provider>
  );
}

function TrialSlots({ id, booking }: { id: string; booking: boolean }) {
  const { s, run } = useApp();
  const [start, pick] = useState("");
  const lesson = s.lessons.find((l) => l.id === id);
  const teacher = s.teachers[0];
  return (
    <Dialog title={booking ? "Запись на урок" : "Предложить другое время"}>
      <form
        className="stack"
        onSubmit={(e) => {
          const data = fields(e);
          if (!s.slots.some((s) => s.start === start)) return;
          void run(
            booking ? "apply" : "propose",
            {
              ...data,
              start,
              id,
              version: lesson?.version,
              teacher: teacher.id,
            },
            booking ? "Заявка отправлена в пробный кабинет" : "Время изменено",
          );
        }}
      >
        {booking ? (
          <>
            <b>
              {teacher.name} · {s.cards[0].subject}
            </b>
            <MeetingField student format={teacher.info.format} />
          </>
        ) : (
          <small>
            В этом примере вторая сторона согласится на выбранное время
            автоматически.
          </small>
        )}
        <Picker
          slots={s.slots}
          zone={s.zone}
          onPick={pick}
          value={start}
          initialDay={booking ? id : ""}
        />
        <button className="primary" type="submit" disabled={!start}>
          {booking ? "Отправить заявку" : "Перенести урок"}
        </button>
      </form>
    </Dialog>
  );
}
