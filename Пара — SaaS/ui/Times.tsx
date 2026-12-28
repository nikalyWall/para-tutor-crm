"use client";
import { useMemo } from "react";
import { local, meetingName, type Meeting } from "../lib/shared";
import "./times.css";

export function Times({
  starts,
  zone,
  start,
  pick,
  options,
  meeting,
  onMeeting,
}: {
  starts: string[];
  zone: string;
  start: string;
  pick: (s: string) => void;
  options?: Meeting[];
  meeting?: Meeting;
  onMeeting?: (m: Meeting) => void;
}) {
  const days = useMemo(() => {
    const byDay: Record<string, string[]> = {};
    starts.forEach((s) => {
      const date = local(s, zone).toISODate()!;
      (byDay[date] ??= []).push(s);
    });
    return byDay;
  }, [starts, zone]);
  if (!starts.length)
    return (
      <p>
        Пока нет свободного времени. Уточните у преподавателя, когда появятся
        новые часы.
      </p>
    );
  const key = local(start || starts[0], zone).toISODate()!;
  return (
    <div className="times">
      <label>
        День занятия
        <select value={key} onChange={(e) => pick(days[e.target.value][0])}>
          {Object.keys(days).map((day) => (
            <option key={day} value={day}>
              {local(day, zone).toFormat("cccc, d MMMM")}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>
          Время начала · {zone === "Europe/Moscow" ? "Москва" : zone}
        </legend>
        <div className="time-grid">
          {(days[key] || []).map((at) => (
            <button
              type="button"
              key={at}
              aria-pressed={start === at}
              onClick={() => pick(at)}
            >
              {local(at, zone).toFormat("HH:mm")}
            </button>
          ))}
        </div>
      </fieldset>
      {options && onMeeting && options.length > 1 && (
        <fieldset>
          <legend>Как будем заниматься</legend>
          <div className="time-grid formats">
            {options.map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={m === meeting}
                onClick={() => onMeeting(m)}
              >
                {meetingName(m)}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
