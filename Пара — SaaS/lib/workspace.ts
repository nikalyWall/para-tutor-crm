import { type DB, ok, str, botReady, pilotMode, Problem, num } from "./db";
import { requireConfirmation, recordConfirmation } from "./confirmations";
import { entitled } from "./plans";
import { publicationError, type Site, type Space } from "./site";
import { parseSite } from "./validate";
import { person } from "./schedule";
import { IANAZone } from "luxon";
import { settings } from "./actions";

export async function space(d: DB, id: string): Promise<Space> {
  const w = await d.one(
    `select w.teacher,w.email,w.plan,w.requested_plan requested,w.draft,w.revision,
  w.published_revision published,case when w.published is not null then p.slug end slug,p.chat is not null linked
  from workspaces w join people p on p.id=w.teacher where w.teacher=$1`,
    [id],
  );
  ok(w, "Войдите заново", 401);
  const releases = await d.rows(
    "select revision,created_at created,snapshot->'blocks'->0->>'title' title from releases where teacher=$1 order by revision desc limit 12",
    [id],
  );
  return {
    ...w,
    pilot: pilotMode,
    botReady: botReady(),
    releases: releases.map((r) => ({ ...r, created: r.created.toISOString() })),
  };
}
function revision(expected: any, actual: number) {
  ok(
    expected === actual,
    "Черновик изменился в другой вкладке. Сохраните копию текста и загрузите последнюю версию.",
    409,
  );
}
export async function edit(d: DB, id: string, x: any) {
  const w = await d.one(
    "select revision,draft,plan,published_revision from workspaces where teacher=$1 for update",
    [id],
  );
  ok(w);
  revision(x.revision, w.revision);
  if (x.action === "unpublish") {
    if (w.published_revision != null)
      await recordConfirmation(d, id, "publication", {
        revision: w.published_revision,
        withdrawn: true,
      });
    await d.rows(
      "update workspaces set published=null,published_revision=null,published_at=null,revision=revision+1 where teacher=$1",
      [id],
    );
    await d.rows(
      "update people set info=jsonb_set(info,'{publish}','false') where id=$1",
      [id],
    );
    return space(d, id);
  }
  if (x.action === "restore") {
    const old = await d.one(
      "select snapshot from releases where teacher=$1 and revision=$2",
      [id, num(x.version, 1, w.revision)],
    );
    ok(old, "Версия не найдена", 404);
    await d.rows(
      "update workspaces set draft=$2,revision=revision+1,changed_at=now() where teacher=$1",
      [id, old.snapshot],
    );
    return space(d, id);
  }
  if (x.action === "save") {
    const draft = await parseSite(d, id, x.draft);
    const result = await d.one(
      "update workspaces set draft=$2,revision=revision+1,changed_at=now() where teacher=$1 returning revision",
      [id, draft],
    );
    return { revision: result.revision };
  }
  ok(x.action === "publish");
  const site: Site = w.draft;
  const error = publicationError(site, w.plan);
  if (error) throw new Problem(error, 400);
  requireConfirmation(
    x.edition,
    x.distribute,
    "Разрешите публикацию выбранных данных.",
  );
  const row = await d.one(
    "insert into site_addresses(slug,teacher)values($1,$2) on conflict(slug) do update set slug=excluded.slug where site_addresses.teacher=excluded.teacher returning teacher",
    [site.slug, id],
  );
  ok(row, "Этот адрес уже занят. Измените адрес в разделе «Публикация».", 409);
  const p = await person(d, id);
  const info = {
    ...p.info,
    subject: site.subject,
    format: site.format,
    price: site.price * 100,
    minutes: site.minutes,
    publish: entitled(w.plan, "booking") && site.booking,
    place: p.info.place || "Ссылку пришлю перед занятием",
    address: p.info.address || "Адрес сообщу после подтверждения",
  };
  await d.rows("update people set name=$2,slug=$3,info=$4 where id=$1", [
    id,
    site.name,
    site.slug,
    info,
  ]);
  await d.rows(
    "insert into releases(teacher,revision,snapshot) values($1,$2,$3) on conflict do nothing",
    [id, w.revision, site],
  );
  await d.rows(
    "update workspaces set published=draft,published_revision=revision,published_at=now() where teacher=$1",
    [id],
  );
  await recordConfirmation(d, id, "publication", { revision: w.revision });
  return space(d, id);
}
export async function publicSite(d: DB, slug: string) {
  const w = await d.one(
    `select w.published,w.plan,p.slug from site_addresses a join workspaces w on w.teacher=a.teacher join people p on p.id=w.teacher where a.slug=$1 and w.published is not null`,
    [slug],
  );
  if (!w) return null;
  const s: Site = w.published;
  // Never put hidden sections, private meeting details, email, calendar or a full workspace in public page props.
  const blocks = s.blocks
    .filter((b) => b.visible)
    .map((b) => ({ ...b, image: b.kind === "photo" ? b.image : "none" }));
  const site: Site = {
    ...s,
    blocks,
    booking: entitled(w.plan, "booking") && s.booking,
  };
  return { site, slug: w.slug as string, full: entitled(w.plan, "portal") };
}
export async function updateTimetable(d: DB, id: string, x: any) {
  const me = await person(d, id);
  const p = me.info;
  ok(
    typeof x.zone === "string" && IANAZone.isValidZone(x.zone),
    "Проверьте часовой пояс",
    400,
  );
  const address =
    str(x.address || "", 300, true) || "Адрес сообщу после подтверждения";
  const place = str(x.place || "", 300, true) || "Ссылку пришлю перед занятием";
  await settings(d, me, {
    ...p,
    ...me.prefs,
    zone: x.zone,
    before: x.before || me.prefs.before.join(","),
    name: me.name,
    price: p.price / 100,
    from: x.from,
    to: x.to,
    pause: x.pause,
    resume: x.resume,
    days: x.days,
    off: x.off || "",
    address,
    place,
    remind: x.remind === true,
  });
  // Retain both private instructions if the next published format changes.
  await d.rows("update people set info=info||$2::jsonb where id=$1", [
    id,
    JSON.stringify({ address, place }),
  ]);
  return { ok: true };
}
export async function addressAvailable(d: DB, teacher: string, slug: string) {
  const r = await d.one(
    "select teacher=$2 allowed from site_addresses where slug=$1",
    [slug, teacher],
  );
  return { available: r?.allowed ?? true };
}
