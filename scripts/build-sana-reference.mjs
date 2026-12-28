import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const preview = ".tools/reference";
mkdirSync(preview, { recursive: true });
mkdirSync("outputs", { recursive: true });

const { outputFiles } = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import Sana from "./src/Sana.jsx";
      createRoot(document.getElementById("root")).render(<Sana />);
    `,
    resolveDir: process.cwd(),
    loader: "jsx",
  },
  bundle: true,
  jsx: "automatic",
  write: false,
  outfile: "sana.js",
  external: ["/sana-reference/*"],
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  charset: "utf8",
  legalComments: "inline",
});

function bundle(ext, root) {
  const part = outputFiles.find((file) => file.path.endsWith(ext));
  if (!part) throw Error(`Missing reference bundle ${ext}`);
  return part.text.replaceAll("/sana-reference/", root + "/public/sana-reference/");
}

function documentHtml(styles, scripts) {
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sana · 21st</title>${styles}</head>
<body style="margin:0"><div id="root"></div>${scripts}</body></html>`;
}

writeFileSync(preview + "/sana.js", bundle(".js", "../.."));
writeFileSync(preview + "/sana.css", bundle(".css", "../.."));
writeFileSync(
  preview + "/Sana.html",
  documentHtml('<link rel="stylesheet" href="sana.css">', '<script src="sana.js"></script>'),
);

// Keep images, video and fonts shared with the web version.
const css = bundle(".css", "..").replace(/<\/style/gi, "<\\/style");
const js = bundle(".js", "..").replace(/<\/script/gi, "<\\/script");
writeFileSync(
  "outputs/Sana — оригинал.html",
  documentHtml(`<style>${css}</style>`, `<script>${js}</script>`),
);
