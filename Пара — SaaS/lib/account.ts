import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { type DB, digest, ok, str, tx, pilotMode } from "./db";
import { requireConfirmation, recordConfirmation } from "./confirmations";
import { isPlan } from "./plans";
import { makeSite, slugify } from "./site";
import { profile } from "./shared";
import { parseSite } from "./validate";

export const ownerCookie = "para_owner_session";
export const familyCookie = "para_family_session";
export const lifetime = 60 * 24 * 30;
export const emailAddress = (x: unknown) => {
  const email = str(x, 250).toLowerCase();
  ok(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email),
    "Проверьте адрес электронной почты",
    400,
  );
  return email;
};
function credential(input: any) {
  ok(
    typeof input === "string" && input.length >= 10 && input.length <= 200,
    "Пароль должен содержать от 10 до 200 символов",
    400,
  );
  return input.normalize("NFC");
}
const derive = (text: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(
      text,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 96 * 1024 * 1024 },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
  });
async function hash(password: string) {
  const salt = randomBytes(18).toString("base64url");
  return (
    salt +
    "." +
    (await derive(credential(password), salt)).toString("base64url")
  );
}
async function check(pw: string, saved?: string) {
  const [salt, key] = saved
    ? saved.split(".")
    : ["not-registered", Buffer.alloc(64).toString("base64url")];
  const result = await derive(credential(pw), salt);
  ok(
    timingSafeEqual(result, Buffer.from(key, "base64url")) && !!saved,
    "Проверьте почту и пароль",
    401,
  );
}
export async function register(x: any) {
  const email = emailAddress(x.email);
  requireConfirmation(
    x.edition,
    x.terms,
    "Примите пользовательское соглашение.",
  );
  requireConfirmation(
    x.edition,
    x.processing,
    "Подтвердите согласие на обработку персональных данных.",
  );
  const requested = x.plan ?? "site";
  ok(isPlan(requested), "Укажите тариф", 400);
  const plan = pilotMode ? requested : "site";
  const pw = await hash(x.password);
  return tx(async (d) => {
    ok(
      !(await d.one("select 1 from workspaces where email=$1", [email])),
      "Почта уже используется. Войдите в аккаунт.",
      409,
    );
    const name = str(x.draft?.name ?? x.name, 65);
    ok(name.length >= 2, "Укажите имя преподавателя", 400);
    const site = x.draft || makeSite(name, x.subject || "Математика", "glass");
    const t = await d.one(
      "insert into people(name,role) values($1,'teacher') returning id",
      [name],
    );
    const draft = await parseSite(d, t.id, site);
    draft.name = name;
    draft.slug = draft.slug || slugify(name) || "lesson-" + t.id.slice(0, 6);
    const info = {
      ...profile,
      subject: draft.subject || "Занятия",
      bio: "Индивидуальные занятия",
      price: (draft.price || 1500) * 100,
      minutes: draft.minutes || 60,
      format: draft.format,
      place: "Ссылку пришлю перед занятием",
      address: "Адрес сообщу после подтверждения",
      audience: "Ученики",
      experience: "Частная практика",
      publish: false,
    };
    await d.rows("update people set info=$2 where id=$1", [t.id, info]);
    await d.rows(
      "insert into workspaces(teacher,email,password_hash,draft,plan,requested_plan) values($1,$2,$3,$4,$5,$6)",
      [t.id, email, pw, draft, plan, plan === requested ? null : requested],
    );
    await d.rows(
      "insert into plan_history(teacher,target,via) values($1,$2,'signup')",
      [t.id, plan],
    );
    if (plan !== requested)
      await d.rows(
        "insert into plan_history(teacher,previous,target,via) values($1,$2,$3,'request')",
        [t.id, plan, requested],
      );
    await recordConfirmation(d, t.id, "terms");
    await recordConfirmation(d, t.id, "registration");
    return await d.token("owner", t.id, null, lifetime);
  });
}
export async function login(x: any) {
  const email = emailAddress(x.email);
  const row = await tx((d) =>
    d.one("select teacher,password_hash from workspaces where email=$1", [
      email,
    ]),
  );
  await check(x.password, row?.password_hash);
  return tx(async (d) => {
    ok(
      await d.one(
        "select 1 from workspaces where teacher=$1 and password_hash=$2 for share",
        [row.teacher, row.password_hash],
      ),
      "Войдите заново",
      401,
    );
    return d.token("owner", row.teacher, null, lifetime);
  });
}
export async function changePassword(
  d: DB,
  teacher: string,
  session: string,
  x: any,
) {
  const current = await d.one(
    "select password_hash from workspaces where teacher=$1 for update",
    [teacher],
  );
  await check(x.current, current.password_hash);
  const next = await hash(x.password);
  await d.rows("update workspaces set password_hash=$2 where teacher=$1", [
    teacher,
    next,
  ]);
  await d.rows(
    "delete from tokens where person=$1 and purpose='owner' and digest<>$2",
    [teacher, digest(session)],
  );
  return { ok: true };
}
export async function owner(d: DB, session?: string) {
  if (!session) return null;
  return ((await d.who(session, "owner"))?.person || null) as string | null;
}
