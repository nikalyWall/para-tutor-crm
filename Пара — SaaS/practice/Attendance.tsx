"use client";
import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  CircleMinus,
  CircleX,
} from "lucide-react";
import { local, duration, meetingName } from "../lib/shared";
import { attendanceFor, type DiaryEntry } from "../lib/diary";

const labels = {
  done: ["Посещено", CheckCircle2],
  absent: ["Пропуск", CircleX],
  planned: ["Ждём отметку", Clock3],
  cancel: ["Отменено", CircleMinus],
} as const;
type Status = keyof typeof labels;
export function Attendance({
  history,
  zone,
}: {
  history: DiaryEntry[];
  zone: string;
}) {
  const [month, choose] = useState("");
  const [filter, apply] = useState<Status | "">("");
  const [limit, more] = useState(6);
  const data = useMemo(
    () => attendanceFor(history, zone, month),
    [history, zone, month],
  );
  const rows = data.entries.filter((l) => !filter || l.status === filter);
  const controls = [
    ["done", "Посещено", data.done],
    ["absent", "Пропущено", data.missed],
    ["planned", "Без отметки", data.waiting],
  ] as const;
  const changeFilter = (key: Status | "") => {
    apply(key === filter ? "" : key);
    more(6);
  };
  return (
    <section className="panel stack attendance" id="attendance" tabIndex={-1}>
      <div className="att-head">
        <h2>Посещаемость</h2>
        <select
          aria-label="Период посещаемости"
          value={month}
          onChange={(e) => {
            choose(e.target.value);
            changeFilter("");
          }}
        >
          <option value="">Всё время</option>
          {month && !data.months.includes(month) && (
            <option value={month}>
              {local(month + "-01", zone).toFormat("LLLL yyyy")}
            </option>
          )}
          {data.months.map((key) => (
            <option value={key} key={key}>
              {local(key + "-01", zone).toFormat("LLLL yyyy")}
            </option>
          ))}
        </select>
      </div>
      <div
        className="att-totals"
        role="group"
        aria-label="Фильтр по посещаемости"
      >
        {controls.map(([key, title, n]) => (
          <button
            key={key}
            type="button"
            className={filter === key ? "selected" : ""}
            aria-pressed={filter === key}
            onClick={() => changeFilter(key)}
          >
            <b>{n}</b>
            {title}
          </button>
        ))}
      </div>
      <div className="att-summary" role="status">
        <span>
          {filter
            ? labels[filter][0] + " · " + rows.length
            : "Проведено · " + duration(data.minutes)}
        </span>
        {filter && (
          <button className="text" onClick={() => changeFilter("")}>
            Показать все
          </button>
        )}
      </div>
      <div className="att-history">
        {rows.slice(0, limit).map((l) => {
          const [title, Icon] = labels[l.status as Status];
          const from = local(l.begins, zone);
          return (
            <article className="att-item" key={l.id}>
              <div>
                <b>
                  {from.toFormat(month ? "d MMMM" : "d MMM yyyy")} ·{" "}
                  {from.toFormat("HH:mm")}–
                  {local(l.ends, zone).toFormat("HH:mm")}
                </b>
                <small>
                  {l.subject}
                  {l.meeting && " · " + meetingName(l.meeting)}
                  {l.status === "done" && " · " + duration(l.fact)}
                </small>
              </div>
              <strong data-status={l.status}>
                <Icon aria-hidden />
                {title}
              </strong>
            </article>
          );
        })}
        {!rows.length && (
          <p className="att-none">
            {filter
              ? "Таких занятий за этот период нет."
              : "Здесь появятся отметки после первого урока."}
          </p>
        )}
        {rows.length > limit && (
          <button className="att-more" onClick={() => more(limit + 6)}>
            Показать ещё {Math.min(6, rows.length - limit)}
          </button>
        )}
      </div>
      <small>
        Пропуск учитывается только после отметки преподавателя. Отменённые уроки
        не считаются пропусками.
      </small>
    </section>
  );
}

export function FamilyRequests({
  requests,
  zone,
}: {
  requests: DiaryEntry[];
  zone: string;
}) {
  if (!requests.length) return null;
  return (
    <section className="panel stack att-requests">
      <h2>Ждём подтверждения</h2>
      {requests.map((l) => (
        <div className="att-request" key={l.id}>
          <CalendarClock aria-hidden />
          <div>
            <b>{local(l.begins, zone).toFormat("d MMMM, HH:mm")}</b>
            <small>
              {l.subject}
              {l.meeting && " · " + meetingName(l.meeting)}
            </small>
          </div>
        </div>
      ))}
      <small>
        После подтверждения преподавателем занятие появится в расписании.
      </small>
    </section>
  );
}
