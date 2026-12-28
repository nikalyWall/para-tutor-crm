// Explicit allowlists keep cross-host navigation inside this deployment.
const hosts = {
  hub: "127.0.0.1",
  teacher: "teacher.localhost",
  student: "student.localhost",
  site: "site.localhost",
} as const;
export type Zone = keyof typeof hosts;
export function localZone(hostname: string): Zone | undefined {
  if (hostname === "localhost") return "hub";
  return (Object.keys(hosts) as Zone[]).find((z) => hosts[z] === hostname);
}
const deployed = {
  hub: "para-tutor-demo.vercel.app",
  teacher: "para-tutor-teacher.vercel.app",
  student: "para-tutor-student.vercel.app",
  site: "para-tutor-site.vercel.app",
} as const;
export function deployedZone(hostname: string) {
  return (Object.keys(deployed) as Zone[]).find(
    (z) => deployed[z] === hostname,
  );
}
export function zoneOrigin(zone: Zone) {
  if (deployedZone(location.hostname)) return "https://" + deployed[zone];
  return "http://" + hosts[zone] + ":" + location.port;
}
export function currentZone() {
  if (typeof location === "undefined") return undefined;
  if (location.protocol === "https:" && !location.port)
    return deployedZone(location.hostname);
  if (location.protocol === "http:" && location.port)
    return localZone(location.hostname);
  return undefined;
}
export function profilesUrl(demo: boolean) {
  return demo && currentZone() ? zoneOrigin("hub") + "/profiles" : "/";
}

const pages = {
  today: "/",
  week: "/schedule",
  requests: "/requests",
  students: "/students",
  ledger: "/ledger",
  settings: "/settings",
  bot: "/telegram",
};
export function pagePath(page: string) {
  return Object.entries(pages).find(([key]) => key === page)?.[1] ?? "/";
}
export function pageAt(path: string) {
  return Object.entries(pages).find(([, url]) => url === path)?.[0] ?? "today";
}

export function bookingUrl(demo: boolean, slug: string, page?: string) {
  const path = "/t/" + encodeURIComponent(slug);
  const zone = demo && currentZone();
  if (!zone) return path;
  const from =
    page && zone !== "site"
      ? "?from=" + zone + "&tab=" + pageAt(pagePath(page))
      : "";
  return zoneOrigin("site") + path + from;
}

// Only the named destinations and known tabs can be used as a return link.
export function bookingReturn(demo: boolean, signedIn = false) {
  const q = new URLSearchParams(location.search);
  const from = q.get("from");
  if (
    demo &&
    currentZone() === "site" &&
    (from === "teacher" || from === "student" || from === "hub")
  ) {
    const tab = pageAt(pagePath(q.get("tab") || "today"));
    return {
      href: zoneOrigin(from) + pagePath(tab),
      label: "Вернуться в кабинет",
      query: "?from=" + from + "&tab=" + tab,
    };
  }
  if (signedIn) return { href: "/", label: "Вернуться в кабинет", query: "" };
  return {
    href: profilesUrl(demo),
    label: demo ? "К выбору профиля" : "Войти в кабинет",
    query: "",
  };
}
