import { cost, money, type Meeting } from "../../lib/shared";

export const times = ["10:00", "11:00", "14:00", "16:00"];
export const palettes = { pine: "Хвоя", sea: "Индиго", clay: "Терракота" };
export type Profile = {
  teacher: string;
  subject: string;
  theme: keyof typeof palettes;
  hourly: number;
  length: number;
  auto: boolean;
};
export const anna: Profile = {
  teacher: "Анна Белова",
  subject: "Математика",
  theme: "pine",
  hourly: 1200,
  length: 60,
  auto: false,
};
export const initial = (profile = anna) => ({
  profile,
  step: 0,
  time: times[1],
  meeting: "online" as Meeting,
  proposed: "",
  actual: profile.length,
  paid: false,
});
export type Lesson = ReturnType<typeof initial>;
export const total = (p: Profile, minutes: number) =>
  cost(p.hourly * 100, minutes);
export const period = (start: string, minutes: number) => {
  const end = Number(start.slice(0, 2)) * 60 + minutes;
  return (
    start + "–" + Math.floor(end / 60) + ":" + String(end % 60).padStart(2, "0")
  );
};
export const storageKey = "para.sample.lesson.v1";
export function restore(raw: string | null): Lesson {
  try {
    const d: Lesson = JSON.parse(raw || "null");
    const p = d.profile;
    if (
      [p.teacher, p.subject].every(
        (s) => typeof s === "string" && s.trim().length && s.length <= 40,
      ) &&
      Object.hasOwn(palettes, p.theme) &&
      typeof p.auto === "boolean" &&
      Number.isInteger(p.hourly) &&
      p.hourly > 0 &&
      p.hourly <= 100000 &&
      [30, 45, 60, 90].includes(p.length) &&
      times.includes(d.time) &&
      (d.proposed === "" ||
        (d.step === 1 &&
          times.includes(d.proposed) &&
          d.time !== d.proposed)) &&
      [0, 1, 2, 3, 4].includes(d.step) &&
      Number.isInteger(d.actual) &&
      d.actual > 0 &&
      d.actual <= 240 &&
      typeof d.paid === "boolean" &&
      (!d.paid || d.step === 4)
    )
      return {
        ...d,
        meeting: d.meeting === "in_person" ? "in_person" : "online",
      };
  } catch {
    /* Missing or old local exercise. */
  }
  return initial();
}

export const advice = [
  [
    "Запись на урок",
    "Выберите свободное время от лица Максима и отправьте пробную заявку.",
  ],
  [
    "Кабинет преподавателя",
    "Проверьте время в заявке. После подтверждения урок появится у ученика.",
  ],
  [
    "Кабинет ученика",
    "Максим видит урок. Попробуйте перенести встречу или перейти к её итогу.",
  ],
  [
    "Итог урока",
    "Укажите, сколько длилось занятие. В табель попадёт фактическое время.",
  ],
  ["Табель", "Отметьте получение денег и посмотрите, как изменится остаток."],
];
export const cues = [
  {
    at: 0,
    step: 0,
    text: "Я Анна, преподаю математику. Покажу, как в «Паре» ученик записывается на занятие, а я веду учёт часов.",
  },
  {
    at: 8.6,
    step: 0,
    text: "Максим открывает мою страницу и отправляет заявку. Здесь уже есть цена и свободное время.",
  },
  {
    at: 17,
    step: 1,
    text: "В своём кабинете я вижу, кто хочет заниматься и в какое время. Подтверждаю запись.",
  },
  {
    at: 24.12,
    step: 2,
    text: "А вот кабинет Максима. Здесь уже появился наш урок.",
  },
  {
    at: 28.54,
    step: 3,
    text: "По расписанию у нас час. Сегодня закончили раньше, поэтому я отмечаю сорок пять минут.",
  },
  {
    at: 36.55,
    step: 4,
    text: "При ставке 1 200 рублей в час получается 900 рублей. Сумма уже в табеле.",
  },
  {
    at: 44.75,
    step: 4,
    text: "Теперь попробуйте сами. Выберите оформление, укажите свой предмет и ставку за час.",
  },
];
export function brief(p: Profile, comment: string) {
  return [
    "Хочу обсудить свою версию «Пары».",
    p.teacher + " · " + p.subject,
    "Оформление — " + palettes[p.theme].toLowerCase() + ".",
    "Урок " +
      p.length +
      " мин · " +
      money(total(p, p.length)) +
      " при ставке " +
      money(p.hourly * 100) +
      " в час.",
    p.auto
      ? "Свободные часы можно бронировать сразу."
      : "Хочу подтверждать каждую запись.",
    comment.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}

// A shared example carries only presentation settings, in the fragment.
// The recipient starts with an empty exercise. No session or lesson is shared.
export function exampleHash({
  teacher,
  subject,
  theme,
  hourly,
  length,
  auto,
}: Profile) {
  return (
    "#example=" +
    encodeURIComponent(
      JSON.stringify([teacher, subject, theme, hourly, length, auto]),
    )
  );
}
export function localExample(hash: string) {
  try {
    if (hash.startsWith("#example=") && hash.length < 1800) {
      const row = JSON.parse(decodeURIComponent(hash.slice(9)));
      if (Array.isArray(row) && row.length === 6) {
        const [teacher, subject, theme, hourly, length, auto] = row;
        const lesson = initial({
          teacher,
          subject,
          theme,
          hourly,
          length,
          auto,
        });
        const checked = restore(JSON.stringify(lesson));
        if (
          typeof theme === "string" &&
          JSON.stringify(checked) === JSON.stringify(lesson)
        )
          return { key: storageKey + exampleHash(lesson.profile), lesson };
      }
    }
  } catch {
    /* An incomplete link must still open a working example. */
  }
  return { key: storageKey, lesson: initial() };
}
