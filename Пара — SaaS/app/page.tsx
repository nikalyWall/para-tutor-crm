import type { Metadata, Viewport } from "next";
import { currentPlan } from "../lib/server";
import { pilotMode } from "../lib/db";
import { Landing } from "../ui/landing/Landing";
import { Pricing } from "../ui/Pricing";

const title = "Пара — один урок, три кабинета";
const description =
  "Создайте сайт преподавателя, откройте запись и ведите занятия. Попробуйте кабинеты репетитора, ученика и родителя без регистрации.";
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: {
    title,
    description,
    locale: "ru_RU",
    type: "website",
    siteName: "Пара",
    ...(process.env.SITE_URL && {
      url: process.env.SITE_URL,
      images: [
        {
          url: new URL("/landing/lesson.jpg", process.env.SITE_URL),
          width: 1920,
          height: 1080,
          alt: "Пара. Время между уроками теперь ваше.",
        },
      ],
    }),
  },
};
export const viewport: Viewport = { themeColor: "#050506" };

export default async function Home() {
  const active = await currentPlan();
  return (
    <Landing signed={!!active}>
      <Pricing
        signed={!!active}
        active={active ?? undefined}
        pilot={pilotMode}
      />
    </Landing>
  );
}
