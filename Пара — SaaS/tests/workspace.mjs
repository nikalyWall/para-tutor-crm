import { legalEdition } from "../lib/legal.ts";
import { owner, random } from "./api-helper.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
const a = await owner(),
  b = await owner(),
  anon = await owner(),
  family = await owner();
const slug = "tutor-" + random();
try {
  let first = await a.register("site");
  let other = await b.register("full");
  assert.equal(first.plan, "site");
  assert.equal(other.plan, "full");
  await a.api("dashboard", {}, 403);
  await a.api("bind", {}, 403);
  await a.access("/cabinet/crm/manifest.webmanifest", 404);
  await a.access("/cabinet/crm/worker.js", 404);
  await a.api("publish", { revision: first.revision }, 400);
  first.draft.slug = slug;
  first.draft.links = {
    telegram: "@tutor_demo",
    max: "https://max.ru/u/sample",
    vk: "https://vk.com/example",
  };
  first.draft.booking = true;
  first.draft.blocks[1].visible = false;
  first.draft.blocks[1].text = "Скрытый текст";
  first = await a.store(first, first.draft);
  await a.api(
    "save",
    { revision: first.revision - 1, draft: first.draft },
    409,
  );
  first = await a.publish(first);
  const html = await (await anon.access("/t/" + slug)).text();
  for (const host of [
    "https://t.me/tutor_demo",
    "https://max.ru/u/sample",
    "https://vk.com/example",
  ])
    assert.ok(html.includes(host));
  for (const hidden of [
    "Выбрать время",
    "Скрытый текст",
    a.email,
    first.teacher,
    "Данные встречи",
  ])
    assert.ok(!html.includes(hidden));
  await anon.api("availability", { slug }, 404);
  assert.equal((await b.api("slug", { slug })).available, false);
  other = await b.store(other, {
    ...other.draft,
    slug,
    links: first.draft.links,
  });
  await b.api(
    "publish",
    { revision: other.revision, edition: legalEdition, distribute: true },
    409,
  );
  await b.api(
    "save",
    { workspace: first.teacher, revision: other.revision, draft: other.draft },
    409,
  );
  console.log(
    "Сайт за 990 ₽ работает со всеми каналами. Адрес, черновик и скрытые блоки проверены",
  );
  const image = await a.ctx.post("/api/portrait", {
    headers: { "content-type": "image/png" },
    data: fs.readFileSync("public/512.png"),
  });
  assert.ok(image.ok());
  const pic = (await image.json()).image;
  const path = "/picture/" + pic.slice(4);
  await a.access(path);
  await anon.access(path, 404);
  await b.api(
    "save",
    { draft: { ...other.draft, image: pic }, revision: other.revision },
    403,
  );
  const older = first.published;
  first = await a.store(first, {
    ...first.draft,
    image: pic,
    slug: slug + "-2",
    name: "Новый заголовок",
  });
  first = await a.publish(first);
  await anon.access("/t/" + slug, 307);
  assert.equal(
    (await anon.access(path)).headers()["content-type"],
    "image/webp",
  );
  first = await a.api("restore", { version: older, revision: first.revision });
  assert.equal(first.draft.slug, slug);
  assert.equal(first.slug, slug + "-2");
  first = await a.publish(first);
  await anon.access(path, 404);
  first = await a.api("unpublish", { revision: first.revision });
  await anon.access("/t/" + slug, 404);
  first = await a.publish(first);
  console.log(
    "Фото доступно только после публикации. История, смена адреса и снятие с публикации работают",
  );
  await a.api("plan", { plan: "crm" });
  await a.api("timetable", {
    zone: "Europe/Moscow",
    days: [1, 2, 3, 4, 5, 6, 7],
    from: "08:00",
    to: "20:00",
    pause: "12:00",
    resume: "13:00",
    place: "СЕКРЕТ-УРОК",
    address: "ЧАСТНЫЙ-АДРЕС",
    off: "",
    remind: false,
  });
  first = await a.store(first, {
    ...first.draft,
    format: "Онлайн или у репетитора",
  });
  first = await a.publish(first);
  const publicHTML = await (await anon.access("/t/" + slug)).text();
  for (const prop of ["ЧАСТНЫЙ-АДРЕС", "СЕКРЕТ-УРОК", "Скрытый текст"])
    assert.ok(!publicHTML.includes(prop));
  const availability = await anon.api("availability", { slug });
  const data = {
    slug,
    version: availability.version,
    agree: true,
    edition: legalEdition,
    start: availability.starts[6],
    meeting: "in_person",
    name: "Сергей",
    contact: "example@example.invalid",
  };
  const pair = await Promise.all(
    [a, b].map((user) =>
      user.ctx.post("/api", { data: { ...data, action: "book" } }),
    ),
  );
  assert.deepEqual(pair.map((r) => r.status()).sort(), [200, 409]);
  const receipt = await pair.find((r) => r.status() === 200).json();
  const details = await anon.api("receipt", { token: receipt.token });
  assert.equal(details.status, "request");
  assert.ok(!JSON.stringify(details).includes("ЧАСТНЫЙ-АДРЕС"));
  const board = await a.api("dashboard");
  const lesson = board.lessons[0];
  assert.equal(lesson.place, "ЧАСТНЫЙ-АДРЕС");
  const student = lesson.student;
  assert.equal((await b.api("dashboard")).lessons.length, 0);
  await a.api("accept", { id: lesson.id, version: lesson.version });
  await b.api("card", { student, notes: "", homework: "" }, 404);
  await b.api("thread", { student }, 404);
  await b.api("grant", { role: "student", student }, 404);
  await a.api("moveAgreed", {
    id: lesson.id,
    version: 2,
    start: availability.starts[10],
  });
  const moved = await a.api("dashboard");
  assert.equal(moved.lessons[0].reply, "yes");
  assert.equal(moved.lessons[0].begins, availability.starts[10]);
  const payment = {
    student,
    amount: "2500",
    paid: "2026-12-28",
    key: randomUUID(),
  };
  await a.api("pay", payment);
  await a.api("pay", payment);
  assert.equal((await a.api("dashboard")).payments.length, 1);
  console.log(
    "Два преподавателя видят разные данные. Параллельные заявки занимают одно окно один раз. Личный перенос и повтор оплаты проверены",
  );
  await a.api("plan", { plan: "full" });
  await a.api("bind", {}, 503);
  const invite = await a.api("grant", { student, role: "student" });
  await family.api("exchange", { token: invite.link.split("#")[1] });
  const p = await family.api("portal", {}, 200, "family");
  assert.equal(p.lessons[0].place, "ЧАСТНЫЙ-АДРЕС");
  await a.api("revoke", { role: "student", student });
  await family.api("portal", {}, 401, "family");
  const newInvite = await a.api("grant", { student, role: "student" });
  await family.api("exchange", { token: newInvite.link.split("#")[1] });
  const current = await family.api("portal", {}, 200, "family");
  assert.ok(current.workspace && current.workspace !== p.workspace);
  await family.api(
    "send",
    { text: "Старая вкладка", workspace: p.workspace },
    409,
    "family",
  );
  await family.api("logout", { workspace: p.workspace }, 409, "family");
  const history = await family.api(
    "thread",
    { workspace: current.workspace },
    200,
    "family",
  );
  assert.equal(history.messages.length, 0);
  await b.api("logout", { workspace: first.teacher }, 409);
  assert.ok((await b.api("space")).teacher);
  console.log(
    "После смены аккаунта в соседней вкладке сообщение и выход из прежнего кабинета отменены",
  );
  await a.api("plan", { plan: "site" });
  await a.api("dashboard", {}, 403);
  await anon.api("availability", { slug }, 404);
  await family.api("portal", {}, 401, "family");
  await family.access("/cabinet/learn/manifest.webmanifest", 404);
  await a.api("plan", { plan: "full" });
  await family.api("portal", {}, 401, "family");
  const again = await a.api("dashboard");
  assert.equal(again.cards.length, 1);
  assert.equal(again.lessons.length, 1);
  assert.equal(again.payments.length, 1);
  console.log(
    "Смена тарифа и отзыв доступа. Кабинеты закрылись, записи сохранены",
  );
  await a.api("logout");
  await a.api("space", {}, 401);
  await a.api("login", { email: a.email, password: a.password });
  const newPassword = random();
  await a.api("password", { current: a.password, password: newPassword });
  await a.api("logout");
  await a.api("login", { email: a.email, password: newPassword });
  assert.equal((await a.api("space")).teacher, first.teacher);
  console.log(
    "Повторный вход, смена пароля и сохранение рабочего пространства проверены",
  );
} finally {
  for (const person of [a, b, anon, family]) await person.close();
}
