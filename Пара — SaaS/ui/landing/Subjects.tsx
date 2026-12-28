import { useEffect, useState } from "react";
import {
  Atom,
  BookOpen,
  Calculator,
  Languages,
  FlaskConical,
  Globe2,
  Code2,
  Music2,
  Landmark,
  Dna,
} from "lucide-react";
const subjects: [typeof Calculator, string][] = [
  [Calculator, "Математика"],
  [Languages, "Английский"],
  [Atom, "Физика"],
  [BookOpen, "Русский язык"],
  [FlaskConical, "Химия"],
  [Code2, "Информатика"],
  [Globe2, "География"],
  [Music2, "Музыка"],
  [Landmark, "История"],
  [Dna, "Биология"],
];
export default function Subjects() {
  const [slots, update] = useState([0, 1, 2, 3, 4, 5, 6]);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let i = 0;
    const timer = setInterval(() => {
      if (document.hidden || reduce.matches || scrollY > 430) return;
      const count = innerWidth <= 950 ? 3 : 7;
      const step = i++;
      update((prev) => {
        const next = prev.slice();
        const missing = subjects
          .map((_, x) => x)
          .filter((x) => !prev.includes(x));
        next[step % count] = missing[step % missing.length];
        return next;
      });
    }, 3000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="para-subjects" aria-label="Примеры предметов">
      {slots.map((n) => {
        const [Icon, text] = subjects[n];
        return (
          <span key={n}>
            <Icon />
            {text}
          </span>
        );
      })}
    </div>
  );
}
