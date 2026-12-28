import { type Plan, plans, entitled, isPlan } from "./plans";
import { type DB, ok, pilotMode } from "./db";
import { contactLinks, type Site } from "./site";

/** Reserved for an explicit, later integration. No checkout or payment endpoints exist. */
export type Rail = "domestic_card" | "international_card" | "crypto";
export type Order = {
  teacher: string;
  plan: Plan;
  amountMinor: number;
  currency: "RUB";
  key: string;
  rail: Rail;
};
export interface BillingProvider {
  create(order: Order): Promise<{ reference: string; url: string }>;
  verifyEvent(
    raw: Uint8Array,
    headers: Headers,
  ): Promise<{
    key: string;
    status: "paid" | "cancelled" | "refunded";
    amountMinor: number;
    currency: string;
  }>;
}
export const provider: BillingProvider | null = null;
export const priceMinor = (plan: Plan) => plans[plan].monthly * 100;

export async function switchPlan(
  d: DB,
  teacher: string,
  next: Plan,
  by: "operator" | "user",
) {
  ok(isPlan(next), "Выберите тариф", 400);
  const row = await d.one(
    "select plan,published,requested_plan from workspaces where teacher=$1 for update",
    [teacher],
  );
  ok(row);
  const before: Plan = row.plan;
  const site: Site | null = row.published;
  if (next === "site" && site && !contactLinks(site).length)
    ok(
      false,
      "Перед переходом на «Сайт» опубликуйте ссылку для записи в мессенджере или снимите сайт с публикации.",
      409,
    );
  const manual = by === "user" && !pilotMode;
  const pending = manual && before !== next;
  const via =
    before === next
      ? "cancel"
      : manual
        ? "request"
        : by === "user"
          ? "pilot"
          : "operator";
  if (before !== next || row.requested_plan) {
    await d.rows(
      "insert into plan_history(teacher,previous,target,via) values($1,$2,$3,$4)",
      [teacher, before, next, via],
    );
    await d.rows(
      "update workspaces set plan=$2,requested_plan=$3 where teacher=$1",
      [teacher, pending ? before : next, pending ? next : null],
    );
  }
  if (pending || before === next)
    return { plan: before, requested: pending ? next : null };
  if (!entitled(next, "portal")) {
    await d.rows("delete from access_keys where teacher=$1", [teacher]);
    await d.rows("delete from window_alerts where teacher=$1", [teacher]);
    const members =
      "(select $1::uuid union select student from roster where teacher=$1)";
    await d.rows("update people set chat=null where id in " + members, [
      teacher,
    ]);
    await d.rows(
      "delete from tokens where purpose='bind' and person in " + members,
      [teacher],
    );
    await d.rows(
      "update notices set delivery='stale' where delivery='pending' and recipient in " +
        members,
      [teacher],
    );
  }
  await d.rows(
    "update people set info=jsonb_set(info,'{publish}',$2::jsonb) where id=$1",
    [teacher, JSON.stringify(!!site?.booking && entitled(next, "booking"))],
  );
  return { plan: next, requested: null };
}
