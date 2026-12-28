import { request } from "playwright";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
const live = process.argv.includes("--cloud");
const base = (z) =>
  live
    ? "https://para-tutor-" + z + ".vercel.app"
    : z === "demo"
      ? "http://127.0.0.1:8865"
      : "http://" + z + ".localhost:8865";
const cfg = {
  brand: "Линия",
  theme: "sea",
  subject: "Испанский язык",
  teacher: "Ирина Васильева",
  student: "Лев Петров",
  hourly: 1800,
  length: 60,
  auto: false,
  homework: true,
  progress: false,
  audience: "Взрослые",
  experience: "6 лет",
  bio: "Обсуждаем путешествия.",
  format: "Онлайн",
};
const http = await request.newContext({ timeout: 30000 });
const call = async (z, action, access, data = {}, fail = false) => {
  const r = await http.post(base(z) + "/api", {
    data: { action, key: randomUUID(), access, ...data },
    headers: { Origin: base(z) },
  });
  const body = await r.json();
  if (fail) {
    assert(
      r.status() >= 400 && r.status() < 500,
      z + " " + action + " expected decline, got " + r.status(),
    );
    return;
  }
  if (!r.ok()) throw Error([z, action, r.status(), body.error].join(" "));
  return body;
};
const created = [];
const create = async (auto = false) => {
  let r = await call("demo", "sampleCreate", undefined, {
    ...cfg,
    auto,
    code: process.env.CRM_TEST_CODE,
  });
  created.push(r);
  return r;
};
try {
  if (live) await call("demo", "sampleCreate", undefined, cfg, true);
  const a = await create(),
    b = await create(true);
  const t = (key = a.access) => call("teacher", "state", key),
    s = () => call("student", "state", a.access);
  const aa = await t(),
    bb = await t(b.access),
    student = await s();
  assert.notEqual(aa.me.id, bb.me.id);
  assert.equal(aa.me.name, cfg.teacher);
  assert.equal(student.me.name, cfg.student);
  assert.equal(aa.personal.theme, cfg.theme);
  assert.equal(aa.lessons.length, 3);
  assert.equal(student.cards[0].name, cfg.teacher);
  assert(!aa.personal.auto && bb.personal.auto);
  console.log(
    "Отдельные преподаватели, ученики, настройки, начальные уроки и оплата — OK",
  );
  const family = async (key = a.family, params = {}) =>
    call("demo", "familyState", key, params);
  assert.equal(aa.cards[0].family, a.family);
  const familyState = await family();
  assert.equal(familyState.child, cfg.student);
  assert(
    !(
      "payments" in familyState ||
      "cards" in familyState ||
      "info" in familyState ||
      "access" in familyState
    ),
  );
  assert(
    familyState.lessons.every(
      (l) => !("contact" in l || "rate" in l || "source" in l || "reason" in l),
    ),
  );
  for (const z of ["demo", "teacher", "student"])
    await call(z, "state", a.family, {}, true);
  await call("demo", "familyState", a.site, {}, true);
  await call("student", "familyState", a.access, {}, true);
  await call(
    "teacher",
    "familyState",
    b.access,
    { student: student.me.id },
    true,
  );
  const mk = randomUUID();
  for (let i = 0; i < 2; i++)
    await call("demo", "familySend", a.family, {
      student: bb.cards[0].student,
      body: "Как прошёл урок?",
      key: mk,
    });
  assert.equal((await family()).messages.length, 1);
  assert.equal((await t()).cards[0].unread, 1);
  await call("teacher", "familySend", a.access, {
    student: student.me.id,
    body: "Выполнили задание.",
    read: true,
  });
  assert.equal((await t()).cards[0].unread, 0);
  assert.equal((await family()).messages[1].sender, "teacher");
  assert.equal((await family(b.family)).messages.length, 0);
  console.log(
    "Чат в обе стороны, уведомление, повтор запроса, границы прав родителя — OK",
  );
  await call("teacher", "state", a.site, {}, true);
  await call("demo", "state", a.site, {}, true);
  await call("student", "state", a.site, {}, true);
  await call("teacher", "state", a.owner, {}, true);
  const site = await call("site", "public", a.site);
  assert(!site.personal.full && !site.viewer && !site.personal.student);
  const slot = site.slots[0].start,
    params = {
      start: slot,
      agree: true,
      name: "Тестовый Гость",
      contact: "@demo",
      teacher: aa.me.id,
      guest: true,
    };
  await call("site", "apply", b.site, params, true);
  const publicBooking = await call("site", "apply", a.site, params);
  const receipt = await call("site", "status", a.site, {
    token: publicBooking.token,
  });
  assert.equal(receipt.status, "request");
  await call("site", "status", b.site, { token: publicBooking.token }, true);
  await call(
    "teacher",
    "accept",
    b.access,
    { id: receipt.id, version: 1 },
    true,
  );
  await call(
    "student",
    "accept",
    a.access,
    { id: receipt.id, version: 1 },
    true,
  );
  await call("teacher", "accept", a.access, { id: receipt.id, version: 1 });
  assert.equal(
    (await call("site", "status", a.site, { token: publicBooking.token }))
      .status,
    "planned",
  );
  assert.equal((await t(b.access)).lessons.length, 3);
  console.log(
    "Гостевая ссылка без кабинетов, заявка с сайта, приёмка, запрет доступа к чужому уроку и статусу — OK",
  );
  const other = (await t()).cards.find((c) => c.student !== student.me.id);
  assert(other.family && other.family !== a.family);
  const otherParent = await family(other.family, { student: student.me.id });
  assert.equal(otherParent.child, "Тестовый Гость");
  assert.equal(otherParent.lessons.length, 1);
  assert.equal(otherParent.messages.length, 0);
  const parentWithOtherId = await family(a.family, { student: other.student });
  assert.equal(parentWithOtherId.lessons.length, 3);
  assert.equal(parentWithOtherId.child, cfg.student);
  console.log(
    "Два ребёнка одного преподавателя, разные ссылки, посещения и переписка — OK",
  );
  const auto = await call("site", "apply", b.access, {
    ...params,
    teacher: bb.me.id,
  });
  assert.equal(
    (await call("site", "status", b.site, { token: auto.token })).status,
    "planned",
  );
  const pending = aa.lessons.find(
    (l) => l.status === "planned" && Date.parse(l.ends) < Date.parse(aa.now),
  );
  const args = { id: pending.id, version: pending.version, fact: 45 };
  await call("student", "done", a.access, args, true);
  await call("teacher", "done", a.access, args);
  assert.equal(
    (await family()).lessons.find((l) => l.id === pending.id).fact,
    45,
  );
  await call("teacher", "correct", a.access, {
    id: pending.id,
    version: pending.version + 1,
    fact: 0,
    reason: "Исправление преподавателя",
  });
  assert.equal(
    (await family()).lessons.find((l) => l.id === pending.id).status,
    "absent",
  );
  await call("teacher", "correct", a.access, {
    id: pending.id,
    version: pending.version + 2,
    fact: 45,
    reason: "Уточнили время",
  });
  assert.equal(
    (await family()).lessons.find((l) => l.id === pending.id).status,
    "done",
  );
  console.log("Родители видят актуальные отметки и исправления — OK");
  const changed = await s();
  assert.equal(changed.lessons.find((l) => l.id === pending.id).cost, 135000);
  assert.equal(changed.lessons.length, 3);
  await call("teacher", "clock", a.access, { time: "2027-01-03T10:00:00Z" });
  assert.equal((await t(b.access)).now, bb.now);
  console.log(
    "Автозапись, запрет отметки ученику, 45 мин × 1 800 ₽/ч, отдельные часы — OK",
  );
  await call("demo", "sampleRevoke", undefined, { owner: a.access }, true);
  await call("demo", "sampleRevoke", undefined, { owner: a.owner });
  await call("teacher", "state", a.access, {}, true);
  await call("demo", "familyState", a.family, {}, true);
  await call("site", "public", a.site, {}, true);
  assert.equal((await t(b.access)).me.name, cfg.teacher);
  console.log("Отзыв обеих ссылок отдельным ключом, второе демо доступно — OK");
} finally {
  for (const demo of created)
    await call("demo", "sampleRevoke", undefined, { owner: demo.owner }).catch(
      () => console.log("revoke failed"),
    );
  await http.dispose();
}
