import { DateTime } from "luxon";
import {
  type Card,
  type Meeting,
  formats,
  publicProfile,
  exampleRoom,
  type Lesson,
  type State,
  type Person,
  cents,
  cost,
  defaults,
  fits,
  local,
  profile,
} from "../lib/shared";

export const subjects = [
  "Математика",
  "Английский язык",
  "Физика",
  "Русский язык",
];
const names = [
  "Максим Соколов",
  "София Орлова",
  "Мария Ким",
  "Данил Лебедев",
  "Алиса Белова",
  "Полина Зуева",
  "Никита Панов",
  "Лев Сидоров",
  "Дарья Петрова",
  "Антон Левин",
  "Вера Михайлова",
  "Саша Ларин",
];
export const assignments = [
  "Повторить материал прошлого урока",
  "Решить задания 3–5 и отметить сложные места",
  "Разобрать два примера из рабочей тетради",
  "Подготовить три вопроса к следующей встрече",
  "Выполнить тренировочный вариант за 30 минут",
];
export const notes = [
  "",
  "Разобрать ошибки в начале урока",
  "Уточнить удобное время на каникулы",
  "Оставить 10 минут на повторение",
];
export const reasons = [
  "Занятие перенесли по договорённости",
  "В расписании произошла накладка",
  "Исправление длительности урока",
];
const zone = "Europe/Moscow";
function ensure(
  value: unknown,
  reason = "Проверьте выбранное занятие.",
): asserts value {
  if (!value) throw Error(reason);
}
const numeric = (val: unknown, lo: number, hi: number) => {
  const n = Number(val);
  ensure(
    Number.isInteger(n) && n >= lo && n <= hi,
    "Проверьте числовое значение.",
  );
  return n;
};
const utc = (d: DateTime) => d.toUTC().toISO()!;
function addCard(s: State) {
  const i = s.cards.length;
  ensure(i < names.length, "Все учебные карточки уже добавлены.");
  s.cards.push({
    teacher: "teacher",
    student: "p" + i,
    name: names[i],
    subject: s.me.info.subject,
    price: null,
    notes: "",
    homework: "",
    contact: "Учебная карточка",
    linked: false,
  });
}
const blocks = (l: Lesson) =>
  !["cancel", "declined", "expired"].includes(l.status);
function isFree(s: State, start: DateTime, minutes: number, ignore?: string) {
  const a = +start,
    b = a + minutes * 60000;
  return (
    a > +local(s.now, zone) &&
    fits(s.me.info, start.setZone(zone), minutes) &&
    !s.lessons.some(
      (l) =>
        l.id !== ignore &&
        blocks(l) &&
        Date.parse(l.ends) > a &&
        Date.parse(l.begins) < b,
    )
  );
}
export function available(
  s: State,
  minutes = s.me.info.minutes,
  ignore?: string,
) {
  const slots: State["slots"] = [];
  const day = local(s.now, zone).startOf("day");
  const original = s.lessons.find((l) => l.id === ignore)?.begins;
  for (let i = 0; i < 14; i++) {
    const date = day.plus({ days: i });
    for (let j = 9 * 60; j < 20 * 60; j += 30) {
      const start = date.plus({ minutes: j });
      if (isFree(s, start, minutes, ignore) && utc(start) !== original)
        slots.push({ start: utc(start), teacher: s.me.id });
    }
  }
  return slots;
}
function addLesson(
  s: State,
  c: Card,
  start: DateTime,
  minutes: number,
  request = false,
  meeting: Meeting = "online",
) {
  const l: Lesson = {
    id: "lesson-" + s.lessons.length,
    teacher: s.me.id,
    student: c.student,
    tname: s.me.name,
    sname: c.name,
    subject: c.subject,
    meeting,
    place: meeting === "in_person" ? s.me.info.address! : s.me.info.place,
    begins: utc(start),
    ends: utc(start.plus({ minutes })),
    minutes,
    rate: c.price || s.me.info.price,
    status: request ? "request" : "planned",
    reply: "waiting",
    reason: "",
    expires: utc(local(s.now, zone).plus({ minutes: 30 })),
    proposal: "",
    proposer: "",
    version: 1,
    cost: 0,
    fact: 0,
    series: "",
    ...(request
      ? {
          source: {
            goal: "Разобрать сложную тему перед контрольной",
            source: "Кабинет ученика",
          },
        }
      : {}),
  };
  s.lessons.push(l);
  return l;
}
export function startDay(
  subjectIndex: number,
  day = DateTime.now().setZone(zone).toISODate()!,
  showcase = false,
): State {
  const date = local(day, zone).startOf("day");
  ensure(date.isValid && date.toISODate() === day);
  const subject = subjects[numeric(subjectIndex, 0, subjects.length - 1)];
  const me: Person = {
    id: "teacher",
    role: "teacher",
    name: "Анна Белова",
    zone,
    slug: "",
    contact: "",
    linked: false,
    prefs: { ...defaults, remind: false },
    info: {
      ...profile,
      subject,
      format: formats[2],
      address: exampleRoom,
      place: "Онлайн · учебная встреча",
      publish: false,
    },
  };
  const s: State = {
    me,
    now: utc(date.plus({ hours: 10, minutes: 20 })),
    teachers: [me],
    slots: [],
    lessons: [],
    payments: [],
    cards: [],
    messages: [],
    changes: [],
    zone,
    sim: false,
    demo: false,
    practice: true,
  };
  for (let i = 0; i < 4; i++) addCard(s);
  const at = (hour: number, days = 0) => date.plus({ days, hours: hour });
  addLesson(s, s.cards[0], at(9), 60);
  addLesson(s, s.cards[1], at(11), 60, false, "in_person").reply = "yes";
  addLesson(s, s.cards[2], at(14), 45);
  addLesson(s, s.cards[3], at(17), 60).reply = "yes";
  addLesson(s, s.cards[0], at(16, 1), 60, true, "in_person");
  for (let i = 1; i <= 3; i++) {
    const l = addLesson(s, s.cards[i], at(15, -i), 60);
    l.status = "done";
    l.fact = 60;
    l.cost = l.rate;
    l.reply = "yes";
    s.payments.push({
      teacher: me.id,
      student: l.student,
      paid: at(15, -i).toISODate()!,
      amount: l.cost,
      id: "pay-" + i,
    });
  }
  // The comparison has its own stable scenario. The regular tutorial and its
  // saved event IDs stay unchanged. Include both debt and unspent credit.
  if (showcase) {
    s.payments[0].amount -= 60000;
    s.payments[1].amount += 90000;
    for (const [offset, hour, index, minutes] of [
      [1, 10, 3, 60],
      [1, 12, 1, 45],
      [2, 11, 0, 60],
      [3, 14, 2, 45],
      [3, 16, 1, 60],
      [3, 18, 3, 60],
      [4, 10, 2, 45],
      [5, 11, 0, 60],
      [5, 15, 3, 60],
    ]) {
      const lesson = addLesson(s, s.cards[index], at(hour, offset), minutes);
      if (index !== 1) lesson.reply = "yes";
    }
  }
  s.lessons.sort((a, b) => a.begins.localeCompare(b.begins));
  return s;
}
export function studentView(s: State, id: string, family = false): State {
  const c = s.cards.find((c) => c.student === id)!;
  const teacher = { ...s.me, info: { ...publicProfile(s.me.info), place: "" } };
  const me: Person = { ...teacher, id, role: "student", name: c.name };
  return {
    ...s,
    me,
    teachers: [teacher],
    cards: [{ ...c, notes: "", name: s.me.name, contact: "" }],
    changes: [],
    lessons: s.lessons
      .filter((l) => l.student === id)
      .map((l) => ({
        ...l,
        place: !family && l.status === "planned" ? l.place : "",
        source: undefined,
        contact: undefined,
      })),
    payments: family ? [] : s.payments.filter((m) => m.student === id),
  };
}
export type Event = { action: string; fields: Record<string, string | number> };
export function change(s: State, { action, fields: x }: Event) {
  const id = String(x.student || "p0");
  const card = s.cards.find((c) => c.student === id);
  ensure(card, "Выберите ученика.");
  const at = local(String(x.start || ""), zone);
  if (action === "student") {
    addCard(s);
    return;
  }
  if (action === "pay") {
    const amount = cents(x.amount),
      paid = String(x.paid);
    ensure(
      amount > 0 && amount <= 100000000,
      "Введите сумму от 0,01 до 1 000 000 ₽.",
    );
    ensure(local(paid, zone).toISODate() === paid, "Проверьте дату оплаты.");
    s.payments.push({
      amount,
      paid,
      student: id,
      teacher: s.me.id,
      id: "payment-" + s.payments.length,
    });
    return;
  }
  if (action === "card") {
    const price = x.price ? cents(x.price) : null;
    ensure(
      price === null || (price > 0 && price <= 100000000),
      "Проверьте ставку за час.",
    );
    const homework = String(x.homework || ""),
      note = String(x.notes || "");
    ensure(
      (!homework || assignments.includes(homework)) && notes.includes(note),
    );
    Object.assign(card, { homework, notes: note, price });
    return;
  }
  if (["create", "preview", "apply"].includes(action)) {
    const meeting = x.meeting ?? "online";
    ensure(
      meeting === "online" || meeting === "in_person",
      "Выберите формат занятия.",
    );
    const book = action === "apply",
      minutes = book ? 60 : numeric(x.minutes, 5, 480),
      count = book ? 1 : numeric(x.count, 1, 16);
    ensure(
      at.isValid && at < local(s.now, zone).plus({ years: 2 }),
      "Проверьте дату урока.",
    );
    const dates = Array.from({ length: count }, (_, i) =>
      at.plus({ weeks: i }),
    );
    for (const start of dates) {
      ensure(
        fits(s.me.info, start, minutes),
        "Выберите время с 09:00 до 20:00. Перерыв с 13:00 до 14:00.",
      );
      ensure(
        isFree(s, start, minutes),
        "Время " +
          start.toFormat("dd.MM в HH:mm") +
          " занято или уже прошло. Выберите другое.",
      );
    }
    if (action === "preview") return { preview: dates.map(utc) };
    const series = count > 1 ? "series-" + s.lessons.length : "";
    for (const d of dates)
      addLesson(s, card, d, minutes, book, meeting).series = series;
  } else {
    const l = s.lessons.find((l) => l.id === x.id);
    ensure(
      l && l.version === Number(x.version),
      "Запись уже изменилась. Откройте её заново.",
    );
    const planned = l.status === "planned",
      request = l.status === "request";
    if (action === "accept") {
      ensure(request);
      l.status = "planned";
      l.reply = "waiting";
    } else if (action === "decline") {
      ensure(request);
      l.status = "declined";
      l.reason = reasons[1];
    } else if (action === "cancel") {
      ensure(planned || request);
      l.status = "cancel";
      l.cost = 0;
    } else if (action === "yes") {
      ensure(planned);
      l.reply = "yes";
    } else if (action === "propose") {
      ensure(
        (planned || request) &&
          l.begins > s.now &&
          at.isValid &&
          isFree(s, at, l.minutes, l.id),
        "Выберите свободное время для переноса.",
      );
      l.begins = utc(at);
      l.ends = utc(at.plus({ minutes: l.minutes }));
      l.status = "planned";
      l.reply = "yes";
    } else if (["done", "absent", "correct"].includes(action)) {
      const correction = action === "correct";
      ensure(
        correction
          ? ["done", "absent"].includes(l.status)
          : planned && l.ends <= s.now,
      );
      const fact =
        action === "absent"
          ? 0
          : numeric(x.fact ?? l.minutes, correction ? 0 : 1, 720);
      if (correction)
        s.changes.push({
          lesson: l.id,
          old_fact: l.fact,
          new_fact: fact,
          at: s.now,
          reason: reasons[2],
        });
      l.status = fact ? "done" : "absent";
      l.fact = fact;
      l.cost = cost(l.rate, fact);
    } else throw Error("Выберите другое действие.");
    l.version++;
  }
  s.lessons.sort((a, b) => a.begins.localeCompare(b.begins));
}
export type Session = {
  day: string;
  subject: number;
  events: Event[];
  showcase?: boolean;
};
export function restore(record: Session) {
  const s = startDay(record.subject, record.day, record.showcase === true);
  ensure(Array.isArray(record.events) && record.events.length <= 500);
  for (const e of record.events) change(s, e);
  return s;
}
// Save only the fixed exercise vocabulary and numeric inputs, never notes or contact data from an open text field.
export function recordAction(
  action: string,
  data: Record<string, unknown>,
  student?: string,
): Event {
  const fields: Event["fields"] = {};
  for (const k of [
    "id",
    "version",
    "paid",
    "student",
    "minutes",
    "count",
    "start",
    "amount",
    "fact",
    "homework",
    "notes",
    "price",
  ]) {
    const v = data[k];
    if (typeof v === "number" || typeof v === "string") fields[k] = v;
  }
  if (["preview", "create", "apply"].includes(action)) {
    ensure(
      data.meeting === "online" || data.meeting === "in_person",
      "Выберите формат занятия.",
    );
    fields.meeting = data.meeting;
  }
  if (student) fields.student = student;
  if (action !== "card")
    for (const k of ["price", "homework", "notes"]) delete fields[k];
  if (action !== "pay") delete fields.amount;
  return { action, fields };
}
export function balance(s: State, id: string) {
  return (
    s.lessons.filter((l) => l.student === id).reduce((a, l) => a + l.cost, 0) -
    s.payments.filter((p) => p.student === id).reduce((a, p) => a + p.amount, 0)
  );
}
