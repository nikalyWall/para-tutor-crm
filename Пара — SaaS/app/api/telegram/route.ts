import type { NextRequest } from "next/server";
import { botReady, env, same, tx, Problem } from "../../../lib/db";
import { update } from "../../../lib/bot";
import { telegram } from "../../../lib/notices";
import { failure, json, readJSON } from "../../../lib/http";
export async function POST(req: NextRequest) {
  if (
    !botReady() ||
    !same(
      req.headers.get("x-telegram-bot-api-secret-token"),
      env.BOT_WEBHOOK_SECRET,
    )
  )
    return json({ ok: false }, 404);
  try {
    const input = await readJSON(req, 1024 * 1024);
    await tx((d) => update(d, input));
    if (input.callback_query?.id)
      await telegram("answerCallbackQuery", {
        callback_query_id: input.callback_query.id,
      }).catch(() => {});
    return json({ ok: true });
  } catch (e) {
    if (e instanceof Problem) return json({ ok: true });
    return failure(e);
  }
}
