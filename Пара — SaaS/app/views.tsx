"use client";
import { useRef, useState } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Clock3,
  ArrowRight,
  Check,
  Plus,
  Video,
  MapPin,
  Copy,
  PencilLine,
} from "lucide-react";
import {
  Lesson,
  State,
  labels,
  local,
  duration,
  money,
  lessonFormat,
} from "../lib/shared";
import { Avatar, useApp, Empty, Badge } from "./common";
import { bookingUrl } from "../lib/navigation";
const sum = (list: any[], k: string) => list.reduce((v, r) => v + r[k], 0);
const expired = (l: Lesson, s: State) =>
  l.status === "planned" && l.ends <= s.now;
export { Badge } from "./common";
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
        {teacher &&
          l.status === "planned" &&
          l.reply === "waiting" &&
          !l.proposal && (
            <button
              disabled={busy}
              type="button"
              onClick={() => act("confirmed")}
            >
              Ученик подтвердил лично
            </button>
          )}
        {!l.proposal && l.begins > s.now && l.status !== "request" && (
          <button onClick={() => show("propose", l.id)}>Перенести</button>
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
            {l.source.goal ? l.source.goal + " · " : ""}
            {Object.entries(l.source)
              .filter(
                ([k]) => !["goal", "consent", "consentVersion"].includes(k),
              )
              .map(([, v]) => v)
              .join(" / ")}
          </small>
        )}
        {t && !s.practice && l.status === "planned" && (
          <>
            {s.plan === "full" && (
              <small>
                {l.linked
                  ? labels[l.delivery || "pending"]
                  : "Telegram не подключён"}
              </small>
            )}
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
export function LessonBoard({
  pending,
  next,
}: {
  pending: Lesson[];
  next?: Lesson;
}) {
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

export function WeekChart({ lessons }: { lessons: Lesson[] }) {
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
      {!arr.length && !s.practice && (
        <Empty>
          Пока нет заявок.{" "}
          <a
            href={
              s.me.info.publish
                ? bookingUrl(false, s.me.slug)
                : "/studio?tab=contact"
            }
            className="link"
          >
            {s.me.info.publish ? "Открыть страницу записи" : "Настроить запись"}
          </a>
        </Empty>
      )}
      {!arr.length && s.practice && <Empty>Пока нет заявок.</Empty>}
      {arr.map((l) => (
        <section className="panel stack" key={l.id}>
          <LessonDetails l={l} />
        </section>
      ))}
    </div>
  );
}
export { Schedule } from "./Schedule";
export { Roster } from "./Roster";
export { Ledger } from "./Ledger";
