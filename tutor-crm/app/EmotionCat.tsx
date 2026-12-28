"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// Keep these paths literal so the standalone practice file can embed them.
const artwork = {
  happy: { still: "/cat-happy.webp", live: "/cat-happy-live.webp" },
  curious: { still: "/cat-curious.webp", live: "/cat-curious-live.webp" },
  offline: { still: "/cat-offline.webp", live: "/cat-offline-live.webp" },
};
const motionQuery = "(prefers-reduced-motion: no-preference)";
function subscribe(notify: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}
const allowsMotion = () => window.matchMedia(motionQuery).matches;

export function EmotionCat({ mood }: { mood: keyof typeof artwork }) {
  const animate = useSyncExternalStore(subscribe, allowsMotion, () => false);
  const [unavailable, setUnavailable] = useState<typeof mood>();
  const motion = animate && unavailable !== mood ? "live" : "still";
  const image = useRef<HTMLImageElement>(null);
  const src = artwork[mood][motion];
  useEffect(() => {
    // A cached one-shot WebP can open on its last frame. Reassigning the
    // same source restarts it without a cache-busting URL or a playback loop.
    const el = image.current;
    if (motion !== "live" || !el) return;
    let active = true;
    // The effect can run before Chrome has decoded a cached image.
    void el.decode().then(
      () => {
        if (active && el.getAttribute("src") === src) el.src = src;
      },
      () => {}, // The image's onError handler supplies the static fallback.
    );
    return () => {
      active = false;
    };
  }, [motion, src]);
  return (
    <img
      ref={image}
      data-mood={mood}
      data-motion={motion}
      src={src}
      alt=""
      width={640}
      height={512}
      onError={motion === "live" ? () => setUnavailable(mood) : undefined}
    />
  );
}
