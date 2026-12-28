import { useRef, useState } from "react";
import { EmotionCat } from "../../app/EmotionCat";
import { Check, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
export default function Lesson({
  done,
  toggle,
  film,
}: {
  done: boolean;
  toggle: () => void;
  film: () => void;
}) {
  const meow = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  function petKitten() {
    const sound = meow.current;
    if (!sound || !sound.paused) return;
    sound.volume = 1;
    sound.currentTime = 0;
    sound.play().catch(() => {
      setPlaying(false);
      setMuted(true);
    });
  }

  return (
    <section className="para-lesson" id="lesson" aria-label="Пробный урок">
      <div className="para-example">
        <strong>Математика · 09:00–10:00</strong>
        <h2 aria-live="polite">
          {done
            ? "Урок прошёл. В табеле появился ещё один час."
            : "Максим закончил урок. Отметим его в расписании?"}
        </h2>
        <p>
          {done
            ? "Родитель видит, что Максим был на занятии."
            : "Попробуйте на учебном примере."}
        </p>
        <button className="para-action" onClick={toggle}>
          {done ? <RotateCcw /> : <Check />}
          {done ? "Повторить" : "Урок проведён"}
        </button>
        <button className="para-film-link" onClick={film}>
          <Play /> Смотреть видео
        </button>
      </div>
      <div className="para-pet">
        <button
          className="para-kitten-button"
          type="button"
          aria-label="Погладить котёнка и услышать «Мяу»"
          onClick={petKitten}
          data-speaking={playing || undefined}
        >
          <EmotionCat
            mood={done ? "happy" : "curious"}
            pet={playing}
            rendered
          />
          <span className="para-meow" aria-hidden="true">
            {muted ? <VolumeX /> : <Volume2 />} {muted ? "Нет звука" : "Мяу"}
          </span>
        </button>
        <audio
          ref={meow}
          src="/meow.m4a"
          preload="none"
          onPlaying={() => {
            setPlaying(true);
            setMuted(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setMuted(true);
          }}
        />
        {muted && (
          <span role="status" className="para-meow-fallback">
            Звук недоступен
          </span>
        )}
      </div>
    </section>
  );
}
