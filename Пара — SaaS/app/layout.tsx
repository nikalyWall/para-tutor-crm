import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./base.css";
export const metadata: Metadata = {
  title: {
    default: "Пара — конструктор сайтов для преподавателей",
    template: "%s · Пара",
  },
  description:
    "Соберите страницу репетитора, откройте запись и ведите расписание занятий.",
  icons: { icon: [{ url: "/32.png", sizes: "32x32" }] },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09090b",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-look="glass">
      <body>{children}</body>
    </html>
  );
}
