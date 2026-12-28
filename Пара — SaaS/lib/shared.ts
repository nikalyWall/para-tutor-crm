import { DateTime } from "luxon";
export type Prefs = {
  before: number[];
  quietFrom: number;
  quietTo: number;
  motivate: boolean;
  remind: boolean;
};
export const defaults: Prefs = {
  before: [1440, 30],
  quietFrom: 22,
  quietTo: 8,
  motivate: true,
  remind: true,
};
export type Branding = {
  vk?: string;
  telegram?: string;
  brand: string;
  theme: "pine" | "sea" | "clay";
  auto: boolean;
  homework: boolean;
  progress: boolean;
};
export type Identity = Branding & {
  scoped?: boolean;
  family?: string;
  full: boolean;
  site: string;
  teacher: string;
  student?: string;
  subject: string;
  published: boolean;
};
export type Profile = Partial<Branding> & {
  subject: string;
  bio: string;
  audience: string;
  format: string;
  place: string;
  address?: string;
  experience: string;
  price: number;
  minutes: number;
  from: string;
  to: string;
  pause: string;
  resume: string;
  days: number[];
  off: string[];
  publish: boolean;
};
export const profile: Profile = {
  subject: "Математика",
  bio: "Разберём сложные темы на простых примерах. На первой встрече определим твой уровень и составим план подготовки.",
  audience: "5–11 классы",
  experience: "8 лет",
  format: "Онлайн",
  place: "https://meet.example.org/algebra",
  price: 120000,
  minutes: 60,
  from: "09:00",
  to: "20:00",
  pause: "13:00",
  resume: "14:00",
  days: [1, 2, 3, 4, 5, 6, 7],
  off: [],
  publish: true,
};
export type Person = {
  id: string;
  name: string;
  role: "teacher" | "student";
  contact: string;
  slug: string;
  zone: string;
  info: Profile;
  prefs: Prefs;
  linked: boolean;
};
export type Card = {
  profileCode?: string;
  joins?: { role: string; number: string }[];
  family?: string;
  unread?: number;
  teacher: string;
  student: string;
  name: string;
  price: number | null;
  notes: string;
  homework: string;
  contact: string;
  linked: boolean;
  subject: string;
};
export type Slot = { start: string; teacher: string };
export type Button = { label: string; key: string };
export type Notice = {
  id: string;
  body: string;
  kind: string;
  buttons: Button[];
  due: string;
  delivery: string;
  lesson: string;
};
export type Lesson = {
  id: string;
  teacher: string;
  student: string;
  tname: string;
  sname: string;
  subject: string;
  place: string;
  meeting?: Meeting | null;
  begins: string;
  ends: string;
  minutes: number;
  rate: number;
  status: string;
  reply: string;
  reason: string;
  expires: string;
  proposal: string;
  proposer: string;
  version: number;
  cost: number;
  fact: number;
  source?: Record<string, string>;
  series: string;
  linked?: boolean;
  delivery?: string;
  contact?: string;
};
export type Payment = {
  id: string;
  teacher: string;
  student: string;
  amount: number;
  paid: string;
};
export type State = {
  plan?: import("./plans").Plan;
  botReady?: boolean;
  grants?: { student: string; role: string; kind: string }[];
  practice?: boolean;
  personal?: Identity;
  profileCode?: string;
  waitingJoins?: number;
  demo: boolean;
  sim: boolean;
  now: string;
  me: Person;
  teachers: Person[];
  slots: Slot[];
  lessons: Lesson[];
  cards: Card[];
  payments: Payment[];
  messages: Notice[];
  changes: {
    lesson: string;
    old_fact: number;
    new_fact: number;
    reason: string;
    at: string;
  }[];
  zone: string;
  link?: string;
};
export const labels: Record<string, string> = {
  request: "Новая заявка",
  planned: "Запланирован",
  absent: "Неявка",
  done: "Проведён",
  cancel: "Отменён",
  expired: "Резерв истёк",
  declined: "Отклонена",
  waiting: "Ждём ответа",
  yes: "Подтверждён",
  no: "Отказ",
  sent: "Отправлено",
  mock: "В симуляторе",
  pending: "В очереди",
  failed: "Ошибка отправки",
  unlinked: "Telegram не подключён",
  skipped: "Пропущено",
  stale: "Неактуально",
};
export const local = (iso: string, zone = "Europe/Moscow") =>
  DateTime.fromISO(iso, { zone }).setLocale("ru");
export const money = (c: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(c / 100) +
  " ₽";
export const duration = (m: number) =>
  [
    m >= 60 ? Math.floor(m / 60) + " ч" : "",
    m % 60 || !m ? (m % 60) + " мин" : "",
  ]
    .filter(Boolean)
    .join(" ");
export function cents(raw: unknown) {
  const v = String(raw).trim().replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(v)) return 0;
  const [r, k = ""] = v.split(".");
  return Number(r) * 100 + Number(k.padEnd(2, "0"));
}
export function cost(rate: number, min: number) {
  return Math.floor((rate * min + 30) / 60);
}
export function progress(rows: Lesson[], now: string, zone: string) {
  const counts = new Map<string, number>(),
    start = local(now, zone).startOf("week");
  for (const x of rows)
    if (x.status === "done") {
      const week = local(x.begins, zone).startOf("week").toISODate()!;
      counts.set(week, (counts.get(week) || 0) + 1);
    }
  const count = counts.get(start.toISODate()!) || 0;
  let streak = 0;
  for (
    let d = count >= 2 ? start : start.minus({ weeks: 1 });
    (counts.get(d.toISODate()!) || 0) >= 2;
    d = d.minus({ weeks: 1 })
  )
    streak++;
  return { count, streak };
}
// Apply each payment to the student's oldest outstanding charge.
export function ledger(rows: Lesson[], payments: Payment[]) {
  const funds = new Map<string, number>();
  for (const p of payments) {
    const k = p.student + p.teacher;
    funds.set(k, (funds.get(k) || 0) + p.amount);
  }
  const entries = rows
    .filter((l) => ["planned", "done", "absent", "cancel"].includes(l.status))
    .sort((a, b) => a.begins.localeCompare(b.begins))
    .map((l) => {
      const k = l.student + l.teacher;
      const paid = Math.min(funds.get(k) || 0, l.cost);
      funds.set(k, (funds.get(k) || 0) - paid);
      return { ...l, paid, balance: l.cost - paid };
    });
  for (const [k, amount] of funds)
    if (amount) {
      const last = entries.filter((l) => l.student + l.teacher === k).at(-1);
      if (last) {
        last.paid += amount;
        last.balance -= amount;
      }
    }
  return entries;
}

export function fits(p: Profile, begin: DateTime, minutes: number) {
  const end = begin.plus({ minutes }),
    a = begin.toFormat("HH:mm"),
    b = end.toFormat("HH:mm");
  return (
    begin.isValid &&
    !begin.second &&
    !begin.millisecond &&
    begin.hasSame(end, "day") &&
    p.days.includes(begin.weekday) &&
    !p.off.includes(begin.toISODate()!) &&
    a >= p.from &&
    b <= p.to &&
    (p.pause === p.resume || a >= p.resume || b <= p.pause)
  );
}

export type Meeting = "online" | "in_person";
export const formats = ["Онлайн", "У репетитора", "Онлайн или у репетитора"];
export function meetingOptions(format: string): Meeting[] {
  const room = /очно|лично|у репетитора|у преподавателя|офлайн|оффлайн/i.test(
    format,
  );
  return room
    ? /онлайн/i.test(format)
      ? ["online", "in_person"]
      : ["in_person"]
    : ["online"];
}
export function normalizedFormat(value: string) {
  const options = meetingOptions(value);
  return options.length > 1
    ? formats[2]
    : options[0] === "in_person"
      ? formats[1]
      : formats[0];
}
export const exampleRoom = "Учебная ул., 7 · кабинет 12 (пример)";
export const meetingName = (meeting?: string | null) =>
  meeting === "in_person"
    ? "У репетитора"
    : meeting === "online"
      ? "Онлайн"
      : "По договорённости";
export function lessonFormat(l: { meeting?: Meeting | null; place?: string }) {
  if (
    !l.meeting &&
    (/^https:\/\//i.test(l.place || "") || /^онлайн/i.test(l.place || ""))
  )
    return formats[0];
  return meetingName(l.meeting);
}
export function publicProfile(p: Profile) {
  const { place, address, ...publicDetails } = p;
  return publicDetails;
}
export function suggestedSlots(s: State, limit = 3) {
  const choices: Slot[] = [];
  let after = Date.parse(s.now) + 30 * 60000;
  for (const slot of s.slots) {
    const stamp = Date.parse(slot.start);
    if (slot.teacher !== s.me.id || stamp < after) continue;
    choices.push(slot);
    after = stamp + s.me.info.minutes * 60000;
    if (choices.length === limit) break;
  }
  return choices;
}
