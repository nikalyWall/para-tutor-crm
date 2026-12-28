import { canInstall } from "../../../../lib/pwa";
import { noStore } from "../../../../lib/http";
export const dynamic = "force-dynamic";
// There is deliberately no CacheStorage. Offline mode only serves a generic reconnection page.
const worker = `self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()))
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()))
self.addEventListener("fetch",e=>{
 if(e.request.mode!=="navigate"||e.request.method!=="GET")return
 const url=new URL(e.request.url)
 if(url.origin!==location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return
 e.respondWith(fetch(e.request,{cache:"no-store"}).catch(()=>new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Пара · Нет связи</title><style>body{color:#f5f5f7;background:#09090b;font:18px/1.5 system-ui;padding:10vh 8vw}p{color:#c1c1c8}a{display:inline-block;padding:12px 20px;background:#fff;color:#111;border-radius:36px;text-decoration:none}</style><h1>Нет связи</h1><p>Для доступа к кабинету нужен интернет.</p><a href="">Повторить</a></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}})))
})`;
export async function GET(
  _: Request,
  ctx: { params: Promise<{ role: string }> },
) {
  const { role } = await ctx.params;
  if (!(await canInstall(role)))
    return new Response(null, { status: 404, headers: noStore });
  return new Response(worker, {
    headers: {
      ...noStore,
      "Content-Type": "application/javascript; charset=utf-8",
      "Service-Worker-Allowed": "/cabinet/" + role,
    },
  });
}
