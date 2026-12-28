import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { canInstall } from "../../../../lib/pwa";
import { noStore } from "../../../../lib/http";
export const dynamic = "force-dynamic";
// There is deliberately no CacheStorage. Offline mode only serves a generic reconnection page.
const worker = (
  offline: string,
) => `self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()))
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()))
self.addEventListener("fetch",e=>{
 if(e.request.mode!=="navigate"||e.request.method!=="GET")return
 const url=new URL(e.request.url)
 if(url.origin!==location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return
 e.respondWith(fetch(e.request,{cache:"no-store"}).catch(()=>new Response(${JSON.stringify(offline)},{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})))
})`;
export async function GET(
  _: Request,
  ctx: { params: Promise<{ role: string }> },
) {
  const { role } = await ctx.params;
  if (!(await canInstall(role)))
    return new Response(null, { status: 404, headers: noStore });
  const offline = await readFile(
    join(process.cwd(), ".generated", "offline.html"),
    "utf8",
  );
  return new Response(worker(offline), {
    headers: {
      ...noStore,
      "Content-Type": "application/javascript; charset=utf-8",
      "Service-Worker-Allowed": "/cabinet/" + role,
    },
  });
}
