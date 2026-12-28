import { currentSpace } from "../../lib/server";
import { pilotMode } from "../../lib/db";
import { templates, type Theme } from "../../lib/site";
import { isPlan } from "../../lib/plans";
import { Builder } from "../../ui/Builder";
export const metadata = { title: "Конструктор сайта" };
export default async function Studio({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const [params, space] = await Promise.all([searchParams, currentSpace()]);
  const theme = Object.hasOwn(templates, params.theme)
    ? (params.theme as Theme)
    : null;
  const plan = isPlan(params.plan) ? params.plan : null;
  return (
    <Builder
      initial={space}
      theme={theme}
      plan={plan}
      contact={params.tab === "contact"}
      pilot={pilotMode}
    />
  );
}
