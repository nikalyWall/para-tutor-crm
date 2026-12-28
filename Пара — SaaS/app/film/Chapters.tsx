"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { LessonVideo } from "../../ui/landing/LessonVideo";

const chapters = [
  [0, "0:00", "Три кабинета"],
  [19.2, "0:19", "Страница и запись"],
  [38.4, "0:38", "Расписание и переносы"],
  [57.6, "0:58", "Урок и карточка ученика"],
  [76.8, "1:17", "Дневник и семья"],
  [96, "1:36", "Оплаты и отчёт"],
  [105.6, "1:46", "Четыре оформления"],
] as const;

export function Chapters() {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [subtitles, setSubtitles] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const player = video.current!;
    const tracks = player.textTracks;
    if (player.error) setUnavailable(true);
    const reflect = () => setSubtitles(tracks[0]?.mode === "showing");
    reflect();
    tracks.addEventListener("change", reflect);
    return () => tracks.removeEventListener("change", reflect);
  }, []);

  function seek(at: number) {
    const player = video.current!;
    player.currentTime = at + 0.04;
    setTime(player.currentTime);
    player.play().catch(() => {
      if (player.error) setUnavailable(true);
    });
    if (matchMedia("(max-width:980px)").matches)
      player.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <div className="grid">
      <section aria-label="Ролик о приложении Пара">
        <LessonVideo
          id="film"
          ref={video}
          aria-label="Пара. Время между уроками. Русская озвучка"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onSeeked={(e) => setTime(e.currentTarget.currentTime)}
          onError={() => setUnavailable(true)}
        />
        {unavailable && (
          <p id="error" role="alert">
            Не удалось открыть видео. Проверьте соединение и обновите страницу.
          </p>
        )}
        <div className="caption">
          <div className="time">1 мин 55 с · Full HD</div>
          <button
            id="cc"
            aria-pressed={subtitles}
            type="button"
            onClick={() => {
              const track = video.current?.textTracks[0];
              if (track)
                track.mode = track.mode === "showing" ? "hidden" : "showing";
            }}
          >
            Субтитры
          </button>
        </div>
      </section>
      <nav className="rail" aria-label="Главы фильма">
        <h2>В этом ролике</h2>
        {chapters.map(([at, label, topic], index) => {
          const next = chapters[index + 1]?.[0];
          const current = time >= at && (next === undefined || time < next);
          const progress = current
            ? Math.min(1, (time - at) / ((next ?? 115.2) - at))
            : 0;
          return (
            <button
              type="button"
              key={at}
              data-at={at}
              aria-current={current || undefined}
              onClick={() => seek(at)}
              style={{ "--progress": progress } as CSSProperties}
            >
              <span>{label}</span>
              {topic}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
