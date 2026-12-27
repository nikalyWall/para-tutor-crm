import { registration, profileCode } from "./accounts";
import { randomBytes, randomUUID } from "node:crypto";
import { DateTime } from "luxon";
import { DB, ok, str, num, digest, same, tx } from "./db";
import { person } from "./schedule";
import {
  profile,
  type Branding,
  normalizedFormat,
  exampleRoom,
  meetingOptions,
} from "./shared";
import { createLesson, type Input } from "./actions";

const secret = () => randomBytes(24).toString("base64url");
const siteKey = (full: string) => digest("booking/" + full);
export const invalidLink =
  "Демо недоступно. Проверьте ссылку или попросите новую.";
export function parseAccess(value: unknown) {
  const key = str(value, 110);
  ok(
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(?:[A-Za-z0-9_-]{32}|[a-f0-9]{64})$/.test(
      key,
    ),
    invalidLink,
    403,
  );
  const [id, part] = key.split(".");
  return { id, part };
}
export function brandFields(x: Input): Branding {
  ok(["pine", "sea", "clay"].includes(x.theme), "Выберите оформление", 400);
  return {
    brand: str(x.brand, 28),
    telegram: social(x.telegram, "tg"),
    vk: social(x.vk, "vk"),
    theme: x.theme,
    auto: x.auto === true || x.auto === "on",
    homework: x.homework === true || x.homework === "on",
    progress: x.progress === true || x.progress === "on",
  };
}
export async function provision(x: Input) {
  const id = randomUUID(),
    master = secret(),
    site =
      x.action === "accountRegister"
        ? digest("booking/" + id)
        : siteKey(master),
    owner = secret();
  const teacher = randomUUID(),
    student = randomUUID();
  const format = normalizedFormat(str(x.format, 45));
  const choices = meetingOptions(format);
  const info = {
    ...profile,
    ...brandFields(x),
    audience: str(x.audience, 85),
    experience: str(x.experience, 45),
    bio: str(x.bio, 650),
    format,
    address: choices.includes("in_person") ? exampleRoom : undefined,
    subject: str(x.subject, 60),
    price: num(x.hourly, 1, 100000) * 100,
    minutes: num(x.length, 30, 90),
    place: choices.includes("online") ? "Онлайн · учебный пример" : "",
  };
  return tx(async (d) => {
    await d.rows(
      "insert into spaces(id,full_hash,site_hash,owner_hash,teacher,student) values($1,$2,$3,$4,$5,$6)",
      [id, digest(master), digest(site), digest(owner), teacher, student],
    );
    const now = DateTime.now()
      .setZone("Europe/Moscow")
      .startOf("day")
      .plus({ hours: 10, minutes: 30 });
    await d.rows("insert into demo_clock(id,stamp) values(1,$1)", [
      now.toISO(),
    ]);
    await d.rows(
      "insert into people(id,name,role,slug,info) values($1,$2,'teacher','lesson',$3)",
      [teacher, str(x.teacher, 60), info],
    );
    await d.rows(
      "insert into people(id,name,role,contact) values($1,$2,'student','@demo_student')",
      [student, str(x.student, 60)],
    );
    await d.rows(
      "insert into roster(teacher,student,homework) values($1,$2,$3)",
      [
        teacher,
        student,
        "Повторите материал прошлого занятия и запишите два вопроса к следующему уроку.",
      ],
    );
    if (x.action === "accountRegister") return registration(d, teacher);
    const family = familyKey(master, student);
    await d.rows(
      "update roster set family_hash=$1 where teacher=$2 and student=$3",
      [digest(family), teacher, student],
    );
    const t = await person(d, teacher);
    const day = now.startOf("day");
    d.now = day.minus({ days: 2 });
    const old = await createLesson(
      d,
      t,
      student,
      day.minus({ days: 1 }).plus({ hours: 11 }),
      false,
    );
    await d.rows(
      "update lessons set status='done',reply='yes',fact=minutes where id=$1",
      [old],
    );
    await d.rows(
      "insert into payments(id,teacher,student,amount,paid) select $1,teacher,student,cost,$2 from lessons where id=$3",
      [randomUUID(), day.minus({ days: 1 }).toISODate(), old],
    );
    const morning = await createLesson(
      d,
      t,
      student,
      day.plus({ hours: 9 }),
      false,
    );
    await d.rows("update lessons set reply='yes' where id=$1", [morning]);
    d.now = now;
    await createLesson(
      d,
      t,
      student,
      day.plus({ hours: 11, minutes: 30 }),
      false,
      undefined,
      info.minutes,
      undefined,
      choices.at(-1),
    );
    return {
      access: id + "." + master,
      site: id + "." + site,
      family: id + "." + family,
      owner: id + "." + owner,
    };
  }, id);
}
export async function resolveSpace(d: DB, value: string, zone: string) {
  const { id, part } = parseAccess(value);
  const s = await d.one(
    "select teacher,student,full_hash,site_hash from spaces where id=$1 and not revoked",
    [id],
  );
  ok(s, invalidLink, 403);
  const full = same(s.full_hash, digest(part));
  const session =
    zone === "teacher" || zone === "student"
      ? await d.who(part, "account:browser:" + zone)
      : null;
  ok(
    full || session || (zone === "site" && same(s.site_hash, digest(part))),
    invalidLink,
    403,
  );
  if (session && zone === "teacher") ok(session.person === s.teacher);

  const site =
    id +
    "." +
    (session ? digest("booking/" + id) : full ? siteKey(part) : part);
  const teacher = await person(d, s.teacher);
  const student =
    session && zone === "student"
      ? await person(d, session.person)
      : full
        ? await person(d, s.student)
        : undefined;
  const { brand, theme, auto, homework, progress } = teacher.info;
  const identity = {
    brand,
    theme,
    auto,
    homework,
    progress,
    scoped: !!session,
    full,
    site,
    teacher: teacher.name,
    student: full ? student?.name : undefined,
    family:
      full && student ? id + "." + familyKey(part, student.id) : undefined,
    subject: teacher.info.subject,
    published: teacher.info.publish,
  };
  return { identity, teacher, student, full, session };
}
export async function revokeSpace(value: unknown) {
  const { id, part } = parseAccess(value);
  return tx(async (d) => {
    const done = await d.one(
      "update spaces set revoked=true where id=$1 and owner_hash=$2 returning id",
      [id, digest(part)],
    );
    ok(done, invalidLink, 403);
    return { revoked: true };
  }, id);
}

function social(raw: unknown, channel: "tg" | "vk") {
  const original = str(raw ?? "", 150, true);
  if (!original) return "";
  const handle = original
    .replace(
      channel === "tg"
        ? /^(?:https?:\/\/)?(?:www\.)?t\.me\//i
        : /^(?:https?:\/\/)?(?:www\.)?vk\.(?:com|ru)\//i,
      "",
    )
    .replace(/^@/, "")
    .replace(/\/$/, "");
  ok(
    channel === "tg"
      ? /^[A-Za-z0-9_]{4,32}$/.test(handle)
      : /^[A-Za-z0-9_][A-Za-z0-9_.-]{1,63}$/.test(handle),
    "Проверьте ссылку " +
      (channel === "tg" ? "Telegram" : "ВКонтакте") +
      ". Укажите короткое имя или ссылку на профиль.",
    400,
  );
  return (channel === "tg" ? "https://t.me/" : "https://vk.com/") + handle;
}
function familyKey(master: string, student: string) {
  return digest("family/" + master + "/" + student);
}
export async function familyCards(
  d: DB,
  access: string,
  cards: Input[],
  scoped = false,
) {
  const { id, part } = parseAccess(access);
  const rows = await d.rows(
    "select r.student,r.family_hash,(select count(*)::int from family_chat c where c.student=r.student and not c.seen and c.sender='parent') unread from roster r",
  );
  for (const card of cards) {
    const key = familyKey(part, card.student);
    const row = rows.find((r) => r.student === card.student);
    ok(row);
    if (!scoped && !row.family_hash)
      await d.rows(
        "update roster set family_hash=$1 where student=$2 and teacher=$3",
        [digest(key), card.student, card.teacher],
      );
    if (!scoped) card.family = id + "." + key;
    card.unread = row.unread;
  }
}
export async function familyRequest(
  d: DB,
  x: Input,
  isTeacher: boolean,
  browser: boolean,
) {
  const { part } = parseAccess(x.access);
  const session = await d.who(
    part,
    "account:browser:" + (isTeacher ? "teacher" : "parent"),
  );
  ok(!session || browser);
  const row = await d.one(
    `select r.teacher,r.student,r.homework,r.family_progress,r.progress_at,r.parent_code,p.name child,t.name tutor,t.zone,t.info
 from spaces s join roster r on r.teacher=s.teacher join people t on t.id=r.teacher join people p on p.id=r.student
 where not s.revoked and ${isTeacher ? (session ? "s.teacher=$1 and r.student=$2" : "s.full_hash=$1 and r.student=$2") : session ? "r.student=$1" : "r.family_hash=$1"}`,
    isTeacher
      ? [session?.person ?? digest(part), str(x.student)]
      : [session?.person ?? digest(part)],
  );
  ok(row, invalidLink, 403);
  const { teacher, student, child, tutor, zone, info } = row;
  const sender = isTeacher ? "teacher" : "parent";
  if (x.action === "familyProgress") {
    ok(isTeacher);
    const update = await d.one(
      "update roster set family_progress=$1, progress_at=date_trunc('milliseconds',clock_timestamp()) where student=$2 and teacher=$3 and progress_at is not distinct from $4::timestamptz returning family_progress,progress_at",
      [str(x.note, 1000, true), student, teacher, x.version || null],
    );
    ok(update, "Комментарий уже изменён. Обновите страницу.", 409);
    Object.assign(row, update);
  }
  if (x.action === "familySend") {
    const msg = str(x.body, 1500);
    await d.throttle("chat:" + sender + student, 80);
    await d.rows(
      "insert into family_chat(teacher,student,sender,body,message)values($1,$2,$3,$4,$5) on conflict do nothing",
      [teacher, student, sender, msg, str(x.key, 40)],
    );
  }
  if (x.read === true)
    await d.rows(
      "update family_chat set seen=true where teacher=$1 and student=$2 and sender<>$3 and not seen",
      [teacher, student, sender],
    );
  const messages = await d.rows(
    "select message,sender,body,sent,seen from family_chat where teacher=$1 and student=$2 order by sent desc limit 100",
    [teacher, student],
  );
  const result = {
    messages: messages.reverse(),
    child,
    tutor,
    zone,
    feedback: row.family_progress,
    updated: row.progress_at,
  };
  if (isTeacher) return result;
  const lessons = await d.rows(
    "select id,begins,ends,minutes,status,reply,fact,subject,proposal,meeting from lessons where teacher=$1 and student=$2 and status not in ('expired','declined') order by begins desc",
    [teacher, student],
  );
  return {
    ...result,
    scoped: !!session,
    profileCode: session
      ? row.parent_code || (await profileCode(d, "parent", student))
      : undefined,
    lessons,
    now: d.now.toISO(),
    brand: info.brand,
    theme: info.theme,
    subject: info.subject,
    homework: info.homework ? row.homework : undefined,
    telegram: info.telegram,
    vk: info.vk,
  };
}
