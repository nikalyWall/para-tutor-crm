import "@fontsource-variable/manrope";
import "./styles.css";
import "./teacher.css";
export const metadata = {
  title: "Пара — занятия и расписание",
  description: "Запись на урок, расписание и личный кабинет",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/brand.svg", apple: "/180.png" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#355ce7",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
