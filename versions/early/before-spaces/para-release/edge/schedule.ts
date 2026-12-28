import { DateTime } from "npm:luxon@3.7.2";
import { DB, ok, Problem } from "./db.ts";
import { Profile, Slot, defaults, Person, Lesson } from "./shared.ts";
export async function person(d: DB, id: string): Promise<Person> {
  const u = await d.one(
    "select id,name,contact,slug,zone,role,info,prefs,chat is not null as linked from people where id=$1",
    [id],
  );
  ok(u, "Войдите в кабинет", 401);
  u.prefs = { ...defaults, ...u.prefs };
  return u as Person;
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
export async function slots(
  d: DB,
  t: Person,
  minutes = t.info.minutes,
  ignore?: string,
): Promise<Slot[]> {
  const p = t.info,
    from = d.now.setZone(t.zone).startOf("day"),
    busy = await d.rows(
      "select begins,ends from lessons where teacher=$1 and ends>$2 and status in ('planned','request','absent','done') and id is distinct from $3",
      [t.id, d.now.toISO(), ignore || null],
    );
  const out: Slot[] = [];
  for (let i = 0; i < 28; i++) {
    const day = from.plus({ days: i });
    const dayTime = (s: string) =>
      day.set({ hour: +s.slice(0, 2), minute: +s.slice(3) });
    for (
      let a = dayTime(p.from);
      a < dayTime(p.to);
      a = a.plus({ minutes: 30 })
    ) {
      if (a <= d.now || !fits(p, a, minutes)) continue;
      if (
        !busy.some(
          (l) =>
            +l.begins < a.toMillis() + minutes * 60000 &&
            +l.ends > a.toMillis(),
        )
      )
        out.push({ start: a.toUTC().toISO()!, teacher: t.id });
    }
  }
  return out;
}
export async function free(
  d: DB,
  t: Person,
  begin: DateTime,
  minutes: number,
  ignore?: string,
) {
  ok(
    begin.isValid &&
      begin > d.now &&
      begin < d.now.plus({ years: 2 }) &&
      fits(t.info, begin.setZone(t.zone), minutes),
    "Выберите будущее время в пределах рабочих часов вне перерыва.",
    400,
  );
  const row = await d.one(
    "select id from lessons where teacher=$1 and id is distinct from $2 and begins<$3 and ends>$4 and status in ('request','planned','done','absent')",
    [t.id, ignore || null, begin.plus({ minutes }).toISO(), begin.toISO()],
  );
  if (row)
    throw new Problem(
      "Интервал " +
        begin.setZone(t.zone).toFormat("dd.MM HH:mm") +
        " уже занят. Выберите другое время.",
      409,
    );
}
export const lessonQuery = `select l.*,t.name tname,s.name sname,s.contact,s.chat is not null as linked,
 (select delivery from notices where lesson=l.id and recipient=s.id and kind in ('invite','move','propose','decline','cancel') order by version desc,due desc limit 1) delivery
 from lessons l join people t on t.id=l.teacher join people s on s.id=l.student`;
export async function lessons(
  d: DB,
  id: string,
  teacher: boolean,
): Promise<Lesson[]> {
  const r = await d.rows(
    lessonQuery +
      " where l." +
      (teacher ? "teacher" : "student") +
      "=$1 order by l.begins",
    [id],
  );
  return r.map((x) => {
    if (!teacher) {
      delete x.source;
      delete x.contact;
    }
    return x as Lesson;
  });
}
