import { request } from "playwright";
import assert from "node:assert/strict";
const hub = "http://127.0.0.1:8865",
  teacher = "http://teacher.localhost:8865";
const sessions = [],
  times = [],
  errors = [];
async function post(c, origin, action, data = {}) {
  const r = await c.post(origin + "/api", {
    headers: { Origin: origin },
    data: { action, ...data },
    timeout: 15000,
  });
  if (!r.ok()) throw Error(action + " " + r.status());
  const v = await r.json();
  await r.dispose();
  return v;
}
try {
  for (let i = 0; i < 8; i++) {
    const c = await request.newContext();
    const name = "Учебный профиль " + i;
    const { challenge, demoCode } = await post(c, hub, "accountRegister", {
      teacher: name,
      subject: "История",
    });
    const { ticket } = await post(c, hub, "accountVerify", {
      access: challenge,
      pin: demoCode,
    });
    const { marker } = await post(c, teacher, "accountExchange", {
      access: ticket,
    });
    sessions.push({ c, access: marker, name });
  }
  const start = performance.now();
  await Promise.all(
    sessions.map(async ({ c, access, name }) => {
      for (let i = 0; i < 25; i++) {
        const t = performance.now();
        try {
          const audit = i % 5 === 0;
          const v = await post(c, teacher, audit ? "accountAudit" : "state", {
            access,
          });
          assert(audit ? v.sessions === 1 : v.me.name === name);
          times.push(performance.now() - t);
        } catch (e) {
          errors.push(e.name);
        }
      }
    }),
  );
  times.sort((a, b) => a - b);
  const pct = (n) => Math.ceil(times[Math.ceil(times.length * n) - 1]);
  console.log(
    JSON.stringify({
      environment: "local",
      concurrent: sessions.length,
      requests: 200,
      errors: errors.length,
      elapsedMs: Math.round(performance.now() - start),
      p50ms: pct(0.5),
      p95ms: pct(0.95),
      p99ms: pct(0.99),
    }),
  );
  assert.equal(errors.length, 0);
} finally {
  for (const { c, access } of sessions) {
    await post(c, teacher, "accountClose", { access, confirm: true });
    await c.dispose();
  }
}
