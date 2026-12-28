import "@fontsource-variable/manrope";
import "./styles.css";
import "./teacher.css";
import "./journal.css";
import "./install-guide.css";
export const metadata = {
  title: "Пара — занятия и расписание",
  description: "Запись на урок, расписание и личный кабинет",
  appleWebApp: { title: "Пара", capable: true, statusBarStyle: "default" },
  manifest: "/manifest.webmanifest?v=2",
  icons: {
    icon: [
      { url: "/32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon.svg?v=2", sizes: "any", type: "image/svg+xml" },
    ],
    apple: { url: "/180.png?v=2", sizes: "180x180", type: "image/png" },
  },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#103f37",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
