import { type NextRequest } from "next/server";
import { tx, ok, str, digest, lockWorkspace, env } from "../../lib/db";
import { json, failure, readJSON, sameSite, setCookie } from "../../lib/http";
import {
  ownerCookie,
  familyCookie,
  lifetime,
  owner,
  login,
  register,
  changePassword,
  emailAddress,
} from "../../lib/account";
import { space, addressAvailable, edit } from "../../lib/workspace";
import { switchPlan } from "../../lib/billing";
import {
  family,
  familyView,
  portal,
  exchange,
  accessDuration,
  crmAction,
} from "../../lib/families";
import { booking, receipt } from "../../lib/bookings";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    sameSite(req);
    const x = await readJSON(req);
    const action = str(x.action, 32);
    const ownerKey = req.cookies.get(ownerCookie)?.value || "";
    const familyKey = req.cookies.get(familyCookie)?.value || "";
    const ip =
      env.PARA_TRUST_PROXY === "1"
        ? req.headers.get("x-real-ip") || "shared"
        : "shared";
    if (action === "register" || action === "login") {
      const email = emailAddress(x.email);
      await tx(async (d) => {
        await d.throttle("entrance:" + ip, 180);
        await d.throttle("entrance:" + email, 12);
      });
      const raw = action === "login" ? await login(x) : await register(x);
      return setCookie(json({ ok: true }), ownerCookie, raw, lifetime);
    }
    if (action === "logout") {
      if (x.as === "family") {
        if (x.workspace && familyKey)
          ok(
            x.workspace === familyView(familyKey),
            "Открыт другой дневник. Обновите страницу.",
            409,
          );
        await tx((d) =>
          d.rows("delete from access_keys where key_hash=$1", [
            digest(familyKey),
          ]),
        );
        return setCookie(json(), familyCookie, "", 0);
      }
      await tx(async (d) => {
        if (x.workspace) {
          const current = await owner(d, ownerKey);
          ok(
            !current || current === x.workspace,
            "Открыт другой аккаунт. Обновите страницу.",
            409,
          );
        }
        await d.rows("delete from tokens where digest=$1 and purpose='owner'", [
          digest(ownerKey),
        ]);
      });
      return setCookie(json(), ownerCookie, "", 0);
    }
    if (action === "exchange") {
      await tx((d) => d.throttle("join:" + ip, 80));
      const raw = await tx((d) => exchange(d, x.token));
      return setCookie(json({ ok: true }), familyCookie, raw, accessDuration);
    }
    if (["availability", "book", "receipt"].includes(action)) {
      await tx((d) =>
        d.throttle(
          "booking:" + ip + ":" + action,
          action === "book" ? 36 : 400,
        ),
      );
      return json(
        await tx((d) => (action === "receipt" ? receipt(d, x) : booking(d, x))),
      );
    }
    if (x.as === "family")
      return json(
        await tx(async (d) => {
          const a = await family(d, familyKey);
          ok(
            a,
            "Доступ закрыт. Попросите преподавателя прислать новое приглашение.",
            401,
          );
          return portal(d, a, x);
        }),
      );
    if (action === "password")
      await tx((d) => d.throttle("change:" + ownerKey, 10));
    return json(
      await tx(async (d) => {
        const id = await owner(d, ownerKey);
        ok(id, "Сначала войдите в кабинет", 401);
        if (x.workspace)
          ok(
            x.workspace === id,
            "Открыт другой аккаунт. Обновите страницу.",
            409,
          );
        const plan = await lockWorkspace(d, id);
        switch (action) {
          case "space":
            return space(d, id);
          case "slug":
            return addressAvailable(d, id, str(x.slug, 40));
          case "save":
          case "publish":
          case "restore":
          case "unpublish":
            return edit(d, id, x);
          case "plan":
            return switchPlan(d, id, x.plan, "user");
          case "password":
            return changePassword(d, id, ownerKey, x);
          default:
            return crmAction(d, id, plan, x);
        }
      }),
    );
  } catch (e) {
    return failure(e);
  }
}
