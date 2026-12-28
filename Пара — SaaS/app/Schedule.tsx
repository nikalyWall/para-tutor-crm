"use client";
import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { local, duration, lessonFormat, type Lesson } from "../lib/shared";
import {
  agendaTotals,
  dateRange,
  lessonWord,
  weekOf,
  type AgendaDay,
} from "../lib/agenda";
import { Badge, useApp } from "./common";

function ScheduleRow({ lesson: l }: { lesson: Lesson }) {
  const { s, show } = useApp();
  const begin = local(l.begins, s.zone);
  const end = local(l.ends, s.zone);
  const ongoing =
    l.status === "planned" &&
    +begin <= Date.parse(s.now) &&
    +end > Date.parse(s.now);
  return (
    <button
      className="plan-event"
      data-live={ongoing || undefined}
      onClick={() => show("lesson", l.id)}
    >
      <span className="plan-time">
        <time dateTime={l.begins}>{begin.toFormat("HH:mm")}</time>
        <small>{end.toFormat("HH:mm")}</small>
      </span>
      <span className="plan-person">
        <strong>{l.sname}</strong>
        <small>
          {ongoing ? "Идёт сейчас · " : ""}
          {lessonFormat(l)} · {duration(l.minutes)}
        </small>
      </span>
      <Badge l={l} />
      <ChevronRight className="plan-arrow" aria-hidden />
    </button>
  );
}

function StartTimes({
  day,
  open,
  toggle,
}: {
  day: AgendaDay;
  open: boolean;
  toggle: () => void;
}) {
  const { s, show, go } = useApp();
  const p = s.me.info;
  const stamp = day.date.toFormat("d MMMM");
  const past = day.key < local(s.now, s.zone).toISODate()!;
  const off = p.off.includes(day.key) || !p.days.includes(day.date.weekday);
  const hint = past
    ? "Этот день уже прошёл."
    : off
      ? "Выходной по вашему расписанию."
      : "Нет вариантов на " +
        duration(p.minutes) +
        ". Можно проверить другое время или длительность.";
  const parts = [
    ["Утро", 0, 12],
    ["День", 12, 17],
    ["Вечер", 17, 24],
  ] as const;
  const starts = day.starts.map((slot) => ({
    ...slot,
    time: local(slot.start, s.zone),
  }));
  return (
    <section className="plan-free" data-open={open} aria-label="Выбор времени">
      <button
        className="plan-fold"
        aria-expanded={open}
        aria-controls="plan-starts"
        onClick={toggle}
      >
        <Clock3 aria-hidden /> Время для урока · {stamp}
        <ChevronDown aria-hidden />
      </button>
      <div id="plan-starts" className="plan-starts">
        <h2>Время для урока</h2>
        <small className="plan-on">
          {stamp} · {duration(p.minutes)}
        </small>
        {!!starts.length ? (
          <>
            <p>
              Выберите начало урока на {duration(p.minutes)}. Перед записью
              проверим время ещё раз.
            </p>
            {parts.map(([part, a, b]) => {
              const rows = starts.filter(
                (t) => t.time.hour >= a && t.time.hour < b,
              );
              if (!rows.length) return null;
              return (
                <div key={a}>
                  <h3>{part}</h3>
                  <div className="plan-slots">
                    {rows.map((t) => {
                      const label = t.time.toFormat("HH:mm");
                      const duplicate = starts.some(
                        (u) =>
                          u.start !== t.start &&
                          u.time.toFormat("HH:mm") === label,
                      );
                      return (
                        <button
                          key={t.start}
                          className="soft"
                          onClick={() => show("create", "time:" + t.start)}
                          aria-label={
                            "Начать " +
                            stamp +
                            " в " +
                            label +
                            (duplicate ? " UTC" + t.time.toFormat("ZZ") : "")
                          }
                        >
                          {label}
                          {duplicate && <span>UTC{t.time.toFormat("ZZ")}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          <p>{hint}</p>
        )}
        {!past && !off && (
          <button
            className="plan-manual"
            onClick={() => show("create", day.key)}
          >
            <Plus aria-hidden />
            Ввести время
          </button>
        )}
        <button className="text plan-hours" onClick={() => go("settings")}>
          <SlidersHorizontal aria-hidden />
          Рабочие часы и выходные
        </button>
      </div>
    </section>
  );
}

// The heading, quick search and calendar share a single selected day.
export function useScheduleSelection() {
  const [selected, select] = useState("");
  const [week, mode] = useState(true);
  const [navigation, jump] = useState(0);
  const openDay = (day = "") => {
    select(day);
    mode(!day);
    jump((n) => n + 1);
  };
  return { selected, select, week, mode, navigation, openDay };
}

export function Schedule({
  calendar,
}: {
  calendar: ReturnType<typeof useScheduleSelection>;
}) {
  const { s, show } = useApp();
  const today = local(s.now, s.zone).startOf("day");
  const { selected, select, week, mode } = calendar;
  const [picking, setPicking] = useState(false);
  const [showTimes, toggleTimes] = useState(false);
  const anchor = selected || today.toISODate()!;
  const date = local(anchor, s.zone);
  const monday = date.startOf("week").toISODate()!;
  const days = useMemo(() => weekOf(s, monday), [s, monday]);
  const chosen = days[date.weekday - 1];
  const visible = week ? days : [chosen];
  const totals = agendaTotals(visible, s.now);
  const peak = Math.max(1, ...days.map((d) => d.entries.length));
  const period = week
    ? dateRange(days[0].date, days[6].date)
    : date.toFormat("d MMMM yyyy");
  const focusDay = (key: string) => {
    select(key);
    mode(false);
    setPicking(false);
  };
  const shift = (delta: number) => {
    select(date.plus({ days: delta * (week ? 7 : 1) }).toISODate()!);
    setPicking(false);
  };
  return (
    <section className="plan" aria-label="Календарь занятий">
      <div className="plan-tools">
        <div className="plan-period">
          <button
            className="round"
            aria-label={week ? "Предыдущая неделя" : "Предыдущий день"}
            onClick={() => shift(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="plan-date"
            onClick={() => setPicking(!picking)}
            aria-label={"Перейти к дате, " + period}
            aria-expanded={picking}
          >
            <CalendarDays aria-hidden />
            {period}
          </button>
          <button
            className="round"
            aria-label={week ? "Следующая неделя" : "Следующий день"}
            onClick={() => shift(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="plan-view">
          <button
            onClick={() => {
              select("");
              setPicking(false);
            }}
          >
            Сегодня
          </button>
          <button
            aria-pressed={!week}
            className={!week ? "selected" : ""}
            onClick={() => mode(false)}
          >
            День
          </button>
          <button
            aria-pressed={week}
            className={week ? "selected" : ""}
            onClick={() => mode(true)}
          >
            Неделя
          </button>
        </div>
      </div>
      {picking && (
        <form
          className="plan-picker"
          onSubmit={(e) => {
            e.preventDefault();
            const key = new FormData(e.currentTarget).get("date") as string;
            if (local(key, s.zone).isValid) focusDay(key);
          }}
        >
          <label>
            Дата
            <input
              type="date"
              name="date"
              required
              min="0001-01-01"
              max="9999-12-31"
              defaultValue={anchor}
            />
          </label>
          <button className="primary">Показать день</button>
        </form>
      )}
      <div className="plan-strip" role="group" aria-label="Выбрать день недели">
        {days.map(({ key, date: d, entries }) => (
          <button
            key={key}
            className={key === anchor ? "selected" : ""}
            aria-pressed={key === anchor}
            aria-current={d.hasSame(today, "day") ? "date" : undefined}
            aria-label={
              d.toFormat("cccc, d MMMM") + ", записей " + entries.length
            }
            onClick={() => focusDay(key)}
          >
            <span>{d.toFormat("ccc")}</span>
            <b>{d.day}</b>
            <i aria-hidden>
              <span
                style={{
                  width: Math.round((entries.length * 100) / peak) + "%",
                }}
              />
            </i>
          </button>
        ))}
      </div>
      <div className="plan-summary" role="status">
        <span className="para-sr">{period}. </span>
        <strong>
          {totals.lessons} {lessonWord(totals.lessons)} ·{" "}
          {duration(totals.minutes)}
        </strong>
        {totals.reserved > 0 && <span>В резерве · {totals.reserved}</span>}
        {totals.pending > 0 && <span>Без отметки · {totals.pending}</span>}
        <span className="plan-zone">
          {s.zone === "Europe/Moscow" ? "МСК" : s.zone}
        </span>
      </div>
      <div className="plan-body">
        <StartTimes
          day={chosen}
          open={showTimes}
          toggle={() => toggleTimes(!showTimes)}
        />
        <div className="plan-log">
          {visible.map((day) => {
            const isToday = day.date.hasSame(today, "day");
            const future = day.key >= today.toISODate()!;
            const { entries, date: d } = day;
            return (
              <section className="plan-group" key={day.key}>
                <div className="plan-day">
                  <h2>
                    {isToday ? "Сегодня" : d.toFormat("cccc")}
                    <span> · {d.toFormat("d MMMM")}</span>
                  </h2>
                  {future && !!day.starts.length && (
                    <button
                      className="text"
                      aria-label={"Добавить " + day.key}
                      onClick={() => show("create", day.key)}
                    >
                      <Plus aria-hidden />
                      Урок
                    </button>
                  )}
                </div>
                {entries.map((l) => (
                  <ScheduleRow key={l.id} lesson={l} />
                ))}
                {!entries.length && <p className="plan-none">Занятий нет</p>}
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
