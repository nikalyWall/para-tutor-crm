// The demo runs on one loopback port. No external host is derived from user input.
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
export function localOrigin(zone: Zone, port: string) {
  return "http://" + hosts[zone] + ":" + port;
}
export function currentZone() {
  if (
    typeof location === "undefined" ||
    location.protocol !== "http:" ||
    !location.port
  )
    return undefined;
  return localZone(location.hostname);
}
export function profilesUrl(demo: boolean) {
  return demo && currentZone()
    ? localOrigin("hub", location.port) + "/profiles"
    : "/";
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
  return localOrigin("site", location.port) + path + from;
}

// Only the named local destinations and known tabs can be used as a return link.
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
      href: localOrigin(from, location.port) + pagePath(tab),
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
