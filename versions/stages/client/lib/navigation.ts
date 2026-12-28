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
  return demo && currentZone() ? personalURL("hub") : "/";
}

const pages = {
  today: "/",
  week: "/schedule",
  requests: "/requests",
  students: "/students",
  ledger: "/ledger",
  settings: "/settings",
  bot: "/telegram",
  family: "/family",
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
  return withSample(zoneOrigin("site") + path + from);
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
      href: withSample(zoneOrigin(from) + pagePath(tab)),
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

// Demo credentials stay in the fragment, never in the request URL or UTM tags.
export function sampleAccess() {
  if (typeof location === "undefined") return "";
  const args = new URLSearchParams(location.hash.slice(1));
  return args.has("crm") ? args.get("crm") || "invalid" : "";
}
export function withSample(
  url: string,
  access = sampleAccess(),
  receipt?: string,
) {
  if (!access) return url + (receipt ? "#" + encodeURIComponent(receipt) : "");
  return (
    url +
    "#crm=" +
    encodeURIComponent(access) +
    (receipt ? "&receipt=" + encodeURIComponent(receipt) : "")
  );
}
export function personalURL(zone: Zone, access = sampleAccess()) {
  return withSample(
    zoneOrigin(zone) +
      (zone === "hub" ? "/profiles" : zone === "site" ? "/t/lesson" : "/"),
    access,
  );
}
export function jumpSection(event: { preventDefault: () => void }, id: string) {
  if (sampleAccess()) {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }
}

export function familyURL(access: string) {
  return withSample(zoneOrigin("hub") + "/parent", access);
}
