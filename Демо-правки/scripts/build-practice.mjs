import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = (f) => readFileSync(f, "utf8");
const looks = process.argv.includes("--styles");
const encoded = (f, mime) =>
  "data:" + mime + ";base64," + readFileSync(f).toString("base64");
const assets = new Map();
const image = (file) => {
  const path = file.split("?")[0];
  if (!assets.has(path))
    assets.set(
      path,
      encoded(
        "public/" + path,
        path.endsWith("svg") ? "image/svg+xml" : "image/webp",
      ),
    );
  return path;
};
const bundle = await build({
  stdin: {
    contents: `
      import {createRoot} from "react-dom/client";
      import {Practice} from "./practice/App";
      ${looks ? 'import {Studio} from "./practice/Studio";' : ""}
      createRoot(document.getElementById("root")).render(<Practice ${looks ? "Studio={Studio}" : ""}/>);
    `,
    resolveDir: process.cwd(),
    loader: "tsx",
  },
  write: false,
  bundle: true,
  platform: "browser",
  target: ["es2022", "safari16"],
  charset: "utf8",
  minify: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
});
const js = bundle.outputFiles[0].text
  .replace(/"\/([\w-]+\.(?:webp|svg)(?:\?v=\d+)?)"/g, (_, name) => {
    // The standalone file never displays the site's connection error page.
    if (/^cat-offline(?:-live)?\.webp$/.test(name)) return "(null)";
    return `(practiceImages[${JSON.stringify(image(name))}])`;
  })
  .replace(/<\/script/gi, "<\\/script");
const fonts = ["cyrillic", "latin", "latin-ext"]
  .map((group) => {
    const url = encoded(
      "node_modules/@fontsource-variable/manrope/files/manrope-" +
        group +
        "-wght-normal.woff2",
      "font/woff2",
    );
    return (
      '@font-face{font-family:"Manrope Variable";font-weight:200 800;font-style:normal;src:url(' +
      url +
      ') format("woff2");unicode-range:' +
      (group === "latin"
        ? "U+0000-024F,U+2000-206F,U+20AC"
        : group === "latin-ext"
          ? "U+20BD"
          : "U+0400-052F,U+2116") +
      "}"
    );
  })
  .join("");
const styleImages = new Map();
const css = [
  "app/styles.css",
  "app/teacher.css",
  "app/journal.css",
  "app/entrance.css",
  "app/desk.css",
  "practice/practice.css",
  ...(looks ? ["practice/studio.css", "practice/glass.css"] : []),
]
  .map(read)
  .join("\n")
  .replace(/url\(["']?\/([\w-]+\.(?:webp|svg))["']?\)/g, (_, name) => {
    const key = "--practice-" + name.replace(".", "-");
    styleImages.set(key, image(name));
    return `var(${key})`;
  });
const licenses = [
  "react/LICENSE",
  "react-dom/LICENSE",
  "scheduler/LICENSE",
  "lucide-react/LICENSE",
  "luxon/LICENSE.md",
  "@fontsource-variable/manrope/LICENSE",
]
  .map((k) => k + "\n" + read("node_modules/" + k))
  .join("\n")
  .replaceAll("--", "–");
for (const name of [
  "steps.webp",
  "anna.svg",
  "cat-curious.webp",
  "cat-curious-live.webp",
  "cat-happy.webp",
  "cat-happy-live.webp",
])
  if (!assets.has(name)) throw Error("Missing practice illustration: " + name);
// Share one copy of each image across React, CSS backgrounds and the icon.
image("mark.svg");
const artwork = `
const practiceImages = ${JSON.stringify(Object.fromEntries(assets))};
for (const [key, name] of ${JSON.stringify([...styleImages])})
  document.documentElement.style.setProperty(key, 'url("' + practiceImages[name] + '")');
document.querySelector('link[rel="icon"]').href = practiceImages["mark.svg"];
`;
const html = `<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="#123f37"><title>Пара · Пробный кабинет репетитора</title>
<link rel="icon"><style>${fonts}\n${css}</style></head>
<body><div id="root">Откройте этот файл в браузере с поддержкой JavaScript.</div><script>(()=>{${artwork}${js}})()</script><!--\n${licenses}\n--></body></html>`;
const outputDir = process.argv.includes("--preview") ? ".tools/preview" : "outputs";
mkdirSync(outputDir, { recursive: true });
const dest = looks ? outputDir + "/Пара — четыре стиля.html" : outputDir + "/Пара — пробный кабинет.html";
writeFileSync(dest, html);
if (looks) {
  // A direct offline entry point. Keep the four-style comparison's saved choice intact.
  const graphite = html
    .replace('<html lang="ru">','<html lang="ru" data-entry="glass" data-look="glass">')
    .replace('name="theme-color" content="#123f37"', 'name="theme-color" content="#020203"');
  writeFileSync(outputDir + "/Пара — Стекло.html",graphite);
}
console.log(
  dest,
  Math.ceil(Buffer.byteLength(html) / 1024) + " KiB",
  assets.size + " images",
);
