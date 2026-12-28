import { request } from "playwright";
import assert from "node:assert/strict";
const live = process.argv.includes("--cloud");
const base = (z) =>
  live
    ? "https://para-tutor-" + z + ".vercel.app"
    : z === "demo"
      ? "http://127.0.0.1:8865"
      : "http://" + z + ".localhost:8865";
const contexts = [];
async function device() {
  const http = await request.newContext();
  contexts.push(http);
  return async (z, action, access, data = {}, fail = false) => {
    const r = await http.post(base(z) + "/api", {
      headers: { Origin: base(z) },
      data: { action, access, ...data },
    });
    if (fail) {
      assert(
        [400, 401, 403, 409, 429].includes(r.status()),
        action + " should be denied: " + r.status(),
      );
      return;
    }
    if (!r.ok())
      throw Error(action + " " + r.status() + " " + (await r.json()).error);
    if (action === "accountExchange") {
      const header = r.headers()["set-cookie"];
      assert(header.includes("HttpOnly") && /samesite=strict/i.test(header));
      if (live) assert(header.includes("Secure"));
    }
    return r.json();
  };
}
const root = await device();
const hub = (...args) => root("demo", ...args);
const verify = (c) => hub("accountVerify", c.challenge, { pin: c.demoCode });
async function enter(r) {
  const z = r.role === "parent" ? "demo" : r.role;
  const call = await device();
  const { marker } = await call(z, "accountExchange", r.ticket);
  assert(marker.startsWith("device-"));
  await root(z, "accountExchange", r.ticket, {}, true);
  await root(z, z === "demo" ? "familyState" : "state", marker, {}, true);
  return {
    ...r,
    call,
    marker,
    act: (action, data = {}, fail = false) =>
      call(z, action, marker, data, fail),
  };
}
let t;
try {
  const challenge = process.env.DEMO_BACKUP
    ? await hub("accountRecover", process.env.DEMO_BACKUP)
    : await hub("accountRegister", undefined, {
        teacher: "Лидия Зимина",
        subject: "Физика",
        hourly: 2350,
        code: process.env.CRM_TEST_CODE,
      });
  const first = await verify(challenge);
  t = await enter(first);
  await hub(
    "accountVerify",
    challenge.challenge,
    { pin: challenge.demoCode },
    true,
  );
  const state = await t.act("state");
  assert(
    state.personal.scoped && !state.personal.full && !state.cards[0].family,
  );
  const student = state.cards[0].student;
  if (!process.env.DEMO_BACKUP) assert.equal(state.me.info.price, 235000);
  const childCode = state.cards[0].profileCode;
  assert(childCode && childCode !== state.profileCode);
  await hub(
    "accountJoin",
    undefined,
    { role: "parent", code: state.profileCode },
    true,
  );
  const rejected = await hub("accountJoin", undefined, {
    role: "parent",
    code: childCode,
  });
  assert.deepEqual(await hub("accountJoinPoll", rejected.access), {
    waiting: true,
  });
  const decision = { role: "parent", student, number: rejected.number };
  await t.act("accountDecide", { ...decision, approve: true }, true);
  await t.act("accountDecide", { ...decision, approve: false });
  await hub("accountJoinPoll", rejected.access, {}, true);
  await t.act(
    "accountDecide",
    { ...decision, approve: true, checked: true },
    true,
  );
  console.log("Код ученика, скрытие данных до сверки и отказ — OK");
  const invite = (role) =>
    t.act("accountInvite", { role, student, checked: true });
  const old = await invite("student"),
    fresh = await invite("student");
  await hub("accountAccept", old.invite, {}, true);
  const code = await hub("accountAccept", fresh.invite);
  const pair = await Promise.allSettled([verify(code), verify(code)]);
  assert.equal(pair.filter((x) => x.status === "fulfilled").length, 1);
  const s = await enter(pair.find((x) => x.status === "fulfilled").value);
  assert.equal((await s.act("state")).me.id, student);
  await s.call("teacher", "state", s.marker, {}, true);
  await s.act("accountAudit", {}, true);
  console.log(
    "Одноразовые коды, привязка cookie, одновременная активация и права ученика — OK",
  );
  await t.act("accountInvite", { role: "parent", student }, true);
  const p = await invite("parent");
  await hub("accountAccept", p.invite, { approval: "wrong" }, true);
  const parent = await enter(
    await verify(
      await hub("accountAccept", p.invite, { approval: p.approval }),
    ),
  );
  assert.equal((await parent.act("familyState")).child, state.cards[0].name);
  await parent.act("accountInvite", { student, role: "student" }, true);
  await hub(
    "accountJoin",
    undefined,
    { role: "parent", code: childCode },
    true,
  );
  await parent.act("familyProgress", { student, note: "Нет" }, true);
  await t.act("familyProgress", { student, note: "Разобрали законы Ньютона" });
  assert.equal(
    (await parent.act("familyState")).feedback,
    "Разобрали законы Ньютона",
  );
  await t.act("familyProgress", { student, note: "Старая версия" }, true);
  console.log("Комментарий для родителя и защита от затирания изменений — OK");
  const familyExport = await parent.act("accountExport");
  assert(
    !familyExport.profile &&
      !familyExport.access &&
      familyExport.role === "parent",
  );
  const pupilExport = await s.act("accountExport");
  assert.equal(pupilExport.profile.name, state.cards[0].name);
  assert.equal(pupilExport.messages.length, 0);
  for (let i = 0; i < 2; i++)
    await parent.act("accountEraseRequest", { confirm: true });
  assert.equal(
    (await t.act("accountAudit")).events.filter(
      (e) => e.event === "eraseRequest",
    ).length,
    1,
  );
  console.log(
    "Выгрузки разделены по ролям, повтор заявки не создаёт дубликат — OK",
  );
  if (process.argv.includes("--erase-test")) {
    assert(
      !process.env.DEMO_BACKUP || process.env.FRESH_DISPOSABLE === "yes",
      "Use only a fresh disposable test account",
    );
    await parent.act(
      "accountEraseConfirm",
      { role: "parent", login: s.login, confirm: true },
      true,
    );
    await parent.act(
      "accountEraseConfirm",
      { role: "teacher", login: t.login, confirm: true },
      true,
    );
    await parent.act("accountEraseConfirm", {
      role: "parent",
      login: parent.login,
      confirm: true,
    });
    assert.equal((await t.act("state")).cards.length, 1);
  } else await t.act("accountRemove", { student, role: "parent" });
  await parent.act("familyState", {}, true);
  await hub("accountRecover", parent.backup, {}, true);
  await s.act("state");
  console.log("Отдельная проверка родителя, изоляция и отзыв — OK");
  const failed = await hub("accountLogin", t.login);
  for (let i = 0; i < 5; i++)
    await hub("accountVerify", failed.challenge, { pin: "000000" }, true);
  await hub("accountVerify", failed.challenge, { pin: failed.demoCode }, true);
  const second = await enter(await verify(await hub("accountLogin", t.login)));
  const previous = t;
  t = await enter(await verify(await hub("accountRecover", t.backup)));
  await previous.act("state", {}, true);
  await second.act("state", {}, true);
  await hub("accountLogin", previous.login, {}, true);
  await hub("accountRecover", previous.backup, {}, true);
  const audit = await t.act("accountAudit");
  assert(audit.events.filter((e) => e.event === "wrongCode").length === 5);
  assert(!JSON.stringify(audit).includes(t.login));
  const before = t;
  await before.act("accountExitAll");
  await before.act("state", {}, true);
  t = await enter(await verify(await hub("accountLogin", before.login)));
  await root("site", "public", state.personal.site);
  console.log("Лимит ошибок, восстановление, журнал и завершение сеансов — OK");
  if (process.argv.includes("--erase-test")) {
    await s.act(
      "accountEraseConfirm",
      { role: "student", login: s.login, confirm: true },
      true,
    );
    await s.act("accountEraseRequest", { confirm: true });
    await s.act("accountEraseConfirm", {
      role: "student",
      login: s.login,
      confirm: true,
    });
    assert.equal((await t.act("state")).cards.length, 0);
    await root("site", "public", state.personal.site);
    await t.act("accountEraseRequest", { confirm: true });
    await t.act("accountEraseConfirm", {
      role: "teacher",
      login: before.login,
      confirm: true,
    });
    console.log(
      "Проверены три варианта удаления, ошибочный ключ и чужая роль — OK",
    );
  } else await t.act("accountClose", { confirm: true });
  t = null;
  await s.act("state", {}, true);
  await root("site", "public", state.personal.site, {}, true);
  console.log("Закрытие учебной CRM — OK");
} finally {
  if (t)
    await t
      .act("accountClose", { confirm: true })
      .catch(() => console.log("check cleanup"));
  await Promise.all(contexts.map((c) => c.dispose()));
}
