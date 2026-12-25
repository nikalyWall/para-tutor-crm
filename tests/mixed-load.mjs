import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { request } from "playwright";
const hub = "http://127.0.0.1:8765",
  teacher = "http://teacher.localhost:8765",
  site = "http://site.localhost:8765";
const times = [],
  sessions = [],
  errors = [];
let conflicts = 0,
  retries = 0;
async function api(ctx, origin, action, data = {}, allow = false) {
  const now = performance.now();
  const r = await ctx.post(origin + "/api", {
    headers: { Origin: origin },
    data: { action, key: randomUUID(), ...data },
    timeout: 30000,
  });
  const value = await r.json();
  const status = r.status();
  await r.dispose();
  if (allow && [400, 409].includes(status)) {
    conflicts++;
    return null;
  }
  if (status !== 200) throw Error(action + " " + status);
  times.push(performance.now() - now);
  return value;
}
try {
  for (let i = 0; i < 16; i++) {
    const c = await request.newContext();
    const name = "Тест нагрузки " + i;
    const { challenge, demoCode } = await api(c, hub, "accountRegister", {
      teacher: name,
      subject: "История",
    });
    const { ticket, login } = await api(c, hub, "accountVerify", {
      access: challenge,
      pin: demoCode,
    });
    const { marker: access } = await api(c, teacher, "accountExchange", {
      access: ticket,
    });
    const state = await api(c, teacher, "state", { access });
    sessions.push({
      c,
      access,
      login,
      name,
      id: state.me.id,
      guest: state.personal.site,
    });
  }
  times.length = 0;
  const start = performance.now();
  await Promise.all(
    sessions.map(async ({ c, name, access, id, guest }) => {
      try {
        const slots = (await api(c, site, "public", { access: guest })).slots;
        const data = {
          access: guest,
          agree: true,
          guest: true,
          teacher: id,
          contact: "test@para.invalid",
          name: "Тестовый ученик",
          start: slots[0].start,
        };
        const race = await Promise.all([
          api(c, site, "apply", data, true),
          api(c, site, "apply", data, true),
        ]);
        assert.equal(race.filter(Boolean).length, 1);
        const booking = race.find(Boolean);
        const receipt = await api(c, site, "status", {
          access: guest,
          token: booking.token,
        });
        const accept = {
          access,
          id: receipt.id,
          version: 1,
          key: randomUUID(),
        };
        await api(c, teacher, "accept", accept);
        await api(c, teacher, "accept", accept);
        retries++;
        for (let i = 0; i < 60; i++) {
          if (i % 4 === 0) {
            const child = (await api(c, teacher, "state", { access })).cards[0]
              .student;
            await api(c, teacher, "accountInvite", {
              access,
              student: child,
              role: "student",
            });
          } else if (i % 4 === 1)
            assert.equal(
              (await api(c, teacher, "accountAudit", { access })).sessions,
              1,
            );
          else {
            const s = await api(c, teacher, "state", { access });
            assert.equal(s.me.name, name);
            assert.equal(
              s.lessons.filter(
                (l) => l.id === receipt.id && l.status === "planned",
              ).length,
              1,
            );
          }
        }
      } catch (e) {
        errors.push(
          e.name === "AssertionError"
            ? "assertion"
            : e.message.split("\n")[0].slice(0, 60),
        );
      }
    }),
  );
  times.sort((a, b) => a - b);
  const pct = (n) => Math.ceil(times[Math.ceil(times.length * n) - 1]);
  console.log(
    JSON.stringify({
      environment: "local",
      concurrent: sessions.length,
      successful: times.length,
      expectedConflicts: conflicts,
      retries,
      errors,
      elapsedMs: Math.round(performance.now() - start),
      p50ms: pct(0.5),
      p95ms: pct(0.95),
      p99ms: pct(0.99),
    }),
  );
  assert.equal(errors.length, 0);
  assert.equal(conflicts, 16);
  assert.equal(retries, 16);
} finally {
  for (const { c, access, login } of sessions) {
    try {
      await api(c, teacher, "accountEraseRequest", { access, confirm: true });
      await api(c, teacher, "accountEraseConfirm", {
        access,
        login,
        role: "teacher",
        confirm: true,
      });
    } catch {
      console.error("cleanup failed");
      process.exitCode = 1;
    }
    await c.dispose();
  }
}
