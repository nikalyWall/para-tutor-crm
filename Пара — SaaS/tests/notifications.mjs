import { owner, random } from "./api-helper.mjs";
import assert from "node:assert/strict";
import { tx, pool } from "../lib/db.ts";
import { update } from "../lib/bot.ts";
import { deliverBatch } from "../lib/notices.ts";
import { scanWindows } from "../lib/windows.ts";
import { DateTime } from "luxon";
const a = await owner();
assert.ok(!process.env.BOT_TOKEN);
const sent = [];
const send = async (method, data) => {
  assert.equal(method, "sendMessage");
  sent.push(data);
};
const collect = () =>
  tx(async (d) => {
    for (let i = 0; i < 20; i++) if (!(await deliverBatch(d, send))) break;
  });
const incoming = (id, chat, text) => ({
  update_id: id,
  message: { chat: { id: chat, type: "private" }, from: { id: chat }, text },
});
try {
  let state = await a.register("full");
  state = await a.store(state, {
    ...state.draft,
    slug: random(),
    booking: true,
  });
  state = await a.publish(state);
  const student = (
    await a.api("student", {
      name: "Пётр Дёмин",
      contact: "example@example.invalid",
    })
  ).id;
  const teacher = state.teacher;
  const codes = await tx(async (d) => [
    await d.token("bind", teacher, null, 10),
    await d.token("bind", student, null, 10),
  ]);
  const link1 = incoming(1001, 701, "/start " + codes[0]),
    link2 = incoming(1002, 702, "/start " + codes[1]);
  await tx(async (d) => {
    await update(d, link1);
    await update(d, link1);
    await update(d, link2);
  });
  await collect();
  assert.equal(sent.filter((x) => x.chat_id === "701").length, 1);
  assert.equal(sent.filter((x) => x.chat_id === "702").length, 1);
  assert.ok((await a.api("dashboard")).me.linked);
  assert.ok((await a.api("dashboard")).cards[0].linked);
  const menu = sent.find((x) => x.chat_id === "702");
  assert.ok(
    menu.reply_markup.inline_keyboard
      .flat()
      .some((b) => b.callback_data === "windows"),
  );
  await tx((d) => update(d, incoming(1003, 702, "/windows")));
  await collect();
  const callback = (id, key) => ({
    update_id: id,
    callback_query: {
      data: key,
      from: { id: 702 },
      message: { chat: { id: 702, type: "private" } },
    },
  });
  await tx((d) => update(d, callback(1004, "watch:" + teacher)));
  await collect();
  assert.equal(
    (
      await tx((d) =>
        d.rows("select 1 from window_alerts where teacher=$1", [teacher]),
      )
    ).length,
    1,
  );
  const start = (await a.api("dashboard")).slots[24].start;
  const r = await a.api("create", { student, minutes: 60, count: 1, start });
  await collect();
  const invitation = sent.find(
    (x) => x.chat_id === "702" && x.text.includes("приглашает"),
  );
  assert.ok(invitation);
  const yes = invitation.reply_markup.inline_keyboard
    .flat()
    .find((b) => b.callback_data?.startsWith("yes:"));
  await tx((d) => update(d, callback(1005, yes.callback_data)));
  assert.equal((await a.api("dashboard")).lessons[0].reply, "yes");
  await a.api("cancel", { id: r.ids[0], version: 1 });
  await tx((d) => scanWindows(d));
  await collect();
  const queue = await tx((d) =>
    d.rows(
      "select * from notices where recipient=$1 and kind like 'window:%'",
      [student],
    ),
  );
  assert.equal(queue.length, 1);
  await a.api("plan", { plan: "crm" });
  assert.equal((await a.api("dashboard")).me.linked, false);
  assert.equal(
    (
      await tx((d) =>
        d.rows("select 1 from window_alerts where teacher=$1", [teacher]),
      )
    ).length,
    0,
  );
  const n = sent.length;
  await tx((d) => update(d, incoming(1006, 701, "/start")));
  await collect();
  assert.equal(sent.length, n);
  console.log(
    "Telegram проверен на локальных событиях. Однократная привязка, меню, напоминания, подтверждение урока, окна, смена тарифа. Реальной отправки нет",
  );
  // Exercise the ordinary lesson record lifecycle with a private, test-only clock.
  await tx(async (d) => {
    const { execute } = await import("../lib/actions.ts");
    const { person } = await import("../lib/schedule.ts");
    const me = await person(d, teacher);
    const lesson = await execute(d, me, {
      action: "create",
      start,
      student,
      minutes: 60,
      count: 1,
    });
    d.now = DateTime.fromISO(start).plus({ hours: 2 }).toUTC();
    const id = lesson.ids[0];
    await execute(d, me, { action: "done", id, version: 1, fact: 60 });
    await execute(d, me, {
      action: "correct",
      id,
      version: 2,
      fact: 45,
      reason: "Закончили раньше",
    });
    const row = await d.one(
      "select fact,cost,status from lessons where id=$1",
      [id],
    );
    assert.deepEqual(row, { fact: 45, cost: 112500, status: "done" });
    assert.equal(
      (await d.rows("select * from changes where lesson=$1", [id])).length,
      2,
    );
  });
  console.log(
    "Табель и исправление минут пересчитывают стоимость урока и сохраняют историю",
  );
} finally {
  await a.close();
  await pool.end();
}
