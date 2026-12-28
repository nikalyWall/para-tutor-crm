import { createHmac } from "node:crypto";
import { DateTime } from "luxon";
import { ok, DB, same, sim, env, Problem, digest } from "./db";
import {
  Person,
  local,
  progress,
  labels,
  meetingOptions,
  meetingName,
  lessonFormat,
} from "./shared";
import { person, slots, lessons } from "./schedule";
import { notice, btn, actions } from "./notices";
import { windowMenu, windowPrice } from "./windows";
import { execute } from "./actions";
export function miniId(raw: string, secret = env.BOT_TOKEN) {
  ok(secret && raw);
  const params = new URLSearchParams(raw),
    hash = params.get("hash");
  params.delete("hash");
  params.sort();
  const data = [...params].map(([k, v]) => k + "=" + v).join("\n");
  const key = createHmac("sha256", "WebAppData").update(secret).digest();
  const age = Date.now() / 1000 - Number(params.get("auth_date"));
  ok(
    age >= -15 &&
      age < 300 &&
      same(hash, createHmac("sha256", key).update(data).digest("hex")),
    "Откройте Mini App заново из бота",
  );
  const id = JSON.parse(params.get("user") || "{}").id;
  ok(id);
  return String(id);
}
export async function connect(d: DB, code: string, chat?: string) {
  const a = await d.who(code, "bind");
  ok(a, "Ссылка использована или устарела. Запросите новую.", 410);
  const id = a.person;
  if (sim) chat = "demo-" + id;
  ok(
    chat &&
      !(await d.one(
        "select 1 from people where (id=$1 and chat is not null) or chat=$2",
        [id, chat],
      )),
    "Этот Telegram уже связан с профилем",
  );
  await d.rows("delete from tokens where purpose='bind' and person=$1", [id]);
  await d.rows("update people set chat=$2 where id=$1", [id, chat]);
  await d.rows(
    "update notices n set delivery='pending' from lessons l where n.lesson=l.id and n.version=l.version and n.recipient=$1 and n.delivery='unlinked' and l.status in ('request','planned') and l.ends>$2",
    [id, d.now.toISO()],
  );
  await bot(d, await person(d, id), "menu");
  return id as string;
}
export async function bot(d: DB, me: Person, key: string) {
  const t = me.role === "teacher",
    say = (body: string, b: any[] = []) => notice(d, me.id, body, b);
  const [cmd, id, ver, v] = key.split(":");
  if (["windows", "watch", "unwatch"].includes(cmd))
    return windowMenu(d, me, cmd, id);
  const rows = await lessons(d, me.id, t),
    date = (s: any) =>
      DateTime.fromJSDate(new Date(s), { zone: me.zone }).setLocale("ru");
  const upcoming = rows.filter(
    (l) => l.status === "planned" && +new Date(l.ends) > +d.now,
  );
  const menu = t
    ? [
        btn("Сегодня", "today"),
        btn("Новые заявки", "requests"),
        btn("Отметить урок", "marks"),
      ]
    : [
        btn("Ближайший урок", "next"),
        btn("Быстрая запись", "book"),
        btn("Свободные окна", "windows"),
        btn("Мой прогресс", "progress"),
        btn("Открыть кабинет", "open"),
      ];
  if (cmd === "menu" || cmd === "/start")
    return say("Привет, " + me.name.split(" ")[0] + "! Что посмотрим?", menu);
  if (cmd === "progress") {
    const r = progress(
      JSON.parse(JSON.stringify(rows)),
      d.now.toISO()!,
      me.zone,
    );
    return say(
      "Моя неделя. Проведено " +
        r.count +
        " из 2. Серия недель подряд — " +
        r.streak,
      menu,
    );
  }
  if (cmd === "book") {
    const ts = await d.rows(
      "select p.name,p.id,p.info from people p join roster r on p.id=r.teacher where r.student=$1 and (info->>'publish')::boolean",
      [me.id],
    );
    return say(
      ts.length
        ? "К кому запишемся?"
        : "Сначала оставьте заявку на странице преподавателя.",
      ts.map((r) => btn(r.name + " · " + r.info.subject, "days:" + r.id)),
    );
  }
  if (
    [
      "days",
      "day",
      "slot",
      "booknow",
      "roomnow",
      "pick",
      "pickday",
      "pickslot",
      "offer",
    ].includes(cmd)
  ) {
    const move = ["pick", "pickday", "pickslot", "offer"].includes(cmd);
    const l = rows.find((x) => x.id === id);
    if (move)
      ok(
        l &&
          l.version === Number(ver) &&
          ["planned", "request"].includes(l.status),
        "Старое приглашение. Откройте ближайший урок.",
        409,
      );
    const teacher = await person(d, move ? l!.teacher : id);
    ok(
      teacher.role === "teacher" &&
        (move ||
          (await d.one("select 1 from roster where teacher=$1 and student=$2", [
            teacher.id,
            me.id,
          ]))),
    );
    if (!move && !teacher.info.publish)
      return say("Репетитор закрыл запись.", menu);
    const list = (await slots(d, teacher, l?.minutes, l?.id)).filter(
      (s) =>
        +new Date(s.start) > +d.now + 1800000 &&
        +new Date(s.start) !== +(l?.begins as any),
    );
    const prefix = move ? id + ":" + ver + ":" : id + ":";
    if (cmd === "days" || cmd === "pick") {
      const days = [
        ...new Set(list.map((s) => local(s.start, me.zone).toISODate()!)),
      ].slice(0, 10);
      return say(
        days.length ? "Выберите день" : "Пока нет свободного времени",
        days.map((x) =>
          btn(
            local(x, me.zone).toFormat("ccc, d MMMM"),
            (move ? "pickday:" : "day:") + prefix + x.replaceAll("-", ""),
          ),
        ),
      );
    }
    if (cmd === "day" || cmd === "pickday")
      return say(
        "Выберите время · " + me.zone,
        list
          .filter(
            (s) =>
              local(s.start, me.zone).toFormat("yyyyMMdd") === (move ? v : ver),
          )
          .map((s) =>
            btn(
              local(s.start, me.zone).toFormat("HH:mm"),
              (move ? "pickslot:" : "slot:") +
                prefix +
                Math.floor(+new Date(s.start) / 1000),
            ),
          ),
      );
    const start = new Date(Number(move ? v : ver) * 1000).toISOString();
    if (!list.some((s) => s.start === start))
      return say("Это время уже занято. Выберите другое.", menu);
    const quote = move ? "" : await windowPrice(d, teacher, me.id);
    const options = meetingOptions(teacher.info.format);
    const meeting = cmd === "roomnow" ? "in_person" : "online";
    const tag = digest(
      [teacher.info.subject, quote, ...options].join("|"),
    ).slice(0, 8);
    if (
      (cmd === "booknow" || cmd === "roomnow") &&
      (v !== tag || !options.includes(meeting))
    )
      return say("Условия изменились. Проверьте стоимость и время ещё раз.", [
        btn("Проверить окно", "slot:" + prefix + ver),
      ]);
    if (cmd === "slot" || cmd === "pickslot")
      return say(
        teacher.name +
          " · " +
          teacher.info.subject +
          " · " +
          local(start, me.zone).toFormat("dd.MM HH:mm") +
          " (" +
          me.zone +
          ")" +
          (move
            ? ""
            : "\n" +
              (options.length === 1
                ? meetingName(options[0]) + " · "
                : "Выберите формат. ") +
              quote +
              ". Резерв на 30 минут. Урок подтвердит репетитор."),
        move
          ? [btn("Предложить перенос", "offer:" + prefix + v)]
          : options.map((m) =>
              btn(
                options.length > 1
                  ? "Заявка · " + meetingName(m)
                  : "Отправить заявку",
                (m === "in_person" ? "roomnow:" : "booknow:") +
                  prefix +
                  ver +
                  ":" +
                  tag,
              ),
            ),
      );
    await execute(
      d,
      me,
      move
        ? { action: "propose", id, version: ver, start }
        : {
            action: "apply",
            teacher: id,
            start,
            meeting,
            goal: "Быстрая запись в Telegram",
          },
    );
    return say(
      move
        ? "Предложение отправлено. Исходная запись сохранена."
        : "Заявка отправлена. Резерв на 30 минут. Дождитесь подтверждения репетитора.",
      menu,
    );
  }
  if (["next", "today", "marks", "requests"].includes(cmd)) {
    const chosen =
      cmd === "next"
        ? upcoming.slice(0, 1)
        : rows.filter((l) =>
            cmd === "today"
              ? date(l.begins).hasSame(d.now.setZone(me.zone), "day") &&
                !["expired", "declined"].includes(l.status)
              : cmd === "marks"
                ? l.status === "planned" && +new Date(l.ends) <= +d.now
                : l.status === "request",
          );
    if (!chosen.length) return say("Пока нет занятий или заявок.", menu);
    for (const l of chosen.slice(0, 12))
      await say(
        (t ? l.sname : l.tname) +
          " · " +
          l.subject +
          " · " +
          lessonFormat(l) +
          " · " +
          date(l.begins).toFormat("dd.MM HH:mm") +
          " · " +
          labels[l.status],
        cmd === "today" ? [] : actions(l, t),
      );
    return;
  }
  const l = rows.find((x) => x.id === id);
  ok(l);
  if (l.version !== Number(ver) || !["planned", "request"].includes(l.status))
    return say(
      "Старая кнопка. Сейчас — " +
        labels[l.status] +
        ", " +
        date(l.begins).toFormat("dd.MM HH:mm"),
      menu,
    );
  ok(
    [
      "accept",
      "decline",
      "done",
      "absent",
      "move",
      "keep",
      "cancel",
      "yes",
    ].includes(cmd),
  );
  await execute(d, me, {
    action: cmd,
    id,
    version: ver,
    reason: "В это время не получится. Выберите другой слот.",
  });
  return say(
    "Готово. " +
      ((
        {
          yes: "Участие подтверждено",
          done: "Урок проведён",
          move: "Перенос согласован",
          accept: "Заявка подтверждена",
        } as Record<string, string>
      )[cmd] || "Действие сохранено") +
      ".",
    menu,
  );
}
export async function update(d: DB, u: any) {
  ok(Number.isSafeInteger(u.update_id));
  const mark = await d.one(
    "insert into processed(key) values($1) on conflict do nothing returning key",
    ["tg:" + u.update_id],
  );
  if (!mark) return;
  const cb = u.callback_query,
    m = cb?.message || u.message;
  if (m?.chat?.type !== "private" || m.chat.id !== (cb?.from || m.from)?.id)
    return;
  const chat = String(m.chat.id);
  if (!cb && m.text?.startsWith("/start ")) {
    try {
      return await connect(d, m.text.slice(7).trim(), chat);
    } catch (e) {
      if (e instanceof Problem) return;
      throw e;
    }
  }
  const row = await d.one("select id from people where chat=$1", [chat]);
  if (!row) return;
  const me = await person(d, row.id);
  if (
    cb &&
    !(await d.one(
      "select 1 from notices where recipient=$1 and delivery='sent' and buttons @> $2::jsonb",
      [me.id, JSON.stringify([{ key: cb.data }])],
    )) &&
    !sim
  ) {
    await notice(d, me.id, "Кнопка устарела. Откройте меню заново.", [
      btn("В меню", "menu"),
    ]);
    return;
  }
  await d.rows("savepoint handle");
  try {
    if (!cb && m.text === "/stop" && me.role === "student") {
      await d.rows("delete from window_alerts where student=$1", [me.id]);
      await d.rows(
        "update notices set delivery='stale' where recipient=$1 and kind like 'window:%' and delivery='pending'",
        [me.id],
      );
      await notice(d, me.id, "Все подписки на свободные окна отключены.", [
        btn("В меню", "menu"),
      ]);
    } else
      await bot(
        d,
        me,
        cb?.data ||
          (m.text === "/windows" && me.role === "student" ? "windows" : "menu"),
      );
  } catch (e) {
    await d.rows("rollback to handle");
    if (!(e instanceof Problem)) throw e;
    await notice(d, me.id, e.message, [btn("В меню", "menu")]);
  }
}
