import { owner } from "./api-helper.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const a = await owner();
try {
  const w = await a.register("full");
  assert.equal(w.pilot, false);
  assert.equal(w.plan, "site");
  assert.equal(w.requested, "full");
  await a.api("dashboard", {}, 403);
  const r = await a.api("plan", { plan: "crm" });
  assert.equal(r.plan, "site");
  assert.equal(r.requested, "crm");
  const list = execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/plan.ts", "--pending"],
    { encoding: "utf8" },
  );
  assert.ok(list.includes(a.email));
  execFileSync(process.execPath, [
    "--import",
    "tsx",
    "scripts/plan.ts",
    a.email,
    "crm",
  ]);
  assert.equal((await a.api("dashboard")).plan, "crm");
  assert.equal((await a.api("space")).requested, null);
  const result = await a.api("plan", { plan: "full" });
  assert.equal(result.plan, "crm");
  await a.api("grant", { role: "student" }, 403);
  console.log(
    "Ручное подтверждение заявок работает, права до подтверждения сохранены. Платежи отключены",
  );
} finally {
  await a.close();
}
