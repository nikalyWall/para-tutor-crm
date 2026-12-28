import { redirect } from "next/navigation";
import { currentPlan } from "../../lib/server";
import { isPlan, planDestination } from "../../lib/plans";
import { SignIn } from "../../ui/SignIn";
export const metadata = { title: "Вход" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ to?: string; plan?: string | string[] }>;
}) {
  const [{ to, plan }, active] = await Promise.all([
    searchParams,
    currentPlan(),
  ]);
  const target =
    to === "crm" ? "/cabinet/crm" : to === "account" ? "/account" : "/studio";
  if (active) redirect(isPlan(plan) ? planDestination(plan, active) : target);
  return <SignIn target={isPlan(plan) ? planDestination(plan) : target} />;
}
