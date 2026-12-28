import { local, labels, type Card, type Lesson, type State } from "./shared";

export const byStart = (a: Lesson, b: Lesson) =>
  Date.parse(a.begins) - Date.parse(b.begins);
export const onCalendar = (lesson: Lesson) =>
  ["planned", "done", "absent", "request"].includes(lesson.status);
export const isPending = (lesson: Lesson, now: string) =>
  lesson.status === "planned" && Date.parse(lesson.ends) <= Date.parse(now);

export function normalizeSearch(text: string) {
  return text
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .trim()
    .replace(/\s+/g, " ");
}
export function matchesSearch(query: string, value: string) {
  const clean = normalizeSearch(query);
  if (!clean) return true;
  if (/^[\d ()+-]+$/.test(clean) && /\d/.test(clean)) {
    const digits = clean.replace(/\D/g, "");
    return value.replace(/\D/g, "").includes(digits);
  }
  const normalized = normalizeSearch(value);
  return clean.split(" ").every((part) => normalized.includes(part));
}

export type StudentEntry = {
  card: Card;
  due: number;
  last?: Lesson;
  next?: Lesson;
  pending: number;
  searchText: string;
};

// This index is for a teacher's own visible cards. Never index private notes.
export function studentDirectory(state: State): StudentEntry[] {
  const map = new Map<string, StudentEntry>();
  for (const card of state.cards) {
    if (card.teacher !== state.me.id) continue;
    map.set(card.student, {
      card,
      due: 0,
      pending: 0,
      searchText: [card.name, card.contact, card.subject]
        .filter(Boolean)
        .join(" "),
    });
  }
  const now = Date.parse(state.now);
  for (const lesson of state.lessons) {
    if (lesson.teacher !== state.me.id) continue;
    const row = map.get(lesson.student);
    if (!row) continue;
    row.due += lesson.cost;
    if (
      lesson.status === "done" &&
      (!row.last || byStart(row.last, lesson) < 0)
    )
      row.last = lesson;
    if (lesson.status !== "planned") continue;
    if (Date.parse(lesson.ends) <= now) row.pending++;
    else if (!row.next || byStart(row.next, lesson) > 0) row.next = lesson;
  }
  for (const payment of state.payments) {
    if (payment.teacher !== state.me.id) continue;
    const row = map.get(payment.student);
    if (row) row.due -= payment.amount;
  }
  return [...map.values()];
}

// Calendar terms stay separate from phone digits and from personal notes.
// Sort once per snapshot. Formatting local dates lazily keeps name searches cheap.
const months = [
  "январь января",
  "февраль февраля",
  "март марта",
  "апрель апреля",
  "май мая",
  "июнь июня",
  "июль июля",
  "август августа",
  "сентябрь сентября",
  "октябрь октября",
  "ноябрь ноября",
  "декабрь декабря",
];
const weekdays = [
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
  "воскресенье",
];
const pad = (n: number) => String(n).padStart(2, "0");
const monthOf = (word: string) =>
  months.findIndex((m) => m.split(" ").includes(word)) + 1;
const numericDate = /^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?$/;
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const time = /^(\d{1,2}):(\d{2})$/;

export function lessonIndex(s: State) {
  const now = Date.parse(s.now);
  const today = local(s.now, s.zone).startOf("day");
  const relative = new Map(
    ["вчера", "сегодня", "завтра", "послезавтра"].map(
      (word, i) => [word, today.plus({ days: i - 1 }).toISODate()!] as const,
    ),
  );
  const formatter = new Intl.DateTimeFormat("ru-RU", {
    timeZone: s.zone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const calendar = new Map<
    number,
    { key: string; clock: string; weekday: string }
  >();
  function stamp(begin: number) {
    let v = calendar.get(begin);
    if (!v) {
      const { year, month, day, hour, minute, weekday } = Object.fromEntries(
        formatter.formatToParts(begin).map((p) => [p.type, p.value]),
      );
      v = {
        key: year + "-" + month + "-" + day,
        clock: hour + ":" + minute,
        weekday,
      };
      calendar.set(begin, v);
    }
    return v;
  }
  const rows = s.lessons
    .filter((l) => l.teacher === s.me.id && onCalendar(l))
    .map((lesson) => {
      const past = Date.parse(lesson.ends) <= now;
      const status =
        lesson.status === "planned" && past
          ? "Без отметки"
          : labels[lesson.status] +
            (lesson.status === "planned"
              ? " " + (labels[lesson.reply] || "")
              : "");
      return {
        lesson,
        begin: Date.parse(lesson.begins),
        past,
        text: normalizeSearch([lesson.sname, lesson.subject, status].join(" ")),
      };
    })
    .filter((row) => Number.isFinite(row.begin))
    .sort(
      (a, b) =>
        Number(a.past) - Number(b.past) ||
        (a.past ? -1 : 1) * (a.begin - b.begin),
    );

  function find(query: string) {
    const clean = normalizeSearch(query).replace(/[,]+/g, " ").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    let date = "",
      month = "",
      day = "",
      year = "",
      clock = "";
    const words: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      const word = parts[i],
        numeric = word.match(numericDate),
        hm = word.match(time);
      if (
        (word === "в" && time.test(parts[i + 1])) ||
        (word === "на" && relative.has(parts[i + 1]))
      )
        continue;
      if (relative.has(word)) date = relative.get(word)!;
      else if (isoDate.test(word)) date = word;
      else if (numeric) {
        day = pad(+numeric[1]);
        month = pad(+numeric[2]);
        year = numeric[3] || "";
      } else if (hm) clock = pad(+hm[1]) + ":" + hm[2];
      else if (/^\d{1,2}$/.test(word) && monthOf(parts[i + 1]))
        day = pad(+word);
      else if (monthOf(word)) month = pad(monthOf(word));
      else if (/^\d{4}$/.test(word) && month) year = word;
      else words.push(word);
    }
    const explicit =
      date || (year && day && month ? [year, month, day].join("-") : "");
    const results = rows
      .filter(({ begin, text }) => {
        if (!date && !month && !clock && !words.length) return true;
        if (
          words.some(
            (w) =>
              !text.includes(w) &&
              !(
                w.length >= 3 &&
                weekdays.some((d) => d.startsWith(w)) &&
                stamp(begin).weekday.startsWith(w)
              ),
          )
        )
          return false;
        if (!date && !month && !clock) return true;
        const v = stamp(begin);
        return (
          (!explicit || v.key === explicit) &&
          (!month || v.key.slice(5, 7) === month) &&
          (!day || v.key.slice(8) === day) &&
          (!year || v.key.slice(0, 4) === year) &&
          (!clock || v.clock === clock)
        );
      })
      .map((r) => r.lesson);
    let target = "";
    if (!words.length && (explicit || (day && month))) {
      // For a date without a year prefer the first matching lesson. Otherwise
      // choose its next occurrence, including 29 February. Display the full year.
      if (explicit) target = explicit;
      else if (results.length)
        target = local(results[0].begins, s.zone).toISODate()!;
      else
        for (let y = today.year; y <= today.year + 8; y++) {
          const key = [y, month, day].join("-");
          if (key >= today.toISODate()! && local(key, s.zone).isValid) {
            target = key;
            break;
          }
        }
    }
    if (target && (!local(target, s.zone).isValid || target.startsWith("0000")))
      target = "";
    return { results, target };
  }
  return find;
}

export function searchLessons(s: State, query: string) {
  return lessonIndex(s)(query).results;
}

export function balanceTotals(rows: StudentEntry[]) {
  let due = 0,
    credit = 0,
    owing = 0,
    prepaid = 0;
  for (const row of rows) {
    if (row.due > 0) {
      due += row.due;
      owing++;
    } else if (row.due < 0) {
      credit -= row.due;
      prepaid++;
    }
  }
  return { due, credit, owing, prepaid };
}

// A receipt may settle older lessons. Allocate before filtering by lesson date.
// Any unused payment remains in the learner's account, even without a lesson.
export function settledLessons(state: State) {
  const payments = new Map<string, number>();
  const teacher = state.me.id;
  for (const p of state.payments) {
    if (p.teacher === teacher)
      payments.set(p.student, (payments.get(p.student) || 0) + p.amount);
  }
  return state.lessons
    .filter(
      (l) =>
        l.teacher === teacher &&
        ["planned", "done", "absent", "cancel"].includes(l.status),
    )
    .sort(byStart)
    .map((l) => {
      const available = payments.get(l.student) || 0;
      const paid = Math.min(available, l.cost);
      payments.set(l.student, available - paid);
      return { ...l, paid, balance: l.cost - paid };
    });
}

export function asCsv(rows: string[][]) {
  return (
    "\ufeff" +
    rows
      .map((line) =>
        line
          .map(
            (v) =>
              '"' + v.replace(/^[\s=+@-]/, "' $&").replaceAll('"', '""') + '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
