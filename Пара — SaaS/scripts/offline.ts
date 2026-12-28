import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OfflinePage } from "../ui/kitten/OfflinePage";

// Bake the React view into the worker so offline navigation never caches a CRM page.
const styles = ["kitten", "offline"]
  .map((name) => readFileSync(`ui/kitten/${name}.css`, "utf8"))
  .join("\n");
const html =
  "<!doctype html>" +
  renderToStaticMarkup(createElement(OfflinePage, { styles }));
mkdirSync(".generated", { recursive: true });
writeFileSync(".generated/offline.html", html);
