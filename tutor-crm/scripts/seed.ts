import { loadEnvFile } from "node:process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { DateTime } from "luxon";
import { profile } from "../lib/shared";
if (!process.env.DATABASE_URL) loadEnvFile(".env.local");
async function main() {
  const { pool, demo, sim, env, tx } = await import("../lib/db");
  const { signal } = await import("../lib/notices");
  if (
    !demo ||
    !/^http:\/\/(127\.0\.0\.1|localhost):/.test(env.SUPABASE_URL || "")
  )
    throw Error("Только локальная база");
  const testing = env.CRM_TEST === "1";
  const sql = readFileSync(
    "supabase/migrations/20261224000100_tutor.sql",
    "utf8",
  );
  if (testing) {
    if (process.argv.includes("--fresh-test"))
      await pool.query("drop schema if exists crm_test cascade");
    await pool.query(
      "create schema if not exists crm_test; grant usage on schema crm_test to authenticated;" +
        sql.replace("search_path = public", "search_path = crm_test"),
    );
  } else if (
    !(await pool.query("select to_regclass('public.people') ok")).rows[0].ok
  )
    await pool.query(sql);
  if (testing)
    await pool.query(
      readFileSync(
        "supabase/migrations/20261226030000_window_alerts.sql",
        "utf8",
      ).replaceAll("public.", "crm_test."),
    );
  const meeting = readFileSync(
    "supabase/migrations/20261228010000_lesson_meeting.sql",
    "utf8",
  );
  await pool.query(
    testing
      ? meeting
          .replaceAll("public.lessons", "crm_test.lessons")
          .replaceAll("para_samples.lessons", "crm_test.lessons")
      : meeting,
  );
  const admin = createClient(
    env.SUPABASE_URL!,
    env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.admin;
  const users = await admin.listUsers();
  if (users.error) throw users.error;
  const ids: string[] = [];
  const names = ["Анна Белова", "Максим Соколов", "Илья Миронов"];
  for (const k of ["anna", "max", "ilya"]) {
    const email = k + "@urok.test";
    let u = users.data.users.find((x) => x.email === email);
    if (!u) {
      const r = await admin.createUser({
        email,
        password: "Urok!2026demo",
        email_confirm: true,
      });
      if (r.error) throw r.error;
      u = r.data.user;
    }
    ids.push(u.id);
  }
  await tx(async (d) => {
    if (
      !(await d.one(
        "insert into processed(key)values('initial-v1') on conflict do nothing returning key",
      ))
    )
      return;
    const [anna, max, ilya] = ids;
    for (let i = 0; i < 3; i++)
      await d.rows(
        "insert into people(id,name,role,contact,slug,info,chat)values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing",
        [
          ids[i],
          names[i],
          i === 1 ? "student" : "teacher",
          ["anna", "max", "ilya"][i] + "@urok.test",
          ["anna", null, "ilya"][i],
          i === 1 ? {} : { ...profile, subject: i ? "Физика" : "Математика" },
          sim ? "demo-" + ids[i] : null,
        ],
      );
    await d.rows(
      "insert into roster(teacher,student,homework,notes)values($1,$2,'Решить уравнения № 12–16. Записать ход решения.','Больше времени на квадратные уравнения.')",
      [anna, max],
    );
    await d.rows(
      "insert into roster(teacher,student,homework)values($1,$2,'Повторить законы Ньютона')",
      [ilya, max],
    );
    if (testing) return;
    const day = DateTime.now().setZone("Europe/Moscow").startOf("day");
    d.now = day.plus({ hours: 10, minutes: 20 }).toUTC();
    await d.rows("insert into demo_clock values(1,$1)", [d.now.toISO()]);
    const students = [max];
    for (const name of [
      "София Орлова",
      "Артём Волков",
      "Маша Ким",
      "Даниил Лебедев",
      "Лиза Попова",
    ]) {
      const id = (
        await d.one(
          "insert into people(name,role,contact)values($1,'student',$2)returning id",
          [name, "demo" + students.length + "@urok.test"],
        )
      ).id;
      students.push(id);
      if (students.length < 5)
        await d.rows("insert into roster(teacher,student)values($1,$2)", [
          anna,
          id,
        ]);
    }
    async function add(
      s: number,
      days: number,
      hour: number,
      status: string,
      reply = "yes",
    ) {
      const start = day.plus({ days, hours: hour });
      const r = await d.one(
        `insert into lessons(teacher,student,subject,place,begins,ends,minutes,rate,status,reply,expires,fact,source)
 values($1,$2,$3,$4,$5,$6,60,120000,$7,$8,$9,$10,$11)returning id`,
        [
          anna,
          students[s],
          profile.subject,
          profile.place,
          start.toISO(),
          start.plus({ hours: 1 }).toISO(),
          status,
          reply,
          status === "request" ? d.now.plus({ minutes: 30 }).toISO() : null,
          status === "done" ? 60 : 0,
          status === "request"
            ? {
                source: "Сайт",
                utm_source: "vk",
                goal: s === 4 ? "Подготовка к ОГЭ" : "Разобраться с геометрией",
              }
            : null,
        ],
      );
      if (status !== "done")
        await signal(d, r.id, status === "request" ? "request" : "invite");
    }
    await add(1, 0, 9, "planned");
    await add(0, 0, 11, "planned");
    await add(2, 0, 14, "planned", "waiting");
    await add(3, 0, 16, "planned");
    await add(1, 0, 18, "planned");
    await add(4, 1, 16, "request", "waiting");
    await add(5, 2, 12, "request", "waiting");
    for (let j = 1; j <= 7; j++)
      for (let k = 0; k < (j % 4) + 1; k++)
        await add(1 + ((j + k) % 3), -j, 9 + k, "done");
    for (let i = 1; i <= 3; i++)
      await d.rows(
        "insert into payments values(gen_random_uuid(),$1,$2,(select sum(cost)-$3::int from lessons where student=$2),$4)",
        [anna, students[i], i === 2 ? 240000 : 0, day.toISODate()],
      );
  });
  console.log("Демоданные готовы", testing ? "crm_test" : "public");
  await pool.end();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
