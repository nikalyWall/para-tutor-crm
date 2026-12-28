import { rootCA } from "./cloud-ca.ts";
import { Pool, PoolClient } from "npm:pg@8.23.1";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DateTime } from "npm:luxon@3.7.2";
import { Buffer } from "node:buffer";
export const env: Record<string,string|undefined> = {
 DATABASE_URL: Deno.env.get("SUPABASE_DB_URL"),
 SITE_URL:"https://para-tutor-demo.vercel.app",
 CRM_PUBLIC_TRIAL:"1", VERCEL_ENV:"production", VERCEL:"1"
};
export const localDemo =
  env.LOCAL_DEMO === "1" &&
  !env.VERCEL &&
  /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(env.SITE_URL || "") &&
  /^postgres(ql)?:\/\/[^/]*@(127\.0\.0\.1|localhost):/.test(
    env.DATABASE_URL || "",
  );
export const trial =
  env.CRM_PUBLIC_TRIAL === "1" && env.VERCEL_ENV === "production";
export const demo = localDemo || trial;
export const sim = localDemo && !env.BOT_TOKEN;
const schema = trial
  ? "tutor_crm"
  : localDemo && env.CRM_TEST === "1"
    ? "crm_test"
    : "public";
const g = globalThis as typeof globalThis & { tutorPool?: Pool };
export const pool = (g.tutorPool ??= new Pool({
  connectionString: env.DATABASE_URL,
  max: trial ? 2 : 4,
  ...(trial
    ? { ssl: { rejectUnauthorized: true, ca: rootCA }, allowExitOnIdle: true }
    : {}),
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 5000,
}));
export class Problem extends Error {
  constructor(
    message: string,
    public code = 400,
  ) {
    super(message);
  }
}
export function ok(
  test: unknown,
  msg = "Действие недоступно для этого профиля",
  code = 403,
): asserts test {
  if (!test) throw new Problem(msg, code);
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function same(a?: string | null, b?: string) {
  return (
    !!a &&
    !!b &&
    timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)))
  );
}
export function str(v: unknown, max = 120, optional = false) {
  ok(
    typeof v === "string" && (optional || v.trim()) && v.length <= max,
    "Проверьте текст поля, максимум " + max + " символов",
    400,
  );
  return v.trim();
}
export function num(v: unknown, a: number, b: number) {
  const n = Number(v);
  ok(
    Number.isInteger(n) && n >= a && n <= b,
    "Введите целое число от " + a + " до " + b,
    400,
  );
  return n;
}
export class DB {
  now: DateTime = DateTime.utc();
  constructor(
    public conn: PoolClient,
    public space?: string,
  ) {}
  async rows(q: string, params: unknown[] = []) {
    return (await this.conn.query(q, params)).rows;
  }
  async one(q: string, params: unknown[] = []) {
    return (await this.rows(q, params))[0];
  }
  async token(
    purpose: string,
    person: string | null,
    lesson: string | null,
    minutes: number,
  ) {
    const raw = randomBytes(24).toString("base64url");
    await this.rows(
      "insert into tokens(digest,purpose,person,lesson,until_ts) values($1,$2,$3,$4,now()+$5*interval '1 minute')",
      [digest(raw), purpose, person, lesson, minutes],
    );
    return raw;
  }
  async who(raw: string, purpose = "session") {
    return this.one(
      "select * from tokens where digest=$1 and purpose=$2 and until_ts>now()",
      [digest(raw), purpose],
    );
  }
  async throttle(key: string, max: number) {
    const r = await this.one(
      "insert into limits(key) values($1) on conflict(" +
        (this.space ? "space_id,key" : "key") +
        ") do update set hits=limits.hits+1 returning hits",
      [digest(key + ":" + Math.floor(Date.now() / 600000))],
    );
    ok(r.hits <= max, "Много попыток. Попробуйте через 10 минут.", 429);
  }
}
export async function tx<T>(fn: (d: DB) => Promise<T>, space?: string) {
  const c = await pool.connect(),
    d = new DB(c, space);
  try {
    await c.query("begin"); if(!space) await c.query("set local role tutor_crm_runtime");
    if (space) {
      ok(demo);
      await c.query("set local role para_sample_app");
      await c.query("set local search_path=para_samples,pg_catalog");
      await c.query(
        "select set_config('para.space',$1,true),pg_advisory_xact_lock(hashtextextended($1,0))",
        [space],
      );
    } else {
      await c.query(
        "set local search_path = " +
          schema +
          (trial ? ",pg_catalog" : ",extensions"),
      );
      await c.query("select pg_advisory_xact_lock($1)", [
        trial ? 47423 : schema === "public" ? 47421 : 47422,
      ]);
    }
    if (demo) {
      const clock = await d.one("select stamp from demo_clock where id=1");
      if (clock?.stamp)
        d.now = DateTime.fromJSDate(clock.stamp, { zone: "utc" });
    }
    await d.rows(
      "update lessons set status='expired',version=version+1 where status='request' and expires<=$1",
      [d.now.toISO()],
    );
    const r = await fn(d);
    await c.query("commit");
    return r;
  } catch (e: any) {
    await c.query("rollback");
    if (e.code === "23P01")
      throw new Problem("Это время уже занято. Выберите другой интервал.", 409);
    if (e.code === "22P02") throw new Problem("Проверьте идентификатор записи");
    throw e;
  } finally {
    c.release();
  }
}
