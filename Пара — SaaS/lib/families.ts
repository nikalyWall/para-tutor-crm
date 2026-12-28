import { randomBytes } from "node:crypto";
import { type DB, ok, str, digest, lockWorkspace, botReady, env } from "./db";
import { person, lessons, slots } from "./schedule";
import { execute, invite } from "./actions";
import { meetingOptions, cost, local } from "./shared";
import { entitled, type Plan } from "./plans";
import { updateTimetable } from "./workspace";

export const accessDuration = 30 * 24 * 60;
type Identity = {
  teacher: string;
  student: string;
  role: "student" | "parent";
};
// The browser shares its cookie between tabs. A separate hint binds actions
// to the diary the user actually saw, even when two pupils have the same name.
type Viewer = Identity & { workspace: string };
export const familyView = (raw: string) => digest("family-view:" + raw);
export async function family(d: DB, raw?: string): Promise<Viewer | null> {
  if (!raw) return null;
  const hash = digest(raw);
  const id = await d.one(
    "select teacher from access_keys where key_hash=$1 and kind='session' and expires>now()",
    [hash],
  );
  if (!id || !entitled(await lockWorkspace(d, id.teacher), "portal"))
    return null;
  const identity = await d.one(
    "select teacher,student,role from access_keys where key_hash=$1 and kind='session' and expires>now()",
    [hash],
  );
  return identity ? { ...identity, workspace: familyView(raw) } : null;
}
async function membership(d: DB, teacher: string, student: string) {
  ok(
    await d.one("select 1 from roster where teacher=$1 and student=$2", [
      teacher,
      str(student),
    ]),
    "Ученик не найден",
    404,
  );
}
async function storeAccess(
  d: DB,
  { teacher, student, role }: Identity,
  kind: "invite" | "session",
) {
  const raw = randomBytes(32).toString("base64url");
  await d.rows(
    "insert into access_keys(key_hash,teacher,student,role,kind,expires) values ($1,$2,$3,$4,$5,now()+$6*interval '1 minute')",
    [
      digest(raw),
      teacher,
      student,
      role,
      kind,
      kind === "invite" ? 1440 : accessDuration,
    ],
  );
  return raw;
}
export async function exchange(d: DB, raw: string) {
  const key = digest(str(raw));
  const link = await d.one(
    "select teacher from access_keys where key_hash=$1 and kind='invite' and expires>now()",
    [key],
  );
  ok(
    link && entitled(await lockWorkspace(d, link.teacher), "portal"),
    "Приглашение недействительно. Запросите новое у преподавателя.",
    410,
  );
  const target = await d.one(
    "delete from access_keys where key_hash=$1 and kind='invite' and expires>now() returning teacher,student,role",
    [key],
  );
  ok(target, "Приглашение уже использовано. Запросите новое.", 410);
  return storeAccess(d, target, "session");
}
async function grants(d: DB, teacher: string, student: string, x: any) {
  ok(x.role === "student" || x.role === "parent", "Проверьте роль", 400);
  await membership(d, teacher, student);
  const revoke = x.action === "revoke";
  await d.rows(
    "delete from access_keys where teacher=$1 and student=$2 and role=$3 and (kind='invite' or $4)",
    [teacher, student, x.role, revoke],
  );
  if (revoke) {
    if (x.role === "student")
      await execute(d, await person(d, student), { action: "unlink" });
    return { ok: true };
  }
  const raw = await storeAccess(
    d,
    { teacher, student, role: x.role },
    "invite",
  );
  return { link: env.SITE_URL + "/join#" + raw };
}
export async function thread(
  d: DB,
  teacher: string,
  student: string,
  sender: string,
  x: any,
) {
  await membership(d, teacher, student);
  if (x.action === "send") {
    await d.throttle("chat:" + teacher + ":" + student + ":" + sender, 100);
    await d.rows(
      "insert into conversations(teacher,student,sender,body) values($1,$2,$3,$4)",
      [teacher, student, sender, str(x.text, 1500)],
    );
  }
  const rows = await d.rows(
    "select id,created_at sent,sender,body from conversations where teacher=$1 and student=$2 order by id desc limit 100",
    [teacher, student],
  );
  return { messages: rows.reverse() };
}
export async function dashboard(d: DB, id: string, plan: Plan) {
  ok(entitled(plan, "crm"), "Для кабинета нужен тариф с CRM");
  const me = await person(d, id);
  const cards = await d.rows(
    `select r.teacher,r.student,r.homework,r.notes,r.price,p.contact,p.chat is not null linked,p.name,t.info->>'subject' subject
 from roster r join people t on t.id=r.teacher join people p on p.id=r.student where r.teacher=$1 order by p.name`,
    [id],
  );
  const portal = entitled(plan, "portal");
  return {
    demo: false,
    sim: false,
    now: d.now.toISO(),
    zone: me.zone,
    me,
    cards,
    teachers: [me],
    slots: await slots(d, me),
    lessons: await lessons(d, id, true),
    payments: await d.rows(
      "select id,teacher,student,amount,paid::text from payments where teacher=$1 order by paid desc",
      [id],
    ),
    messages: [],
    changes: await d.rows(
      "select * from changes where actor=$1 order by at desc",
      [id],
    ),
    plan,
    botReady: botReady() && portal,
    grants: portal
      ? await d.rows(
          "select distinct student,role,kind from access_keys where teacher=$1 and expires>now()",
          [id],
        )
      : [],
    last: portal
      ? await d.rows(
          "select distinct on(student) student,body,sender,created_at from conversations where teacher=$1 order by student,id desc",
          [id],
        )
      : [],
  };
}
export async function crmAction(d: DB, teacher: string, plan: Plan, x: any) {
  ok(entitled(plan, "crm"), "Нужен тариф «Сайт и CRM» или «Вся Пара»");
  const cmd = x.action;
  if (cmd === "dashboard") return dashboard(d, teacher, plan);
  if (cmd === "timetable") return updateTimetable(d, teacher, x);
  if (["grant", "revoke", "thread", "send", "bind", "unlink"].includes(cmd)) {
    ok(entitled(plan, "portal"), "Доступно на тарифе «Вся Пара»");
    if (["grant", "revoke"].includes(cmd))
      return grants(d, teacher, x.student, x);
    if (["thread", "send"].includes(cmd))
      return thread(d, teacher, x.student, "teacher", x);
    if (cmd === "bind") {
      ok(botReady(), "Подключение бота пока не настроено", 503);
      if (x.student) await membership(d, teacher, x.student);
      return invite(d, x.student || teacher);
    }
  }
  const me = await person(d, teacher);
  if (cmd === "copy") {
    const l = await d.one(
      "select subject,begins,minutes from lessons where id=$1 and teacher=$2 and status='planned'",
      [str(x.id), teacher],
    );
    ok(l);
    return {
      text: `Здравствуйте! Напоминаю о занятии «${l.subject}». Встречаемся ${local(l.begins.toISOString(), me.zone).toFormat("d MMMM в HH:mm")} (${me.zone}), продолжительность ${l.minutes} мин. Подтвердите, пожалуйста, что время подходит.`,
    };
  }
  ok(
    [
      "preview",
      "create",
      "student",
      "card",
      "pay",
      "accept",
      "decline",
      "moveAgreed",
      "confirmed",
      "propose",
      "move",
      "keep",
      "done",
      "absent",
      "correct",
      "cancel",
      "unlink",
    ].includes(cmd),
    "Неизвестная команда",
    400,
  );
  if (["create", "preview", "card", "pay"].includes(cmd))
    await membership(d, teacher, x.student);
  if (cmd === "propose") {
    ok(
      plan === "full" &&
        (await d.one(
          "select 1 from lessons l where l.id=$1 and l.teacher=$2 and l.status='planned' and (exists(select 1 from access_keys a where a.teacher=l.teacher and a.student=l.student and a.role='student' and a.kind='session' and a.expires>now()) or exists(select 1 from people p where p.id=l.student and p.chat is not null))",
          [str(x.id), teacher],
        )),
      "Согласуйте перенос лично или пригласите ученика в кабинет.",
      409,
    );
  }
  if (cmd === "pay")
    ok(
      typeof x.key === "string" && x.key.length === 36,
      "Обновите форму платежа",
      400,
    );
  return execute(d, me, x);
}

export async function portal(d: DB, a: Viewer, x: any) {
  if (x.workspace !== undefined)
    ok(
      x.workspace === a.workspace,
      "В другой вкладке открыт другой дневник. Обновите страницу.",
      409,
    );
  const { teacher, student, role } = a;
  if (x.action === "thread" || x.action === "send")
    return thread(d, teacher, student, role, x);
  const t = await person(d, teacher);
  const s = await person(d, student);
  if (x.action === "portal") {
    const card = await d.one(
      "select homework,price from roster where teacher=$1 and student=$2",
      [teacher, student],
    );
    ok(card);
    const rows = await d.rows(
      `select id,subject,begins,ends,minutes,status,reply,proposal,proposer=$2 proposed_by_me,
       meeting,version,fact,cost,case when status='planned' and $3::boolean then place else '' end place
    from lessons where teacher=$1 and student=$2 order by begins desc`,
      [teacher, student, role === "student"],
    );
    const payments = await d.rows(
      "select amount,paid::text from payments where teacher=$1 and student=$2 order by paid desc",
      [teacher, student],
    );
    return {
      role,
      workspace: a.workspace,
      student: s.name,
      teacher: t.name,
      subject: t.info.subject,
      now: d.now.toISO(),
      zone: t.zone,
      homework: card.homework,
      lessons: rows,
      payments,
      minutes: t.info.minutes,
      amount: cost(card.price || t.info.price, t.info.minutes),
      options: meetingOptions(t.info.format),
      linked: s.linked,
      botReady: botReady(),
      starts:
        role === "student" && t.info.publish
          ? (await slots(d, t))
              .filter((v) => Date.parse(v.start) > +d.now + 1800000)
              .map((v) => v.start)
          : [],
    };
  }
  ok(role === "student", "Изменять занятия может ученик или преподаватель");
  if (x.action === "bind") {
    ok(botReady(), "Бот ещё не подключён", 503);
    return invite(d, student);
  }
  if (x.action === "unlink") return execute(d, s, { action: "unlink" });
  if (x.action === "apply") {
    ok(
      (await slots(d, t)).some((v) => v.start === x.start),
      "Выберите свободное время",
      409,
    );
    return execute(d, s, {
      action: "apply",
      teacher,
      start: x.start,
      meeting: x.meeting,
    });
  }
  ok(["yes", "propose", "cancel", "move", "keep"].includes(x.action));
  ok(
    await d.one(
      "select 1 from lessons where teacher=$1 and student=$2 and id=$3",
      [teacher, student, str(x.id)],
    ),
  );
  return execute(d, s, {
    action: x.action,
    id: x.id,
    version: x.version,
    start: x.start,
  });
}
