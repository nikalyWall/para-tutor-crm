"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Plus,
  Users,
  Video,
  MapPin,
  CircleCheck,
} from "lucide-react";
import { Avatar, useApp } from "../app/common";
import { EmotionCat } from "../app/EmotionCat";
import { LessonBoard, WeekChart, Badge } from "../app/views";
import { byStart, isPending, onCalendar, studentDirectory } from "../lib/desk";
import {
  local,
  duration,
  money,
  lessonFormat,
  suggestedSlots,
  type Lesson,
} from "../lib/shared";

export type Look = "glass" | "mint" | "tempo" | "dusk";
const tabs = [
  ["today", "Сегодня", LayoutDashboard],
  ["week", "Расписание", CalendarDays],
  ["requests", "Заявки", ClipboardList],
  ["students", "Ученики", Users],
  ["ledger", "Табель", CreditCard],
] as const;
export function Logo() {
  const { go } = useApp();
  return (
    <button
      type="button"
      className="studio-mark brand"
      onClick={() => go("today")}
      aria-label="Пара · Сегодня"
    >
      <span className="book-mark" aria-hidden="true" />
      Пара
    </button>
  );
}

export function Nav({ teacher }: { teacher: boolean }) {
  const { s, go, page } = useApp();
  const inbox = s.lessons.filter((l) => l.status === "request").length;
  return teacher ? (
    <div
      className="studio-tabs"
      role="navigation"
      aria-label="Кабинет репетитора"
    >
      {tabs.map(([key, title, Icon]) => (
        <button
          type="button"
          key={key}
          aria-current={page === key ? "page" : undefined}
          onClick={() => go(key)}
        >
          <Icon />
          <span>{title}</span>
          {key === "requests" && !!inbox && <em>{inbox}</em>}
        </button>
      ))}
    </div>
  ) : (
    <button type="button" className="studio-back" onClick={() => go("today")}>
      <ChevronLeft />К репетитору
    </button>
  );
}

function Sky({ look, pending }: { look: Look; pending: boolean }) {
  return (
    <div className="studio-art" aria-hidden="true">
      {look !== "glass" && (
        <svg viewBox="0 0 280 168" fill="none">
          <circle cx="158" cy="93" r="72" className="art-disk" />
          <path
            d="M5 108 Q14 53 60 59 T64 89 Q32 80 82 44 L113 29"
            stroke="currentColor"
            strokeDasharray="4 6"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
          <g transform="translate(82 28) rotate(-17)">
            <path
              d="M0 4 54 0 20 34 17 20Z"
              fill="var(--plane)"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M17 20 54 0 24 24 20 34Z"
              fill="var(--plane-wing)"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          </g>
          <path
            d="M228 12 Q229 30 246 31 Q230 32 228 49 Q226 33 210 31 Q226 29 228 12M40 107Q42 117 51 119Q42 120 40 131Q39 120 28 119Q39 117 40 107"
            fill="var(--spark)"
          />
          <path
            d="M246 61h14m-7-7v14M19 48h10m-5-5v10"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      )}
      {look === "tempo" ? (
        <img src="/bell.webp" alt="" width="162" height="162" />
      ) : (
        <EmotionCat mood={pending ? "curious" : "happy"} />
      )}
    </div>
  );
}

function WeekStrip({
  value,
  onChange,
}: {
  value: string;
  onChange: (day: string) => void;
}) {
  const { s } = useApp();
  const day = local(value, s.zone),
    start = day.startOf("week");
  const counts = new Map<string, number>();
  for (const l of s.lessons) {
    if (!onCalendar(l)) continue;
    const key = local(l.begins, s.zone).toISODate()!;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const today = local(s.now, s.zone).toISODate();
  return (
    <div className="mini-days" role="group" aria-label="Дни недели">
      {Array.from({ length: 7 }, (_, i) => {
        const date = start.plus({ days: i });
        const key = date.toISODate()!;
        const count = counts.get(key) || 0;
        return (
          <button
            key={key}
            type="button"
            aria-label={
              date.toFormat("cccc, d MMMM") + ", занятий и заявок — " + count
            }
            aria-current={key === today ? "date" : undefined}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            <span>{date.toFormat("ccc")}</span>
            <b>{date.day}</b>
            <span className="lesson-dots" aria-hidden="true">
              {Array.from({ length: Math.min(count, 3) }, (_, n) => (
                <i key={n} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Timeline({ items, day }: { items: Lesson[]; day: string }) {
  const { s, show } = useApp();
  const date = local(day, s.zone),
    now = local(s.now, s.zone);
  const past = date < now.startOf("day");
  return (
    <div className="tl-list">
      {items.map((l) => {
        const d = local(l.begins, s.zone),
          end = local(l.ends, s.zone);
        const status = isPending(l, s.now)
          ? "pending"
          : l.status === "planned"
            ? l.reply
            : l.status;
        return (
          <button
            type="button"
            className="tl-row"
            key={l.id}
            data-state={status}
            onClick={() => show("lesson", l.id)}
          >
            <span className="tl-time">
              <b>{d.toFormat("HH:mm")}</b>
              <small>{end.toFormat("HH:mm")}</small>
            </span>
            <i aria-hidden="true" />
            <Avatar name={l.sname} />
            <span className="tl-title">
              <b>{l.sname}</b>
              <small>
                {l.subject} <span>·</span> {duration(l.minutes)}
              </small>
            </span>
            <span className="tl-mode" title={lessonFormat(l)}>
              {l.meeting === "in_person" ? <MapPin /> : <Video />}
              <span>{lessonFormat(l)}</span>
            </span>
            <Badge l={l} />
            <ChevronRight className="tl-more" />
          </button>
        );
      })}
      {!items.length && (
        <div className="tl-empty">
          <CalendarDays />
          <strong>
            {past ? "Занятий не было" : "На этот день уроков нет"}
          </strong>
          {!past && (
            <button
              type="button"
              className="soft"
              onClick={() => show("create", day)}
            >
              <Plus />
              Назначить урок
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Agenda() {
  const { s, go } = useApp();
  const now = local(s.now, s.zone);
  const [selected, setDate] = useState(now.toISODate()!);
  const date = local(selected, s.zone);
  const isToday = now.hasSame(date, "day");
  const items = s.lessons
    .filter(
      (l) => onCalendar(l) && local(l.begins, s.zone).hasSame(date, "day"),
    )
    .sort(byStart);
  const count = items.filter((l) => l.status !== "request").length;
  const shift = (days: number) => setDate(date.plus({ days }).toISODate()!);
  return (
    <section className="studio-surface day-list">
      <div className="studio-sectionhead">
        <h2>
          {isToday ? "План на сегодня" : date.toFormat("d MMMM")}{" "}
          <small>{count}</small>
        </h2>
        <div>
          {!isToday && (
            <button type="button" onClick={() => setDate(now.toISODate()!)}>
              Сегодня
            </button>
          )}
          <button
            type="button"
            aria-label="Предыдущая неделя"
            onClick={() => shift(-7)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label="Следующая неделя"
            onClick={() => shift(7)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <WeekStrip value={selected} onChange={setDate} />
      <div role="status" className="para-sr">
        {date.toFormat("d MMMM")} · уроков и заявок — {items.length}
      </div>
      <Timeline items={items} day={selected} />
      <button
        type="button"
        className="studio-link"
        onClick={() => go("week", isToday ? "" : selected)}
      >
        Всё расписание <ArrowRight />
      </button>
    </section>
  );
}

function Inbox({ requests }: { requests: Lesson[] }) {
  const { s, go, show } = useApp();
  return (
    <section className="studio-surface studio-inbox">
      <div className="studio-sectionhead">
        <h2>
          Заявки <small>{requests.length}</small>
        </h2>
        <button
          type="button"
          aria-label="Все заявки"
          onClick={() => go("requests")}
        >
          Все <ChevronRight />
        </button>
      </div>
      {requests.slice(0, 2).map((l) => {
        const day = local(l.begins, s.zone);
        return (
          <button
            key={l.id}
            type="button"
            className="inbox-row"
            onClick={() => show("lesson", l.id)}
          >
            <Avatar name={l.sname} />
            <span>
              <b>{l.sname}</b>
              <small>
                {day.toFormat("d MMM, HH:mm")} · {lessonFormat(l)}
              </small>
            </span>
            <ChevronRight />
          </button>
        );
      })}
      {!requests.length && (
        <div className="inbox-done">
          <CircleCheck /> Все заявки разобраны
        </div>
      )}
    </section>
  );
}

function Summary({ look }: { look: Look }) {
  const { s, go } = useApp();
  const today = local(s.now, s.zone);
  const week = s.lessons.filter(
    (l) =>
      onCalendar(l) &&
      l.status !== "request" &&
      local(l.begins, s.zone).hasSame(today, "week"),
  );
  const total = (key: "minutes" | "fact" | "cost") =>
    week.reduce((a, l) => a + l[key], 0);
  const debt = studentDirectory(s).reduce((a, r) => a + Math.max(0, r.due), 0);
  return (
    <section className="studio-surface studio-week">
      <div className="studio-sectionhead">
        <h2>Эта неделя</h2>
        <button
          type="button"
          aria-label="Открыть табель"
          onClick={() => go("ledger")}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="studio-stat">
        {look === "glass" && (
          <svg viewBox="0 0 44 44" className="time-progress" aria-hidden="true">
            <circle cx="22" cy="22" r="18" stroke="var(--bar)" />
            <circle
              cx="22"
              cy="22"
              r="18"
              stroke="var(--accent)"
              pathLength="100"
              strokeLinecap="round"
              strokeDasharray={
                Math.min(
                  100,
                  (total("fact") * 100) / Math.max(1, total("minutes")),
                ) + " 100"
              }
            />
          </svg>
        )}
        <b>{duration(total("fact"))}</b>{" "}
        <span>из {duration(total("minutes"))}</span>
      </div>
      <WeekChart lessons={week} />
      <div className="studio-money">
        <div>
          <small>Начислено</small>
          <b>{money(total("cost"))}</b>
        </div>
        <div>
          <small>Общий долг</small>
          <b>{money(debt)}</b>
        </div>
      </div>
    </section>
  );
}

function Windows() {
  const { s, show } = useApp();
  const slots = suggestedSlots(s);
  if (!slots.length) return null;
  return (
    <section className="studio-surface studio-windows">
      <div className="studio-sectionhead">
        <h2>Свободные окна</h2>
        <small>{duration(s.me.info.minutes)}</small>
      </div>
      <div>
        {slots.map((slot) => {
          const time = local(slot.start, s.zone);
          return (
            <button
              className="window-slot"
              key={slot.start}
              type="button"
              onClick={() => show("create", "time:" + slot.start)}
            >
              <small>
                {time.hasSame(local(s.now, s.zone), "day")
                  ? "Сегодня"
                  : time.toFormat("d MMM")}
              </small>
              <b>{time.toFormat("HH:mm")}</b>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function StudioDay({ look }: { look: Look }) {
  const { s } = useApp();
  const ordered = useMemo(() => s.lessons.slice().sort(byStart), [s.lessons]);
  const pending = ordered.filter((l) => isPending(l, s.now)).reverse();
  const next = ordered.find(
    (l) => l.status === "planned" && !isPending(l, s.now),
  );
  const requests = ordered.filter((l) => l.status === "request");
  return (
    <div className="studio-day">
      <div className="studio-stack">
        <div className="studio-board">
          <LessonBoard pending={pending} next={next} />
          <Sky look={look} pending={!!pending.length} />
        </div>
        <div className="studio-plan">
          <Agenda />
          {look === "glass" && <Windows />}
        </div>
      </div>
      <div className="studio-aside">
        <Inbox requests={requests} />
        <Summary look={look} />
        {look !== "glass" && <Windows />}
      </div>
    </div>
  );
}
