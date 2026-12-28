"use client";

import { useState, useSyncExternalStore } from "react";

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
  return (
    <img
      data-mood={mood}
      data-motion={motion}
      src={artwork[mood][motion]}
      alt=""
      width={640}
      height={512}
      onError={motion === "live" ? () => setUnavailable(mood) : undefined}
    />
  );
}
