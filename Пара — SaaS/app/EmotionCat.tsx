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
}: {
  mood: Mood | "reading";
  pet?: boolean;
  still?: boolean;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const motion =
    useSyncExternalStore(subscribe, allowsMotion, staticSnapshot) && !still;
  const [seen, visible] = useState(false);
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
      data-motion={motion && seen ? "live" : "still"}
      data-pet={pet || undefined}
    >
      {mood === "reading" ? (
        <Reading prefix={prefix} />
      ) : (
        <KittenArt prefix={prefix} mood={mood} />
      )}
    </span>
  );
}
