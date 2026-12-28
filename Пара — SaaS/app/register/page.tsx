import { redirect } from "next/navigation";
import { currentPlan } from "../../lib/server";
import { isPlan, planDestination } from "../../lib/plans";
import { pilotMode } from "../../lib/db";
import { Register } from "../../ui/Register";

export const metadata = { title: "Регистрация преподавателя" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string | string[] }>;
}) {
  const [{ plan }, active] = await Promise.all([searchParams, currentPlan()]);
  if (!isPlan(plan)) redirect("/#pricing");
  if (active) redirect(planDestination(plan, active));
  return <Register initial={plan} pilot={pilotMode} />;
}
