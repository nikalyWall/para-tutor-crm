import { strict as assert } from "node:assert";
import test from "node:test";
import type { OutgoingNotice } from "../lib/notices";
import { pilotSession } from "../scripts/telegram-lesson";

test("Private Telegram pilot uses a single opt-in chat and records a real request and teacher approval", async () => {
  const messages: OutgoingNotice[] = [];
  const pilot = await pilotSession(async (method, msg) => {
    assert.equal(method, "sendMessage");
    assert.equal(msg.chat_id, "711");
    for (const button of msg.reply_markup.inline_keyboard.flat()) {
      assert(
        button.callback_data && Buffer.byteLength(button.callback_data) <= 64,
      );
      assert(!button.web_app);
    }
    messages.push(msg);
  });
  let n = 1;
  const message = (text: string, id = 711, type = "private") => ({
    update_id: n++,
    message: { from: { id }, chat: { id, type }, text },
  });
  const callback = (data: string, id = 711) => ({
    update_id: n++,
    callback_query: {
      data,
      id: String(n),
      from: { id },
      message: { chat: { id, type: "private" } },
    },
  });
  const button = (prefix: string) => {
    const value = messages
      .flatMap((m) => m.reply_markup.inline_keyboard.flat())
      .findLast((b) => b.callback_data?.startsWith(prefix));
    assert(value?.callback_data, "No button for " + prefix);
    return value.callback_data;
  };
  const submit = async (u: object) => {
    assert(await pilot.receive(u));
    await pilot.tick();
  };
  try {
    const link = new URL((await pilot.state()).link!);
    assert.equal(link.pathname, "/ParaNAparu_bot");
    const start = "/start " + link.searchParams.get("start");
    assert(!(await pilot.receive(message(start, 711, "group"))));
    assert(!(await pilot.receive(message("/start invalid"))));
    assert(!(await pilot.receive(message("/start"))));
    await pilot.tick();
    assert.equal(messages.length, 0);
    await submit(message(start));
    assert(!(await pilot.receive(message(start, 712))));
    assert(!(await pilot.receive(callback("windows", 712))));
    assert(!(await pilot.state()).link);
    assert(!(await pilot.state()).opened);
    await submit(callback(button("windows")));
    await submit(callback(button("watch:")));
    const state = await pilot.state();
    assert(state.subscribed && state.opened && state.sent);
    assert.equal(
      messages.filter((m) => m.text.includes("Появилось свободное время"))
        .length,
      1,
    );
    const slot = button("slot:");
    await submit(callback(slot));
    const key = button("booknow:");
    const booking = callback(key);
    await submit(booking);
    const { request } = await pilot.state();
    assert(request);
    const count = messages.length;
    await submit(booking);
    assert.equal(messages.length, count);
    await submit(callback(key));
    assert(messages.at(-1)?.text.includes("уже занято"));
    assert.equal((await pilot.state()).request, request);
    assert(!(await pilot.accept("stale")));
    assert(await pilot.accept(request));
    await pilot.tick();
    assert(!(await pilot.accept(request)));
    assert.equal((await pilot.state()).stage, "planned");
    await submit(callback(button("yes:")));
    assert.equal((await pilot.state()).stage, "confirmed");
    await submit(message("/stop"));
    assert(!(await pilot.state()).subscribed);
  } finally {
    await pilot.close();
  }
});
