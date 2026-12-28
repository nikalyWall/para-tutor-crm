import type { FamilyRole, OpenDemo } from "./types";
import { useRef, useEffect, useState } from "react";
import {
  NotebookPen,
  Clock3,
  CalendarCheck2,
  Presentation,
} from "lucide-react";
import { Features } from "./Teacher";
export default function Family({
  role,
  setRole,
  open,
  done,
}: {
  role: FamilyRole;
  setRole: (role: FamilyRole) => void;
  open: OpenDemo;
  done: boolean;
}) {
  const card = useRef<HTMLElement>(null),
    [expanded, set] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => set(entry.isIntersecting),
      { rootMargin: "-25% 0px -25% 0px" },
    );
    if (card.current) observer.observe(card.current);
    return () => observer.disconnect();
  }, []);
  const student = role === "student";
  return (
    <section
      ref={card}
      className={"para-family" + (expanded ? " expanded" : "")}
      id="family"
      aria-labelledby="family-title"
    >
      <h2 id="family-title">Ученик и родитель</h2>
      <p>
        {student
          ? "Ученик видит ближайший урок и домашнее задание. Если планы изменились, можно предложить другое время."
          : "Родитель может проверить посещаемость, узнать время следующего урока и посмотреть задание."}
      </p>
      <button className="para-action" onClick={() => open(role)}>
        {student ? "Открыть кабинет ученика" : "Открыть кабинет родителя"}
      </button>
      <Features
        items={[
          [CalendarCheck2, "Ближайший урок", "Дата и время"],
          [Presentation, "Формат", "Онлайн или очно"],
          [NotebookPen, "Задания", "Что сделать дома"],
          [
            Clock3,
            "Посещаемость",
            done ? "Максим был на уроке" : "История занятий",
          ],
        ]}
      />
      <div
        className="para-switch"
        data-family={!student}
        role="group"
        aria-label="Чей кабинет показать"
      >
        {(
          [
            ["student", "Ученик"],
            ["family", "Родитель"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            aria-pressed={role === value}
            onClick={() => setRole(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        className="para-devices"
        onClick={() => open(role)}
        aria-label={
          student
            ? "Попробовать кабинет ученика"
            : "Попробовать кабинет родителя"
        }
      >
        <img
          key={role + done}
          width={2064}
          height={1218}
          loading="lazy"
          src={"/landing/glass-" + role + (done ? "-done" : "") + ".webp"}
          alt={student ? "Мои занятия" : "Посещаемость Максима"}
        />
        <img
          key={"mobile" + role + done}
          width={780}
          height={1688}
          loading="lazy"
          src={
            "/landing/glass-" + role + (done ? "-done" : "") + "-mobile.webp"
          }
          alt="Кабинет на телефоне"
        />
      </button>
    </section>
  );
}
