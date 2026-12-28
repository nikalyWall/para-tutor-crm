import { NextRequest, NextResponse } from "next/server";
import { Problem, ok, env } from "./db";
export const noStore = { "Cache-Control": "private, no-store, max-age=0" };
export function json(value: unknown = {}, status = 200) {
  return NextResponse.json(value ?? {}, { status, headers: noStore });
}
export function failure(e: any) {
  if (e instanceof Problem) return json({ error: e.message }, e.code);
  if (e instanceof SyntaxError)
    return json({ error: "Некорректный запрос" }, 400);
  console.error(
    "Ошибка операции конструктора",
    e?.name,
    e?.code || "",
    e?.stack?.split("\n").find((s: string) => s.trimStart().startsWith("at ")),
  );
  return json(
    { error: "Не удалось завершить действие. Попробуйте ещё раз." },
    500,
  );
}
export function sameSite(req: NextRequest) {
  const origin = env.SITE_URL;
  ok(
    origin &&
      req.headers.get("origin") === origin &&
      req.headers.get("host") === new URL(origin).host,
    "Откройте страницу по её основному адресу",
    403,
  );
}
export function setCookie(
  response: NextResponse,
  name: string,
  value: string,
  minutes: number,
) {
  response.cookies.set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: env.SITE_URL?.startsWith("https://"),
    maxAge: minutes * 60,
  });
  return response;
}
export async function read(req: NextRequest, limit: number) {
  ok(
    Number(req.headers.get("content-length") || "0") <= limit,
    "Слишком большой файл",
    413,
  );
  const reader = req.body?.getReader();
  ok(reader, "Пустой запрос", 400);
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Problem("Слишком большой файл", 413);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
export async function readJSON(req: NextRequest, limit = 384 * 1024) {
  ok(
    req.headers.get("content-type")?.split(";")[0] === "application/json",
    "Проверьте формат",
    415,
  );
  const data = JSON.parse((await read(req, limit)).toString("utf8"));
  ok(
    data && typeof data === "object" && !Array.isArray(data),
    "Нет полей формы",
    400,
  );
  return data;
}
