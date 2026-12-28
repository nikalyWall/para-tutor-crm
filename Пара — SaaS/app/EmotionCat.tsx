"use client";

import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { KittenArt as Drawing } from "../ui/kitten/KittenArt";
import { Reading as BookDrawing } from "../ui/kitten/Reading";
import type { Mood } from "../ui/kitten/Portrait";
import "../ui/kitten/kitten.css";

const KittenArt = memo(Drawing);
const Reading = memo(BookDrawing);
const motionQuery = "(prefers-reduced-motion: no-preference)";
function subscribe(notify: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    media.removeEventListener("change", notify);
    document.removeEventListener("visibilitychange", notify);
  };
}
const allowsMotion = () =>
  !document.hidden && window.matchMedia(motionQuery).matches;
const staticSnapshot = () => false;

export function EmotionCat({
  mood,
  pet = false,
  still = false,
  rendered = false,
}: {
  mood: Mood | "reading";
  pet?: boolean;
  still?: boolean;
  rendered?: boolean;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const motion =
    useSyncExternalStore(subscribe, allowsMotion, staticSnapshot) && !still;
  const [seen, visible] = useState(false);
  const [renderFailed, setRenderFailed] = useState(false);
  const live = motion && seen;
  const prefix = "para-cat-" + useId() + "-";
  useEffect(() => {
    const el = root.current;
    if (!motion || !el) return;
    if (!("IntersectionObserver" in window)) {
      visible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible(entry.isIntersecting && entry.intersectionRatio >= 0.25);
      },
      { threshold: [0, 0.25] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [motion]);

  return (
    <span
      className="emotion-cat"
      aria-hidden="true"
      ref={root}
      data-mood={mood}
      data-motion={live ? "live" : "still"}
      data-pet={pet || undefined}
    >
      {mood === "reading" ? (
        <Reading prefix={prefix} />
      ) : mood === "curious" && rendered && !renderFailed ? (
        <RenderedLoupe
          key={live ? "live" : "still"}
          live={live}
          pet={pet}
          fail={setRenderFailed}
        />
      ) : (
        <KittenArt prefix={prefix} mood={mood} />
      )}
    </span>
  );
}

// Both one-shot clips end in the poster pose. Keep the last frame after
// the audio ends so the wrist has time to bring the lens back to the eye.
function RenderedLoupe({
  live,
  pet,
  fail,
}: {
  live: boolean;
  pet: boolean;
  fail: (failed: boolean) => void;
}) {
  const [take, replay] = useState(0);
  const [shot, setShot] = useState({
    file: "rest.png",
    src: "/loupe/rest.png",
  });
  useEffect(() => {
    if (live && pet) replay((n) => n + 1);
  }, [live, pet]);
  useEffect(() => {
    if (!live) return;
    // Browsers can keep the last decoded frame when an animated WebP is
    // re-mounted. Reuse the cached bytes but restart the decoder per tap.
    const file = take ? "meow.webp" : "inspect.webp";
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    async function play() {
      try {
        const response = await fetch("/loupe/" + file, {
          signal,
          cache: "force-cache",
        });
        if (!response.ok) throw new Error(file);
        const blob = await response.blob();
        if (signal.aborted) return;
        url = URL.createObjectURL(blob);
        setShot({ file, src: url });
      } catch {
        if (!signal.aborted) fail(true);
      }
    }
    void play();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [live, take, fail]);
  return (
    <img
      alt=""
      className="kitty-render"
      data-clip={shot.file}
      width="1200"
      height="960"
      loading={live ? "eager" : "lazy"}
      src={shot.src}
      onError={() => fail(true)}
    />
  );
}
