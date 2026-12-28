import test from "node:test";
import assert from "node:assert/strict";
import {
  makeSite,
  slugify,
  messenger,
  contactLinks,
  publicationError,
  withTemplate,
} from "../lib/site";
import { planIds, entitled } from "../lib/plans";
import { provider, priceMinor } from "../lib/billing";
import { parseSite } from "../lib/validate";
import type { DB } from "../lib/db";
import {
  cost,
  profile,
  fits,
  meetingOptions,
  publicProfile,
} from "../lib/shared";
import { DateTime } from "luxon";
import { attendanceFor } from "../lib/diary";

test("Функции и месячные цены тарифов", () => {
  assert.deepEqual(planIds.map(priceMinor), [99000, 199000, 499000]);
  assert.equal(provider, null);
  for (const plan of planIds) {
    assert.ok(entitled(plan, "editor"));
    for (const f of ["booking", "crm"] as const)
      assert.equal(entitled(plan, f), plan !== "site");
    for (const f of ["bot", "pwa", "portal"] as const)
      assert.equal(entitled(plan, f), plan === "full");
  }
});
test("Ссылки на три канала записи", () => {
  assert.equal(
    messenger("telegram", "@teacher_math"),
    "https://t.me/teacher_math",
  );
  assert.equal(
    messenger("max", "https://max.ru/u/teacher"),
    "https://max.ru/u/teacher",
  );
  assert.equal(messenger("vk", "teacher"), "https://vk.com/teacher");
  assert.equal(messenger("vk", "vk.ru/teacher"), "https://vk.ru/teacher");
  assert.equal(messenger("vk", "https://t.me/teacher"), "");
  assert.equal(messenger("max", "https://max.ru/"), "");
  assert.equal(messenger("telegram", "Вася Иванов"), "");
  assert.equal(slugify(" Наталья Ёлкина "), "natalya-yolkina");
});
test("Черновик можно сохранять до заполнения ссылки. Для публикации нужен способ записи", async () => {
  const draft = makeSite("Елена Петрова", "Французский");
  draft.slug = slugify(draft.name);
  assert.deepEqual(await parseSite({} as DB, "id", draft), draft);
  assert.ok(publicationError(draft, "site"));
  draft.booking = true;
  assert.ok(publicationError(draft, "site"));
  assert.equal(publicationError(draft, "crm"), "");
  draft.links.telegram = "@francais";
  assert.equal(publicationError(draft, "site"), "");
  assert.equal(contactLinks(draft).length, 1);
  const changed = withTemplate(draft, "glass");
  assert.equal(changed.blocks, draft.blocks);
  assert.equal(changed.name, draft.name);
  assert.equal(changed.links, draft.links);
  draft.blocks[0].visible = false;
  await assert.rejects(parseSite({} as DB, "id", draft));
});
test("Цена зависит от фактических минут, а рабочее время учитывает перерыв", () => {
  assert.equal(cost(150000, 90), 225000);
  assert.equal(cost(150000, 45), 112500);
  const day = DateTime.fromISO("2026-12-29T12:00:00", {
    zone: "Europe/Moscow",
  });
  assert.ok(fits(profile, day, 60));
  assert.equal(fits(profile, day, 90), false);
  assert.equal(fits({ ...profile, off: ["2026-12-29"] }, day, 60), false);
  assert.deepEqual(meetingOptions("Онлайн или у репетитора"), [
    "online",
    "in_person",
  ]);
  const safe = publicProfile({
    ...profile,
    address: "Непубличный адрес",
    place: "Непубличная ссылка",
  });
  assert.ok(!("address" in safe || "place" in safe));
});
test("Без отметки не означает пропуск", () => {
  const items = ["planned", "absent", "done"].map((status, i) => ({
    id: String(i),
    status,
    subject: "Физика",
    minutes: 60,
    reply: "yes",
    fact: i === 2 ? 50 : 0,
    proposal: "",
    begins: "2026-12-10T12:00:00Z",
    ends: "2026-12-10T13:00:00Z",
  }));
  const summary = attendanceFor(items, "Europe/Moscow", "2026-12");
  assert.deepEqual(
    [summary.done, summary.waiting, summary.missed, summary.minutes],
    [1, 1, 1, 50],
  );
});
