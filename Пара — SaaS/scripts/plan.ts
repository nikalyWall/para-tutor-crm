import fs from "node:fs";
async function main() {
  if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { tx, pool } = await import("../lib/db");
  const { switchPlan } = await import("../lib/billing");
  const { isPlan, plans } = await import("../lib/plans");
  const [email, plan] = process.argv.slice(2);
  if (email === "--pending") {
    const rows = await tx((d) =>
      d.rows(
        "select email,plan,requested_plan from workspaces where requested_plan is not null",
      ),
    );
    console.table(rows);
  } else {
    if (!email || !isPlan(plan))
      throw new Error(
        "npm run plan -- email site|crm|full или npm run plan -- --pending",
      );
    await tx(async (d) => {
      const row = await d.one("select teacher from workspaces where email=$1", [
        email.trim().toLowerCase(),
      ]);
      if (!row) throw new Error("Аккаунт не найден");
      await switchPlan(d, row.teacher, plan, "operator");
    });
    console.log(
      "Тариф активирован вручную. Списаний нет. " + plans[plan].title,
    );
  }
  await pool.end();
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
