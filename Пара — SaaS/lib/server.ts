import type { Plan } from "./plans";
import { cookies } from "next/headers";
import { owner, ownerCookie, familyCookie } from "./account";
import { tx } from "./db";
import { space } from "./workspace";
import { family } from "./families";
export async function currentSpace() {
  const raw = (await cookies()).get(ownerCookie)?.value;
  if (!raw) return null;
  return tx(async (d) => {
    const id = await owner(d, raw);
    return id ? space(d, id) : null;
  });
}
export async function currentFamily() {
  const raw = (await cookies()).get(familyCookie)?.value;
  if (!raw) return null;
  return tx((d) => family(d, raw));
}

/** Public navigation only needs the plan, never a teacher's draft or contact details. */
export async function currentPlan(): Promise<Plan | null> {
  const raw = (await cookies()).get(ownerCookie)?.value;
  if (!raw) return null;
  return tx(async (d) => {
    const id = await owner(d, raw);
    if (!id) return null;
    const w = await d.one("select plan from workspaces where teacher=$1", [id]);
    return w?.plan ?? null;
  });
}
