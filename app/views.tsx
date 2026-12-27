"use client";
import { useRef, useState } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Clock3,
  ArrowRight,
  Check,
  Plus,
  Download,
  Video,
  MapPin,
  Copy,
  PencilLine,
  NotebookPen,
  ChevronDown,
  CalendarDays,
  Wallet,
  BookOpen,
} from "lucide-react";
import {
  Lesson,
  State,
  labels,
  local,
  duration,
  money,
  progress,
  ledger,
  lessonFormat,
  suggestedSlots,
} from "../lib/shared";
import { Avatar, useApp, Empty } from "./common";
import { bookingUrl, personalURL, jumpSection } from "../lib/navigation";
const sum = (list: any[], k: string) => list.reduce((v, r) => v + r[k], 0);
const expired = (l: Lesson, s: State) =>
  l.status === "planned" && l.ends <= s.now;
const active = (l: Lesson) => ["planned", "done", "absent"].includes(l.status);
const upcoming = (s: State) =>
  s.lessons.find((l) => l.status === "planned" && l.ends > s.now);
export function Badge({ l }: { l: Lesson }) {
  const { s } = useApp();
  const tag = expired(l, s)
    ? "mark"
    : l.proposal
      ? "move"
      : l.status === "planned"
        ? l.reply
        : l.status;
  return (
    <span className={"badge " + tag}>
      {tag === "mark"
        ? "Без отметки"
        : tag === "move"
          ? "Перенос"
          : tag === "waiting" && s.me.role === "student"
            ? "Нужен ваш ответ"
            : labels[tag]}
    </span>
  );
}
export function Commands({ l, quick = false }: { l: Lesson; quick?: boolean }) {
  const { s, show, run, busy } = useApp(),
    teacher = s.me.role === "teacher";
  const lastMark = useRef(0);
  const act = (action: string) => {
    // The following lesson may replace this one under the pointer between taps.
    if (quick) {
      const now = Date.now();
      if (now - lastMark.current < 450) return;
      lastMark.current = now;
    }
    return run(action, { id: l.id, version: l.version }, "Сохранено");
  };
  if (!["planned", "request"].includes(l.status))
    return teacher && ["done", "absent"].includes(l.status) ? (
      <button onClick={() => show("correct", l.id)}>Исправить факт</button>
    ) : null;
  if (expired(l, s))
    return teacher ? (
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => act("done")}>
          <Check />
          Проведён · {l.minutes} мин
        </button>
        <button onClick={() => show("fact", l.id)}>
          {quick && <PencilLine />}Изменить время
        </button>
        <button disabled={busy} onClick={() => act("absent")}>
          {quick ? "Неявка" : "Ученик не пришёл"}
        </button>
        <button onClick={() => show("cancel", l.id)}>Отменён</button>
      </div>
    ) : (
      <small>Ожидает отметки преподавателя</small>
    );
  return (
    <>
      {l.proposal && (
        <div className="hint">
          Предложено {local(l.proposal, s.zone).toFormat("dd.MM в HH:mm")}.{" "}
          {l.proposer === s.me.id ? "Ждём ответа." : "Согласны?"}
          {l.proposer !== s.me.id && (
            <div className="actions">
              <button className="primary" onClick={() => act("move")}>
                Согласовать перенос
              </button>
              <button onClick={() => act("keep")}>Оставить как было</button>
            </div>
          )}
        </div>
      )}
      <div className="actions">
        {teacher && l.status === "request" && (
          <button className="primary" onClick={() => show("accept", l.id)}>
            Подтвердить заявку
          </button>
        )}
        {!teacher && l.reply === "waiting" && l.status === "planned" && (
          <button className="primary" onClick={() => act("yes")}>
            <Check />
            Подтвердить
          </button>
        )}
        {!l.proposal && l.begins > s.now && (
          <button onClick={() => show("propose", l.id)}>
            {l.status === "request" ? "Другое время" : "Перенести"}
          </button>
        )}
        {teacher && l.status === "request" ? (
          <button onClick={() => show("decline", l.id)}>Отклонить</button>
        ) : (
          (teacher || l.begins > s.now) && (
            <button onClick={() => show("cancel", l.id)}>Отменить</button>
          )
        )}
      </div>
    </>
  );
}
export function LessonDetails({ l }: { l: Lesson }) {
  const { s, run, toast } = useApp(),
    t = s.me.role === "teacher",
    date = local(l.begins, s.zone);
  return (
    <>
      <div className="row">
        <Avatar name={t ? l.sname : l.tname} />
        <div className="grow">
          <h3>{t ? l.sname : l.tname}</h3>
          <span>
            {l.subject} · {lessonFormat(l)}
          </span>
        </div>
        <Badge l={l} />
      </div>
      <div className="hint stack">
        <b>
          {date.toFormat("d MMMM, HH:mm")}–
          {local(l.ends, s.zone).toFormat("HH:mm")} ·{" "}
          {s.zone === "Europe/Moscow" ? "МСК" : s.zone}
        </b>
        <span>
          План {duration(l.minutes)} · {money(l.rate)}/ч
        </span>
        {(t || l.status === "planned") && l.place && <Place lesson={l} />}
        {t && l.contact && <span>{l.contact}</span>}
        {l.status === "request" && (
          <b>Резерв до {local(l.expires, s.zone).toFormat("dd.MM HH:mm")}</b>
        )}
        {l.source && (
          <small>
            {l.source.goal} ·{" "}
            {Object.values(l.source)
              .filter((v) => v !== l.source!.goal && v !== l.source!.consent)
              .join(" / ")}
          </small>
        )}
        {t && !s.practice && l.status === "planned" && (
          <>
            <small>
              {l.linked
                ? labels[l.delivery || "pending"]
                : "Telegram не подключён"}
            </small>
            <button
              onClick={async () => {
                const r = await run("copy", { id: l.id });
                if (r)
                  await navigator.clipboard
                    .writeText(r.text)
                    .then(() => toast("Приглашение скопировано"));
              }}
            >
              <Copy />
              Копировать приглашение
            </button>
          </>
        )}
        {l.reason && <p>{l.reason}</p>}
        {l.status === "done" && (
          <b>
            Факт {duration(l.fact)} · {money(l.cost)}
          </b>
        )}
        {s.changes
          .filter((x) => x.lesson === l.id)
          .map((x, i) => (
            <small key={i}>
              {x.old_fact} → {x.new_fact} мин · {x.reason}
            </small>
          ))}
      </div>
      <Commands l={l} />
    </>
  );
}
function Place({ lesson }: { lesson: Lesson }) {
  const text = lesson.place;
  return lesson.meeting !== "in_person" && /^https:\/\//i.test(text) ? (
    <a className="link" href={text} target="_blank" rel="noreferrer">
      <Video size={17} />
      Ссылка на урок
    </a>
  ) : (
    <span className="inline lesson-place">
      {lesson.meeting === "online" ? <Video /> : <MapPin />}
      {text}
    </span>
  );
}
function Hero({ l }: { l?: Lesson }) {
  const { s, show } = useApp(),
    d = l && local(l.begins, s.zone);
  if (!l)
    return (
      <section className="hero">
        <b>Расписание</b>
        <h2>Пока нет новых уроков</h2>
        <button className="primary" onClick={() => show("book")}>
          <Plus />
          Записаться
        </button>
      </section>
    );
  const now = l.begins <= s.now;
  return (
    <section className="hero">
      <b className="inline kicker">
        <CalendarDays />
        {now ? "Идёт урок" : "Ближайший урок"} · {lessonFormat(l)}
      </b>
      <h2>{l.subject}</h2>
      <div className="inline subject">
        <Avatar name={l.tname} /> {l.tname}
        <span>·</span> {duration(l.minutes)}
      </div>
      <div className="inline when">
        <Clock3 />
        {d!.hasSame(local(s.now, s.zone), "day")
          ? "Сегодня"
          : d!.toFormat("d MMMM")}
        , {d!.toFormat("HH:mm")}–{local(l.ends, s.zone).toFormat("HH:mm")}
      </div>
      <div className="join">
        <Place lesson={l} />
      </div>
    </section>
  );
}
export function LessonRow({ l, date = false }: { l: Lesson; date?: boolean }) {
  const { s, show } = useApp(),
    t = s.me.role === "teacher",
    d = local(l.begins, s.zone);
  return (
    <button className="lesson" onClick={() => show("lesson", l.id)}>
      <div className="time">
        <b>{d.toFormat("HH:mm")}</b>
        <small>
          {date ? d.toFormat("dd.MM") : local(l.ends, s.zone).toFormat("HH:mm")}
        </small>
      </div>
      <Avatar name={t ? l.sname : l.tname} />
      <div className="grow">
        <b>{t ? l.sname : l.subject}</b>
        <small>
          {t ? l.subject : l.tname} · {lessonFormat(l)}
          {l.series ? " · серия" : ""}
        </small>
      </div>
      <Badge l={l} />
      <ChevronRight className="arrow" />
    </button>
  );
}
function LessonBoard({ pending, next }: { pending: Lesson[]; next?: Lesson }) {
  const { s, show, go } = useApp();
  const [selected, select] = useState("");
  const index = Math.max(
    0,
    pending.findIndex((l) => l.id === selected),
  );
  const lesson = pending[index] || next;
  const awaiting = pending.length > 0;
  const now = local(s.now, s.zone);
  const start = lesson && local(lesson.begins, s.zone);
  const first = lesson?.sname.trim().split(/\s+/)[0] || "";
  // Use a neutral question for names without an unambiguous ending.
  const instrumental = /ия$/i.test(first)
    ? first.slice(0, -1) + "ей"
    : /ина$|ана$|ена$|она$/i.test(first)
      ? first.slice(0, -1) + "ой"
      : "";
  const question = instrumental
    ? "Как прошёл урок с " + instrumental + "?"
    : "Как прошёл урок?";
  return (
    <section
      className="chalk"
      aria-label={awaiting ? "Отметить прошедший урок" : "План занятий"}
    >
      <div className="chalk-info" aria-live="polite">
        <div className="chalk-title">
          <b className="inline">
            <Clock3 />
            {awaiting
              ? "Без отметки"
              : lesson
                ? lesson.begins <= s.now
                  ? "Идёт урок"
                  : "Ближайший урок"
                : "Расписание"}
            {lesson &&
              start &&
              " · " +
                (start.hasSame(now, "day")
                  ? ""
                  : start.toFormat("dd.MM") + ", ") +
                start.toFormat("HH:mm") +
                "–" +
                local(lesson.ends, s.zone).toFormat("HH:mm")}
          </b>
          {pending.length > 1 && (
            <div className="marker-switch">
              <button
                aria-label="Предыдущий урок без отметки"
                onClick={() =>
                  select(
                    pending[(index + pending.length - 1) % pending.length].id,
                  )
                }
              >
                <ChevronLeft />
              </button>
              <span>
                {index + 1} из {pending.length}
              </span>
              <button
                aria-label="Следующий урок без отметки"
                onClick={() => select(pending[(index + 1) % pending.length].id)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
        <h2>
          {awaiting ? question : lesson ? lesson.sname : "Все уроки отмечены"}
        </h2>
        <p>
          {lesson ? (
            <>
              {awaiting ? lesson.sname + " · " : ""}
              {lesson.subject} · {lessonFormat(lesson)} ·{" "}
              {duration(lesson.minutes)}
            </>
          ) : (
            "Впереди пока нет занятий. Выберите время для следующего урока."
          )}
        </p>
      </div>
      {awaiting ? (
        <Commands l={lesson} quick />
      ) : (
        <div className="actions">
          {lesson ? (
            <button
              className="primary"
              onClick={() => show("lesson", lesson.id)}
            >
              Открыть урок <ArrowRight />
            </button>
          ) : (
            <button className="primary" onClick={() => show("create")}>
              <Plus />
              Назначить урок
            </button>
          )}
          <button onClick={() => go("week")}>Открыть расписание</button>
        </div>
      )}
    </section>
  );
}

function NextClass({ lesson }: { lesson: Lesson }) {
  const { s, show } = useApp();
  const now = local(s.now, s.zone),
    start = local(lesson.begins, s.zone);
  const delta = Math.ceil(start.diff(now, "minutes").minutes);
  const same = start.hasSame(now, "day");
  return (
    <div className="next-class">
      <div className="row">
        <Avatar name={lesson.sname} />
        <div className="grow">
          <h3>{lesson.sname}</h3>
          <small>
            {lesson.subject} · {lessonFormat(lesson)}
          </small>
        </div>
        <b>
          {delta <= 0
            ? "Идёт урок"
            : same
              ? "Через " + duration(delta)
              : start.toFormat("d MMMM")}
        </b>
      </div>
      <div className="spread">
        <b className="inline">
          <Clock3 />
          {start.toFormat("HH:mm")}–
          {local(lesson.ends, s.zone).toFormat("HH:mm")}
        </b>
        <button className="primary" onClick={() => show("lesson", lesson.id)}>
          Открыть урок <ArrowRight />
        </button>
      </div>
    </div>
  );
}

export function Today() {
  const { s, go, show } = useApp();
  const now = local(s.now, s.zone);
  const today = s.lessons.filter(
    (l) => active(l) && local(l.begins, s.zone).hasSame(now, "day"),
  );
  const pending = s.lessons.filter((l) => expired(l, s)).reverse();
  const next = upcoming(s);
  const later = today.filter(
    (l) => l.status === "planned" && l.ends > s.now && l.id !== next?.id,
  );
  const openings = suggestedSlots(s);
  const complete = today.filter((l) => l.status !== "planned");
  const requests = s.lessons.filter((l) => l.status === "request");
  const week = s.lessons.filter(
    (l) => active(l) && local(l.begins, s.zone).hasSame(now, "week"),
  );
  const fact = sum(week, "fact"),
    plan = sum(week, "minutes");
  const debt = ledger(s.lessons, s.payments).reduce(
    (a, r) => a + Math.max(0, r.balance),
    0,
  );
  return (
    <div className="teacher-day">
      <LessonBoard pending={pending} next={next} />
      <div className="day-columns">
        <section className="panel agenda">
          <div className="spread">
            <h2>Дальше по расписанию</h2>
            <button className="text" onClick={() => go("week")}>
              Все уроки <ChevronRight />
            </button>
          </div>
          {next && pending.length > 0 && <NextClass lesson={next} />}
          {later.map((l) => (
            <LessonRow l={l} key={l.id} />
          ))}
          {!later.length && !(pending.length && next) && (
            <Empty>
              {next && local(next.begins, s.zone).hasSame(now, "day")
                ? "После этого урока день свободен."
                : "На сегодня больше нет занятий."}{" "}
              <button className="text" onClick={() => show("create")}>
                Назначить урок
              </button>
            </Empty>
          )}
          {openings.length > 0 && (
            <section className="openings" aria-label="Свободные окна">
              <h3>
                Свободные окна <small>по {duration(s.me.info.minutes)}</small>
              </h3>
              <div>
                {openings.map((slot) => {
                  const time = local(slot.start, s.zone);
                  const day = time.hasSame(now, "day")
                    ? "Сегодня"
                    : time.hasSame(now.plus({ days: 1 }), "day")
                      ? "Завтра"
                      : time.toFormat("d MMM");
                  return (
                    <button
                      key={slot.start}
                      onClick={() => show("create", "time:" + slot.start)}
                    >
                      <span>{day}</span>
                      <b>{time.toFormat("HH:mm")}</b>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {complete.length > 0 && (
            <div className="day-history">
              <h3>Завершённые сегодня</h3>
              {complete.map((l) => (
                <LessonRow key={l.id} l={l} />
              ))}
            </div>
          )}
        </section>
        <div className="stack day-side">
          <section className="panel day-requests">
            <div className="spread">
              <h2>
                Новые заявки <em>{requests.length}</em>
              </h2>
              <button
                aria-label="Все заявки"
                className="text"
                onClick={() => go("requests")}
              >
                Все <ChevronRight />
              </button>
            </div>
            {requests.slice(0, 3).map((l) => (
              <button
                className="requestrow"
                key={l.id}
                onClick={() => show("lesson", l.id)}
              >
                <Avatar name={l.sname} />
                <div className="grow">
                  <b>{l.sname}</b>
                  <small>
                    {local(l.begins, s.zone).toFormat("d MMMM, HH:mm")} ·{" "}
                    {lessonFormat(l)}
                  </small>
                  {l.source?.goal && (
                    <small className="goal">{l.source.goal}</small>
                  )}
                </div>
                <ChevronRight />
              </button>
            ))}
            {!requests.length && (
              <Empty>
                Новых заявок нет.{" "}
                {s.practice ? (
                  <button className="text" onClick={() => go("student")}>
                    Записаться от лица ученика
                  </button>
                ) : (
                  <a
                    className="link"
                    href={
                      s.personal?.scoped
                        ? personalURL("site", s.personal.site)
                        : bookingUrl(s.demo, s.me.slug, "today")
                    }
                  >
                    Открыть страницу записи
                  </a>
                )}
              </Empty>
            )}
          </section>
          <section className="panel week-stats">
            <div className="spread">
              <h2>Эта неделя</h2>
              <button className="text" onClick={() => go("ledger")}>
                Табель <ChevronRight />
              </button>
            </div>
            <div className="spread">
              <span>Проведено</span>
              <b>
                {duration(fact)} из {duration(plan)}
              </b>
            </div>
            <WeekChart lessons={week} />
            <div className="chart-key">
              <span>Факт</span>
              <span>План</span>
            </div>
            <div className="two">
              <div>
                <small>Начислено</small>
                <b>{money(sum(week, "cost"))}</b>
              </div>
              <div>
                <small>Общий долг</small>
                <b>{money(debt)}</b>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function WeekChart({ lessons }: { lessons: Lesson[] }) {
  const { s } = useApp();
  const today = local(s.now, s.zone),
    start = today.startOf("week");
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = start.plus({ days: i });
    const rows = lessons.filter((l) =>
      local(l.begins, s.zone).hasSame(date, "day"),
    );
    return { date, plan: sum(rows, "minutes"), fact: sum(rows, "fact") };
  });
  const max = Math.max(1, ...days.flatMap((day) => [day.plan, day.fact]));
  const [detail, setDetail] = useState("");
  return (
    <div className="week-bars" role="group" aria-label="Часы по дням недели">
      {days.map(({ date, plan, fact }) => (
        <button
          key={date.day}
          type="button"
          className={today.hasSame(date, "day") ? "now" : ""}
          aria-label={
            date.toFormat("d MMMM") +
            ", план " +
            duration(plan) +
            ", факт " +
            duration(fact)
          }
          aria-pressed={detail === date.toISODate()}
          onBlur={() => setDetail("")}
          onClick={() =>
            setDetail(detail === date.toISODate() ? "" : date.toISODate()!)
          }
          onKeyDown={(e) => {
            if (e.key === "Escape") setDetail("");
          }}
        >
          <span className="column">
            <i
              className="planned"
              style={{ height: (plan / max) * 100 + "%" }}
            />
            <i
              className="actual"
              style={{ height: (fact / max) * 100 + "%" }}
            />
          </span>
          <span>{date.toFormat("ccc")}</span>
          <small className="tip">
            {date.toFormat("d MMMM")}
            <br />
            План {duration(plan)}
            <br />
            Факт {duration(fact)}
          </small>
        </button>
      ))}
    </div>
  );
}

function StudentCalendar() {
  const { s, show } = useApp();
  const today = local(s.now, s.zone);
  const [offset, setOffset] = useState(0),
    [choice, choose] = useState("");
  const first = today.startOf("week").plus({ weeks: offset });
  const dates = Array.from({ length: 7 }, (_, i) => first.plus({ days: i }));
  function shift(n: number) {
    setOffset(n);
    choose("week");
  }
  const byDay = new Map<string, Lesson[]>();
  for (const lesson of s.lessons) {
    const key = local(lesson.begins, s.zone).toISODate()!;
    const items = byDay.get(key) ?? [];
    items.push(lesson);
    byDay.set(key, items);
  }
  const matching = (date: typeof today) => byDay.get(date.toISODate()!) ?? [];
  const rows = !choice
    ? s.lessons
    : choice === "week"
      ? dates.flatMap(matching)
      : matching(local(choice, s.zone));
  return (
    <section className="panel list diary" id="diary">
      <div className="spread">
        <h2>
          {!choice
            ? "Все занятия"
            : choice === "week"
              ? "За неделю"
              : local(choice, s.zone).toFormat("d MMMM")}
        </h2>
        {choice && (
          <button
            className="text"
            onClick={() => {
              choose("");
              setOffset(0);
            }}
          >
            Все занятия
          </button>
        )}
      </div>
      <div className="spread month">
        <button
          className="round"
          aria-label="Предыдущая неделя"
          onClick={() => shift(offset - 1)}
        >
          <ChevronLeft />
        </button>
        <b>
          {first.toFormat(first.month === dates[6].month ? "d" : "d MMMM")} –{" "}
          {dates[6].toFormat("d MMMM yyyy")}
        </b>
        <button
          className="round"
          aria-label="Следующая неделя"
          onClick={() => shift(offset + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="weekdays">
        {dates.map((d) => {
          const count = matching(d).length;
          const key = d.toISODate()!;
          return (
            <button
              key={key}
              aria-label={d.toFormat("cccc, d MMMM") + ", занятий " + count}
              aria-current={d.hasSame(today, "day") ? "date" : undefined}
              aria-pressed={choice === key}
              onClick={() => choose(choice === key ? "week" : key)}
            >
              {d.toFormat("ccc")}
              <b>{d.day}</b>
              <i className={count ? "has-class" : ""} />
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {rows.map((l) => (
          <LessonRow l={l} key={l.id} date />
        ))}
        {!rows.length && (
          <Empty>
            Занятий пока нет.{" "}
            <button className="text" onClick={() => show("book")}>
              Выбрать время
            </button>
          </Empty>
        )}
      </div>
    </section>
  );
}

export function Student() {
  const { s, show } = useApp(),
    l = upcoming(s),
    r = progress(s.lessons, s.now, s.zone);
  return (
    <div className="dash study-dash">
      <div className="stack biggap">
        <section className="panel flush">
          <Hero l={l} />
          {l && (
            <div className="lesson-tools">
              <Badge l={l} />
              <Commands l={l} />
            </div>
          )}
        </section>
        <StudentCalendar />
      </div>
      <div className="stack biggap">
        {s.personal?.progress !== false && (
          <section className="panel stack chip">
            <h2>Моя неделя</h2>
            <div className="progress-row">
              <div
                className="goal-ring"
                role="progressbar"
                aria-label="Занятия за неделю"
                aria-valuenow={Math.min(r.count, 2)}
                aria-valuemax={2}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="44" />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    strokeDasharray={Math.min(r.count, 2) * 50 + " 100"}
                    pathLength="100"
                  />
                </svg>
                <b>{r.count} из 2</b>
              </div>
              <div>
                <b>
                  {s.me.prefs.motivate
                    ? r.count >= 2
                      ? "Цель достигнута"
                      : r.count
                        ? "Один урок до цели"
                        : "Впереди первый урок"
                    : "Проведено уроков"}
                </b>
                <small>Недель подряд — {r.streak}</small>
              </div>
            </div>
          </section>
        )}
        {s.personal?.homework !== false && (
          <section className="panel stack homework" id="homework">
            <h2>Домашнее задание</h2>
            {s.cards.map((c) => (
              <article key={c.teacher}>
                <div className="row">
                  <Avatar name={c.name} />
                  <div>
                    <b>{c.subject}</b>
                    <small>{c.name}</small>
                  </div>
                </div>
                <p>{c.homework || "Заданий пока нет"}</p>
              </article>
            ))}
            {!s.cards.length && (
              <small>Здесь преподаватель оставит задание после урока.</small>
            )}
          </section>
        )}
        <section className="panel stack bills" id="bills">
          <h2>Оплата</h2>
          {s.cards.map((c) => {
            const owed = sum(
                s.lessons.filter((l) => l.teacher === c.teacher),
                "cost",
              ),
              payments = s.payments.filter((m) => m.teacher === c.teacher),
              paid = sum(payments, "amount");
            return (
              <details key={c.teacher}>
                <summary>
                  <Avatar name={c.name} />
                  <span className="grow">
                    {c.name}
                    <small>{c.subject}</small>
                  </span>
                  <b>
                    {paid > owed ? "Аванс" : "Остаток"}{" "}
                    {money(Math.abs(owed - paid))}
                  </b>
                  <ChevronDown />
                </summary>
                <div className="hint stack">
                  <div className="spread">
                    Начислено <b>{money(owed)}</b>
                  </div>
                  <div className="spread">
                    Внесено <b>{money(paid)}</b>
                  </div>
                  {payments.map((m) => (
                    <small className="spread" key={m.id}>
                      {m.paid.split("-").reverse().join(".")}{" "}
                      <b>{money(m.amount)}</b>
                    </small>
                  ))}
                </div>
              </details>
            );
          })}
          {!s.cards.length && (
            <small>Здесь появятся начисления за уроки.</small>
          )}
        </section>
      </div>
      <div
        className="jump"
        style={
          s.personal?.homework === false
            ? { gridTemplateColumns: "repeat(3,1fr)" }
            : undefined
        }
        role="navigation"
        aria-label="В кабинете ученика"
      >
        <a href="#diary" onClick={(e) => jumpSection(e, "diary")}>
          <CalendarDays />
          Календарь
        </a>
        {s.personal?.homework !== false && (
          <a href="#homework" onClick={(e) => jumpSection(e, "homework")}>
            <NotebookPen />
            Задания
          </a>
        )}
        <a href="#bills" onClick={(e) => jumpSection(e, "bills")}>
          <Wallet />
          Оплата
        </a>
        <button onClick={() => show("book")}>
          <BookOpen />
          Запись
        </button>
      </div>
    </div>
  );
}
export function Requests() {
  const { s } = useApp();
  const arr = s.lessons
    .filter((l) => l.source)
    .sort(
      (a, b) =>
        Number(b.status === "request") - Number(a.status === "request") ||
        b.begins.localeCompare(a.begins),
    );
  return (
    <div className="stack">
      {!arr.length && (
        <Empty>
          Пока нет заявок.{" "}
          <a
            href={
              s.personal?.scoped
                ? personalURL("site", s.personal.site)
                : bookingUrl(s.demo, s.me.slug, "requests")
            }
            className="link"
          >
            Открыть страницу записи
          </a>
        </Empty>
      )}
      {arr.map((l) => (
        <section className="panel stack" key={l.id}>
          <LessonDetails l={l} />
        </section>
      ))}
    </div>
  );
}
export function Schedule() {
  const { s, show, go } = useApp(),
    [n, step] = useState(0),
    [week, mode] = useState(true),
    now = local(s.now, s.zone),
    day = now.plus({ days: n }),
    start = week ? day.startOf("week") : day;
  const days = Array.from({ length: week ? 7 : 1 }, (_, i) =>
    start.plus({ days: i }),
  );
  const entries = s.lessons.filter((l) => active(l) || l.status === "request");
  return (
    <div className="stack schedule">
      <div className="spread wrap">
        <div className="inline">
          <button
            className="round"
            aria-label="Назад"
            onClick={() => step(n - (week ? 7 : 1))}
          >
            <ChevronLeft />
          </button>
          <b>
            {start.toFormat("d MMMM")}
            {week ? " – " + days[6].toFormat("d MMMM") : ""}
          </b>
          <button
            className="round"
            aria-label="Вперёд"
            onClick={() => step(n + (week ? 7 : 1))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="inline">
          <button onClick={() => step(0)}>Сегодня</button>
          <button
            aria-pressed={!week}
            className={!week ? "soft" : ""}
            onClick={() => mode(false)}
          >
            День
          </button>
          <button
            aria-pressed={week}
            className={week ? "soft" : ""}
            onClick={() => mode(true)}
          >
            Неделя
          </button>
        </div>
      </div>
      <div className={"planner " + (week ? "seven" : "")}>
        {days.map((d) => (
          <div
            className={"day " + (d.hasSame(now, "day") ? "current" : "")}
            key={+d}
          >
            <b className="cap">{d.toFormat("ccc, d")}</b>
            {entries
              .filter((l) => local(l.begins, s.zone).hasSame(d, "day"))
              .map((l) =>
                week ? (
                  <button
                    key={l.id}
                    className={"event " + l.status}
                    onClick={() => show("lesson", l.id)}
                  >
                    {local(l.begins, s.zone).toFormat("HH:mm")}
                    <strong>{l.sname}</strong>
                    <small>
                      {l.status === "request" ? "Резерв · " : ""}
                      {lessonFormat(l)}
                    </small>
                  </button>
                ) : (
                  <LessonRow key={l.id} l={l} />
                ),
              )}
            <button
              aria-label={"Добавить " + d.toISODate()}
              className="text"
              onClick={() => show("create", d.toISODate()!)}
            >
              <Plus /> Урок
            </button>
          </div>
        ))}
      </div>
      <button onClick={() => go("settings")}>
        Рабочие часы, перерывы и выходные
      </button>
    </div>
  );
}
export function Roster() {
  const { s, show } = useApp(),
    input = useRef<HTMLInputElement>(null),
    [q, search] = useState("");
  const query = q.trim().toLowerCase();
  const list = s.cards.filter((c) => c.name.toLowerCase().includes(query));
  return (
    <div className="panel list">
      <input
        ref={input}
        aria-label="Поиск"
        placeholder="Найти ученика"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {list.map((c) => {
        const balance =
          sum(
            s.lessons.filter((l) => l.student === c.student),
            "cost",
          ) -
          sum(
            s.payments.filter((l) => l.student === c.student),
            "amount",
          );
        return (
          <button
            key={c.student}
            className="requestrow"
            onClick={() => show("card", c.student)}
          >
            <Avatar name={c.name} />
            <div className="grow">
              <b>{c.name}</b>
              <small>{c.contact}</small>
            </div>
            <div>
              {money(c.price || s.me.info.price)}/ч
              <small>
                {balance < 0 ? "Аванс" : "Долг"} {money(Math.abs(balance))}
              </small>
            </div>
            <ChevronRight />
          </button>
        );
      })}
      {!list.length && (
        <div className="roster-empty">
          {query && (
            <img src="/cat-curious.webp" alt="" width={640} height={512} />
          )}
          <p role="status">{query ? "Нет совпадений" : "Пока нет учеников"}</p>
          <div className="actions">
            {query && (
              <button
                className="soft"
                onClick={() => {
                  search("");
                  input.current?.focus();
                }}
              >
                Очистить поиск
              </button>
            )}
            <button onClick={() => show("student")}>Добавить ученика</button>
          </div>
        </div>
      )}
    </div>
  );
}
export function Ledger() {
  const { s, show } = useApp(),
    [student, filter] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const list = ledger(s.lessons, s.payments).filter((l) => {
    const day = local(l.begins, s.zone).toISODate()!;
    return (
      (!student || student === l.student) && day >= from && (!to || day <= to)
    );
  });
  const columns = [
    "Дата",
    "Ученик",
    "План",
    "Факт",
    "Ставка",
    "Начислено",
    "Оплачено",
    "Остаток",
  ];
  const data = list.map((l) => [
    local(l.begins, s.zone).toFormat("dd.MM.yyyy HH:mm"),
    l.sname + " · " + l.subject,
    duration(l.minutes),
    duration(l.fact),
    money(l.rate),
    money(l.cost),
    money(l.paid),
    money(l.balance),
  ]);
  const csv = [columns, ...data]
    .map((line) =>
      line
        .map(
          (v) =>
            '"' + v.replace(/^[\s=+@-]/, "' $&").replaceAll('"', '""') + '"',
        )
        .join(";"),
    )
    .join("\r\n");
  return (
    <div className="stack">
      <div className="filters panel">
        <label>
          Ученик
          <select value={student} onChange={(e) => filter(e.target.value)}>
            <option value="">Все ученики</option>
            {s.cards.map((c) => (
              <option key={c.student} value={c.student}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          С<input type="date" onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          По
          <input type="date" onChange={(e) => setTo(e.target.value)} />
        </label>
        <a
          className="btn soft"
          download="Табель.csv"
          href={
            "data:text/csv;charset=utf-8," + encodeURIComponent("\ufeff" + csv)
          }
        >
          <Download />
          Экспорт CSV
        </a>
      </div>
      <div className="totals">
        {["minutes", "fact", "cost", "paid", "balance"].map((k, i) => (
          <div key={k}>
            <small>
              {
                [
                  "План",
                  "Факт",
                  "Начислено",
                  "Оплачено",
                  sum(list, "balance") < 0 ? "Аванс" : "Остаток",
                ][i]
              }
            </small>
            <b>
              {i < 2 ? duration(sum(list, k)) : money(Math.abs(sum(list, k)))}
            </b>
          </div>
        ))}
      </div>
      <section className="panel list ledger">
        <div className="tr">
          {columns.map((c) => (
            <small key={c}>{c}</small>
          ))}
        </div>
        {data.map((row, i) => (
          <button
            className="tr"
            key={list[i].id}
            onClick={() => show("lesson", list[i].id)}
          >
            {row.map((v, k) => (
              <span key={k} data-title={columns[k]}>
                {v}
              </span>
            ))}
          </button>
        ))}
        {!list.length && (
          <Empty>
            Нет уроков за этот период. Измените фильтр или добавьте занятие.
          </Empty>
        )}
      </section>
      <small>
        Платежи распределяются от старых занятий к новым. Период относится к
        дате урока. Отменённые уроки сохраняют план.
      </small>
      <section className="panel stack">
        <h2>История платежей</h2>
        {s.payments
          .filter((p) => !student || p.student === student)
          .map((p) => (
            <div className="spread" key={p.id}>
              <span>
                {p.paid.split("-").reverse().join(".")} ·{" "}
                {s.cards.find((c) => c.student === p.student)?.name}
              </span>
              <b>{money(p.amount)}</b>
            </div>
          ))}
        {!s.payments.length && (
          <button onClick={() => show("pay")}>Внести первую оплату</button>
        )}
      </section>
    </div>
  );
}
