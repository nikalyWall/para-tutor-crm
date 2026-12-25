import { NextRequest, NextResponse } from "next/server";
import { deployedZone } from "../../lib/navigation";
const upstream = "https://aqpjkfdkayolbdpjamru.supabase.co/functions/v1/para-api";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const headers = { "cache-control": "private, no-store", "x-content-type-options":"nosniff" };
const fail = (status:number,error:string)=>NextResponse.json({error},{status,headers});
export async function POST(req:NextRequest) {
  const host=req.headers.get("host")||"", origin=req.headers.get("origin");
  if (!deployedZone(host) || (origin && origin !== "https://"+host))
    return fail(403,"Откройте демо по ссылке из приглашения.");
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415,"Неверный формат запроса.");
  const body=await req.text();
  if (body.length>=64000) return fail(413,"Слишком большой запрос.");
  try {
    const upstreamResponse=await fetch(upstream,{
      method:"POST",body,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(24500),
      headers:{
        "Content-Type":"application/json",
        "x-para-host":host,
        "x-para-client":req.headers.get("x-real-ip")||"unknown",
        "x-para-device":req.cookies.get("para_device")?.value||"",
        "x-para-session":req.cookies.get("urok")?.value||"",
        "x-para-chooser":req.cookies.get("para_chooser")?.value||"",
      }
    });
    if (upstreamResponse.status>=500 || !upstreamResponse.headers.get("x-para-response"))
      return fail(503,"Сервер временно недоступен. Повторите запрос.");
    const r=NextResponse.json(await upstreamResponse.json(),{status:upstreamResponse.status,headers});
    for(const key of ["urok","para_chooser","para_device"]){
      const token=upstreamResponse.headers.get("x-para-cookie-"+key.replace("_","-"));
      if(token==="delete") r.cookies.delete(key);
      else if(key==="para_device"){
        if(token&&/^[0-9a-f-]{36}\.[a-zA-Z0-9_-]{32}$/.test(token))r.cookies.set(key,token,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:43200})
      }
      else if(token && /^[a-zA-Z0-9_-]{32}$/.test(token))
        r.cookies.set(key,token,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:43200});
    }
    return r;
  } catch {
    return fail(503,"Не удалось связаться с сервером. Повторите запрос.");
  }
}
