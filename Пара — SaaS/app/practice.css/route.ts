import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Produce one static, isolated copy of the shared CRM styles at build time.
// The modal, not the browser window, is the viewport for this layout.
export const dynamic = "force-static";
const sources = [
  "app/styles.css",
  "app/teacher.css",
  "app/journal.css",
  "app/entrance.css",
  "app/desk.css",
  "practice/practice.css",
  "practice/studio.css",
  "practice/glass.css",
];

export async function GET() {
  const parts = await Promise.all(
    sources.map((path) => readFile(join(process.cwd(), path), "utf8")),
  );
  const scoped = parts
    .join("\n")
    .replace(/:root|(?<![\w.-])html\b/g, ".trial-scroll")
    .replace(/(?<![\w.-])body\b/g, ".trial-body")
    .replace(/@media\s*(?=\((min|max)-(width|height):)/g, "@container trial ")
    .replace(/(\d+)d?vw\b/g, "$1cqw")
    .replace(/(\d+)d?vh\b/g, "$1cqh");
  return new Response(`@scope (.trial-viewport) {\n${scoped}\n}`, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
}
