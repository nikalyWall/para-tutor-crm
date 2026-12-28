"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import captions from "./captions.json";
import "./film.css";

export default function Film({ close }) {
  const ref = useRef(null);
  const video = useRef(null);
  const [unavailable, setUnavailable] = useState(false);
  const base =
    location.protocol === "file:" ? "../public/landing/" : "/landing/";

  useLayoutEffect(() => {
    const dialog = ref.current;
    const player = video.current;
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
      <video
        ref={video}
        aria-labelledby="para-film-title"
        controls
        playsInline
        poster={base + "lesson.jpg"}
        src={base + "lesson.mp4"}
        onError={() => setUnavailable(true)}
      >
        <track
          kind="captions"
          src={captions}
          srcLang="ru"
          label="Русский"
          default
        />
      </video>
      {unavailable && (
        <p role="alert">
          Видео недоступно. Проверьте, что файл lesson.mp4 находится в папке
          public/landing.
        </p>
      )}
    </dialog>
  );
}
