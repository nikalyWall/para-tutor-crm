import Landing from "./client";

export const metadata = {
  title: "Пара — один урок, три кабинета",
  description:
    "Расписание, задания и оплаты для репетитора, ученика и родителей.",
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: "#050506" };

export default function Page() {
  return <Landing />;
}
