import { Pool, PoolClient } from "pg";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { DateTime } from "luxon";
export const env = process.env;
export const pilotMode =
  env.PARA_PLAN_MODE === "pilot" &&
  /^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(env.SITE_URL || "");
export const botReady = () =>
  !!(
    env.BOT_TOKEN &&
    env.BOT_USERNAME &&
    env.BOT_WEBHOOK_SECRET &&
    env.SITE_URL?.startsWith("https://")
  );
const g = globalThis as typeof globalThis & { paraStudioPool?: Pool };
export const pool = (g.paraStudioPool ??= new Pool({
  connectionString: env.PARA_DATABASE_URL,
  max: 6,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 5000,
  allowExitOnIdle: true,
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
  constructor(public conn: PoolClient) {}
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
      "insert into limits(key) values($1) on conflict(key) do update set hits=limits.hits+1 returning hits",
      [digest(key + ":" + Math.floor(Date.now() / 600000))],
    );
    ok(r.hits <= max, "Много попыток. Попробуйте через 10 минут.", 429);
  }
}
export async function tx<T>(fn: (d: DB) => Promise<T>) {
  ok(env.PARA_DATABASE_URL, "База конструктора не настроена", 503);
  const c = await pool.connect();
  const d = new DB(c);
  try {
    await c.query("begin");
    await c.query("set local search_path = para_studio, pg_catalog");
    await c.query("set local lock_timeout = '4s'");
    const r = await fn(d);
    await c.query("commit");
    return r;
  } catch (e: any) {
    await c.query("rollback");
    if (e.code === "23P01")
      throw new Problem("Это время уже занято. Выберите другой интервал.", 409);
    if (e.code === "22P02") throw new Problem("Проверьте идентификатор записи");
    if (e.code === "23505")
      throw new Problem("Эта запись уже существует. Обновите страницу.", 409);
    if (["55P03", "40P01"].includes(e.code))
      throw new Problem("Данные меняются. Повторите действие.", 409);
    throw e;
  } finally {
    c.release();
  }
}
export async function expire(d: DB, teacher: string) {
  await d.rows(
    "update lessons set status='expired',version=version+1 where teacher=$1 and status='request' and expires<=$2",
    [teacher, d.now.toISO()],
  );
}
export async function lockWorkspace(d: DB, teacher: string) {
  const row = await d.one(
    "select plan from workspaces where teacher=$1 for update",
    [teacher],
  );
  ok(row);
  await expire(d, teacher);
  return row.plan;
}
export async function fullPerson(d: DB, id: string) {
  const row = await d.one(
    "select w.teacher,w.plan from workspaces w where w.teacher=$1 or w.teacher=(select teacher from roster where student=$1) for update of w",
    [id],
  );
  ok(row?.plan === "full", "Кабинет доступен на тарифе «Вся Пара»", 403);
  await expire(d, row.teacher);
  return row.teacher as string;
}
