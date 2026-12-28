import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  cpSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
const txt = (p) => read(p, "utf8");
const out = ".tools/para-release",
  web = out + "/web",
  edge = out + "/edge";
for (const d of [web, web + "/lib", web + "/app/api", edge])
  mkdirSync(d, { recursive: true });
for (const path of [
  "app",
  "public",
  "package.json",
  "package-lock.json",
  "next.config.mjs",
  "tsconfig.json",
  "lib/shared.ts",
  "lib/navigation.ts",
])
  cpSync(path, web + "/" + path, { recursive: true });
write(web + "/app/api/route.ts", txt("cloud/templates/route.ts.in"));
write(
  web + "/vercel.json",
  JSON.stringify({
    framework: "nextjs",
    regions: ["fra1"],
    headers: [
      {
        source: "/(.*)",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ],
  }),
);
const replace = (s, a, b) => {
  if (!s.includes(a))
    throw Error("Expected source marker missing: " + a.slice(0, 40));
  return s.replace(a, b);
};
const deno = (s) =>
  s
    .replace(/from "(?:\.\.\/\.\.\/lib\/|\.\/)([\w-]+)"/g, 'from "./$1.ts"')
    .replaceAll('from "luxon"', 'from "npm:luxon@3.7.2"')
    .replaceAll('from "pg"', 'from "npm:pg@8.23.1"')
    .replaceAll(
      'from "@supabase/supabase-js"',
      'from "npm:@supabase/supabase-js@2.121.0"',
    );
for (const file of [
  "actions",
  "samples",
  "accounts",
  "bot",
  "windows",
  "shared",
  "notices",
  "schedule",
  "navigation",
  "db",
  "cloud-ca",
]) {
  let s = txt("lib/" + file + ".ts");
  if (file === "db") {
    s = replace(
      s,
      "export const env = process.env;",
      `import { Buffer } from "node:buffer";
export const env: Record<string,string|undefined> = {
 DATABASE_URL: Deno.env.get("SUPABASE_DB_URL"),
 SITE_URL:"https://para-tutor-demo.vercel.app",
 CRM_PUBLIC_TRIAL:"1", VERCEL_ENV:"production", VERCEL:"1"
};`,
    );
    s = replace(
      s,
      'await c.query("begin");',
      'await c.query("begin"); if(!space) await c.query("set local role tutor_crm_runtime");',
    );
  }
  write(join(edge, file + ".ts"), deno(s));
}
let handler = txt("app/api/route.ts");
handler = replace(
  handler,
  'import { NextRequest, NextResponse } from "next/server";',
  "",
);
handler = replace(handler, 'export const dynamic = "force-dynamic";', "");
write(
  edge + "/index.ts",
  deno(handler) + "\n" + txt("cloud/templates/edge.ts.in"),
);
console.log("Prepared web and edge release");
