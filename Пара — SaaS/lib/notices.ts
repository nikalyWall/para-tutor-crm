import { DateTime } from "luxon";
import { validWindow } from "./windows";
import { DB, env, ok, botReady } from "./db";
import { Button, defaults, money, cost, Prefs, lessonFormat } from "./shared";
import { lessonQuery, person } from "./schedule";
export const btn = (label: string, key: string): Button => ({ label, key });
export function actions(l: any, teacher: boolean) {
  const b = (name: string, key: string) =>
    btn(name, key + ":" + l.id + ":" + l.version);
  if (l.proposer && l.proposer !== (teacher ? l.teacher : l.student))
    return [b("Согласовать перенос", "move"), b("Оставить как было", "keep")];
  if (teacher)
    return l.status === "request"
      ? [b("Подтвердить заявку", "accept"), b("Отклонить", "decline")]
      : [b("Проведён · " + l.minutes + " мин", "done"), b("Неявка", "absent")];
  return [
    b("Подтвердить", "yes"),
    b("Другое время", "pick"),
    b("Отказаться", "cancel"),
  ];
}
export async function notice(
  d: DB,
  to: string,
  body: string,
  buttons: Button[] = [],
  l?: any,
  kind = "menu",
  due: DateTime = d.now,
) {
  await d.rows(
    `insert into notices(recipient,lesson,version,kind,body,buttons,due,delivery)
 select id,$2,$3,$4,$5,$6,$7,case when chat is null and $7::timestamptz<=$8 then 'unlinked' else 'pending' end from people where id=$1
 on conflict do nothing`,
    [
      to,
      l?.id,
      l?.version,
      kind,
      body,
      JSON.stringify(buttons),
      due.toISO(),
      d.now.toISO(),
    ],
  );
}
export function quiet(due: DateTime, p: Prefs, zone: string) {
  const h = due.setZone(zone),
    a = p.quietFrom,
    b = p.quietTo;
  if (
    a === b ||
    !(a < b ? h.hour >= a && h.hour < b : h.hour >= a || h.hour < b)
  )
    return due;
  return h
    .plus({ days: h.hour >= b ? 1 : 0 })
    .startOf("hour")
    .set({ hour: b })
    .toUTC();
}
export async function reminders(d: DB, l: any) {
  const s = await person(d, l.student),
    t = await person(d, l.teacher),
    start = DateTime.fromJSDate(l.begins, { zone: "utc" }),
    end = DateTime.fromJSDate(l.ends, { zone: "utc" });
  const label =
    l.subject +
    " · " +
    lessonFormat(l) +
    " · " +
    start.setZone(s.zone).setLocale("ru").toFormat("d MMMM, HH:mm") +
    " (" +
    s.zone +
    ")";
  if (s.prefs.remind) {
    const used = new Set<number>();
    for (const m of [...s.prefs.before].sort((a, b) => a - b)) {
      const when = start.minus({ minutes: m }),
        due = quiet(when, s.prefs, s.zone);
      if (when <= d.now || due >= start || used.has(+due)) continue;
      used.add(+due);
      await notice(
        d,
        s.id,
        "Напоминание. " +
          label +
          ". " +
          (s.prefs.motivate
            ? "Перед уроком загляните в домашнее задание."
            : ""),
        [btn("Открыть кабинет", "open")],
        l,
        "before" + m,
        due,
      );
    }
  }
  if (t.prefs.remind && end > d.now)
    await notice(
      d,
      t.id,
      "Как прошёл урок? " +
        l.sname +
        " · " +
        l.subject +
        " · " +
        start.setZone(t.zone).toFormat("dd.MM HH:mm"),
      actions(l, true),
      l,
      "mark",
      quiet(end, t.prefs, t.zone),
    );
}
export async function signal(d: DB, id: string, kind: string, actor?: string) {
  const l = await d.one(lessonQuery + " where l.id=$1", [id]);
  if (["request", "planned"].includes(l.status)) {
    // Even a booking cancelled between worker ticks must create a new opening.
    await d.rows(
      `update window_alerts w set available=array(
      select x from unnest(w.available) as x where x::timestamptz >= $3 or
      x::timestamptz + ((p.info->>'minutes')::int * interval '1 minute') <= $2
    ) from people p where w.teacher=$1 and p.id=w.teacher`,
      [l.teacher, l.begins, l.ends],
    );
  }
  const t = await person(d, l.teacher),
    s = await person(d, l.student);
  const stamp = (p: any, date = l.begins) =>
    DateTime.fromJSDate(date, { zone: p.zone })
      .setLocale("ru")
      .toFormat("ccc, d MMMM, HH:mm") +
    " (" +
    p.zone +
    ")";
  const pair = [s, t],
    other = actor === t.id ? s : t;
  await d.rows(
    "update notices set delivery='stale' where lesson=$1 and version<>$2 and delivery='pending'",
    [id, l.version],
  );
  if (kind === "request")
    await notice(
      d,
      t.id,
      "Новая заявка. " +
        s.name +
        " · " +
        l.subject +
        " · " +
        lessonFormat(l) +
        ", " +
        stamp(t) +
        ". Резерв до " +
        stamp(t, l.expires),
      actions(l, true),
      l,
      kind,
    );
  if (kind === "invite")
    await notice(
      d,
      s.id,
      t.name +
        " приглашает на урок. " +
        l.subject +
        " · " +
        lessonFormat(l) +
        ", " +
        stamp(s) +
        ". " +
        l.minutes +
        " мин, " +
        money(cost(l.rate, l.minutes)) +
        ". Тебе подходит это время?",
      actions(l, false),
      l,
      kind,
    );
  if (kind === "decline")
    await notice(
      d,
      s.id,
      "Заявка отклонена. " + l.reason,
      [btn("Выбрать другой день", "book")],
      l,
      kind,
    );
  if (kind === "yes")
    await notice(
      d,
      t.id,
      s.name + " подтверждает участие. " + stamp(t),
      [],
      l,
      kind,
    );
  if (kind === "propose")
    await notice(
      d,
      other.id,
      "Предложено новое время. " + l.subject + ", " + stamp(other, l.proposal),
      actions(l, other === t),
      l,
      kind + ":" + +l.proposal,
    );
  if (kind === "keep")
    await notice(
      d,
      other.id,
      "Перенос отклонён. Остаётся " + stamp(other),
      other === s ? actions(l, false) : [],
      l,
      kind + ":" + d.now.toMillis(),
    );
  if (kind === "cancel" || kind === "move")
    for (const p of pair)
      await notice(
        d,
        p.id,
        (kind === "move" ? "Перенесли занятие. " : "Отменили занятие. ") +
          l.subject +
          ", " +
          stamp(p),
        [],
        l,
        kind,
      );
  if (
    l.status === "planned" &&
    ["invite", "move", "propose", "keep"].includes(kind)
  )
    await reminders(d, l);
}
export async function telegram(method: string, data: object) {
  ok(env.BOT_TOKEN, "Бот не подключён", 503);
  const r = await fetch(
    "https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!r.ok || !(await r.json()).ok) throw new Error("Telegram delivery");
}
export async function deliver(d: DB, real = false) {
  if (!real || !botReady()) return 0;
  return deliverBatch(d, telegram);
}
export type OutgoingNotice = {
  chat_id: string;
  text: string;
  reply_markup: {
    inline_keyboard: {
      text: string;
      callback_data?: string;
      url?: string;
    }[][];
  };
};
export async function deliverBatch(
  d: DB,
  send?: (method: "sendMessage", message: OutgoingNotice) => Promise<void>,
) {
  const rows = await d.rows(
    `select n.*,p.chat,p.zone,p.prefs,l.status,l.begins,l.version actual from notices n join people p on p.id=n.recipient left join lessons l on l.id=n.lesson
 join workspaces w on w.teacher=coalesce(l.teacher,(select teacher from roster where student=p.id),p.id)
 where w.plan='full' and n.delivery='pending' and n.due<=$1 order by n.due,n.id limit $2 for update of w,n skip locked`,
    [d.now.toISO(), send ? 1 : 200],
  );
  for (const n of rows) {
    const prefs = { ...defaults, ...n.prefs };
    const reminder = n.kind === "mark" || n.kind.startsWith("before");
    let result = send ? "sent" : "mock";
    if (n.kind.startsWith("window:") && !(await validWindow(d, n)))
      result = "stale";
    else if (n.lesson && n.actual !== n.version) result = "stale";
    else if (
      reminder &&
      (!prefs.remind ||
        n.status !== "planned" ||
        (n.kind !== "mark" && +n.begins <= +d.now))
    )
      result = "skipped";
    else if (!n.chat) result = "unlinked";
    else if (
      (n.kind === "request" && n.status !== "request") ||
      (n.kind === "invite" && n.status !== "planned")
    )
      result = "stale";
    else if (send) {
      try {
        await send("sendMessage", {
          chat_id: n.chat,
          text: n.body,
          reply_markup: {
            inline_keyboard: n.buttons.map((b: Button) => [
              b.key === "open"
                ? { text: b.label, url: env.SITE_URL + "/cabinet" }
                : { text: b.label, callback_data: b.key },
            ]),
          },
        });
      } catch {
        result = n.attempts < 2 ? "pending" : "failed";
      }
    }
    await d.rows(
      "update notices set attempts=attempts+1,journal=journal||$2::jsonb,delivery=$3,due=case when $3='pending' then $4 else due end where id=$1",
      [
        n.id,
        JSON.stringify([{ at: d.now.toISO(), result }]),
        result,
        d.now.plus({ minutes: n.attempts + 1 }).toISO(),
      ],
    );
  }
  return rows.length;
}
