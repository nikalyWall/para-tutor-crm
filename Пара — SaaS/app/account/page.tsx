import { redirect } from "next/navigation";
import { currentSpace } from "../../lib/server";
import { isPlan } from "../../lib/plans";
import { Account } from "../../ui/Account";
export const metadata = { title: "Аккаунт и тариф" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>;
}) {
  const [w, { plan }] = await Promise.all([currentSpace(), searchParams]);
  const suggested = isPlan(plan) ? plan : null;
  if (!w)
    redirect(suggested ? "/login?plan=" + suggested : "/login?to=account");
  return <Account initial={w} suggested={suggested} />;
}
