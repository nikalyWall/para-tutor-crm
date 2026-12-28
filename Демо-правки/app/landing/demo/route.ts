import { readFile } from "node:fs/promises";

// Keep the standalone trial local. Never serve a database-backed cabinet here.
export async function GET(request: Request) {
  const host = (request.headers.get("host") || "").split(":")[0];
  if (
    process.env.NODE_ENV !== "development" ||
    (host !== "localhost" && host !== "127.0.0.1")
  )
    return new Response(null, { status: 404 });
  try {
    const html = await readFile(
      ".tools/preview/Пара — четыре стиля.html",
      "utf8",
    );
    return new Response(html, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
