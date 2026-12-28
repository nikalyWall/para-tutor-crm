import { DB, ok } from "./db";
import { person, slots } from "./schedule";
import { Person, cost, money, local } from "./shared";
import { btn, notice, quiet } from "./notices";

const kind = (id: string) => "window:" + id;
const horizon = (d: DB, t: Person) =>
  d.now.setZone(t.zone).startOf("day").plus({ days: 28 }).toUTC().toISO();
async function available(d: DB, t: Person) {
  if (!t.info.publish) return [];
  return (await slots(d, t))
    .map((s) => s.start)
    .filter((s) => Date.parse(s) > +d.now + 1800000);
}
export async function windowMenu(d: DB, me: Person, cmd: string, id?: string) {
  ok(me.role === "student" && me.linked);
  const list = await d.rows(
    `select t.id,t.name,t.info,w.student is not null subscribed from roster r join people t on t.id=r.teacher left join window_alerts w using(teacher,student) where r.student=$1 order by t.name`,
    [me.id],
  );
  if (cmd === "windows") {
    const choices = list.filter((t) => t.subscribed || t.info.publish);
    return notice(
      d,
      me.id,
      choices.length
        ? "Свободные окна. Выберите репетитора. Буду сообщать только о новом времени. Отписаться можно здесь же."
        : "Пока нет репетиторов с открытой записью.",
      [
        ...choices.map((t) =>
          btn(
            (t.subscribed ? "Отписаться · " : "Подписаться · ") +
              t.name +
              " · " +
              t.info.subject,
            (t.subscribed ? "unwatch:" : "watch:") + t.id,
          ),
        ),
        btn("В меню", "menu"),
      ],
    );
  }
  const row = list.find((t) => t.id === id);
  ok(row);
  const t = await person(d, row.id);
  if (cmd === "watch") {
    ok(t.info.publish, "Репетитор закрыл запись.", 409);
    await d.rows(
      "insert into window_alerts(teacher,student,available,horizon) values($1,$2,$3,$4) on conflict do nothing",
      [t.id, me.id, await available(d, t), horizon(d, t)],
    );
    return notice(
      d,
      me.id,
      "Подписка включена. " +
        t.name +
        " · " +
        t.info.subject +
        ". Время покажу в вашем часовом поясе (" +
        me.zone +
        ").",
      [
        btn("Посмотреть свободное время", "days:" + t.id),
        btn("Отписаться", "unwatch:" + t.id),
      ],
    );
  }
  await d.rows("delete from window_alerts where teacher=$1 and student=$2", [
    t.id,
    me.id,
  ]);
  await d.rows(
    "update notices set delivery='stale' where recipient=$1 and kind=$2 and delivery='pending'",
    [me.id, kind(t.id)],
  );
  return notice(d, me.id, "Уведомления об окнах отключены. " + t.name, [
    btn("Мои подписки", "windows"),
  ]);
}
export async function windowPrice(d: DB, t: Person, student: string) {
  const card = await d.one(
    "select price from roster where teacher=$1 and student=$2",
    [t.id, student],
  );
  ok(card);
  return (
    t.info.minutes +
    " мин · " +
    money(cost(card.price || t.info.price, t.info.minutes))
  );
}
export async function scanWindows(d: DB) {
  const teachers = await d.rows(
    "select w.teacher from workspaces w where w.plan='full' and exists(select 1 from window_alerts a where a.teacher=w.teacher) for update of w skip locked",
  );
  for (const { teacher } of teachers) {
    const t = await person(d, teacher),
      next = await available(d, t),
      until = horizon(d, t);
    for (const w of await d.rows(
      "select * from window_alerts where teacher=$1",
      [teacher],
    )) {
      // A new day entering the four-week calendar is not a cancellation.
      const known = new Set<string>(w.available);
      const fresh = next.filter(
        (x) => Date.parse(x) < +w.horizon && !known.has(x),
      );
      if (
        +w.horizon !== Date.parse(until!) ||
        next.length !== known.size ||
        fresh.length
      )
        await d.rows(
          "update window_alerts set available=$3,horizon=$4 where teacher=$1 and student=$2",
          [teacher, w.student, next, until],
        );
      if (!fresh.length) continue;
      const s = await person(d, w.student);
      if (!s.linked) continue;
      const due = quiet(d.now, s.prefs, s.zone);
      const old = await d.rows(
        "update notices set delivery='stale' where recipient=$1 and kind=$2 and delivery='pending' returning buttons",
        [s.id, kind(teacher)],
      );
      const pending = new Set([
        ...fresh,
        ...old.flatMap((n) =>
          n.buttons
            .filter((b: any) => b.key.startsWith("slot:"))
            .map((b: any) =>
              new Date(Number(b.key.split(":")[2]) * 1000).toISOString(),
            ),
        ),
      ]);
      const dates = next.filter(
        (x) => pending.has(x) && Date.parse(x) > +due + 1800000,
      );
      if (!dates.length) continue;
      const buttons = dates
        .slice(0, 5)
        .map((x) =>
          btn(
            "Записаться · " + local(x, s.zone).toFormat("ccc, dd.MM HH:mm"),
            "slot:" + teacher + ":" + Date.parse(x) / 1000,
          ),
        );
      await notice(
        d,
        s.id,
        "Появилось свободное время! " +
          t.name +
          " · " +
          t.info.subject +
          "\n" +
          (await windowPrice(d, t, s.id)) +
          " · " +
          s.zone +
          "\nВыберите время и подтвердите заявку.",
        [
          ...buttons,
          btn("Все окна", "days:" + teacher),
          btn("Отписаться", "unwatch:" + teacher),
        ],
        undefined,
        kind(teacher),
        due,
      );
    }
  }
}
// Recheck after quiet hours and retries. Never send a stale time or rate.
export async function validWindow(d: DB, n: any) {
  const id = n.kind.slice(7);
  if (
    !(await d.one(
      "select 1 from window_alerts where teacher=$1 and student=$2",
      [id, n.recipient],
    ))
  )
    return false;
  const t = await person(d, id),
    times = new Set(await available(d, t));
  const s = await person(d, n.recipient);
  if (
    !s.linked ||
    !n.body.includes(
      "\n" + (await windowPrice(d, t, s.id)) + " · " + s.zone + "\n",
    )
  )
    return false;
  n.buttons = n.buttons.filter(
    (b: any) =>
      !b.key.startsWith("slot:") ||
      times.has(new Date(+b.key.split(":")[2] * 1000).toISOString()),
  );
  if (!n.buttons.some((b: any) => b.key.startsWith("slot:"))) return false;
  await d.rows("update notices set buttons=$2 where id=$1", [
    n.id,
    JSON.stringify(n.buttons),
  ]);
  return true;
}
