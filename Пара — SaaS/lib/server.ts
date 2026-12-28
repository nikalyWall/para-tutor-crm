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
