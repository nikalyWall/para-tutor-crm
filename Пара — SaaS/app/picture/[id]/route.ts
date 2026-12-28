import type { NextRequest } from "next/server";
import { tx } from "../../../lib/db";
import { owner, ownerCookie } from "../../../lib/account";
import { noStore } from "../../../lib/http";
export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
    return new Response(null, { status: 404 });
  const bytes = await tx(async (d) => {
    const user = await owner(d, req.cookies.get(ownerCookie)?.value);
    const r = await d.one(
      `select p.data from portraits p join workspaces w on p.teacher=w.teacher where p.id=$1 and (
     p.teacher=$2 or w.published->>'image'=$3 or w.published->'blocks' @> $4::jsonb)`,
      [
        id,
        user,
        "pic:" + id,
        JSON.stringify([{ visible: true, kind: "photo", image: "pic:" + id }]),
      ],
    );
    return r?.data;
  });
  if (!bytes) return new Response(null, { status: 404, headers: noStore });
  return new Response(new Uint8Array(bytes), {
    headers: { ...noStore, "Content-Type": "image/webp" },
  });
}
