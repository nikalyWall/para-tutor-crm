import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ownerCookie, owner } from "../../../lib/account";
import { tx, lockWorkspace } from "../../../lib/db";
import { entitled } from "../../../lib/plans";
import { dashboard } from "../../../lib/families";
import { AppMeta } from "../../../ui/Install";
import { CRM } from "../../../ui/CRM";
import "../../styles.css";
import "../../teacher.css";
import "../../journal.css";
import "../../entrance.css";
import "../../desk.css";
import "../../../practice/practice.css";
import "../../../practice/studio.css";
import "../../../practice/glass.css";
import "../../../ui/crm.css";
export const metadata = { title: "Кабинет репетитора" };
export default async function Page() {
  const cookie = (await cookies()).get(ownerCookie)?.value;
  const snapshot = await tx(async (d) => {
    const id = await owner(d, cookie);
    if (!id) return null;
    const plan = await lockWorkspace(d, id);
    if (!entitled(plan, "crm")) return false;
    return dashboard(d, id, plan);
  });
  if (snapshot === null) redirect("/login?to=crm");
  if (!snapshot) redirect("/account#plans");
  return (
    <>
      {snapshot.plan === "full" && <AppMeta role="crm" />}
      <CRM initial={JSON.parse(JSON.stringify(snapshot))} />
    </>
  );
}
