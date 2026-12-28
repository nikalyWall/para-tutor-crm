import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { LessonVideo } from "./LessonVideo";
import "./film.css";

export default function Film({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const player = video.current;
    if (!dialog || !player) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    // A browser may require another tap. Native controls stay available.
    player.play().catch(() => {});
    return () => {
      player.pause();
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <dialog
      className="para-film"
      ref={ref}
      aria-labelledby="para-film-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div>
        <h2 id="para-film-title">Время между уроками</h2>
        <button type="button" aria-label="Закрыть видео" onClick={close}>
          <X aria-hidden="true" />
        </button>
      </div>
      <LessonVideo
        ref={video}
        aria-labelledby="para-film-title"
        subtitles
        onError={() => setUnavailable(true)}
      />
      {unavailable && (
        <p role="alert">
          Видео не загрузилось. <a href="/film">Открыть страницу фильма</a>
        </p>
      )}
    </dialog>
  );
}
