import { ok, str, num, type DB } from "./db";
import {
  templates,
  art,
  blockTitles,
  type Site,
  type Block,
  type Theme,
  type BlockKind,
} from "./site";
import { formats } from "./shared";
function enumOf<T extends string>(value: any, options: readonly T[]): T {
  ok(
    typeof value === "string" && options.includes(value as T),
    "Проверьте параметры страницы",
    400,
  );
  return value as T;
}
const txt = (v: unknown, n = 120) => str(v, n, true);
function pic(image: unknown) {
  const s = txt(image, 48);
  ok(
    Object.hasOwn(art, s) ||
      /^pic:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s),
    "Укажите изображение из библиотеки",
    400,
  );
  return s;
}
export async function parseSite(d: DB, teacher: string, x: any): Promise<Site> {
  ok(
    x &&
      x.links &&
      Array.isArray(x.blocks) &&
      x.blocks.length >= 2 &&
      x.blocks.length <= 16,
    "На странице должно быть от 2 до 16 блоков",
    400,
  );
  const blocks: Block[] = x.blocks.map((b: any) => {
    ok(
      b &&
        Array.isArray(b.items) &&
        b.items.length <= 10 &&
        /^[a-zA-Z0-9_-]{1,48}$/.test(b.id),
      "Проверьте содержимое блока",
      400,
    );
    const kind = enumOf(b.kind, Object.keys(blockTitles) as BlockKind[]);
    return {
      id: str(b.id, 48),
      kind,
      visible: b.visible === true,
      title: txt(b.title, 140),
      text: txt(b.text, 2400),
      image: pic(b.image),
      items:
        kind === "faq"
          ? b.items.map((i: any) => ({
              title: txt(i?.title, 180),
              text: txt(i?.text, 1000),
            }))
          : [],
    };
  });
  ok(
    new Set(blocks.map((b) => b.id)).size === blocks.length &&
      blocks[0].kind === "hero" &&
      blocks.at(-1)?.kind === "contact" &&
      blocks[0].visible &&
      blocks.at(-1)?.visible,
    "Сохраните обложку в начале и запись в конце",
    400,
  );
  for (const kind of ["hero", "lesson", "contact"])
    ok(
      blocks.filter((b) => b.kind === kind).length <= 1,
      "Блоки страницы повторяются",
      400,
    );
  const image = pic(x.image);
  const images = [
    ...new Set(
      [image, ...blocks.map((b) => b.image)]
        .filter((v) => v.startsWith("pic:"))
        .map((v) => v.slice(4)),
    ),
  ];
  if (images.length)
    ok(
      (
        await d.rows(
          "select id from portraits where teacher=$1 and id=any($2::uuid[])",
          [teacher, images],
        )
      ).length === images.length,
      "Загрузите фото в свой аккаунт",
      403,
    );
  return {
    name: txt(x.name, 65),
    slug: txt(x.slug, 40),
    subject: txt(x.subject, 80),
    cta: txt(x.cta, 48),
    links: {
      telegram: txt(x.links.telegram, 400),
      vk: txt(x.links.vk, 400),
      max: txt(x.links.max, 400),
    },
    image,
    blocks,
    theme: enumOf(x.theme, Object.keys(templates) as Theme[]),
    font: enumOf(x.font, ["book", "sans"] as const),
    color: enumOf(x.color, ["auto", "pine", "cherry", "cobalt"] as const),
    align: enumOf(x.align, ["split", "center"] as const),
    price: num(x.price, 0, 100000),
    minutes: num(x.minutes, 0, 240),
    format: enumOf(x.format, formats as Site["format"][]),
    booking: x.booking === true,
  };
}
