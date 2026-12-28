import type { Plan } from "./plans";
export const templates = {
  paper: {
    name: "Тетрадь",
    label: "Тёплая бумага",
    paper: "#f7f5eb",
    ink: "#193e33",
    accent: "#235b49",
    image: "study",
    font: "book",
  },
  glass: {
    name: "Стекло",
    label: "Тёмный графит",
    paper: "#15161a",
    ink: "#f2f3f6",
    accent: "#b0cffc",
    image: "kitten",
    font: "sans",
  },
  atlas: {
    name: "Атлас",
    label: "Синий атлас",
    paper: "#e9f0fd",
    ink: "#142744",
    accent: "#1a44ba",
    image: "geometry",
    font: "sans",
  },
  bloom: {
    name: "Сад",
    label: "Цветущий сад",
    paper: "#fbefe8",
    ink: "#502a35",
    accent: "#89334f",
    image: "bloom",
    font: "book",
  },
} as const;
export const art = {
  study: { src: "/study.svg", label: "Учёба" },
  kitten: { pose: "curious", label: "Котёнок" },
  happy: { pose: "happy", label: "Котёнок машет лапой" },
  geometry: { src: "/geometry.svg", label: "Геометрия" },
  bloom: { src: "/bloom.webp", label: "Цветы" },
  cat: { pose: "reading", label: "Чтение" },
  pencils: { src: "/pencils.webp", label: "Карандаши" },
  none: { src: "", label: "Без картинки" },
} as const;
export const blockTitles = {
  hero: "Обложка",
  about: "О себе",
  lesson: "Занятия и цена",
  faq: "Вопросы",
  quote: "Отзыв",
  text: "Текст",
  photo: "Иллюстрация",
  contact: "Запись",
} as const;
export const channels = {
  telegram: "Telegram",
  max: "MAX",
  vk: "ВКонтакте",
} as const;
export type BlockKind = keyof typeof blockTitles;
export type Block = {
  id: string;
  kind: BlockKind;
  visible: boolean;
  title: string;
  text: string;
  image: keyof typeof art | string;
  items: { title: string; text: string }[];
};
export type Channel = keyof typeof channels;
export type Theme = keyof typeof templates;
export type Site = {
  name: string;
  subject: string;
  slug: string;
  image: string;
  theme: Theme;
  font: "book" | "sans";
  align: "split" | "center";
  color: "auto" | "pine" | "cherry" | "cobalt";
  price: number;
  minutes: number;
  format: "Онлайн" | "У репетитора" | "Онлайн или у репетитора";
  cta: string;
  links: Record<Channel, string>;
  booking: boolean;
  blocks: Block[];
};
export type Space = {
  email: string;
  teacher: string;
  plan: Plan;
  requested: Plan | null;
  pilot: boolean;
  revision: number;
  draft: Site;
  published: number | null;
  slug: string | null;
  releases: { revision: number; created: string; title: string }[];
  botReady: boolean;
  linked: boolean;
};
export function block(kind: BlockKind, id: string): Block {
  const basic = {
    id,
    kind,
    visible: true,
    title: "",
    text: "",
    image: "study",
    items: [],
  };
  switch (kind) {
    case "hero":
      return {
        ...basic,
        title: "Разберёмся вместе",
        text: "Объясню сложное на знакомых примерах. На первой встрече обсудим вашу цель и составим план занятий.",
      };
    case "about":
      return {
        ...basic,
        title: "Как я преподаю",
        text: "Начинаем с того, что уже получается. Затем разбираем новую тему по шагам и пробуем решить задачу самостоятельно. В конце урока записываем, что стоит повторить.",
      };
    case "lesson":
      return {
        ...basic,
        title: "Индивидуальные занятия",
        text: "Подберём удобное время и темп. После встречи вы получите задание с разбором.",
      };
    case "faq":
      return {
        ...basic,
        title: "Частые вопросы",
        items: [
          {
            title: "Что подготовить к первой встрече?",
            text: "Возьмите тетрадь и примеры заданий, которые вызывают вопросы.",
          },
          {
            title: "Как перенести занятие?",
            text: "Напишите мне заранее, и мы подберём другое время.",
          },
        ],
      };
    case "quote":
      return { ...basic };
    case "photo":
      return { ...basic, image: "cat" };
    case "text":
      return { ...basic, title: "Программа занятий" };
    case "contact":
      return {
        ...basic,
        title: "Договоримся об уроке?",
        text: "Напишите, чему вы хотите научиться и когда вам удобно заниматься.",
      };
  }
}
export function makeSite(
  name = "",
  subject = "Математика",
  theme: Theme = "paper",
): Site {
  const blocks = (["hero", "about", "lesson", "faq", "contact"] as const).map(
    (kind) => block(kind, kind),
  );
  blocks[0].title =
    subject === "Математика" ? "Математика без спешки" : "Разберёмся вместе";
  return {
    name,
    subject,
    slug: "",
    image: templates[theme].image,
    theme,
    font: templates[theme].font,
    color: "auto",
    align: theme === "glass" ? "center" : "split",
    price: 1500,
    minutes: 60,
    format: "Онлайн",
    cta: "Записаться на урок",
    links: { telegram: "", max: "", vk: "" },
    booking: false,
    blocks,
  };
}
export function withTemplate(s: Site, theme: Theme): Site {
  const tpl = templates[theme];
  return {
    ...s,
    theme,
    font: tpl.font,
    image: s.image.startsWith("pic:") ? s.image : tpl.image,
    color: "auto",
    align: theme === "glass" ? "center" : "split",
  };
}
export function slugify(s: string) {
  const ru: Record<string, string> = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "yo",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "h",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "sch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya",
  };
  return Array.from(s.trim().toLowerCase(), (c) => ru[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}
export function messenger(key: Channel, raw: string) {
  const s = raw.trim();
  const hosts = {
    telegram: ["t.me"],
    max: ["max.ru"],
    vk: ["vk.com", "vk.ru", "m.vk.com", "vk.me"],
  };
  if (!s || /[\s\\\u0000-\u001f]/.test(s)) return "";
  const nick =
    key === "telegram"
      ? /^@?[a-zA-Z0-9_]{5,32}$/
      : key === "vk"
        ? /^@?[a-zA-Z0-9_.-]{3,80}$/
        : null;
  const path = nick?.test(s)
    ? "https://" + hosts[key][0] + "/" + s.replace(/^@/, "")
    : s.startsWith("https://")
      ? s
      : "https://" + s;
  try {
    const url = new URL(path);
    if (
      url.protocol !== "https:" ||
      !hosts[key].includes(url.hostname) ||
      url.port ||
      url.username ||
      url.password ||
      url.pathname.length < 2
    )
      return "";
    return url.href;
  } catch {
    return "";
  }
}
export function contactLinks(s: Site) {
  return (Object.keys(channels) as Channel[])
    .map((key) => ({
      key,
      label: channels[key],
      url: messenger(key, s.links[key]),
    }))
    .filter((l) => !!l.url);
}
export function publicationError(s: Site, plan: Plan) {
  if (s.name.trim().length < 2) return "Укажите имя на обложке";
  if (!s.subject.trim() || !s.blocks[0].title.trim() || !s.cta.trim())
    return "Заполните предмет, заголовок и текст кнопки на обложке";
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s.slug))
    return "Укажите адрес из 3–40 латинских букв, цифр или дефисов";
  for (const key of Object.keys(channels) as Channel[])
    if (s.links[key] && !messenger(key, s.links[key]))
      return "Проверьте ссылку на " + channels[key];
  if (!contactLinks(s).length && !(plan !== "site" && s.booking))
    return "Добавьте ссылку на Telegram, MAX или ВКонтакте в разделе «Запись»";
  if (
    !Number.isInteger(s.price) ||
    s.price <= 0 ||
    s.price > 100000 ||
    !Number.isInteger(s.minutes) ||
    s.minutes < 15 ||
    s.minutes > 240
  )
    return "Укажите цену от 1 до 100 000 ₽ и длительность от 15 до 240 минут";
  for (const b of s.blocks)
    if (b.visible) {
      if (b.kind === "quote" && (!b.text.trim() || !b.title.trim()))
        return "Заполните отзыв и имя автора или скройте блок";
      if (
        b.kind === "faq" &&
        (!b.items.length ||
          b.items.some((i) => !i.title.trim() || !i.text.trim()))
      )
        return "Укажите вопросы и ответы или скройте блок";
      if (b.kind === "text" && !b.text.trim())
        return "Заполните текстовый блок или скройте его";
      if (b.kind === "photo" && b.image === "none")
        return "Добавьте иллюстрацию или скройте блок";
      if (!["photo", "quote"].includes(b.kind) && !b.title.trim())
        return "Заполните заголовок блока «" + blockTitles[b.kind] + "»";
    }
  return "";
}
