import { account, logEvent, joinClass, profileCode } from "./accounts.ts";

import { localZone, deployedZone, type Zone } from "./navigation.ts";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import {
  tx,
  DB,
  ok,
  demo,
  trial,
  localDemo,
  sim,
  env,
  same,
  str,
  digest,
  Problem,
} from "./db.ts";
import { apply, execute, invite, Input } from "./actions.ts";
import {
  familyRequest,
  familyCards,
  provision,
  parseAccess,
  resolveSpace,
  revokeSpace,
  brandFields,
} from "./samples.ts";
import { slots, person, lessons } from "./schedule.ts";
import { scanWindows } from "./windows.ts";
import { bot, connect, miniId, update } from "./bot.ts";
import { deliver, telegram } from "./notices.ts";

const headers = { "Cache-Control": "private, no-store" };
const res = (r: unknown, status = 200) =>
  NextResponse.json(r ?? {}, { status, headers });
async function snapshot(d: DB, id: string) {
  const me = await person(d, id),
    t = me.role === "teacher",
    side = t ? "teacher" : "student";
  const cards = await d.rows(
    `select r.teacher,r.student,r.homework,${t ? "r.notes,r.price,p.contact,p.chat is not null linked," : ""} p.name, t.info->>'subject' subject from roster r join people t on t.id=r.teacher join people p on p.id=r.${t ? "student" : "teacher"} where r.${side}=$1 order by p.name`,
    [id],
  );
  const teachers = t ? [me] : [];
  if (!t)
    for (const card of cards) teachers.push(await person(d, card.teacher));
  const free = [];
  for (const p of teachers)
    if (t || p.info.publish) free.push(...(await slots(d, p)));
  return {
    demo,
    trial,
    sim,
    now: d.now.toISO(),
    zone: me.zone,
    me,
    cards,
    teachers: teachers.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      zone: p.zone,
      info: { ...p.info, place: undefined },
    })),
    slots: free,
    lessons: await lessons(d, id, t),
    payments: await d.rows(
      "select id,teacher,student,amount,paid::text from payments where " +
        side +
        "=$1 order by paid desc",
      [id],
    ),
    messages: sim
      ? await d.rows(
          "select id,kind,body,buttons,due,delivery,lesson from notices where recipient=$1 and delivery='mock' order by due desc,ctid desc limit 60",
          [id],
        )
      : [],
    changes: t
      ? await d.rows("select * from changes where actor=$1 order by at desc", [
          id,
        ])
      : [],
  };
}
async function booking(d: DB, x: Input) {
  const q = await d.one(
    "select id from people where slug=$1 and role='teacher' and (info->>'publish')::boolean",
    [x.slug],
  );
  ok(q, "Страница недоступна", 404);
  const t = await person(d, q.id);
  return {
    demo,
    trial,
    sim,
    now: d.now.toISO(),
    teacher: {
      id: t.id,
      name: t.name,
      slug: t.slug,
      zone: t.zone,
      info: { ...t.info, place: undefined },
    },
    slots: (await slots(d, t)).filter(
      (s) => Date.parse(s.start) > +d.now + 1800000,
    ),
  };
}
async function status(d: DB, x: Input) {
  const direct = await d.who(str(x.token), "status");
  const token = direct || (await d.who(str(x.token), "receipt"));
  ok(token, "Срок ссылки истёк. Свяжитесь с преподавателем.", 410);
  const l = await d.one(
    `select l.id,l.teacher,l.subject,l.status,l.begins,l.expires,l.reply,l.proposal,l.proposer,l.version,l.reason,l.minutes,l.rate,t.slug,t.name,t.zone,l.student=$2 own
 from lessons l join people t on t.id=l.teacher where l.id=$1`,
    [token.lesson, token.person],
  );
  if (x.action === "status")
    return {
      ...l,
      now: d.now.toISO(),
      demo,
      canBind: !!direct,
      linked: (await person(d, token.person)).linked,
    };
  ok(l.own, "Для ответа войдите в свой кабинет");
  if (x.action === "statusBind") {
    ok(direct);
    return invite(d, token.person);
  }
  ok(["yes", "cancel", "move", "keep"].includes(x.cmd));
  return execute(d, await person(d, token.person), {
    action: x.cmd,
    id: l.id,
    version: x.version,
  });
}
async function call(
  d: DB,
  x: Input,
  session: string,
  ip: string,
  zone?: Zone,
  actor?: string,
) {
  const id = d.space
    ? actor
    : session
      ? (await d.who(session))?.person
      : undefined;
  if (id && (zone === "teacher" || zone === "student")) {
    ok(
      (await person(d, id)).role === zone,
      "Войдите в кабинет своей роли.",
      403,
    );
  }
  if (x.action === "state") {
    await deliver(d);
    return id ? snapshot(d, id) : { demo, trial, sim, me: null };
  }
  if (x.action === "public") {
    const student = id ? await person(d, id) : undefined;
    return {
      ...(await booking(d, x)),
      signedIn: !!id,
      viewer:
        student?.role === "student"
          ? { name: student.name, contact: student.contact }
          : null,
    };
  }
  if (x.action === "logout") {
    await d.rows("delete from tokens where digest=$1", [digest(session)]);
    return {};
  }
  const guest = x.action === "apply" && !!x.guest;
  const external =
    guest || ["status", "statusBind", "statusReply"].includes(x.action);
  if (!external) ok(id, "Войдите заново", 401);
  const scope = external
    ? "external:" + digest(x.token || (d.space ? (id || "guest") + ip : ip))
    : id;
  const key = scope + ":" + x.action + ":" + str(x.key, 80);
  const old = await d.one("select result from processed where key=$1", [key]);
  if (old) return old.result;
  let result: any = {};
  if (guest) {
    if (trial) await d.throttle("trial-guest", 60);
    await d.throttle("guest:" + ip, 12);
    const student = id ? await person(d, id) : undefined;
    result = await apply(
      d,
      x,
      student?.role === "student" ? student : undefined,
    );
  } else if (external) {
    result = await status(d, x);
    if (x.action === "status") result.signedIn = !!id;
  } else {
    const me = await person(d, id);
    if (x.action === "bind") {
      if (x.student) {
        ok(
          me.role === "teacher" &&
            (await d.one(
              "select 1 from roster where teacher=$1 and student=$2",
              [id, x.student],
            )),
        );
        // Only a new, unregistered pupil may receive a teacher-generated sign-in link.
        ok(
          !(await d.one(
            "select 1 from auth.users where id=$1 union all select 1 from roster where student=$1 and teacher<>$2",
            [x.student, id],
          )),
          "У ученика есть аккаунт. Подключение доступно в его кабинете.",
          409,
        );
      }
      result = await invite(d, x.student || id);
    } else if (x.action === "bot") {
      ok(sim && me.linked);
      const allowed = [
        "menu",
        "next",
        "book",
        "windows",
        "progress",
        "today",
        "requests",
        "marks",
      ];
      if (!allowed.includes(x.command))
        ok(
          await d.one(
            "select 1 from notices where recipient=$1 and delivery='mock' and buttons @> $2::jsonb",
            [id, JSON.stringify([{ key: x.command }])],
          ),
        );
      await bot(d, me, str(x.command));
    } else if (x.action === "copy") {
      const row = await d.one(
        "select body from notices n join lessons l on l.id=n.lesson where l.teacher=$1 and l.id=$2 and kind in ('invite','move') order by n.version desc limit 1",
        [id, x.id],
      );
      ok(row);
      const tok = await d.token(
        "receipt",
        (await d.one("select student from lessons where id=$1", [x.id]))
          .student,
        x.id,
        4320,
      );
      result = { text: row.body + " " + env.SITE_URL + "/status#" + tok };
    } else result = await execute(d, me, x);
  }
  if (!["status", "preview", "copy", "bind", "statusBind"].includes(x.action))
    await d.rows("insert into processed(key,result)values($1,$2)", [
      key,
      result,
    ]);
  if (sim && !d.space && x.action !== "bot") await scanWindows(d);
  await deliver(d);
  return result;
}
// A personal sample never uses cookies or accepts a client-supplied actor.
// The invitation allows both roles. The booking link allows only the site.
async function sampleRequest(
  x: Input,
  zone: Zone,
  ip: string,
  browser: boolean,
) {
  const access = str(x.access, 110);
  const { id } = parseAccess(access);
  return tx(async (d) => {
    if (["familyState", "familySend", "familyProgress"].includes(x.action)) {
      ok(zone === "teacher" || zone === "hub");
      const data = await familyRequest(d, x, zone === "teacher", browser);
      if (browser && x.action === "familyProgress")
        await logEvent(d, "feedback", "teacher", x.student);
      if (browser && x.action === "familySend")
        await logEvent(d, "message", zone === "teacher" ? "teacher" : "parent");
      return data;
    }
    const { identity, full, teacher, student, session } = await resolveSpace(
      d,
      access,
      zone,
    );
    ok(!session || browser);
    if (zone === "hub") {
      ok(full && x.action === "state");
      return { demo: true, sim: false, personal: identity };
    }
    const site = zone === "site";
    if (site) {
      ok(
        ["public", "status", "statusReply"].includes(x.action) ||
          (x.action === "apply" && x.guest === true),
      );
      if (x.action === "public") x.slug = teacher.slug;
      if (x.action === "apply") ok(x.teacher === teacher.id);
    } else {
      ok(full || session);
      ok(
        !x.guest &&
          [
            "state",
            "accept",
            "decline",
            "propose",
            "yes",
            "cancel",
            "move",
            "keep",
            "done",
            "absent",
            "correct",
            "copy",
            "pay",
            "student",
            "card",
            "preview",
            "create",
            "clock",
            "settings",
            "apply",
          ].includes(x.action),
      );
      if (x.action === "apply")
        ok(zone === "student" && x.teacher === teacher.id);
      if (x.action === "settings" && zone === "teacher")
        x.branding = brandFields(x);
    }
    const actor =
      zone === "teacher"
        ? teacher.id
        : zone === "student" || (full && site)
          ? student?.id
          : undefined;
    const result = await call(d, x, "", ip, site ? undefined : zone, actor);
    if (browser && !["state", "preview"].includes(x.action))
      await logEvent(d, x.action, zone, actor);
    if (x.action === "copy" && result.text) {
      const token = result.text.split("#").at(-1);
      const origin = trial
        ? "https://para-tutor-site.vercel.app"
        : "http://site.localhost:" + new URL(env.SITE_URL!).port;
      result.text =
        result.text.split(env.SITE_URL + "/status#")[0] +
        origin +
        "/status#crm=" +
        identity.site +
        "&receipt=" +
        token;
    }
    if (x.action === "state" && browser && actor) {
      result.profileCode = await profileCode(
        d,
        zone === "teacher" ? "teacher" : "student",
        actor,
      );
      if (zone === "teacher") {
        const joins = await d.rows(
          "select person,role,match_number as number from join_requests where approved is null and expires>now() order by expires",
        );
        const codes = await d.rows(
          "select id,profile_code from people where role='student'",
        );
        for (const c of result.cards) {
          c.profileCode = codes.find((r) => r.id === c.student)?.profile_code;
          c.joins = joins.filter((r) => r.person === c.student);
        }
        result.waitingJoins = joins.length;
      }
    }
    if (x.action === "state" && zone === "teacher")
      await familyCards(d, access, result.cards, !!session);
    if (zone !== "teacher") delete identity.family;
    if (["state", "status", "public"].includes(x.action)) {
      return {
        ...result,
        personal: identity,
        sim: false,
        trial: true,
        canBind: false,
        signedIn: false,
      };
    }
    return result;
  }, id);
}

async function worker(req: NextRequest) {
  ok(
    same(
      req.headers.get("authorization"),
      env.CRON_SECRET ? "Bearer " + env.CRON_SECRET : undefined,
    ),
  );
  await tx(scanWindows);
  let count = 0;
  for (let i = 0; i < 30; i++) {
    const n = await tx((d) => deliver(d, true));
    if (n === 0) break;
    count += n;
  }
  return res({ count });
}
export async function GET(req: NextRequest) {
  try {
    return await worker(req);
  } catch {
    return res({ error: "Недоступно" }, 403);
  }
}
export async function POST(req: NextRequest) {
  const start = Date.now();
  const response = await handle(req);
  const elapsed = Date.now() - start;
  if (response.status >= 400 || elapsed > 1500)
    console.warn(
      JSON.stringify({
        service: "para-api",
        status: response.status,
        ms: elapsed,
        id: crypto.randomUUID(),
      }),
    );
  return response;
}
async function handle(req: NextRequest) {
  try {
    const ip = (env.VERCEL ? req.headers.get("x-real-ip") : null) || "local";
    const host = req.headers.get("host") || "";
    const zone = trial
      ? deployedZone(host)
      : localDemo
        ? localZone(host.split(":")[0])
        : undefined;
    if (trial) ok(zone, "Откройте веб-приложение по основному адресу.", 403);
    if (localDemo) {
      const port = new URL(env.SITE_URL!).port;
      ok(zone && host === host.split(":")[0] + ":" + port);
    }
    ok(req.headers.get("content-type")?.startsWith("application/json"));
    const raw = await req.text();
    ok(raw.length < 64000, "Слишком большой запрос", 413);
    let x: Input;
    try {
      x = JSON.parse(raw);
    } catch {
      return res({ error: "Неверный формат" }, 400);
    }
    ok(
      (x && typeof x.action === "string") ||
        (x && req.nextUrl.searchParams.has("telegram")),
      "Неверный формат",
      400,
    );
    const browser =
      typeof x.access === "string" && x.access.startsWith("device-");
    if (browser) {
      const session = req.cookies.get("para_device")?.value;
      ok(
        session && same(x.access, "device-" + digest(session).slice(0, 20)),
        "Сеанс завершён. Войдите заново.",
        401,
      );
      x.access = session;
    }
    if (req.nextUrl.searchParams.has("telegram")) {
      ok(
        !sim &&
          env.BOT_TOKEN &&
          same(
            req.headers.get("x-telegram-bot-api-secret-token"),
            env.WEBHOOK_SECRET,
          ),
      );
      await tx((d) => update(d, x));
      if (x.callback_query)
        await telegram("answerCallbackQuery", {
          callback_query_id: x.callback_query.id,
        }).catch(() => {});
      await tx((d) => deliver(d, true));
      return res({ ok: true });
    }
    if (x.action === "tick") return await worker(req);
    const origin = req.headers.get("origin");
    ok(
      !origin ||
        origin ===
          (trial
            ? "https://" + host
            : localDemo
              ? "http://" + host
              : env.SITE_URL),
    );
    if (x.action === "accountJoin") {
      ok(demo && zone === "hub");
      return res(await joinClass(x, ip));
    }
    if (x.action === "sampleCreate" || x.action === "accountRegister") {
      ok(demo && zone === "hub" && !x.access);
      if (trial) {
        const chooser = req.cookies.get("para_chooser")?.value;
        const authorized = await tx(async (d) => {
          await d.throttle("new-samples", 80);
          await d.throttle("sample-create:" + ip, 20);
          if (chooser && (await d.who(chooser, "chooser"))) return true;
          return (
            typeof x.code === "string" &&
            /^\d{8}$/.test(x.code) &&
            !!(await d.one(
              "select 1 from access_gate where id=1 and hash=extensions.crypt($1,hash)",
              [x.code],
            ))
          );
        });
        ok(
          authorized,
          "Введите код доступа к общей CRM для создания демо.",
          401,
        );
      }
      if (x.action === "accountRegister")
        return res(
          await provision({
            action: x.action,
            teacher: x.teacher,
            subject: x.subject,
            student: "Артём Волков",
            brand: "Мои уроки",
            theme: "sea",
            hourly: x.hourly ?? 1800,
            length: 60,
            auto: false,
            homework: true,
            progress: true,
            experience: "Демо",
            audience: "Школьники",
            format: "Онлайн",
            bio: "Индивидуальные занятия по вашему уровню.",
          }),
        );
      return res(await provision(x));
    }
    if (typeof x.action === "string" && x.action.startsWith("account")) {
      ok(demo && zone);
      const data = await account(x, zone, browser);
      if ("device" in data && data.device) {
        const r = res({ marker: "device-" + digest(data.device).slice(0, 20) });
        r.cookies.set("para_device", data.device, {
          httpOnly: true,
          secure: trial,
          sameSite: "strict",
          path: "/",
          maxAge: 43200,
        });
        return r;
      }
      const r = res(data);
      if (
        [
          "accountLogout",
          "accountClose",
          "accountExitAll",
          "accountEraseConfirm",
        ].includes(x.action)
      )
        r.cookies.delete("para_device");
      return r;
    }
    if (x.action === "sampleRevoke") {
      ok(demo && zone === "hub" && !x.access);
      return res(await revokeSpace(x.owner));
    }
    if (Object.hasOwn(x, "access")) {
      ok(demo && zone);
      return res(await sampleRequest(x, zone, ip, browser));
    }
    if (zone === "site") {
      ok(
        ["public", "status", "statusBind", "statusReply"].includes(x.action) ||
          (x.action === "apply" && x.guest === true),
        "Войдите через страницу выбора профиля.",
      );
    }
    const session = zone === "site" ? "" : req.cookies.get("urok")?.value || "";
    if (["login", "mini", "connect", "enter"].includes(x.action)) {
      if (x.action === "enter")
        ok(demo && (zone === "teacher" || zone === "student"));
      const coded = trial && x.action === "login";
      const chooser =
        trial && zone === "hub"
          ? req.cookies.get("para_chooser")?.value
          : undefined;
      if (x.action !== "enter")
        await tx(async (d) => {
          if (trial) await d.throttle("trial-total", 160);
          await d.throttle("login" + ip, localDemo ? 300 : 24);
        });
      let uid = "";
      if (x.action === "login" && !coded) {
        const client = createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await client.auth.signInWithPassword({
          email: str(x.email),
          password: str(x.password, 160),
        });
        ok(!error && data.user, "Проверьте почту и пароль.", 401);
        uid = data.user.id;
      }
      const auth = await tx(async (d) => {
        if (coded) {
          const remembered = chooser && (await d.who(chooser, "chooser"));
          if (!remembered) {
            ok(
              typeof x.code === "string" &&
                /^\d{8}$/.test(x.code) &&
                (await d.one(
                  "select 1 from access_gate where id=1 and hash=extensions.crypt($1,hash)",
                  [x.code],
                )),
              "Введите код доступа из сообщения с демо.",
              401,
            );
          }
          const account = await d.one(
            "select person from profiles where alias=$1",
            [str(x.profile, 12)],
          );
          ok(account, "Выберите тестовый профиль.", 400);
          uid = account.person;
        }
        if (x.action === "enter") {
          const ticket = await d.one(
            "delete from tokens where digest=$1 and purpose=$2 and until_ts>now() returning person",
            [digest(str(x.ticket)), "enter:" + zone],
          );
          ok(
            ticket,
            "Ссылка для входа устарела. Выберите профиль ещё раз.",
            401,
          );
          uid = ticket.person;
        }
        if (x.action === "mini") {
          ok(!sim);
          const p = await d.one("select id from people where chat=$1", [
            miniId(str(x.initData, 5000)),
          ]);
          ok(p, "Сначала привяжите Telegram в настройках.");
          uid = p.id;
        }
        if (x.action === "connect") {
          ok(sim);
          uid = await connect(d, str(x.code));
          await deliver(d);
        }
        const user = await person(d, uid);
        if (zone === "teacher" || zone === "student") {
          ok(
            user.role === zone,
            "Этот профиль относится к другому кабинету. Откройте «Все профили».",
            403,
          );
        }
        // Transfer login once. Session cookies never need to be shared with another host.
        if (zone === "hub" && x.action === "login" && x.split === true) {
          return {
            role: user.role,
            chooser: coded
              ? await d.token("chooser", null, null, 720)
              : undefined,
            ticket: await d.token("enter:" + user.role, uid, null, 1),
          };
        }
        if (session)
          await d.rows(
            "delete from tokens where digest=$1 and purpose='session'",
            [digest(session)],
          );
        return { session: await d.token("session", uid, null, 720) };
      });
      if (auth.ticket) {
        const r = res({ ticket: auth.ticket, role: auth.role });
        if (auth.chooser)
          r.cookies.set("para_chooser", auth.chooser, {
            httpOnly: true,
            secure: true,
            sameSite: "lax",
            path: "/",
            maxAge: 43200,
          });
        return r;
      }
      const r = res({ ok: true });
      r.cookies.set("urok", auth.session!, {
        httpOnly: true,
        secure: !localDemo,
        sameSite: "lax",
        path: "/",
        maxAge: 43200,
      });
      return r;
    }
    const result = await tx(async (d) => {
      const result = await call(d, x, session, ip, zone);
      if (trial && zone === "hub") {
        const chooser = req.cookies.get("para_chooser")?.value;
        if (x.action === "logout" && chooser)
          await d.rows(
            "delete from tokens where digest=$1 and purpose='chooser'",
            [digest(chooser)],
          );
        if (x.action === "state" && chooser)
          return { ...result, remembered: !!(await d.who(chooser, "chooser")) };
      }
      return result;
    });
    const r = res(result);
    if (x.action === "logout" && trial) r.cookies.delete("para_chooser");
    if (x.action === "logout") r.cookies.delete("urok");
    return r;
  } catch (e: any) {
    if (e instanceof Problem) return res({ error: e.message }, e.code);
    console.error(
      "CRM",
      e.code || e.name,
      localDemo ? e.stack?.split("\n").slice(1, 4).join("\n") : "",
    );
    return res(
      { error: "Проверьте данные и соединение. Попробуйте ещё раз." },
      500,
    );
  }
}

// Adapt the same server actions to Supabase's Web Request API.
class NextRequest extends Request {
  get nextUrl(){ return new URL(this.url) }
  get cookies(){ return {get:(name:string)=>({value:this.headers.get(name==="para_device"?"x-para-device":name==="urok"?"x-para-session":"x-para-chooser")||""})} }
}
class NextResponse extends Response {
  static json(payload:unknown,init:ResponseInit) {
    const r=new NextResponse(JSON.stringify(payload),init);
    r.headers.set("content-type","application/json");
    r.headers.set("x-para-response","1");
    return r;
  }
  get cookies() {
    const set=(name:string,value:string,_options?:unknown)=>this.headers.set("x-para-cookie-"+name.replace("_","-"),value);
    return {set,delete:(name:string)=>set(name,"delete")};
  }
}
Deno.serve(async req=>{
  if(req.method!=="POST"||new URL(req.url).search || req.headers.get("origin")) return new Response(null,{status:403});
  const host=req.headers.get("x-para-host")||"";
  if(!deployedZone(host)) return new Response(null,{status:403});
  const headers=new Headers(req.headers);
  headers.set("host",host);
  headers.set("x-real-ip",req.headers.get("x-para-client")||"unknown");
  const raw=await req.text();
  if (raw.length>=64000) return new Response(null,{status:413});
  let action="";
  try { action=JSON.parse(raw)?.action }catch{ return new Response(null,{status:400}) }
  if(!action || ["tick","connect","mini","bot","bind","statusBind"].includes(action)) return res({error:"Telegram в этой версии не подключён."},403);
  return POST(new NextRequest(req.url,{method:"POST",headers,body:raw}));
});
