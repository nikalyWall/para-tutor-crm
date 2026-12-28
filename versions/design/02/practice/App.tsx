import { useMemo, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Plus,
  ChevronRight,
  Clock3,
  CalendarDays,
  BookOpen,
  ClipboardList,
  CreditCard,
  Users,
  RotateCcw,
  Undo2,
  MessageCircle,
  Download,
  CheckCircle2,
} from "lucide-react";
import { App, Avatar, Dialog, fields, type Data } from "../app/common";
import { EmotionCat } from "../app/EmotionCat";
import { Kitten } from "../app/kitten";
import type { ComponentType } from "react";
import type { StudioProps } from "./Studio";
import { Finder } from "../app/Finder";
import { Modal } from "../app/forms";
import {
  Today,
  Student,
  Requests,
  Roster,
  Ledger,
  Schedule,
  LessonRow,
} from "../app/views";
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
          <Kitten />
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
        Все ученики вымышлены. Файл работает без интернета и не отправляет
        сообщения. Настоящие контакты не нужны.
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
function Pay({ t, id, run }: { t: State; id: string; run: Handler }) {
  const [who, select] = useState(id || t.cards[0].student);
  const due = balance(t, who);
  return (
    <Dialog title="Внести оплату">
      <form
        className="stack"
        onSubmit={(e) => run("pay", fields(e), "Оплата в табеле")}
      >
        <label>
          Ученик
          <select
            name="student"
            value={who}
            onChange={(e) => select(e.target.value)}
          >
            {t.cards.map((c) => (
              <option key={c.student} value={c.student}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="spread">
          <span>{due < 0 ? "Аванс" : "К оплате"}</span>
          <b>{money(Math.abs(due))}</b>
        </div>
        <label>
          Сумма, ₽
          <input
            key={who}
            name="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max="1000000"
            defaultValue={due > 0 ? due / 100 : ""}
            required
          />
        </label>
        <label>
          Дата оплаты
          <input
            name="paid"
            type="date"
            defaultValue={local(t.now).toISODate()!}
            required
          />
        </label>
        <small>Учебная запись в табеле. Деньги не списываются.</small>
        <button className="primary">Сохранить оплату</button>
      </form>
    </Dialog>
  );
}
function Family({ s }: { s: State }) {
  const c = s.cards[0],
    done = s.lessons.filter((l) => l.status === "done"),
    next = s.lessons.find((l) => l.status === "planned" && l.begins > s.now);
  const last = done.at(-1);
  return (
    <section className="try-family">
      <div className="panel stack">
        <div className="spread">
          <h2>Как идут занятия</h2>
          <img src="/bloom.webp" width="70" height="70" alt="" />
        </div>
        <p>
          {last
            ? "Последний урок прошёл " +
              local(last.begins).toFormat("d MMMM") +
              " и длился " +
              duration(last.fact).replaceAll(" ", "\u00a0") +
              "."
            : "Здесь появится итог первого проведённого урока."}
        </p>
        <div className="hint">
          <b>Следующая встреча</b>
          <p>
            {next
              ? local(next.begins).toFormat("ccc, d MMMM в HH:mm") +
                " · " +
                next.subject +
                " · " +
                lessonFormat(next)
              : "Пока не назначена"}
          </p>
        </div>
        <h3>Что потренировать дома</h3>
        <p>{c.homework || "Репетитор пока не задал домашнюю работу."}</p>
      </div>
      <div className="panel stack">
        <h2>Дневник</h2>
        {done
          .slice()
          .reverse()
          .map((l) => (
            <div className="spread" key={l.id}>
              <span>
                {local(l.begins).toFormat("d MMMM")} · {lessonFormat(l)}
              </span>
              <b>{duration(l.fact)}</b>
            </div>
          ))}
        {!done.length && <p>Проведённых занятий пока нет.</p>}
        <small>
          Родителю видны занятия и домашнее задание. Личные заметки репетитора
          остаются в его кабинете.
        </small>
      </div>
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
export function Practice({ Studio }: { Studio?: ComponentType<StudioProps> } = {}) {
  const cache = Studio ? "para-looks-v1" : "para-practice-v1";
  const [trial, put] = useState<RunState | null>(() => {
    const saved = enter(cache);
    if (saved || !Studio) return saved;
    const data = startDay(0,undefined,true);
    return { data, record: { subject: 0, day: local(data.now).toISODate()!, events: [], showcase:true } };
  }),
    [mode, modeTo] = useState("today"),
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
    window.scrollTo(0, 0);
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
  function show(type: string, id = "") {
    fail("");
    open({ type, id });
  }
  function go(to: string) {
    notify("");
    if (to === "settings") {
      show("hours");
      return;
    }
    show("");
    setFinishSeen(!next);
    modeTo(to);
    window.scrollTo(0, 0);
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
          const data = startDay(subject,undefined,!!Studio);
          save({
            record: { subject, day: local(data.now).toISODate()!, events: [], ...(Studio && {showcase:true}) },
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
        action,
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
  const req = t.lessons.filter((l) => l.status === "request");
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
          Браузер ограничил сохранение. Прогресс доступен, пока эта вкладка открыта.
        </div>
      )}
      {error && !type && <p className="error" role="alert">{error}</p>}
      <div className="try-work" key={mode + person.student}>
        {mode === "today" ? (
          <Today />
        ) : mode === "week" ? (
          <Schedule />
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
    else { select("p0"); go("student"); }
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
        {Studio ? (
          <Studio teacher={t} person={person.student} onSelect={select} heading={heading}
            canUndo={!!events.length} onUndo={undo} onPrimary={()=>act(primary)}
            title={name || (family ? "Кабинет родителя" : "Мои занятия")}
            progress={passed} onStep={advance} stepName={next?.name} celebrate={celebrate}
            message={error && !type ? error : ""} memory={memory}>
            {workspace}
          </Studio>
        ) : (
        <>
        <header className="try-top">
          <div className="try-inner">
            <button
              className="try-brand"
              onClick={() => go("today")}
              aria-label="Пара · Сегодня"
            >
              {logo()}
            </button>
            <div
              className="try-roles"
              role="group"
              aria-label="Посмотреть глазами"
            >
              {[
                ["today", "Репетитор"],
                ["student", "Ученик"],
                ["family", "Родитель"],
              ].map(([key, title]) => (
                <button
                  key={key}
                  aria-pressed={key === "today" ? teacher : key === mode}
                  onClick={() => go(key)}
                >
                  {title}
                </button>
              ))}
            </div>
            <div className="try-tools">
              <button
                disabled={!events.length}
                onClick={undo}
                title="Отменить последнее действие"
                aria-label="Отменить последнее действие"
              >
                <Undo2 />
              </button>
              <button
                onClick={() => show("feedback")}
                aria-label="Оставить отзыв"
              >
                <MessageCircle />
                <span>Отзыв</span>
              </button>
              <button onClick={() => show("reset")} aria-label="Начать заново">
                <RotateCcw />
                <span>Заново</span>
              </button>
            </div>
          </div>
        </header>
        <main className="try-inner try-content">
          <div className="try-heading spread">
            <div className="try-title">
              <small>
                Пробный день · {local(t.now).toFormat("d MMMM")} · 10:20 МСК
              </small>
              <h1 tabIndex={-1} ref={heading}>
                {teacher ? name : family ? "Кабинет родителя" : "Мои занятия"}
              </h1>
            </div>
            {!family && mode !== "requests" && (
              <button className="primary" onClick={() => act(primary)}>
                <Plus />
                {student
                  ? "Записаться"
                  : primary === "pay"
                    ? "Внести оплату"
                    : primary === "student"
                      ? "Добавить ученика"
                      : "Добавить урок"}
              </button>
            )}
          </div>
          {teacher ? (
            <div
              className="try-tabs"
              role="navigation"
              aria-label="Кабинет репетитора"
            >
              {panes.map(([key, title, Icon]) => (
                <button
                  key={key}
                  aria-current={mode === key ? "page" : undefined}
                  onClick={() => go(key)}
                >
                  <Icon />
                  {title}
                  {key === "requests" && !!req.length && <em>{req.length}</em>}
                </button>
              ))}
            </div>
          ) : (
            <div className="try-person">
              <Avatar name={person.name} />
              <label>
                Ученик
                <select
                  value={person.student}
                  onChange={(e) => select(e.target.value)}
                >
                  {t.cards.map((c) => (
                    <option key={c.student} value={c.student}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={() => go("today")}>
                <ArrowLeft />К репетитору
              </button>
            </div>
          )}
          {teacher && (
            <div className={celebrate ? "try-next try-finish" : "try-next"}>
              {celebrate && (
                <>
                  <EmotionCat mood="happy" />
                  <p role="status">Пробный день пройден</p>
                </>
              )}
              <button
                className="try-steps"
                onClick={() => show("guide")}
                aria-label="Задачи пробного дня"
              >
                <span>{passed} из 4</span>
                <span className="try-dots">
                  {steps.map((x) => (
                    <i key={x.name} data-on={x.done} />
                  ))}
                </span>
              </button>
              <button
                className={celebrate ? "try-result" : undefined}
                onClick={advance}
              >
                {next?.name || "Результат в кабинете ученика"}
                <ChevronRight />
              </button>
            </div>
          )}
          {workspace}
          <footer className="try-foot">
            <span>Вымышленные ученики · часы остановлены · без рассылок</span>
            <button className="text" onClick={() => show("feedback")}>
              Оставить отзыв <ArrowRight />
            </button>
          </footer>
        </main>
        </>
        )}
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
        ) : type === "card" ? (
          <TrialCard t={t} id={id} run={run} show={show} />
        ) : type === "pay" ? (
          <Pay t={t} id={id} run={run} />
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
