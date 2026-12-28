import { randomBytes, randomInt } from "node:crypto";
import { DB, digest, ok, str, tx, same, Problem } from "./db.ts";
import type { Input } from "./actions.ts";
import { parseAccess, invalidLink } from "./samples.ts";

type Role = "teacher" | "student" | "parent";
const denied = "Ключ недействителен, уже использован или истёк.";
const hours = 60,
  day = 24 * hours;
async function issue(d: DB, purpose: string, id: string, minutes: number) {
  return d.space + "." + (await d.token(purpose, id, null, minutes));
}
async function clear(d: DB, id: string, role: Role) {
  await d.rows(
    "delete from tokens where person=$1 and purpose=any($2::text[])",
    [
      id,
      [
        "invite",
        "login",
        "backup",
        "session",
        "browser",
        "ticket",
        "proof",
        "register",
      ].map((k) => "account:" + k + ":" + role),
    ],
  );
}
export async function profileCode(d: DB, role: Role, id: string) {
  const row =
    role === "parent"
      ? await d.one(
          "update roster set parent_code=coalesce(parent_code,new_number()) where student=$1 returning parent_code code",
          [id],
        )
      : await d.one("select profile_code code from people where id=$1", [id]);
  ok(row);
  return row.code as string;
}
async function activate(d: DB, role: Role, id: string) {
  const prior =
    role === "parent"
      ? await d.one("select parent_code from roster where student=$1", [id])
      : null;

  await clear(d, id, role);
  if (prior?.parent_code)
    await d.rows("update roster set parent_code=$1 where student=$2", [
      prior.parent_code,
      id,
    ]);
  await d.rows("delete from join_requests where person=$1 and role=$2", [
    id,
    role,
  ]);
  return {
    role,
    profileCode: await profileCode(d, role, id),
    login: await issue(d, "account:login:" + role, id, 90 * day),
    backup: await issue(d, "account:backup:" + role, id, 180 * day),
    ticket: await issue(d, "account:ticket:" + role, id, 5),
  };
}

export async function logEvent(
  d: DB,
  event: string,
  actor: string,
  subject?: string,
) {
  await d.rows("insert into activity(event,actor,subject) values($1,$2,$3)", [
    event,
    actor,
    subject ?? null,
  ]);
}
async function mail(d: DB, source: string, role: Role, person: string) {
  await d.throttle("mail:" + person + role, 15);
  const handle = randomBytes(24).toString("base64url"),
    code = String(randomInt(100000, 1000000));
  await d.rows("delete from challenges where source=$1 or expires<=now()", [
    source,
  ]);
  await d.rows("insert into challenges(handle,proof,source) values($1,$2,$3)", [
    digest(handle),
    digest(handle + code),
    source,
  ]);
  return {
    challenge: d.space + "." + handle,
    mailbox: role + "-" + person.slice(0, 8) + "@para.invalid",
    demoCode: code,
  };
}
export async function registration(d: DB, id: string) {
  const key = await d.token("account:register:teacher", id, null, 15);
  return mail(d, digest(key), "teacher", id);
}
const missing =
  "Код недоступен. Проверьте его у репетитора или войдите по личному ключу.";
async function available(d: DB, person: string, role: Role) {
  const row = await d.one(
    "select 1 from tokens where person=$1 and purpose=any($2::text[]) and until_ts>now()",
    [
      person,
      ["browser", "login", "backup", "ticket"].map(
        (k) => "account:" + k + ":" + role,
      ),
    ],
  );
  ok(!row, missing, 409);
}
export async function joinClass(x: Input, ip: string) {
  const code = str(x.code, 32).replace(/[\s-]/g, "").toUpperCase();
  ok(/^[0-9A-F]{8}[0-9]{6,19}$/.test(code), missing, 400);
  ok(x.role === "student" || x.role === "parent");
  await tx((d) => d.throttle("join:" + ip, 30));
  const target = await tx(
    (d) => d.one("select find_classroom($1) id", [code]),
    "00000000-0000-0000-0000-000000000000",
  );
  ok(target?.id, missing, 403);
  return tx(async (d) => {
    const child = await d.one(
      "select p.id from people p join roster r on p.id=r.student join spaces s on s.teacher=r.teacher where not s.revoked and p.profile_code=$1 and p.role='student'",
      [code],
    );
    ok(child, missing);
    await available(d, child.id, x.role);
    await d.throttle("joins:" + child.id, 12);
    await d.rows("delete from join_requests where expires<=now()");
    const secret = randomBytes(24).toString("base64url");
    for (let i = 0; i < 5; i++) {
      const number = String(randomInt(100000, 1000000));
      const result = await d.one(
        "insert into join_requests(person,role,handle,match_number) values($1,$2,$3,$4) on conflict do nothing returning expires",
        [child.id, x.role, digest(secret), number],
      );
      if (result)
        return {
          access: target.id + "." + secret,
          number,
          expires: result.expires,
        };
    }
    throw new Problem("Повторите запрос.", 409);
  }, target.id);
}
export async function account(x: Input, zone: string, browser: boolean) {
  const { id, part } = parseAccess(x.access);
  const result = await tx(async (d) => {
    let source = digest(part);
    if (x.action === "accountJoinPoll" || x.action === "accountJoinCancel") {
      ok(zone === "hub");
      const req = await d.one(
        "select person,role,approved from join_requests where handle=$1 and expires>now() and exists(select from spaces where not revoked)",
        [source],
      );
      ok(req, "Заявка истекла или уже использована.", 403);
      if (x.action === "accountJoinCancel") {
        await d.rows("delete from join_requests where handle=$1", [source]);
        return { cancelled: true };
      }
      ok(req.approved !== false, "Репетитор отклонил запрос.", 403);
      if (req.approved === null) return { waiting: true };
      await available(d, req.person, req.role);
      await logEvent(d, "join", req.role, req.person);
      return activate(d, req.role, req.person);
    }
    if (x.action === "accountVerify") {
      ok(zone === "hub");
      const c = await d.one(
        "select source,proof from challenges where handle=$1 and expires>now() and attempts<5",
        [source],
      );
      ok(c, "Запросите новый код. Старый истёк или больше не действует.", 403);
      if (!same(c.proof, digest(part + str(x.pin, 12)))) {
        await d.rows(
          "update challenges set attempts=attempts+1 where handle=$1",
          [source],
        );
        await logEvent(d, "wrongCode", "guest");
        return { invalid: true };
      }
      await d.rows("delete from challenges where handle=$1", [source]);
      source = c.source;
    }
    const token = await d.one(
      "select purpose,person from tokens where digest=$1 and until_ts>now() and exists(select from spaces where not revoked)",
      [source],
    );
    ok(token, denied, 403);
    const [prefix, kind, role] = token.purpose.split(":") as [
      string,
      string,
      Role,
    ];
    ok(
      prefix === "account" && ["teacher", "student", "parent"].includes(role),
      denied,
    );

    if (x.action === "accountExchange") {
      ok(
        kind === "ticket" && zone === (role === "parent" ? "hub" : role),
        denied,
      );
      await d.rows("delete from tokens where digest=$1", [source]);
      await logEvent(d, "login", role, token.person);
      return {
        device: await issue(d, "account:browser:" + role, token.person, 720),
      };
    }
    if (kind === "browser") ok(browser, denied);
    if (x.action === "accountVerify") {
      ok(["register", "backup", "invite", "login"].includes(kind), denied);
      if (kind === "login")
        return {
          role,
          ticket: await issue(d, "account:ticket:" + role, token.person, 5),
        };
      if (role === "teacher") await d.rows("delete from join_requests");
      if (role === "teacher")
        await d.rows(
          "delete from tokens where purpose in ('account:invite:parent','account:invite:student','account:proof:parent')",
        );
      await logEvent(d, kind, role, token.person);
      return activate(d, role, token.person);
    }
    if (x.action === "accountEraseConfirm") {
      ok(
        kind === "browser" &&
          zone === (role === "parent" ? "hub" : role) &&
          x.confirm === true &&
          x.role === role,
      );
      const login = parseAccess(x.login);
      ok(login.id === id, denied);
      await d.throttle("erase:" + role + token.person, 6);
      const done = await d.one(
        "select para_samples.erase_self($1,$2,$3) as erased",
        [source, digest(login.part), role],
      );
      ok(done?.erased, "Проверьте личный ключ и срок заявки.", 403);
      return { erased: true };
    }
    if (x.action === "accountExport" || x.action === "accountEraseRequest") {
      ok(kind === "browser" && zone === (role === "parent" ? "hub" : role));
      await d.throttle("privacy:" + token.person + role, 10);
      if (x.action === "accountEraseRequest") {
        ok(x.confirm === true);
        const prior = await d.one(
          "select at from activity where subject=$1 and actor=$2 and event='eraseRequest' and at>now()-interval '15 minutes' order by at desc limit 1",
          [token.person, role],
        );
        if (!prior) await logEvent(d, "eraseRequest", role, token.person);
        return { requested: true, role };
      }
      const profile =
        role === "parent"
          ? undefined
          : await d.one("select name,contact,zone from people where id=$1", [
              token.person,
            ]);
      const side = role === "teacher" ? "teacher" : "student";
      const lessons = await d.rows(
        "select subject,begins,ends,status,fact from lessons where " +
          side +
          "=$1 order by begins",
        [token.person],
      );
      const messages =
        role === "student"
          ? []
          : await d.rows(
              "select body,sent from family_chat where " +
                side +
                "=$1 and sender=$2 order by sent",
              [token.person, role],
            );
      await logEvent(d, "export", role, token.person);
      return { role, profile, lessons, messages };
    }
    if (x.action === "accountDecide") {
      ok(
        zone === "teacher" &&
          role === "teacher" &&
          kind === "browser" &&
          typeof x.approve === "boolean",
      );
      const request = await d.one(
        "update join_requests set approved=$1 where match_number=$2 and person=$3 and role=$4 and approved is null and expires>now() returning role,person",
        [x.approve, str(x.number, 6), str(x.student, 36), str(x.role, 8)],
      );
      ok(request, "Запрос уже обработан или истёк.", 409);
      if (x.approve) {
        ok(x.checked === true);
        await available(d, request.person, request.role);
        await d.rows(
          "delete from join_requests where role=$1 and person=$2 and match_number<>$3",
          [request.role, request.person, x.number],
        );
      }
      await logEvent(
        d,
        x.approve ? "approveJoin" : "rejectJoin",
        role,
        request.person,
      );
      return { decided: true };
    }
    if (x.action === "accountAudit") {
      ok(kind === "browser" && role === "teacher" && zone === "teacher");
      return {
        events: await d.rows(
          "select at,event,actor from activity order by at desc limit 50",
        ),
        sessions: (
          await d.one(
            "select count(*)::int n from tokens where purpose like 'account:browser:%' and until_ts>now()",
          )
        ).n,
      };
    }
    if (x.action === "accountExitAll") {
      ok(kind === "browser" && zone === (role === "parent" ? "hub" : role));
      await d.rows(
        "delete from tokens where person=$1 and purpose=any($2::text[])",
        [token.person, ["account:browser:" + role, "account:ticket:" + role]],
      );
      await d.rows(
        "delete from challenges where source in(select digest from tokens where person=$1 and purpose=$2)",
        [token.person, "account:login:" + role],
      );
      await logEvent(d, "exitAll", role, token.person);
      return { ok: true };
    }
    if (x.action === "accountClose") {
      ok(
        kind === "browser" &&
          zone === "teacher" &&
          role === "teacher" &&
          x.confirm === true,
      );
      await logEvent(d, "close", role);
      await d.rows("update spaces set revoked=true where id=$1", [id]);
      await d.rows("delete from tokens where purpose like 'account:%'");
      return { closed: true };
    }
    if (x.action === "accountLogout") {
      ok(kind === "browser" && zone === (role === "parent" ? "hub" : role));
      await d.rows("delete from tokens where digest=$1", [digest(part)]);
      await logEvent(d, "logout", role, token.person);
      return { ok: true };
    }
    if (x.action === "accountInvite" || x.action === "accountRemove") {
      ok(zone === "teacher" && role === "teacher" && kind === "browser");
      const child = str(x.student, 36);
      ok(x.role === "student" || x.role === "parent");
      ok(
        await d.one("select 1 from roster where student=$1 and teacher=$2", [
          child,
          token.person,
        ]),
        invalidLink,
      );
      await d.throttle("account-invite", 60);
      if (x.action === "accountRemove") {
        await d.rows("delete from join_requests where person=$1 and role=$2", [
          child,
          x.role,
        ]);
        await clear(d, child, x.role);
        await logEvent(d, "remove-" + x.role, "teacher", child);
        return { removed: true };
      }
      const purpose = "account:invite:" + x.role;
      ok(
        !(await d.one(
          "select 1 from tokens where person=$1 and purpose=any($2::text[]) and until_ts>now()",
          [
            child,
            ["login", "backup", "session", "browser", "ticket"].map(
              (k) => "account:" + k + ":" + x.role,
            ),
          ],
        )),
        "Доступ уже активен. Сначала отзовите его.",
        409,
      );
      await d.rows("delete from tokens where purpose=$1 and person=$2", [
        purpose,
        child,
      ]);

      let approval;
      if (x.role === "parent") {
        ok(
          x.checked === true,
          "Подтвердите проверку полномочий родителя.",
          400,
        );
        await d.rows(
          "delete from tokens where purpose='account:proof:parent' and person=$1",
          [child],
        );
        approval = randomBytes(9).toString("hex");
        await d.rows(
          "insert into tokens(digest,purpose,person,until_ts) values($1,'account:proof:parent',$2,now()+interval '24 hours')",
          [digest(approval), child],
        );
      }
      await logEvent(d, "invite-" + x.role, "teacher", child);
      return { invite: await issue(d, purpose, child, day), approval };
    }
    ok(zone === "hub");
    ok(
      (x.action === "accountLogin" && kind === "login") ||
        (x.action === "accountAccept" && kind === "invite") ||
        (x.action === "accountRecover" && kind === "backup"),
      denied,
    );
    if (kind === "invite" && role === "parent") {
      const proof = await d.who(
        str(x.approval ?? "", 32, true),
        "account:proof:parent",
      );
      if (proof?.person !== token.person) {
        await d.throttle("parent-proof:" + token.person, 10);
        await logEvent(d, "wrongApproval", "guest");
        return { invalid: true };
      }
    }
    return mail(d, source, role, token.person);
  }, id);
  if ("invalid" in result)
    throw new Problem(
      x.action === "accountVerify"
        ? "Неверный код. После пяти ошибок потребуется новый."
        : "Нужен отдельный код преподавателя для родителя.",
      403,
    );
  return result;
}
