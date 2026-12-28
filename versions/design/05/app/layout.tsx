import { headers } from "next/headers";
import type { Metadata } from "next";
import { deployedZone, localZone } from "../lib/navigation";
import { RegisterWorker } from "./register-worker";
import labels from "./home-labels.json";
import "@fontsource-variable/manrope";
import "./styles.css";
import "./teacher.css";
import "./journal.css";
import "./install-guide.css";
import "./kit.css";
import "./entrance.css";
import "./desk.css";

// A launcher must have the right identity before login, even after the
// session expires. Never select its assets from cookies or a URL parameter.
export async function generateMetadata(): Promise<Metadata> {
  const hostname =
    (await headers()).get("host")?.split(":")[0].toLowerCase() ?? "";
  const zone = deployedZone(hostname) ?? localZone(hostname);
  const role = zone === "teacher" || zone === "student" ? zone : null;
  const name = role ? labels[role] : "Пара";
  const asset = (file: string) =>
    role ? "/" + role + "/" + file : "/" + file + "?v=2";
  return {
    title: role ? name : "Пара — занятия и расписание",
    description: "Запись на очные и онлайн-уроки, расписание и личные кабинеты",
    appleWebApp: { title: name, capable: true, statusBarStyle: "default" },
    manifest: asset("manifest.webmanifest"),
    icons: {
      icon: [
        { url: asset("32.png"), sizes: "32x32", type: "image/png" },
        { url: asset("favicon.svg"), sizes: "any", type: "image/svg+xml" },
      ],
      apple: { url: asset("180.png"), sizes: "180x180", type: "image/png" },
    },
  };
}
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#103f37",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <RegisterWorker />
        {children}
      </body>
    </html>
  );
}
