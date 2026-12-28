// Loopback fixture for browser checks in Colab. No accounts or database.
import { build } from "esbuild";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { createRequire } from "node:module";

const dest = resolve(".cat-qa");
const base = resolve("public");
const common = {
  bundle: true,
  logLevel: "warning",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
};
const pages = {
  crm: "./app/[[...path]]/page",
  account: "./app/account/page",
  about: "./app/about/page",
  parent: "./app/parent/page",
};
for (const [name, entry] of Object.entries(pages)) {
  await build({
    ...common,
    platform: "browser",
    jsx: "automatic",
    outfile: dest + "/" + name + ".js",
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
    import {createRoot} from "react-dom/client";
    import Page from "${entry}";
    import {RegisterWorker} from "./app/register-worker";
    createRoot(document.getElementById("crm")).render(<><RegisterWorker/><Page/></>);
  `,
    },
  });
}
await build({
  ...common,
  entryPoints: ["practice/session.ts"],
  platform: "node",
  format: "cjs",
  outfile: dest + "/data.cjs",
});
const { startDay, available, studentView } = createRequire(import.meta.url)(
  dest + "/data.cjs",
);
const state = startDay(0, "2026-12-28");
Object.assign(state, {
  practice: false,
  demo: true,
  sim: true,
  slots: available(state),
});
state.me.slug = "anna";
const guest = {
  demo: true,
  teacher: state.me,
  slots: state.slots,
  signedIn: false,
};
const pupil = studentView(state, "p0");
// Family data deliberately contains neither places nor a full learner record.
const family = {
  lessons: pupil.lessons.map(({id,begins,ends,minutes,status,reply,fact,subject,proposal,meeting}) =>
    ({id,begins,ends,minutes,status,reply,fact,subject,proposal,meeting})),
  now: state.now, zone: state.zone, subject: state.me.info.subject,
  brand: "Пара", theme: "sea", child: pupil.me.name, tutor: state.me.name,
  messages: [], feedback: "", updated: null,
  homework: "Повторить материал прошлого урока",
};
const cssFiles = [
  "styles",
  "teacher",
  "journal",
  "install-guide",
  "kit",
  "entrance",
  "desk",
];
const fontPath = resolve("node_modules/@fontsource-variable/manrope");
const css = [
  readFileSync(fontPath + "/index.css", "utf8").replaceAll(
    "./files/",
    "/files/",
  ),
  ...cssFiles.map((name) => readFileSync("app/" + name + ".css", "utf8")),
].join("\n");
const page = (entry) => `<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/crm.css">${entry === "about" ? '<link rel="stylesheet" href="/about.css">' : ""}<title>Пара</title></head>
<body><div id="crm"></div><script src="/${entry}.js"></script></body></html>`;
const types = {
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".html": "text/html; charset=utf-8",
};
const hosts = [
  "127.0.0.1",
  "localhost",
  "teacher.localhost",
  "student.localhost",
  "site.localhost",
];
const server = createServer(async (req, res) => {
  function send(mime, data, status = 200) {
    res.writeHead(status, {
      "Content-Type": mime,
      "Cache-Control": "no-store",
    });
    res.end(data);
  }
  try {
    const host = req.headers.host.split(":")[0];
    const path = new URL(req.url, "http://127.0.0.1").pathname;
    if (!hosts.includes(host)) return send("text/plain", "", 403);
    if (path === "/api" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { action, profile } = JSON.parse(body);
      const json = (data) => send("application/json", JSON.stringify(data));
      if (action === "familyState") return json(family);
      if (action === "public") return json(guest);
      if (action === "state")
        return json(
          host === "teacher.localhost"
            ? state
            : host === "student.localhost"
              ? studentView(state, "p0")
              : { demo: true },
        );
      if (action === "login")
        return json({
          role: profile === "max" ? "student" : "teacher",
          ticket: "synthetic",
        });
      if (action === "enter") return json({ ok: true });
      return send(
        "application/json",
        JSON.stringify({ error: "Только просмотр" }),
        400,
      );
    }
    if (!["GET", "HEAD"].includes(req.method))
      return send("text/plain", "", 405);
    if (["/crm.js", "/account.js", "/about.js", "/parent.js"].includes(path))
      return send(types[".js"], readFileSync(dest + path));
    if (path === "/crm.css") return send("text/css", css);
    if (path === "/about.css")
      return send("text/css", readFileSync(dest + path));
    if (path.startsWith("/files/") && /^\/files\/[a-z0-9-]+\.woff2$/.test(path))
      return send(types[".woff2"], readFileSync(fontPath + path));
    const file = resolve(base, "." + path);
    if (file.startsWith(base + sep) && types[extname(file)] && existsSync(file))
      return send(types[extname(file)], readFileSync(file));
    if (extname(file)) return send("text/plain", "", 404);
    const entry = ["/account", "/about", "/parent"].includes(path) ? path.slice(1) : "crm";
    send(types[".html"], page(entry));
  } catch (e) {
    console.error(e.message);
    send("text/plain", "fixture error", 500);
  }
});
server.listen(8765, "127.0.0.1", () => console.log("CRM ready on loopback"));
