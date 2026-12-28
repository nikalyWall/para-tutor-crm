import { canInstall } from "../../../../lib/pwa";
import { noStore } from "../../../../lib/http";
export const dynamic = "force-dynamic";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ role: string }> },
) {
  const { role } = await ctx.params;
  if (!(await canInstall(role)))
    return new Response(null, { status: 404, headers: noStore });
  const path = "/cabinet/" + role;
  return Response.json(
    {
      id: path,
      name: role === "crm" ? "Пара · Репетитор" : "Пара · Дневник",
      short_name: role === "crm" ? "Пара" : "Дневник",
      lang: "ru",
      start_url: path,
      scope: path,
      display: "standalone",
      theme_color: "#09090b",
      background_color: "#09090b",
      icons: [192, 512].map((size) => ({
        src: "/" + size + ".png",
        type: "image/png",
        sizes: size + "x" + size,
        purpose: "any",
      })),
    },
    {
      headers: {
        ...noStore,
        "Content-Type": "application/manifest+json; charset=utf-8",
      },
    },
  );
}
