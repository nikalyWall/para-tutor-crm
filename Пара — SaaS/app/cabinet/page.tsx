import { currentFamily, currentSpace } from "../../lib/server";
import { redirect } from "next/navigation";
export default async function Page() {
  const w = await currentSpace();
  if (w) redirect(w.plan === "site" ? "/studio" : "/cabinet/crm");
  if (await currentFamily()) redirect("/cabinet/learn");
  redirect("/login?to=crm");
}
