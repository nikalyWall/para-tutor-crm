"use client";
import { useMemo, useState, type MouseEvent } from "react";
import {
  Plus,
  Video,
  MapPin,
  CalendarDays,
  Clock3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  NotebookPen,
  Wallet,
  BookOpen,
} from "lucide-react";
import {
  type Lesson,
  type State,
  local,
  duration,
  money,
  progress,
  lessonFormat,
} from "../lib/shared";
import { studentDiary } from "../lib/diary";
import { dateRange } from "../lib/agenda";
import { Avatar, useApp, Empty, Badge } from "../app/common";
import { LessonRow, Commands } from "../app/views";
function jumpSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
  event.preventDefault();
  event.currentTarget
    .closest("main")
    ?.querySelector("#" + id)
    ?.scrollIntoView({ block: "start" });
}
const sum = (list: any[], k: string) => list.reduce((v, r) => v + r[k], 0);
const upcoming = (s: State) =>
  s.lessons.find((l) => l.status === "planned" && l.ends > s.now);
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
function StudentCalendar() {
  const { s, show } = useApp();
  const today = local(s.now, s.zone);
  const [offset, setOffset] = useState(0);
  const [choice, choose] = useState("");
  const [kind, pick] = useState<"all" | "upcoming" | "history" | "invites">(
    "all",
  );
  const [limit, more] = useState(8);
  const first = today.startOf("week").plus({ weeks: offset });
  const dates = Array.from({ length: 7 }, (_, i) => first.plus({ days: i }));
  function navigate(key: string, step = offset) {
    setOffset(step);
    choose(key);
    pick("all");
    more(8);
  }
  const diary = useMemo(
    () => studentDiary(s.lessons, s.me.id, s.now),
    [s.lessons, s.me.id, s.now],
  );
  const byDay = useMemo(() => {
    const map = new Map<string, Lesson[]>();
    const until = first.plus({ weeks: 1 });
    for (const lesson of diary.all) {
      const stamp = Date.parse(lesson.begins);
      if (stamp < +first || stamp >= +until) continue;
      const key = local(lesson.begins, s.zone).toISODate()!;
      const entries = map.get(key) ?? [];
      entries.push(lesson);
      map.set(key, entries);
    }
    for (const entries of map.values())
      entries.sort((a, b) => Date.parse(a.begins) - Date.parse(b.begins));
    return map;
  }, [diary, s.zone, first.toMillis()]);
  const matching = (date: typeof today) => byDay.get(date.toISODate()!) ?? [];
  const rows = !choice
    ? diary[kind]
    : choice === "week"
      ? dates.flatMap(matching)
      : (byDay.get(choice) ?? []);
  const filters = [
    ["all", "Все"],
    ["upcoming", "Впереди"],
    ["history", "История"],
    ["invites", "Нужен ответ"],
  ] as const;
  const dateChoice =
    choice && choice !== "week" && choice >= today.toISODate()! ? choice : "";
  const availableDay =
    dateChoice &&
    s.slots.some(
      (t) =>
        Date.parse(t.start) > Date.parse(s.now) + 1800000 &&
        local(t.start, s.zone).toISODate() === dateChoice,
    );
  return (
    <section className="panel list diary" id="diary">
      <div className="spread">
        <h2>
          {!choice
            ? kind === "all"
              ? "Все занятия"
              : filters.find(([id]) => id === kind)?.[1]
            : choice === "week"
              ? "За неделю"
              : local(choice, s.zone).toFormat("d MMMM")}
        </h2>
        {choice && (
          <button className="text" onClick={() => navigate("", 0)}>
            Все занятия
          </button>
        )}
      </div>
      <div className="spread month">
        <button
          className="round"
          aria-label="Предыдущая неделя"
          onClick={() => navigate("week", offset - 1)}
        >
          <ChevronLeft />
        </button>
        <b>{dateRange(dates[0], dates[6])}</b>
        <button
          className="round"
          aria-label="Следующая неделя"
          onClick={() => navigate("week", offset + 1)}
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
              onClick={() => navigate(choice === key ? "week" : key)}
            >
              {d.toFormat("ccc")}
              <b>{d.day}</b>
              <i className={count ? "has-class" : ""} />
            </button>
          );
        })}
      </div>
      {!choice && (
        <div
          className="diary-tabs"
          role="group"
          aria-label="Какие занятия показать"
        >
          {filters.map(([id, title]) =>
            id !== "invites" || diary.invites.length || kind === "invites" ? (
              <button
                key={id}
                className={kind === id ? "selected" : ""}
                aria-pressed={kind === id}
                onClick={() => {
                  pick(id);
                  more(8);
                }}
              >
                {title}
                {id === "invites" && " · " + diary.invites.length}
              </button>
            ) : null,
          )}
        </div>
      )}
      <div className="diary-results">
        <span className="para-sr" role="status">
          Занятий в списке · {rows.length}
        </span>
        {rows.slice(0, limit).map((l) => (
          <LessonRow l={l} key={l.id} date />
        ))}
        {rows.length > limit && (
          <button className="att-more" onClick={() => more(limit + 8)}>
            Показать ещё {Math.min(8, rows.length - limit)}
          </button>
        )}
        {!rows.length && (
          <Empty>
            {kind === "invites"
              ? "Все приглашения разобраны."
              : kind === "history"
                ? "Здесь появятся прошедшие занятия."
                : "Занятий пока нет."}{" "}
            {kind !== "history" && kind !== "invites" && (
              <button
                className="text"
                onClick={() => show("book", availableDay ? dateChoice : "")}
              >
                {availableDay
                  ? "Записаться на " +
                    local(dateChoice, s.zone).toFormat("d MMMM")
                  : dateChoice
                    ? "Выбрать другой день"
                    : "Выбрать время"}
              </button>
            )}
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
                <p className="assignment-body">
                  {c.homework || "Заданий пока нет"}
                </p>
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
