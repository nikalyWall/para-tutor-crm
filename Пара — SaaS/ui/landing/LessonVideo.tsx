import type { ComponentPropsWithRef } from "react";
import captions from "./captions.json";

export function LessonVideo({
  subtitles = false,
  ...props
}: ComponentPropsWithRef<"video"> & { subtitles?: boolean }) {
  return (
    <video
      controls
      playsInline
      preload="metadata"
      poster="/landing/lesson.jpg"
      src="/landing/lesson.mp4?v=22c748766aca"
      {...props}
    >
      <track
        kind="captions"
        src={captions}
        srcLang="ru"
        label="Русский"
        default={subtitles}
      />
    </video>
  );
}
