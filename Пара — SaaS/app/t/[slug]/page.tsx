import { cache } from "react";
import type { Metadata, Viewport } from "next";
import { notFound, redirect } from "next/navigation";
import { tx } from "../../../lib/db";
import { publicSite } from "../../../lib/workspace";
import { templates } from "../../../lib/site";
import { TeacherSite } from "../../../ui/TeacherSite";
import { Booking } from "../../../ui/Booking";
type Context = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
const get = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  return tx((d) => publicSite(d, slug));
});
export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const data = await get((await params).slug);
  if (!data) return { title: "Сайт не найден" };
  const s = data.site;
  const title = s.name + " · " + s.subject;
  const description = s.blocks[0].text.slice(0, 180) || s.blocks[0].title;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, locale: "ru_RU" },
  };
}
export async function generateViewport({ params }: Context): Promise<Viewport> {
  const data = await get((await params).slug);
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: data ? templates[data.site.theme].paper : "#09090b",
  };
}
export default async function Teacher({ params }: Context) {
  const { slug } = await params;
  const data = await get(slug);
  if (!data) notFound();
  if (slug !== data.slug) redirect("/t/" + data.slug);
  const { site, full } = data;
  return (
    <main>
      <TeacherSite
        site={site}
        full={full}
        schedule={
          site.booking ? <Booking slug={slug} name={site.name} /> : null
        }
      />
    </main>
  );
}
