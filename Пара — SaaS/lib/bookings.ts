import { type DB, ok, str, expire, digest } from "./db";
import { person, slots } from "./schedule";
import { requireConfirmation, recordConfirmation } from "./confirmations";
import { apply } from "./actions";
import { meetingOptions, cost } from "./shared";
import { entitled } from "./plans";

export async function booking(d: DB, x: any) {
  const w = await d.one(
    `select w.teacher,w.plan,w.published_revision from workspaces w join people p on p.id=w.teacher
 where p.slug=$1 and w.published is not null and w.published->>'booking'='true' for update of w`,
    [str(x.slug, 40)],
  );
  ok(
    w && entitled(w.plan, "booking"),
    "Запись через сайт сейчас закрыта. Напишите преподавателю.",
    404,
  );
  await expire(d, w.teacher);
  const t = await person(d, w.teacher);
  ok(t.info.publish, "Запись закрыта", 409);
  const starts = (await slots(d, t))
    .filter((q) => Date.parse(q.start) > +d.now + 1800000)
    .map((q) => q.start);
  const { subject, minutes, price, format } = t.info;
  if (x.action === "availability")
    return {
      starts,
      zone: t.zone,
      subject,
      minutes,
      amount: cost(price, minutes),
      options: meetingOptions(format),
      version: w.published_revision,
    };
  ok(
    x.version === w.published_revision,
    "Условия изменились. Обновите варианты записи.",
    409,
  );
  ok(
    starts.includes(x.start),
    "Это время уже недоступно. Выберите другое.",
    409,
  );
  requireConfirmation(
    x.edition,
    x.agree,
    "Подтвердите согласие на обработку данных для записи.",
  );
  const r = await apply(d, {
    teacher: t.id,
    guest: true,
    start: x.start,
    agree: x.agree,
    meeting: x.meeting,
    name: x.name,
    contact: x.contact,
    goal: x.goal || "",
  });
  await recordConfirmation(d, w.teacher, "booking", {
    lesson: r.id,
    revision: w.published_revision,
  });
  return { token: r.token, expires: d.now.plus({ minutes: 30 }).toISO() };
}
export async function receipt(d: DB, x: any) {
  const key = digest(str(x.token));
  const link = await d.one(
    "select l.teacher from tokens t join lessons l on l.id=t.lesson where t.digest=$1 and t.purpose='status' and t.until_ts>now()",
    [key],
  );
  ok(link, "Срок ссылки истёк. Свяжитесь с преподавателем.", 410);
  await expire(d, link.teacher);
  return await d.one(
    `select l.status,l.begins,l.minutes,l.meeting,l.subject,l.expires,p.zone,p.name from lessons l join tokens t on t.lesson=l.id join people p on l.teacher=p.id where t.digest=$1`,
    [key],
  );
}
