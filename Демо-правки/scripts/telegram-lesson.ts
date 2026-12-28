import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Pool } from "pg";
import { DB, ok, demo, sim, same } from "../lib/db";
import { createLesson, execute } from "../lib/actions";
import { person } from "../lib/schedule";
import { update } from "../lib/bot";
import { deliverBatch, type OutgoingNotice } from "../lib/notices";
import { scanWindows } from "../lib/windows";
import { profile } from "../lib/shared";

export type Send = (
  method: "sendMessage",
  message: OutgoingNotice,
) => Promise<void>;
export const botName = "ParaNAparu_bot";
const zone = "Europe/Moscow";
const lessonLabel = (d: Date) =>
  new Intl.DateTimeFormat("ru-RU", {
    timeZone: zone,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d) + " мск";

// Same lesson constraints and booking code as the app. No Auth users, existing
// customer schemas or real outbox. pg_temp lives for one DB connection only.
export async function pilotSession(send: Send) {
  ok(!demo && !sim && !process.env.BOT_TOKEN && !process.env.VERCEL);
  const local = new URL(
    parseEnv(readFileSync(".env.local", "utf8")).DATABASE_URL!,
  );
  ok(
    ["postgres:", "postgresql:"].includes(local.protocol) &&
      local.hostname === "127.0.0.1" &&
      local.port === "55322" &&
      local.pathname === "/postgres" &&
      !local.search,
  );
  const pool = new Pool({
    host: "127.0.0.1",
    port: 55322,
    database: "postgres",
    user: decodeURIComponent(local.username),
    password: decodeURIComponent(local.password),
    max: 1,
    connectionTimeoutMillis: 4000,
  });
  const conn = await pool.connect();
  const close = async () => {
    conn.release(true);
    await pool.end();
  };
  let queued = Promise.resolve();
  function transaction<T>(work: (d: DB) => Promise<T>): Promise<T> {
    const next = queued.then(async () => {
      const d = new DB(conn);
      await conn.query("begin");
      try {
        await d.rows(
          "update lessons set status='expired',version=version+1 where status='request' and expires<=$1",
          [d.now.toISO()],
        );
        const result = await work(d);
        await conn.query("commit");
        return result;
      } catch (e) {
        await conn.query("rollback");
        throw e;
      }
    });
    queued = next.then(
      () => {},
      () => {},
    );
    return next;
  }
  try {
    const migration = (name: string) =>
      readFileSync("supabase/migrations/" + name + ".sql", "utf8");
    const base = migration("20261224000100_tutor")
      .split("do $$")[0]
      .split("set search_path = public, extensions;")[1];
    const watches = migration("20261226030000_window_alerts")
      .split("alter table")[0]
      .replaceAll("public.", "");
    ok(
      base?.startsWith("\ncreate table") &&
        watches.includes("create table if not exists window_alerts"),
    );
    await conn.query("set search_path = pg_temp, pg_catalog, extensions");
    await conn.query(
      (base + watches).replaceAll(
        "create table if not exists",
        "create temporary table",
      ),
    );
    await conn.query("set search_path = pg_temp, pg_catalog");
    await conn.query(
      "alter table pg_temp.lessons add column meeting text check (meeting in ('online','in_person'))",
    );
    ok(
      (
        await conn.query(
          "select count(*)::int as n from pg_class where relnamespace=pg_my_temp_schema() and relkind='r'",
        )
      ).rows[0].n === 11,
    );
    const { teacher, student, lesson, when } = await transaction(async (d) => {
      const add = async (role: string, name: string, info: object = {}) =>
        (
          await d.one(
            "insert into people(role,name,info,prefs) values($1,$2,$3,$4) returning id",
            [role, name, info, { remind: false, quietFrom: 0, quietTo: 0 }],
          )
        ).id as string;
      const teacher = await add("teacher", "Анна Белова", {
        ...profile,
        from: "17:00",
        to: "18:00",
        minutes: 60,
      });
      const student = await add("student", "Максим");
      const booked = await add("student", "Тестовый ученик");
      await d.rows(
        "insert into roster(teacher,student) values($1,$2),($1,$3)",
        [teacher, student, booked],
      );
      const start = d.now
        .setZone(zone)
        .startOf("day")
        .plus({ days: 1, hours: 17 })
        .toUTC();
      const lesson = await createLesson(
        d,
        await person(d, teacher),
        booked,
        start,
        false,
      );
      return { teacher, student, lesson, when: lessonLabel(start.toJSDate()) };
    });
    let bind = "",
      renewAt = 0;
    async function owner(d: DB): Promise<string | null> {
      return (await d.one("select chat from people where id=$1", [student]))
        .chat;
    }
    const state = () =>
      transaction(async (d) => {
        const linked = !!(await owner(d));
        if (!linked && Date.now() >= renewAt) {
          await d.rows("delete from tokens where purpose='bind'");
          bind = await d.token("bind", student, null, 30);
          renewAt = Date.now() + 29 * 60000;
        }
        const subscribed = !!(await d.one(
          "select 1 from window_alerts where student=$1 and teacher=$2",
          [student, teacher],
        ));
        const opened = !!(await d.one(
          "select 1 from lessons where id=$1 and status='cancel'",
          [lesson],
        ));
        const pending = await d.one(
          "select id,begins,status,reply,version from lessons where student=$1 and teacher=$2 and status in ('request','planned') order by created desc limit 1",
          [student, teacher],
        );
        const sent = !!(await d.one(
          "select 1 from notices where recipient=$1 and kind like 'window:%' and delivery='sent'",
          [student],
        ));
        const error = (
          await d.one(
            "select delivery from notices where recipient=$1 and delivery in ('pending','failed') and attempts>0 order by due desc limit 1",
            [student],
          )
        )?.delivery;
        return {
          linked,
          subscribed,
          opened,
          sent,
          when: pending ? lessonLabel(pending.begins) : when,
          stage:
            pending?.status === "planned" && pending.reply === "yes"
              ? "confirmed"
              : (pending?.status ?? ""),
          error,
          request: pending?.status === "request" ? pending.id : undefined,
          link: linked
            ? undefined
            : "https://t.me/" + botName + "?start=" + bind,
        };
      });
    async function receive(u: any) {
      const cb = u?.callback_query,
        m = cb?.message ?? u?.message;
      if (
        !Number.isSafeInteger(u?.update_id) ||
        m?.chat?.type !== "private" ||
        !Number.isSafeInteger(m.chat.id) ||
        m.chat.id <= 0 ||
        m.chat.id !== (cb?.from ?? m.from)?.id
      )
        return false;
      const chat = String(m.chat.id);
      return transaction(async (d) => {
        const current = await owner(d);
        if (current !== null && current !== chat) return false;
        if (!current && (cb || !bind || !same(m.text, "/start " + bind)))
          return false;
        if (
          current &&
          !cb &&
          !["/start", "/help", "/windows", "/stop"].includes(m.text)
        )
          return false;
        if (
          cb &&
          (typeof cb.data !== "string" || Buffer.byteLength(cb.data) > 64)
        )
          return false;
        await update(d, u);
        return (await owner(d)) === chat;
      });
    }
    const accept = (id: string) =>
      transaction(async (d) => {
        const row = await d.one(
          "select id,version from lessons where student=$1 and teacher=$2 and status='request' and id::text=$3",
          [student, teacher, id],
        );
        if (!row) return false;
        await execute(d, await person(d, teacher), {
          action: "accept",
          ...row,
        });
        return true;
      });
    async function tick() {
      await transaction(async (d) => {
        const watch = await d.one(
          "select 1 from window_alerts where teacher=$1 and student=$2",
          [teacher, student],
        );
        if (!watch) return;
        // A single real cancellation by the synthetic teacher after explicit opt-in.
        const old = await d.one(
          "select id,version from lessons where id=$1 and status='planned'",
          [lesson],
        );
        if (old)
          await execute(d, await person(d, teacher), {
            action: "cancel",
            ...old,
          });
        await scanWindows(d);
      });
      for (let i = 0; i < 8; i++) {
        const count = await transaction(async (d) => {
          const chat = await owner(d);
          if (!chat) return 0;
          return deliverBatch(d, async (method, message) => {
            ok(chat === message.chat_id && /^\d+$/.test(chat));
            // No Mini App URLs into the local CRM. Only callbacks for this private session.
            const keyboard = message.reply_markup.inline_keyboard.filter(
              (row) => row.every((b) => b.callback_data && !b.web_app),
            );
            await send(method, {
              chat_id: chat,
              text: "Пара · Тестовая запись\n\n" + message.text,
              reply_markup: { inline_keyboard: keyboard },
            });
          });
        });
        if (!count) break;
      }
    }
    return { state, receive, accept, tick, close };
  } catch (e) {
    await close();
    throw e;
  }
}
