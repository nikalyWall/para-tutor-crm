"use client";
import { useRef, useState } from "react";
import {
  ImagePlus,
  Check,
  Trash2,
  Plus,
  ChevronRight,
  GripVertical,
  Eye,
  EyeOff,
  ArrowLeft,
  Upload,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  type Site,
  type Theme,
  art,
  templates,
  channels,
  type Channel,
  messenger,
  slugify,
  type BlockKind,
  blockTitles,
  block,
} from "../lib/site";
import { cost, formats, money } from "../lib/shared";
import { type Plan } from "../lib/plans";
import { Field, Alert } from "./Basics";
import { SiteArt } from "./SiteArt";
import { message } from "../lib/client";

export type Tab = "blocks" | "theme" | "contact" | "publish";
type Props = {
  site: Site;
  select: (id: string) => void;
  selected: string;
  change: (site: Site, group?: string) => void;
  move: (id: string, delta: number) => void;
  tab: Tab;
  plan: Plan;
  signed: boolean;
  register: () => void;
  upgrade: () => void;
};
function Images({
  value,
  update,
  signed,
  register,
}: {
  value: string;
  update: (s: string) => void;
  signed: boolean;
  register: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const latest = useRef(update);
  latest.current = update;
  const [busy, set] = useState(false),
    [error, warn] = useState("");
  async function upload(pic: File) {
    set(true);
    warn("");
    try {
      if (pic.size > 6 * 1024 * 1024)
        throw new Error("Выберите фото размером до 6 МБ");
      const r = await fetch("/api/portrait", {
        method: "POST",
        headers: { "Content-Type": pic.type },
        body: pic,
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      if (file.current) latest.current(body.image);
    } catch (e) {
      warn(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <div className="w-stack ed-images">
      <div className="w-label">Иллюстрация или фото</div>
      <div className="ed-grid-art">
        {Object.entries(art).map(([k, { label: name }]) => (
          <button
            key={k}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={value === k}
            onClick={() => update(k)}
          >
            {k === "none" ? "Нет" : <SiteArt image={k} preview />}
          </button>
        ))}
        {value.startsWith("pic:") && (
          <button
            type="button"
            aria-label="Ваше фото"
            aria-pressed="true"
            disabled
          >
            <SiteArt image={value} preview />
          </button>
        )}
      </div>
      <button
        type="button"
        className="w-button"
        disabled={busy}
        onClick={() => (signed ? file.current?.click() : register())}
      >
        <Upload />
        {busy
          ? "Загружаем…"
          : signed
            ? "Загрузить фото"
            : "Войти для загрузки фото"}
      </button>
      <input
        hidden
        type="file"
        ref={file}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
      <p className="w-hint">JPEG, PNG или WebP до 6 МБ</p>
      <Alert error={error} />
    </div>
  );
}
export function Inspector({
  site: s,
  select,
  selected,
  change,
  move,
  tab,
  plan,
  signed,
  register,
  upgrade,
}: Props) {
  const [adding, add] = useState(false);
  const [over, hover] = useState("");
  const from = useRef("");
  const patch = (diff: Partial<Site>, key = "") =>
    change({ ...s, ...diff }, key);
  const selectedBlock = s.blocks.find((b) => b.id === selected);
  const parts = s.blocks;
  const last = parts.length - 1;
  const b = tab === "contact" ? parts[last] : selectedBlock;
  function edit(part: Partial<(typeof parts)[number]>, key = "") {
    if (!b) return;
    patch(
      { blocks: parts.map((p) => (p.id === b.id ? { ...p, ...part } : p)) },
      key ? b.id + key : "",
    );
  }
  function addBlock(kind: BlockKind) {
    const item = block(kind, crypto.randomUUID());
    patch({ blocks: [...parts.slice(0, -1), item, parts[last]] });
    add(false);
    select(item.id);
  }
  if (tab === "theme")
    return (
      <div className="w-stack">
        <div className="ed-section">
          <h2>Оформление</h2>
          <p className="w-hint">Смена стиля сохранит ваш текст и фото</p>
        </div>
        <div className="ed-themes">
          {(
            Object.entries(templates) as [Theme, (typeof templates)[Theme]][]
          ).map(([key, t]) => (
            <button
              type="button"
              key={key}
              aria-label={t.name}
              aria-pressed={key === s.theme}
              onClick={() =>
                patch({
                  theme: key,
                  color: "auto",
                  font: t.font,
                  image: s.image.startsWith("pic:") ? s.image : t.image,
                  align: key === "glass" ? "center" : "split",
                })
              }
            >
              <span
                aria-hidden="true"
                style={{
                  background: t.paper,
                  color: t.ink,
                  fontFamily: t.font === "book" ? "Georgia,serif" : "inherit",
                }}
              >
                Аа
                <SiteArt image={t.image} preview />
              </span>
              <span>
                {t.name}
                {key === s.theme && <Check />}
              </span>
            </button>
          ))}
        </div>
        <div className="w-label">
          Заголовки
          <div className="ed-segment">
            {(["book", "sans"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={s.font === k}
                type="button"
                onClick={() => patch({ font: k })}
                style={
                  k === "book"
                    ? { fontFamily: "Georgia,serif", fontSize: 16 }
                    : {}
                }
              >
                {k === "book" ? "Книжные" : "Простые"}
              </button>
            ))}
          </div>
        </div>
        <div className="w-label">
          Обложка
          <div className="ed-segment">
            {(["split", "center"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={s.align === k}
                onClick={() => patch({ align: k })}
              >
                {k === "split" ? "Рядом с фото" : "По центру"}
              </button>
            ))}
          </div>
        </div>
        <label className="w-label">
          Цвет кнопок
          <select
            className="w-input"
            value={s.color}
            onChange={(e) => patch({ color: e.target.value as Site["color"] })}
          >
            <option value="auto">Как в шаблоне</option>
            <option value="pine">Хвоя</option>
            <option value="cobalt">Кобальт</option>
            <option value="cherry">Вишня</option>
          </select>
        </label>
      </div>
    );
  if (!b)
    return (
      <div className="w-stack">
        <div className="ed-section">
          <h2>Блоки страницы</h2>
          <p className="w-hint">
            Выберите блок для редактирования или перетащите его на новое место
          </p>
        </div>
        <div className="ed-blocks">
          {parts.map((item, i) => {
            const fixed = !i || i === last;
            return (
              <div
                key={item.id}
                className="ed-block"
                data-hover={item.id === over}
                draggable={!fixed}
                onDragStart={(e) => {
                  from.current = item.id;
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", item.id);
                }}
                onDragOver={(e) => {
                  if (!fixed && from.current) {
                    e.preventDefault();
                    hover(item.id);
                  }
                }}
                onDragEnd={() => {
                  hover("");
                  from.current = "";
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!fixed && from.current)
                    move(
                      from.current,
                      i - parts.findIndex((p) => p.id === from.current),
                    );
                  hover("");
                  from.current = "";
                }}
              >
                {!fixed && <GripVertical className="ed-drag" aria-hidden />}
                <button
                  type="button"
                  className="ed-pick"
                  onClick={() => select(item.id)}
                >
                  <b>{blockTitles[item.kind]}</b>
                  <span>
                    {item.visible ? item.title || "Заполнить блок" : "Скрыт"}
                  </span>
                </button>
                {!fixed && (
                  <button
                    type="button"
                    className="w-icon"
                    onClick={() =>
                      patch({
                        blocks: parts.map((v) =>
                          v.id === item.id ? { ...v, visible: !v.visible } : v,
                        ),
                      })
                    }
                    aria-label={
                      (item.visible ? "Скрыть" : "Показать") +
                      " блок «" +
                      blockTitles[item.kind] +
                      "»"
                    }
                  >
                    {item.visible ? <Eye /> : <EyeOff />}
                  </button>
                )}
                <ChevronRight aria-hidden />
              </div>
            );
          })}
        </div>
        {!adding ? (
          <button
            type="button"
            disabled={parts.length >= 16}
            className="w-button"
            onClick={() => add(true)}
          >
            <Plus />
            {parts.length >= 16 ? "Максимум 16 блоков" : "Добавить блок"}
          </button>
        ) : (
          <div className="ed-library">
            <div className="w-flex spread">
              <h3>Добавить блок</h3>
              <button
                type="button"
                onClick={() => add(false)}
                className="w-link"
              >
                Свернуть
              </button>
            </div>
            {(
              [
                "about",
                "text",
                "photo",
                "lesson",
                "faq",
                "quote",
              ] as BlockKind[]
            )
              .filter((k) => k !== "lesson" || !parts.some((p) => p.kind === k))
              .map((k) => (
                <button key={k} type="button" onClick={() => addBlock(k)}>
                  {k === "photo" ? <ImagePlus /> : <Plus />}
                  {blockTitles[k]}
                </button>
              ))}
          </div>
        )}
      </div>
    );
  const index = parts.indexOf(b);
  const fixed = index === 0 || index === last;
  function setItem(i: number, k: "title" | "text", val: string) {
    edit(
      { items: b!.items.map((v, j) => (j === i ? { ...v, [k]: val } : v)) },
      "faq" + i + k,
    );
  }
  return (
    <div className="w-stack" key={b.id}>
      <div className="ed-section">
        {tab !== "contact" && (
          <button type="button" className="ed-back" onClick={() => select("")}>
            <ArrowLeft />
            Все блоки
          </button>
        )}
        <div className="w-flex spread">
          <h2>{blockTitles[b.kind]}</h2>
          {!fixed && (
            <div className="ed-arrows">
              <button
                type="button"
                aria-label="Выше"
                className="w-icon"
                disabled={index < 2}
                onClick={() => move(b.id, -1)}
              >
                <ArrowUp />
              </button>
              <button
                type="button"
                aria-label="Ниже"
                className="w-icon"
                disabled={index >= last - 1}
                onClick={() => move(b.id, 1)}
              >
                <ArrowDown />
              </button>
            </div>
          )}
        </div>
      </div>
      {!fixed && !b.visible && (
        <button className="w-button" onClick={() => edit({ visible: true })}>
          Блок скрыт · Показать
        </button>
      )}
      {b.kind === "hero" && (
        <>
          <Field
            title="Ваше имя"
            autoComplete="name"
            value={s.name}
            placeholder="Анна Белова"
            maxLength={65}
            onChange={(e) =>
              patch(
                {
                  name: e.target.value,
                  slug:
                    !s.slug || s.slug === slugify(s.name)
                      ? slugify(e.target.value)
                      : s.slug,
                },
                "name",
              )
            }
          />
          <Field
            title="Предмет"
            value={s.subject}
            maxLength={80}
            onChange={(e) => {
              const subject = e.target.value;
              const title =
                b.title === s.subject + " без спешки"
                  ? subject + " без спешки"
                  : b.title;
              patch(
                { subject, blocks: [{ ...b, title }, ...parts.slice(1)] },
                "subject",
              );
            }}
          />
        </>
      )}
      <Field
        title={
          b.kind === "quote"
            ? "Автор отзыва"
            : b.kind === "photo"
              ? "Подпись к фото"
              : "Заголовок"
        }
        value={b.title}
        maxLength={140}
        onChange={(e) => edit({ title: e.target.value }, "title")}
      />
      {!["photo", "faq"].includes(b.kind) && (
        <label className="w-label">
          {b.kind === "quote" ? "Отзыв" : "Текст"}
          <textarea
            rows={b.kind === "hero" ? 4 : 6}
            className="w-input"
            value={b.text}
            maxLength={2400}
            onChange={(e) => edit({ text: e.target.value }, "text")}
          />
        </label>
      )}
      {b.kind === "hero" && (
        <Field
          title="Текст кнопки"
          value={s.cta}
          maxLength={48}
          onChange={(e) => patch({ cta: e.target.value }, "cta")}
        />
      )}
      {(b.kind === "hero" || b.kind === "photo") && (
        <Images
          signed={signed}
          register={register}
          value={b.kind === "hero" ? s.image : b.image}
          update={(value) =>
            b.kind === "hero" ? patch({ image: value }) : edit({ image: value })
          }
        />
      )}
      {b.kind === "lesson" && <LessonInputs s={s} patch={patch} />}
      {b.kind === "faq" && (
        <>
          {b.items.map((item, i) => (
            <div className="w-stack ed-faq" key={i}>
              <Field
                title={"Вопрос " + (i + 1)}
                value={item.title}
                maxLength={180}
                onChange={(e) => setItem(i, "title", e.target.value)}
              />
              <label className="w-label">
                Ответ
                <textarea
                  className="w-input"
                  rows={3}
                  value={item.text}
                  maxLength={1000}
                  onChange={(e) => setItem(i, "text", e.target.value)}
                />
              </label>
              <button
                type="button"
                className="w-link"
                onClick={() =>
                  edit({ items: b.items.filter((_, j) => j !== i) })
                }
              >
                Убрать вопрос
              </button>
            </div>
          ))}
          <button
            type="button"
            className="w-button"
            disabled={b.items.length >= 10}
            onClick={() =>
              edit({ items: [...b.items, { title: "", text: "" }] })
            }
          >
            <Plus />
            Ещё вопрос
          </button>
        </>
      )}
      {b.kind === "contact" && (
        <>
          <p className="w-hint">
            Заполните только нужные каналы. Если оставить одну ссылку и
            выключить календарь, кнопка откроет переписку сразу.
          </p>
          {(Object.keys(channels) as Channel[]).map((key) => (
            <div className="ed-section" key={key}>
              <Field
                title={channels[key]}
                value={s.links[key]}
                maxLength={400}
                placeholder={
                  {
                    telegram: "@username",
                    max: "https://max.ru/u/…",
                    vk: "https://vk.com/…",
                  }[key]
                }
                onChange={(e) =>
                  patch({ links: { ...s.links, [key]: e.target.value } }, key)
                }
              />
              {s.links[key] && !messenger(key, s.links[key]) && (
                <span className="w-hint">Проверьте адрес профиля</span>
              )}
            </div>
          ))}
          <div className="ed-faq w-stack">
            <h3>Запись по времени</h3>
            {plan === "site" ? (
              <>
                <p className="w-hint">
                  В тарифах с CRM можно показать на сайте свободные часы и
                  получать заявки в расписание.
                </p>
                <button className="w-button" type="button" onClick={upgrade}>
                  Посмотреть тарифы
                </button>
              </>
            ) : (
              <>
                <label className="w-check">
                  <input
                    type="checkbox"
                    checked={s.booking}
                    onChange={(e) => patch({ booking: e.target.checked })}
                  />
                  Показывать календарь
                </label>
                {s.booking && (
                  <>
                    <p className="w-hint">
                      Заявка займёт время на 30 минут. Подтвердите её в CRM.
                    </p>
                    <LessonInputs s={s} patch={patch} />
                    {signed && (
                      <a href="/cabinet/crm#settings" className="w-link">
                        Рабочие часы и перерывы
                      </a>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
      {!fixed && (
        <div className="w-flex wrap ed-faq">
          <button
            className="w-button"
            type="button"
            onClick={() => edit({ visible: !b.visible })}
          >
            {b.visible ? <EyeOff /> : <Eye />}
            {b.visible ? "Скрыть" : "Показать"}
          </button>
          <button
            className="w-button danger"
            type="button"
            onClick={() => {
              patch({ blocks: parts.filter((v) => v.id !== b.id) });
              select("");
            }}
          >
            <Trash2 />
            Удалить
          </button>
        </div>
      )}
    </div>
  );
}
function LessonInputs({
  s,
  patch,
}: {
  s: Site;
  patch: (diff: Partial<Site>, key?: string) => void;
}) {
  return (
    <>
      <label className="w-label">
        Формат
        <select
          value={s.format}
          onChange={(e) => patch({ format: e.target.value as Site["format"] })}
          className="w-input"
        >
          {formats.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <div className="w-row">
        <Field
          type="number"
          title="Ставка, ₽/час"
          min={1}
          max={100000}
          value={s.price || ""}
          onChange={(e) =>
            patch(
              {
                price: Math.max(
                  0,
                  Math.min(100000, Math.round(+e.target.value)),
                ),
              },
              "price",
            )
          }
        />
        <Field
          type="number"
          title="Длина, мин"
          min={15}
          max={240}
          value={s.minutes || ""}
          onChange={(e) =>
            patch(
              {
                minutes: Math.max(
                  0,
                  Math.min(240, Math.round(+e.target.value)),
                ),
              },
              "minutes",
            )
          }
        />
      </div>
      <p className="w-hint">
        {money(cost(s.price * 100, s.minutes))} за занятие. Условия применятся к
        новым урокам после публикации.
      </p>
    </>
  );
}
