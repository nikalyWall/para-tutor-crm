import type { Metadata, Viewport } from "next";
import { Chapters } from "./Chapters";
import "./movie.css";

const title = "Пара — Время между уроками";
const description =
  "День репетитора за 1 минуту 55 секунд. Запись, расписание, домашние задания и оплаты в «Паре».";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: {
    title,
    description,
    siteName: "Пара",
    locale: "ru_RU",
    type: "website",
    ...(process.env.SITE_URL
      ? {
          url: new URL("/film", process.env.SITE_URL),
          images: [
            {
              url: new URL("/landing/lesson.jpg", process.env.SITE_URL),
              width: 1920,
              height: 1080,
            },
          ],
        }
      : {}),
  },
};
export const viewport: Viewport = {
  themeColor: "#050506",
  colorScheme: "dark",
};

export default function FilmPage() {
  return (
    <div className="movie-page">
      <main>
        <header>
          <a
            className="brand"
            href="/"
            aria-label="Пара, на главную"
            style={{ color: "inherit" }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 32 32"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12.5 5.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0m16 0a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0" />
              <path d="M.5 14q0-2 2-1.8c4.2.4 8.1 1.8 10.7 4.2q1.2 1.1 1.2 3v10.1q0 2.4-2.1 1.1C9.4 28.8 6.4 28 3 27.5Q.5 27.2.5 24.7Z" />
              <path d="M31.5 14q0-2-2-1.8c-4.2.4-8.1 1.8-10.7 4.2q-1.2 1.1-1.2 3v10.1q0 2.4 2.1 1.1c2.9-1.8 5.9-2.6 9.3-3.1q2.5-.3 2.5-2.8Z" />
            </svg>
            Пара
          </a>
          <a className="cta" href="/#demo">
            Открыть демо{" "}
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M2 14 14 2M3 2h11v11"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </header>
        <h1>День репетитора</h1>
        <Chapters />
        <footer>
          <p>
            В ролике показан учебный день на вымышленных данных. Уведомления в
            Telegram проходят пилотное тестирование.
          </p>
          <a href="/#styles">Сравнить стили</a>
        </footer>
      </main>
    </div>
  );
}
