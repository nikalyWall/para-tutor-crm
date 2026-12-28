import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
execFileSync(
  process.execPath,
  ["scripts/build-practice.mjs", "--styles", "--preview"],
  { stdio: "inherit" },
);
const demo = readFileSync(".tools/preview/Пара — четыре стиля.html", "utf8");
const out = await build({
  stdin: {
    contents: `import {createRoot} from "react-dom/client";
import Landing from "./src/Para.jsx";
createRoot(document.getElementById("root")).render(<Landing/>);`,
    resolveDir: process.cwd(),
    loader: "jsx",
  },
  tsconfigRaw: {
    compilerOptions: {
      jsx: "react",
      jsxFactory: "paraElement",
      jsxFragmentFactory: "paraFragment",
    },
  },
  jsx: "transform",
  jsxFactory: "paraElement",
  jsxFragment: "paraFragment",
  inject: ["scripts/landing-jsx.js"],
  bundle: true,
  write: false,
  outfile: "landing.js",
  define: { "process.env.NODE_ENV": '"production"' },
  charset: "utf8",
  minify: true,
  legalComments: "inline",
});
const assets = {};
for (const name of [
  ...readdirSync("public/landing")
    .filter((f) => f.endsWith(".webp"))
    .map((f) => "landing/" + f),
  "mark.svg",
  "bell.webp",
  "pencils.webp",
  "cat-curious.webp",
  "cat-happy.webp",
  "cat-curious-live.webp",
  "cat-happy-live.webp",
]) {
  assets["/" + name] =
    "data:image/" +
    (name.endsWith("svg") ? "svg+xml" : "webp") +
    ";base64," +
    readFileSync("public/" + name).toString("base64");
}
const css = out.outputFiles.find((f) => f.path.endsWith(".css")).text;
const js = out.outputFiles.find((f) => f.path.endsWith(".js")).text;
const fonts = ["latin", "cyrillic"]
  .map(
    (group) =>
      '@font-face{font-family:"Manrope Variable";font-weight:200 800;src:url(data:font/woff2;base64,' +
      readFileSync(
        "node_modules/@fontsource-variable/manrope/files/manrope-" +
          group +
          "-wght-normal.woff2",
      ).toString("base64") +
      ') format("woff2");unicode-range:' +
      (group === "latin" ? "U+0000-024F,U+2000-206F" : "U+0400-052F") +
      "}",
  )
  .join("");
const html = `<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#050506">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline'; img-src data: file:;media-src file: data:;font-src data:;frame-src 'self' about:;connect-src 'none';form-action 'none';base-uri 'none'">
<title>Пара — один урок, три кабинета</title><link rel="icon" href="${assets["/mark.svg"]}">
<style>body{margin:0;background:#050506}${fonts}${css}</style></head>
<body><div id="root"></div><script type="application/json" id="para-practice-data">${JSON.stringify(demo).replaceAll("<", "\\u003c")}</script>
<script>
window.paraAssets=${JSON.stringify(assets)};
${js.replace(/<\/script/gi, "<\\/script")}
</script></body></html>`;
mkdirSync("outputs", { recursive: true });
writeFileSync("outputs/Пара — лендинг.html", html);
console.log(
  "Лендинг собран",
  Math.round(Buffer.byteLength(html) / 1024) + " КБ",
);
