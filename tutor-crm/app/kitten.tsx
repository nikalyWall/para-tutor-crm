"use client";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

export function Kitten() {
  const [walking, setWalking] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setWalking(!media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return (
    <div className="kitten" data-walking={walking}>
      <svg className="school-sky" aria-hidden="true" viewBox="0 0 480 270">
        <path
          d="M12 102 Q3 58 45 64 C82 70 55 96 48 78 S65 41 92 42"
          stroke="#468f79"
          strokeWidth="2"
          fill="none"
          strokeDasharray="4 6"
          strokeLinecap="round"
        />
        <g
          transform="translate(82 34) rotate(-23)"
          stroke="#468f79"
          strokeLinejoin="round"
          strokeWidth="1.8"
        >
          <path d="M0 0L45 4 11 15Z" fill="#fffdf3" />
          <path d="M11 15L45 4 13 24Z" fill="#65b69b" />
          <path d="M13 24L19 17 45 4Z" fill="#ffce6b" />
          <path d="M14 13L45 4 29 27Z" fill="#fffdf3" />
        </g>
        <path
          fill="#fffce5"
          d="M401 30Q403 46 416 48Q402 50 401 66Q399 50 386 48Q399 46 401 30M44 161Q46 173 55 174Q46 176 44 187Q42 176 33 174Q42 173 44 161"
        />
        <path
          fill="#f3ae43"
          d="M433 78Q435 88 443 90Q435 91 433 102Q431 91 423 90Q431 88 433 78"
        />
        <circle cx="426" cy="48" r="3" fill="#fffdf3" />
      </svg>
      <div className="trail" />
      <img
        width="616"
        height="440"
        alt="Рыжий котёнок с бирюзовым рюкзачком"
        src={walking ? "/steps.webp?v=2" : "/kitten.webp"}
      />
      <button
        type="button"
        className="kitten-toggle"
        aria-label={walking ? "Остановить котёнка" : "Запустить котёнка"}
        onClick={() => setWalking(!walking)}
      >
        {walking ? <Pause size={15} /> : <Play size={15} />}
      </button>
    </div>
  );
}
