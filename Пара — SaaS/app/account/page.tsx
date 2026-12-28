import { redirect } from "next/navigation";
import { currentSpace } from "../../lib/server";
import { Account } from "../../ui/Account";
export const metadata = { title: "Аккаунт и тариф" };
export default async function Page() {
  const w = await currentSpace();
  if (!w) redirect("/login?to=account");
  return <Account initial={w} />;
}
