import { tx } from "../../../lib/db";
import { json } from "../../../lib/http";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await tx(async (d) => {
      await d.rows("select 1 from workspaces limit 0");
    });
    return json({ service: "para-studio", ok: true });
  } catch {
    return json({ service: "para-studio", ok: false }, 503);
  }
}
