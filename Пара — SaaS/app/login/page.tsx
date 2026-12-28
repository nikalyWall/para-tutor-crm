import { redirect } from "next/navigation";
import { currentSpace } from "../../lib/server";
import { SignIn } from "../../ui/SignIn";
export const metadata = { title: "Вход" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ to?: string }>;
}) {
  const to = (await searchParams).to;
  const target =
    to === "crm" ? "/cabinet/crm" : to === "account" ? "/account" : "/studio";
  if (await currentSpace()) redirect(target);
  return <SignIn target={target} />;
}
