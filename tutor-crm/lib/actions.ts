import { DateTime, IANAZone } from "luxon";
import { randomUUID } from "node:crypto";
import { DB, ok, num, str, Problem, demo, sim, env, trial } from "./db";
import { free, person, lessonQuery } from "./schedule";
import {
  Person,
  Profile,
  cents,
  Prefs,
  meetingOptions,
  normalizedFormat,
  type Meeting,
} from "./shared";
import { signal, reminders, notice } from "./notices";
export type Input = Record<string, any>;
const parse = (s: string) => DateTime.fromISO(s, { zone: "utc" });
function price(v: unknown) {
  const c = cents(v);
  ok(c > 0 && c <= 100000000, "Введите сумму от 0,01 до 1 000 000 ₽", 400);
  return c;
}
function resolveMeeting(p: Profile, value?: unknown) {
  const choices = meetingOptions(p.format);
  const choice = value ?? choices[0];
  ok(
    choices.includes(choice as Meeting),
    "Преподаватель изменил формат занятий. Выберите доступный вариант.",
    409,
  );
  const place =
    choice === "in_person"
      ? p.address || (choices.length === 1 ? p.place : "")
      : p.place;
  ok(place, "Место занятия пока не указано. Обратитесь к репетитору.", 409);
  return { choice, place };
}
export async function createLesson(
  d: DB,
  t: Person,
  student: string,
  start: DateTime,
  request: boolean,
  source?: object,
  minutes = t.info.minutes,
  series?: string,
  meeting?: unknown,
) {
  const location = resolveMeeting(t.info, meeting);
  const card = await d.one(
    "select price from roster where teacher=$1 and student=$2",
    [t.id, student],
  );
  ok(card || request);
  await free(d, t, start, minutes);
  const r = await d.one(
    `insert into lessons(teacher,student,subject,place,begins,ends,minutes,rate,status,expires,source,series,created,meeting)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id`,
    [
      t.id,
      student,
      t.info.subject,
      location.place,
      start.toISO(),
      start.plus({ minutes }).toISO(),
      minutes,
      card?.price || t.info.price,
      request ? "request" : "planned",
      request ? d.now.plus({ minutes: 30 }).toISO() : null,
      source,
      series,
      d.now.toISO(),
      location.choice,
    ],
  );
  await signal(d, r.id, request ? "request" : "invite");
  return r.id as string;
}
export async function apply(d: DB, x: Input, me?: Person) {
  const t = await person(d, x.teacher);
  ok(t.role === "teacher" && t.info.publish, "Сейчас запись закрыта", 404);
  const start = parse(str(x.start));
  ok(
    start > d.now.plus({ minutes: 30 }) && start < d.now.plus({ days: 28 }),
    "Выберите свободное время в следующие 4 недели",
    400,
  );
  resolveMeeting(t.info, x.meeting);
  let student = me?.id;
  if (x.guest)
    ok(x.agree === true, "Подтвердите согласие на обработку данных", 400);
  if (!student) {
    ok(x.agree === true, "Подтвердите согласие на обработку данных", 400);
    const contact = str(x.contact);
    ok(contact.length >= 4, "Укажите телефон, почту или Telegram", 400);
    student = (
      await d.one(
        "insert into people(name,contact,role)values($1,$2,'student') returning id",
        [str(x.name, 65), contact],
      )
    ).id;
  } else ok(me?.role === "student");
  const src: Input = {
    goal: str(x.goal || "", 500, true),
    source: me ? "Кабинет" : "Сайт",
    consent: DateTime.utc().toISO(),
    consentVersion: x.guest ? "booking-v1" : undefined,
  };
  for (const k of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "referrer",
  ])
    if (x.source?.[k]) src[k] = str(x.source[k], 200, true);
  const auto = !!(d.space && t.info.auto);
  if (auto)
    await d.rows(
      "insert into roster(teacher,student) values($1,$2) on conflict do nothing",
      [t.id, student],
    );
  const id = await createLesson(
    d,
    t,
    student!,
    start,
    !auto,
    src,
    t.info.minutes,
    undefined,
    x.meeting,
  );
  if (auto) await d.rows("update lessons set reply='yes' where id=$1", [id]);
  return me && !x.guest
    ? { id }
    : {
        id,
        token: await d.token(me ? "receipt" : "status", student!, id, 4320),
      };
}
export async function schedule(d: DB, me: Person, x: Input) {
  ok(me.role === "teacher");
  resolveMeeting(me.info, x.meeting);
  const begin = parse(str(x.start)),
    minutes = num(x.minutes, 5, 480),
    count = num(x.count, 1, 16),
    times = [],
    conflicts: string[] = [];
  const anchor = begin.setZone(me.zone);
  for (let i = 0; i < count; i++) {
    const a = anchor.plus({ weeks: i }).toUTC();
    times.push(a);
    try {
      await free(d, me, a, minutes);
    } catch (e) {
      if (!(e instanceof Problem)) throw e;
      conflicts.push(
        a.setZone(me.zone).toFormat("dd.MM HH:mm") + " — " + e.message,
      );
    }
  }
  ok(!conflicts.length, conflicts.join(" / "), 409);
  if (x.action === "preview") return { preview: times.map((t) => t.toISO()) };
  const ids = [],
    series = count > 1 ? randomUUID() : undefined;
  for (const time of times)
    ids.push(
      await createLesson(
        d,
        me,
        str(x.student),
        time,
        false,
        undefined,
        minutes,
        series,
        x.meeting,
      ),
    );
  return { ids };
}
export async function change(d: DB, me: Person, x: Input) {
  const l = await d.one("select * from lessons where id=$1 for update", [
    str(x.id),
  ]);
  ok(l && (l.teacher === me.id || l.student === me.id));
  const t = me.id === l.teacher,
    cmd = x.action,
    a = [l.id],
    req = l.status === "request",
    planned = l.status === "planned";
  if (
    cmd === "done" &&
    l.status === "done" &&
    Number(x.fact || l.minutes) === l.fact
  )
    return {};
  ok(
    l.version === Number(x.version),
    "Действие устарело. Обновите список, чтобы увидеть текущий статус.",
    409,
  );
  const future = +l.begins > +d.now;
  if (cmd === "accept") {
    ok(t);
    ok(req && future, "Резерв уже истёк. Выберите новое время.", 409);
    const student = x.student || l.student;
    if (student !== l.student) {
      const existing = await d.one(
        "select 1 from roster where teacher=$1 and student=$2",
        [me.id, student],
      );
      ok(existing && l.source?.source === "Сайт");
    }
    await d.rows(
      "insert into roster(teacher,student) values($1,$2) on conflict do nothing",
      [me.id, student],
    );
    await d.rows(
      "update lessons set status='planned',expires=null,student=$2,version=version+1,proposer=null,proposal=null where id=$1",
      [l.id, student],
    );
    await signal(d, l.id, "invite");
    if (student !== l.student)
      await notice(
        d,
        l.student,
        "Заявка подтверждена. Ответить на приглашение можно в существующем кабинете.",
      );
  } else if (cmd === "decline") {
    ok(t && req);
    await d.rows(
      "update lessons set status='declined',version=version+1,reason=$2 where id=$1",
      [l.id, str(x.reason, 350)],
    );
    await signal(d, l.id, "decline");
  } else if (cmd === "yes") {
    ok(!t && planned && +l.ends > +d.now);
    await d.rows("update lessons set reply='yes' where id=$1", a);
    await signal(d, l.id, "yes");
  } else if (cmd === "cancel") {
    ok((planned || req) && (t || future));
    await d.rows(
      "update lessons set status='cancel',reply=case when student=$2 then 'no' else reply end,version=version+1,proposal=null,proposer=null where id=$1",
      [l.id, me.id],
    );
    await signal(d, l.id, "cancel");
  } else if (cmd === "propose") {
    ok(
      (req || planned) && future && !l.proposer,
      "Сначала согласуйте текущий перенос",
      409,
    );
    const start = parse(str(x.start));
    ok(+start !== +l.begins, "Выберите другое время", 400);
    await free(d, await person(d, l.teacher), start, l.minutes, l.id);
    await d.rows(
      "update lessons set proposal=$2,proposer=$3,version=version+1 where id=$1",
      [l.id, start.toISO(), me.id],
    );
    await signal(d, l.id, "propose", me.id);
  } else if (cmd === "move" || cmd === "keep") {
    ok(l.proposer && l.proposer !== me.id && (req || planned) && future);
    if (cmd === "move") {
      const start = DateTime.fromJSDate(l.proposal, { zone: "utc" });
      await free(d, await person(d, l.teacher), start, l.minutes, l.id);
      if (req)
        await d.rows(
          "insert into roster(teacher,student) values($1,$2) on conflict do nothing",
          [l.teacher, l.student],
        );
      await d.rows(
        "update lessons set begins=$2,ends=$3,version=version+1,proposal=null,proposer=null,reply='yes',expires=null,status='planned' where id=$1",
        [l.id, start.toISO(), start.plus({ minutes: l.minutes }).toISO()],
      );
    } else
      await d.rows(
        "update lessons set proposal=null,proposer=null,version=version+1 where id=$1",
        a,
      );
    await signal(d, l.id, cmd, me.id);
  } else if (["done", "absent", "correct"].includes(cmd)) {
    ok(t);
    const correction = cmd === "correct";
    ok(
      (correction ? ["done", "absent"].includes(l.status) : planned) &&
        +l.ends <= +d.now,
      "Отметьте урок после окончания. Для правки укажите причину.",
      409,
    );
    const fact =
      cmd === "absent" ? 0 : num(x.fact ?? l.minutes, correction ? 0 : 1, 720);
    const reason = correction ? str(x.reason, 350) : "Первая отметка";
    await d.rows(
      "insert into changes(lesson,actor,old_fact,new_fact,reason,at)values($1,$2,$3,$4,$5,$6)",
      [l.id, me.id, l.fact, fact, reason, d.now.toISO()],
    );
    await d.rows(
      "update lessons set status=$2,fact=$3,version=version+1,proposal=null,proposer=null where id=$1",
      [l.id, fact ? "done" : "absent", fact],
    );
    await d.rows(
      "update notices set delivery='stale' where lesson=$1 and delivery='pending'",
      a,
    );
  } else throw new Problem("Выберите действие");
  return {};
}
export async function settings(d: DB, me: Person, x: Input) {
  const prefs: Prefs = {
    remind: !!x.remind,
    motivate: !!x.motivate,
    quietFrom: num(x.quietFrom, 0, 23),
    quietTo: num(x.quietTo, 0, 23),
    before: [...new Set<string>(str(x.before).split(","))].map((n) =>
      num(n, 1, 10080),
    ),
  };
  ok(prefs.before.length <= 4, "Укажите до четырёх интервалов", 400);
  ok(
    IANAZone.isValidZone(x.zone),
    "Проверьте часовой пояс, например Europe/Moscow",
    400,
  );
  if (me.role === "teacher") {
    const time = (v: string) => {
      ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Проверьте часы работы", 400);
      return v;
    };
    const format = normalizedFormat(str(x.format, 45));
    const available = meetingOptions(format);
    const room = available.includes("in_person");
    const online = available.includes("online");
    const address = room
      ? str(x.address ?? (!online ? x.place : undefined), 300)
      : undefined;
    const info: Profile = {
      ...(d.space ? { ...me.info, ...x.branding } : {}),
      price: price(x.price),
      minutes: num(x.minutes, 5, 480),
      subject: str(x.subject),
      bio: str(x.bio, 650),
      audience: str(x.audience),
      experience: str(x.experience),
      format,
      address,
      place: online ? str(x.place, 300) : "",
      publish: !!x.publish,
      from: time(x.from),
      to: time(x.to),
      pause: time(x.pause),
      resume: time(x.resume),
      days: (Array.isArray(x.days) ? x.days : []).map((n) => num(n, 1, 7)),
      off: str(x.off, 650, true)
        .split(/[,\s]+/)
        .filter(Boolean),
    };
    ok(
      info.days.length &&
        info.from < info.to &&
        info.pause <= info.resume &&
        info.off.every((v) => parse(v).isValid),
      "Проверьте рабочие дни, часы и даты исключений",
      400,
    );
    await d.rows("update people set info=$2,name=$3 where id=$1", [
      me.id,
      info,
      str(x.name, 65),
    ]);
  }
  await d.rows("update people set prefs=$2,zone=$3 where id=$1", [
    me.id,
    prefs,
    x.zone,
  ]);
  const planned = await d.rows(
    lessonQuery +
      " where l.status='planned' and (l.teacher=$1 or l.student=$1) and l.ends>$2",
    [me.id, d.now.toISO()],
  );
  for (const l of planned) {
    await d.rows(
      "delete from notices where lesson=$1 and delivery='pending' and (kind like 'before%' or kind='mark')",
      [l.id],
    );
    await reminders(d, l);
  }
  return {};
}
export async function execute(d: DB, me: Person, x: Input) {
  switch (x.action) {
    case "create":
    case "preview":
      return schedule(d, me, x);
    case "apply":
      return apply(d, x, me);
    case "settings":
      return settings(d, me, x);
    case "clock": {
      ok(demo && me.role === "teacher");
      const time = x.time ? parse(x.time) : null;
      ok(!time || time.isValid, "Укажите корректные дату и время", 400);
      await d.rows(
        "insert into demo_clock(id,stamp) values(1,$1) on conflict(" +
          (d.space ? "space_id,id" : "id") +
          ") do update set stamp=$1",
        [time?.toISO()],
      );
      return {};
    }
    case "student": {
      ok(me.role === "teacher");
      const row = await d.one(
        "insert into people(role,name,contact)values('student',$1,$2)returning id",
        [str(x.name, 65), str(x.contact)],
      );
      await d.rows("insert into roster(teacher,student)values($1,$2)", [
        me.id,
        row.id,
      ]);
      return { id: row.id };
    }
    case "pay":
    case "card": {
      ok(
        me.role === "teacher" &&
          (await d.one("select 1 from roster where teacher=$1 and student=$2", [
            me.id,
            x.student,
          ])),
      );
      if (x.action === "pay") {
        ok(
          /^\d{4}-\d\d-\d\d$/.test(x.paid) && parse(x.paid).isValid,
          "Проверьте дату платежа",
          400,
        );
        await d.rows(
          "insert into payments(id,teacher,student,amount,paid) values($1,$2,$3,$4,$5) on conflict do nothing",
          [x.key, me.id, x.student, price(x.amount), x.paid],
        );
      } else
        await d.rows(
          "update roster set notes=$3,homework=$4,price=$5 where teacher=$1 and student=$2",
          [
            me.id,
            x.student,
            str(x.notes, 1500, true),
            str(x.homework, 1500, true),
            x.price ? price(x.price) : null,
          ],
        );
      return {};
    }
    case "unlink":
      if (!d.space && !trial) {
        await d.rows("delete from window_alerts where student=$1", [me.id]);
        await d.rows(
          "update notices set delivery='stale' where recipient=$1 and kind like 'window:%' and delivery='pending'",
          [me.id],
        );
      }
      await d.rows("update people set chat=null where id=$1", [me.id]);
      await d.rows("delete from tokens where person=$1 and purpose='bind'", [
        me.id,
      ]);
      return {};
    default:
      return change(d, me, x);
  }
}
export async function invite(d: DB, id: string) {
  const u = await person(d, id);
  ok(!u.linked, "Telegram уже связан с этим профилем", 409);
  const code = await d.token("bind", id, null, 10);
  if (sim) return { link: env.SITE_URL + "/connect#" + code };
  ok(env.BOT_USERNAME && env.BOT_TOKEN, "Настройте Telegram-бота", 503);
  return { link: "https://t.me/" + env.BOT_USERNAME + "?start=" + code };
}
