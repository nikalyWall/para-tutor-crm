import type { OpenDemo } from "./types";
import {
  CalendarDays,
  Users,
  Wallet,
  Play,
  ClipboardList,
  ArrowUpRight,
} from "lucide-react";
export function Features({
  items,
}: {
  items: [typeof Play, string, string][];
}) {
  return (
    <div className="para-features">
      {items.map(([Icon, title, body]) => (
        <div key={title}>
          <Icon />
          <strong>{title}</strong>
          <span>{body}</span>
        </div>
      ))}
    </div>
  );
}
export default function Teacher({
  open,
  done,
  film,
}: {
  open: OpenDemo;
  done: boolean;
  film: () => void;
}) {
  return (
    <section
      className="para-teacher"
      id="teacher"
      aria-labelledby="teacher-title"
    >
      <h2 id="teacher-title">Кабинет репетитора</h2>
      <p>
        Планируйте занятия онлайн и у себя дома. В табеле видно, кто уже
        заплатил за уроки.
      </p>
      <button className="para-action blue" onClick={() => open("today")}>
        Попробовать
      </button>
      <Features
        items={[
          [CalendarDays, "Расписание", "Уроки и свободные окна"],
          [ClipboardList, "Заявки", "Запись и переносы"],
          [Users, "Ученики", "Задания и заметки"],
          [Wallet, "Табель", "Часы и оплаты"],
        ]}
      />
      <div className="para-desk">
        <img
          className="photo"
          src="/landing/desk.webp"
          alt="Ноутбук на стопке учебников"
          width="1536"
          height="1024"
          fetchPriority="high"
        />
        <button
          className="para-screen"
          aria-label="Открыть расписание репетитора"
          onClick={() => open("today")}
        >
          <img
            width="1376"
            height="812"
            src={
              done
                ? "/landing/glass-today-done.webp"
                : "/landing/glass-today.webp"
            }
            alt="План на сегодня в «Паре»"
            fetchPriority="high"
          />
        </button>
      </div>
      <div className="para-float">
        <button className="para-looks-link" onClick={film}>
          <Play /> Смотреть видео · 1:55
        </button>
        <a className="para-release" href="#lesson">
          <div className="para-school">
            <img src="/bell.webp" alt="" width="56" height="56" />
            <img
              src={done ? "/cat-happy.webp" : "/cat-curious.webp"}
              alt=""
              width="160"
              height="128"
            />
            <img src="/pencils.webp" alt="" width="56" height="56" />
          </div>
          <span>
            Пробный урок <ArrowUpRight />
          </span>
        </a>
      </div>
    </section>
  );
}
