import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { DateTime } from "luxon";
import {
  defaults,
  cents,
  cost,
  ledger,
  formats,
  publicProfile,
  exampleRoom,
} from "../lib/shared";
import { bot, miniId, update, connect } from "../lib/bot";
import { tx, pool, sim, env } from "../lib/db";
import { person, slots, free, lessons } from "../lib/schedule";
import { createLesson, apply, execute, invite } from "../lib/actions";
import { deliver, quiet } from "../lib/notices";
let a: string, m: string, i: string, lesson: string;
const time = (iso: string) =>
  DateTime.fromISO("2027-01-" + iso, { zone: "Europe/Moscow" }).toUTC();
const resetClock = (iso: string) =>
  tx(async (d) => {
    await d.rows(
      "insert into demo_clock values(1,$1) on conflict(id) do update set stamp=$1",
      [time(iso).toISO()],
    );
  });
before(async () => {
  assert(sim && env.CRM_TEST === "1", "Use npm test with isolated test schema");
  await resetClock("11T08:00");
  [a, m, i] = await tx(async (d) => {
    const arr = [];
    for (const name of ["anna", "max", "ilya"])
      arr.push(
        (
          await d.one("select id from people where contact=$1", [
            name + "@urok.test",
          ])
        ).id,
      );
    return arr;
  });
});
after(async () => pool.end());
test("Копейки, десятичная запятая, округление 0,5 вверх", () => {
  assert.equal(cents("1,01"), 101);
  assert.equal(cents("10.345"), 0);
  assert.equal(cost(120000, 45), 90000);
  assert.equal(cost(101, 30), 51);
});
test("Подпись и срок действия Mini App", () => {
  function sign(at: number) {
    const payload = "auth_date=" + at + '\nuser={"id":123}';
    const key = createHmac("sha256", "WebAppData").update("bot").digest();
    return new URLSearchParams({
      user: '{"id":123}',
      auth_date: String(at),
      hash: createHmac("sha256", key).update(payload).digest("hex"),
    }).toString();
  }
  const raw = sign(Math.floor(Date.now() / 1000));
  assert.equal(miniId(raw, "bot"), "123");
  assert.throws(() => miniId(raw, "another"));
  assert.throws(() => miniId(sign(10), "bot"));
});
test("Тихие часы и часовой пояс пользователя", () => {
  assert.equal(
    +quiet(time("11T23:30"), defaults, "Europe/Moscow"),
    +time("12T08:00"),
  );
  assert.equal(
    +quiet(time("11T12:30"), defaults, "Europe/Moscow"),
    +time("11T12:30"),
  );
});
test("Две конкурентные заявки на пересекающиеся интервалы, победитель только один", async () => {
  const race = await Promise.allSettled(
    ["12T14:00", "12T14:30"].map((s) =>
      tx((d) =>
        apply(d, {
          teacher: a,
          name: "Гость",
          contact: "nobody@example.test",
          agree: true,
          start: time(s).toISO(),
        }),
      ),
    ),
  );
  assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(race.find((r) => r.status === "rejected")?.reason.code, 409);
  await tx(async (d) => {
    const items = await d.rows("select * from lessons where status='request'");
    assert.equal(items.length, 1);
    assert.equal(+items[0].expires - +d.now, 1800000);
    await assert.rejects(free(d, await person(d, a), time("12T14:00"), 90));
  });
});
test("База не позволяет обойти проверку пересечения прямой вставкой", async () => {
  await assert.rejects(
    tx((d) =>
      d.rows(`insert into lessons(teacher,student,subject,place,begins,ends,minutes,rate,status)
 select teacher,student,subject,place,begins,ends+interval '30 min',90,rate,'planned' from lessons limit 1`),
    ),
    { code: 409 },
  );
});
test("Резерв истекает, запись остаётся в истории", async () => {
  await resetClock("11T08:30");
  await tx(async (d) => {
    assert.equal((await d.one("select status from lessons")).status, "expired");
    await free(d, await person(d, a), time("12T14:00"), 90);
  });
});
test("Серия проверяется целиком до вставки, включая конфликты", async () => {
  await tx(async (d) => {
    lesson = await createLesson(
      d,
      await person(d, a),
      m,
      time("13T16:00"),
      false,
    );
  });
  await assert.rejects(
    tx(async (d) =>
      execute(d, await person(d, a), {
        action: "create",
        start: time("13T16:30").toISO(),
        student: m,
        minutes: 45,
        count: 3,
      }),
    ),
    { code: 409 },
  );
  await tx(async (d) => {
    assert.equal(
      (await d.rows("select id from lessons where status='planned'")).length,
      1,
    );
  });
});
test("Прямой доступ authenticated с чужим UUID ограничен RLS", async () => {
  for (const id of [a, m, i])
    await tx(async (d) => {
      await d.rows("select set_config('request.jwt.claim.sub',$1,true)", [id]);
      await d.rows("set local role authenticated");
      assert.equal(
        (await d.rows("select id from lessons where id=$1", [lesson])).length,
        id === i ? 0 : 1,
      );
      assert.equal(
        (await d.rows("select notes from roster where teacher=$1", [a])).length,
        id === a ? 1 : 0,
      );
    });
  await assert.rejects(
    tx(async (d) => {
      await d.rows("set local role authenticated");
      await d.rows("update lessons set rate=1");
    }),
    { code: "42501" },
  );
});
test("Ученик и второй преподаватель не могут принимать решения за Анну", async () => {
  for (const id of [m, i])
    await assert.rejects(
      tx(async (d) =>
        execute(d, await person(d, id), {
          action: "done",
          id: lesson,
          version: 1,
        }),
      ),
      { code: 403 },
    );
  await assert.rejects(
    tx(async (d) =>
      execute(d, await person(d, m), {
        action: "pay",
        student: m,
        amount: "1",
      }),
    ),
    { code: 403 },
  );
});
test("Дубли Telegram update, один ответ, перенос, две новые даты напоминания", async () => {
  const u = {
    update_id: 100,
    callback_query: {
      data: "yes:" + lesson + ":1",
      from: { id: "demo-" + m },
      message: { chat: { type: "private", id: "demo-" + m } },
    },
  };
  await tx(async (d) => {
    await update(d, u);
    await update(d, u);
    assert.equal(
      (await d.rows("select * from notices where kind='yes'")).length,
      1,
    );
    assert.equal(
      (await d.one("select reply from lessons where id=$1", [lesson])).reply,
      "yes",
    );
    await execute(d, await person(d, a), {
      action: "propose",
      id: lesson,
      version: 1,
      start: time("14T17:00").toISO(),
    });
    const old = await d.one("select * from lessons where id=$1", [lesson]);
    assert.equal(+old.begins, +time("13T16:00"));
    await execute(d, await person(d, m), {
      action: "move",
      id: lesson,
      version: old.version,
    });
    const pending = await d.rows(
      "select * from notices where lesson=$1 and delivery='pending' and kind like 'before%' order by due",
      [lesson],
    );
    assert.deepEqual(
      pending.map((n) => +n.due),
      [+time("13T17:00"), +time("14T16:30")],
    );
  });
});
test("Очередь повторяемая, нет факта без отметки", async () => {
  await resetClock("14T18:10");
  await tx(async (d) => {
    await deliver(d);
    assert.equal(await deliver(d), 0);
    const l = await d.one("select * from lessons where id=$1", [lesson]);
    assert.equal(l.fact, 0);
    assert.equal(l.cost, 0);
    await execute(d, await person(d, a), {
      id: lesson,
      version: l.version,
      action: "done",
      fact: 45,
    });
    assert.equal(
      (await d.one("select cost from lessons where id=$1", [lesson])).cost,
      90000,
    );
  });
});
test("Оплата не дублируется, коррекция с причиной даёт аванс", async () => {
  await tx(async (d) => {
    const user = await person(d, a),
      pay = {
        action: "pay",
        student: m,
        key: randomUUID(),
        amount: "900",
        paid: "2027-01-14",
      };
    await execute(d, user, pay);
    await execute(d, user, pay);
    const cmd = {
      id: lesson,
      version: (
        await d.one("select version from lessons where id=$1", [lesson])
      ).version,
      action: "correct",
      fact: 30,
    };
    await assert.rejects(execute(d, user, cmd));
    await execute(d, user, { ...cmd, reason: "Сократили занятие" });
    const p = await d.rows("select * from payments"),
      rows = await d.rows("select * from lessons where id=$1", [lesson]);
    assert.equal(p.length, 1);
    assert.equal(
      ledger(JSON.parse(JSON.stringify(rows)), p)[0].balance,
      -30000,
    );
    assert.equal((await d.rows("select * from changes")).length, 2);
  });
});
test("Отказ ученика освобождает время и снимает напоминания", async () => {
  await tx(async (d) => {
    const t = await person(d, a),
      id = await createLesson(d, t, m, time("16T11:00"), false);
    await execute(d, await person(d, m), { action: "cancel", id, version: 1 });
    await free(d, t, time("16T11:00"), 60);
    assert.equal(
      (
        await d.rows(
          "select 1 from notices where lesson=$1 and delivery='pending' and kind like 'before%' ",
          [id],
        )
      ).length,
      0,
    );
  });
});
test("Одноразовая привязка без настоящего чата", async () => {
  await tx(async (d) => {
    await execute(d, await person(d, m), { action: "unlink" });
    const code = (await invite(d, m)).link.split("#")[1];
    assert.equal(await connect(d, code), m);
    await assert.rejects(connect(d, code));
  });
});
test("Повторяющиеся уроки и независимый перенос одной даты", async () => {
  await tx(async (d) => {
    const u = await person(d, a),
      start = time("17T16:00").toISO();
    const { ids } = (await execute(d, u, {
      action: "create",
      student: m,
      minutes: 60,
      start,
      count: 3,
    })) as { ids: string[] };
    const read = () =>
      d.rows("select * from lessons where id=any($1) order by begins", [ids]);
    const before = await read();
    assert.equal(before.length, 3);
    assert.equal(new Set(before.map((l) => l.series)).size, 1);
    await execute(d, u, {
      action: "propose",
      id: ids[1],
      version: 1,
      start: time("24T18:00").toISO(),
    });
    await execute(d, await person(d, m), {
      action: "move",
      id: ids[1],
      version: 2,
    });
    assert.deepEqual(
      (await read()).map((l) => +l.begins),
      [+before[0].begins, +time("24T18:00"), +before[2].begins],
    );
  });
});
test("Домашнее задание, свободные слоты и индивидуальная цена при отключённом Telegram", async () => {
  await tx(async (d) => {
    const u = await person(d, a);
    await execute(d, await person(d, m), { action: "unlink" });
    await execute(d, u, {
      action: "card",
      student: m,
      notes: "Закрыто",
      homework: "Страница 7",
      price: "985,50",
    });
    const id = await createLesson(d, u, m, time("15T10:00"), false);
    assert.equal(
      (await d.one("select rate from lessons where id=$1", [id])).rate,
      98550,
    );
    assert.equal(
      (
        await d.one(
          "select delivery from notices where lesson=$1 and kind='invite'",
          [id],
        )
      ).delivery,
      "unlinked",
    );
    const available = await slots(d, u);
    assert(
      !available.some(
        (x) =>
          Date.parse(x.start) === +time("15T10:30") ||
          Date.parse(x.start) === +time("15T13:00"),
      ),
    );
    assert(available.some((x) => Date.parse(x.start) === +time("15T11:00")));
  });
});

import { scanWindows } from "../lib/windows";
let followers: string[] = [];
test("Окна Telegram: только выбранный репетитор, без старых окон и повторов", async () => {
  await resetClock("16T09:00");
  await tx(async (d) => {
    for (const chat of ["701", "702", "703"]) {
      const { id } = await d.one(
        "insert into people(name,role,chat) values('Тест','student',$1) returning id",
        [chat],
      );
      followers.push(id);
      await d.rows(
        "insert into roster(teacher,student,price) values($1,$2,95000)",
        [a, id],
      );
      if (chat !== "703") {
        const s = await person(d, id);
        await bot(d, s, "windows");
        await bot(d, s, "watch:" + a);
        await bot(d, s, "watch:" + a);
        await assert.rejects(bot(d, s, "watch:" + i));
      }
    }
    await scanWindows(d);
    assert.equal(
      (await d.rows("select * from notices where kind like 'window:%'")).length,
      0,
    );
    const t = await person(d, a);
    const id = await createLesson(d, t, followers[2], time("17T11:00"), false);
    await execute(d, t, { action: "cancel", id, version: 1 });
    await scanWindows(d);
    await scanWindows(d);
    await deliver(d);
    const rows = await d.rows(
      "select * from notices where kind like 'window:%'",
    );
    assert.equal(rows.length, 2);
    for (const n of rows) {
      assert.equal(n.delivery, "mock");
      assert.match(n.body, /950/);
      assert(followers.slice(0, 2).includes(n.recipient));
      assert(n.buttons.every((b: any) => Buffer.byteLength(b.key) <= 64));
      const btn = n.buttons.find((b: any) => b.label.includes("11:00"));
      assert(btn);
      await bot(d, await person(d, n.recipient), btn.key);
    }
  });
});
test("Один резерв двум подписчикам не выдаётся, преподаватель подтверждает в боте", async () => {
  const start = time("17T11:00");
  await Promise.all(
    followers.slice(0, 2).map((id) =>
      tx(async (d) => {
        const n = await d.one(
          "select buttons from notices where recipient=$1 and body like '%Резерв на 30 минут.%' and kind='menu'",
          [id],
        );
        assert(n);
        await bot(d, await person(d, id), n.buttons[0].key);
      }),
    ),
  );
  await tx(async (d) => {
    const rows = await d.rows(
      "select * from lessons where teacher=$1 and begins=$2 and status='request'",
      [a, start.toISO()],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].rate, 95000);
    assert.equal(+rows[0].expires - +d.now, 1800000);
    assert(
      await d.one(
        "select id from notices where body like 'Это время уже занято%' and recipient=any($1::uuid[])",
        [followers],
      ),
    );
    const n = await d.one(
      "select buttons from notices where lesson=$1 and recipient=$2 and kind='request'",
      [rows[0].id, a],
    );
    await bot(d, await person(d, a), n.buttons[0].key);
    assert.equal(
      (await d.one("select status from lessons where id=$1", [rows[0].id]))
        .status,
      "planned",
    );
  });
});
test("Окна: тихие часы, отписка, устаревшие кнопки и отключение Telegram", async () => {
  await resetClock("16T23:00");
  await tx(async (d) => {
    const t = await person(d, a);
    const id = await createLesson(d, t, followers[2], time("17T18:00"), false);
    await execute(d, t, { action: "cancel", id, version: 1 });
    await scanWindows(d);
    await deliver(d);
    const rows = await d.rows(
      "select due from notices where delivery='pending' and kind like 'window:%'",
    );
    assert.equal(rows.length, 2);
    assert.equal(+rows[0].due, +time("17T08:00"));
    await bot(d, await person(d, followers[0]), "unwatch:" + a);
    await createLesson(d, t, followers[2], time("17T18:00"), false);
  });
  await resetClock("17T08:01");
  await tx(async (d) => {
    await deliver(d);
    assert.equal(
      (
        await d.rows(
          "select id from notices where kind like 'window:%' and delivery='stale'",
        )
      ).length,
      2,
    );
    await execute(d, await person(d, followers[1]), { action: "unlink" });
    assert.equal((await d.rows("select * from window_alerts")).length, 0);
  });
});
test("Telegram: повтор команды, новая цена, конец резерва и /stop", async () => {
  await resetClock("18T09:00");
  const who = followers[0];
  await tx(async (d) => {
    const me = await person(d, who);
    const message = (text: string, update_id: number) => ({
      message: { chat: { type: "private", id: 701 }, from: { id: 701 }, text },
      update_id,
    });
    await update(d, message("/windows", 4101));
    const click = {
      update_id: 4102,
      callback_query: {
        data: "watch:" + a,
        from: { id: 701 },
        message: { chat: { type: "private", id: 701 } },
      },
    };
    await update(d, click);
    await update(d, click);
    assert.equal(
      (await d.rows("select * from window_alerts where student=$1", [who]))
        .length,
      1,
    );
    const start = time("18T16:00");
    await bot(d, me, "slot:" + a + ":" + start.toSeconds());
    const quote = await d.one(
      "select buttons from notices where recipient=$1 and due=$2 and body like '%Урок подтвердит%'",
      [who, d.now.toISO()],
    );
    const key = quote.buttons[0].key;
    assert(Buffer.byteLength(key) <= 64);
    await d.rows(
      "update roster set price=130000 where teacher=$1 and student=$2",
      [a, who],
    );
    await bot(d, me, key);
    assert(
      await d.one(
        "select 1 from notices where recipient=$1 and body like 'Условия изменились%' ",
        [who],
      ),
    );
    assert(
      !(await d.one("select 1 from lessons where teacher=$1 and begins=$2", [
        a,
        start.toISO(),
      ])),
    );
    await apply(
      d,
      { teacher: a, start: start.toISO() },
      await person(d, followers[2]),
    );
  });
  await resetClock("18T09:31");
  await tx(async (d) => {
    await scanWindows(d);
    await deliver(d);
    const notification = await d.one(
      "select body from notices where recipient=$1 and kind like 'window:%' and due=$2 and delivery='mock'",
      [who, d.now.toISO()],
    );
    assert(notification);
    await update(d, {
      update_id: 4103,
      message: {
        chat: { type: "private", id: 701 },
        from: { id: 701 },
        text: "/stop",
      },
    });
    assert(
      !(await d.one("select 1 from window_alerts where student=$1", [who])),
    );
  });
});

test("Общее расписание, место после подтверждения и сохранение адреса при переносе", async () => {
  await resetClock("19T09:00");
  await tx(async (d) => {
    const tutor = await person(d, i),
      pupil = await person(d, m);
    const config = {
      ...tutor.info,
      ...tutor.prefs,
      action: "settings",
      before: "60",
      zone: tutor.zone,
      name: tutor.name,
      price: "1200",
      format: formats[2],
      address: exampleRoom,
      place: "Урок в учебной комнате",
      off: "",
    };
    await execute(d, tutor, config);
    const current = await person(d, i);
    const info = publicProfile(current.info);
    assert(!("address" in info || "place" in info));
    const start = time("21T12:00").toISO()!;
    const { id } = await apply(
      d,
      { teacher: i, meeting: "in_person", start },
      pupil,
    );
    const studentLesson = async () =>
      (await lessons(d, m, false)).find((l) => l.id === id)!;
    assert.equal((await studentLesson()).place, "");
    assert.equal((await studentLesson()).meeting, "in_person");
    assert.equal(
      (await lessons(d, i, true)).find((l) => l.id === id)!.place,
      exampleRoom,
    );
    assert(!(await slots(d, current)).some((s) => s.start === start));
    await assert.rejects(
      apply(
        d,
        { teacher: i, meeting: "online", start: time("21T11:30").toISO() },
        pupil,
      ),
      { code: 409 },
    );
    await execute(d, current, { action: "accept", id, version: 1 });
    assert.equal((await studentLesson()).place, exampleRoom);
    await execute(d, current, {
      ...config,
      address: "Другая учебная улица, 4",
    });
    const changed = await person(d, i);
    await execute(d, changed, {
      action: "propose",
      id,
      version: 2,
      start: time("21T15:00").toISO(),
    });
    await execute(d, pupil, { action: "move", id, version: 3 });
    const moved = await studentLesson();
    assert.equal(moved.place, exampleRoom);
    assert.equal(moved.meeting, "in_person");
    assert.equal(+new Date(moved.begins), +time("21T15:00"));
    const online = await apply(
      d,
      { teacher: i, meeting: "online", start },
      pupil,
    );
    await execute(d, changed, { action: "accept", id: online.id, version: 1 });
    assert.equal(
      (await lessons(d, m, false)).find((l) => l.id === online.id)!.place,
      config.place,
    );
    await execute(d, changed, { action: "cancel", id, version: moved.version });
    assert.equal((await studentLesson()).place, "");
    const notices = await d.rows("select body from notices where lesson=$1", [
      id,
    ]);
    assert(
      notices.length && notices.every((n) => !n.body.includes(exampleRoom)),
    );
  });
});
test("Выбор очного урока в имитации Telegram и единственный доступный формат", async () => {
  await tx(async (d) => {
    const pupil = await person(d, m),
      teacher = await person(d, i);
    const start = time("22T15:00");
    await bot(d, pupil, "slot:" + i + ":" + start.toSeconds());
    const quote = await d.one(
      "select buttons from notices where recipient=$1 and body like '%Урок подтвердит%' order by due desc,ctid desc limit 1",
      [m],
    );
    const keys: string[] = quote.buttons.map((b: { key: string }) => b.key);
    assert.equal(keys.length, 2);
    assert(keys.every((k) => Buffer.byteLength(k) <= 64));
    await bot(
      d,
      pupil,
      keys.find((k) => k.startsWith("roomnow:"))!,
    );
    const l = await d.one(
      "select * from lessons where teacher=$1 and begins=$2",
      [i, start.toISO()],
    );
    assert.equal(l.meeting, "in_person");
    assert.equal(l.place, teacher.info.address);
    assert.equal(l.status, "request");
    await execute(d, teacher, {
      ...teacher.info,
      ...teacher.prefs,
      action: "settings",
      zone: teacher.zone,
      name: teacher.name,
      price: "1200",
      off: "",
      before: "60",
      format: formats[1],
    });
    await assert.rejects(
      apply(
        d,
        { teacher: i, start: time("22T16:00").toISO(), meeting: "online" },
        pupil,
      ),
      { code: 409 },
    );
    const physical = await apply(
      d,
      { teacher: i, start: time("22T16:00").toISO() },
      pupil,
    );
    assert.equal(
      (await d.one("select meeting from lessons where id=$1", [physical.id]))
        .meeting,
      "in_person",
    );
  });
});
