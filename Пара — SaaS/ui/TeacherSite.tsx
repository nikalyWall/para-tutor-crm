"use client";
import { type CSSProperties, type ReactNode, useRef } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  MoveRight,
  Pencil,
  Send,
} from "lucide-react";
import {
  art,
  blockTitles,
  templates,
  contactLinks,
  type Site,
  type Block,
} from "../lib/site";
import { DocLink } from "./Documents";
import { cost, money } from "../lib/shared";
import "./teacher-site.css";

export function picture(key: string) {
  return key.startsWith("pic:")
    ? "/picture/" + key.slice(4)
    : art[key as keyof typeof art]?.[0] || "";
}
type Props = {
  site: Site;
  mode?: "live" | "edit" | "preview";
  selected?: string;
  onSelect?: (id: string) => void;
  onMove?: (id: string, delta: number) => void;
  schedule?: ReactNode;
  full?: boolean;
};
export function TeacherSite({
  site: s,
  mode = "live",
  selected,
  onSelect,
  onMove,
  schedule,
  full,
}: Props) {
  const edit = mode === "edit",
    live = mode === "live";
  const root = useRef<HTMLDivElement>(null);
  const blocks = s.blocks.filter((b) => b.visible);
  const theme = templates[s.theme];
  const dark = s.theme === "glass";
  const colors = {
    auto: theme.accent,
    pine: dark ? "#ade6c8" : "#18553c",
    cherry: dark ? "#f9b9ba" : "#89354c",
    cobalt: dark ? "#a8cdff" : "#1747ae",
  };
  const vars = {
    "--sheet": theme.paper,
    "--type": theme.ink,
    "--highlight": colors[s.color],
    "--inverse": dark ? "#121417" : "#fff",
  } as CSSProperties;
  const links = contactLinks(s);
  const first = links[0];
  const initial =
    s.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "А";
  const target = blocks.find((b) => b.kind === "contact");
  const cover = picture(s.image);
  function jump(id?: string) {
    if (!id) return;
    if (edit) onSelect?.(id);
    const el = Array.from(
      root.current?.querySelectorAll<HTMLElement>("[data-part]") || [],
    ).find((e) => e.dataset.part === id);
    el?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function cta() {
    if (!s.booking && first && live && links.length === 1)
      return (
        <a
          className="t-primary"
          href={first.url}
          target="_blank"
          rel="noreferrer"
        >
          {s.cta} <ArrowUpRight />
        </a>
      );
    return (
      <button
        type="button"
        className="t-primary"
        onClick={() => jump(target?.id)}
      >
        {s.cta || "Записаться"}
        <MoveRight />
      </button>
    );
  }
  function content(b: Block) {
    const text = b.text && <p>{b.text}</p>;
    switch (b.kind) {
      case "hero":
        return (
          <>
            <div className="t-top">
              <div className="t-sign">
                <span>{initial}</span>
                {s.name || "Ваше имя"}
              </div>
              <div className="t-navigation">
                {blocks
                  .filter((v) =>
                    ["about", "lesson", "contact"].includes(v.kind),
                  )
                  .slice(0, 3)
                  .map((v) => (
                    <button type="button" key={v.id} onClick={() => jump(v.id)}>
                      {v.kind === "lesson" ? "Занятия" : blockTitles[v.kind]}
                    </button>
                  ))}

                {live && <DocLink id="privacy">Обработка данных</DocLink>}
                {live && full && (
                  <a href="/cabinet/learn">
                    Кабинет <ArrowUpRight />
                  </a>
                )}
              </div>
            </div>
            <div className="t-hero" data-layout={!cover ? "text" : s.align}>
              <div className="t-copy">
                <div className="t-subject">
                  {s.subject || "Ваш предмет"}
                  <i />
                  {s.format}
                </div>
                <h1>{b.title || "Заголовок страницы"}</h1>
                {text}
                {cta()}
              </div>
              {cover && (
                <div className="t-art" data-photo={s.image.startsWith("pic:")}>
                  <img
                    alt={s.image.startsWith("pic:") ? s.name : ""}
                    src={cover}
                    fetchPriority="high"
                  />
                </div>
              )}
            </div>
          </>
        );
      case "about":
      case "text":
        return (
          <div className="t-two">
            <h2>{b.title}</h2>
            <div>{text}</div>
          </div>
        );
      case "lesson":
        return (
          <div className="t-lesson">
            <div>
              <h2>{b.title}</h2>
              {text}
            </div>
            <div className="t-fee">
              <strong>{money(cost(s.price * 100, s.minutes))}</strong>
              <span>
                {s.minutes} мин · {s.format}
              </span>
              {cta()}
            </div>
          </div>
        );
      case "quote":
        return (
          <figure className="t-quote">
            <blockquote>
              {b.text ? "«" + b.text + "»" : "Добавьте текст отзыва"}
            </blockquote>
            <figcaption>{b.title}</figcaption>
          </figure>
        );
      case "faq":
        return (
          <div className="t-two">
            <h2>{b.title}</h2>
            <div>
              {b.items.map((row, i) => (
                <details key={i}>
                  <summary>
                    {row.title}
                    <ChevronDown />
                  </summary>
                  <p>{row.text}</p>
                </details>
              ))}
            </div>
          </div>
        );
      case "photo":
        return (
          <figure className="t-figure">
            {picture(b.image) && (
              <img loading="lazy" src={picture(b.image)} alt={b.title} />
            )}
            {b.title && <figcaption>{b.title}</figcaption>}
          </figure>
        );
      case "contact":
        return (
          <div className="t-end">
            <h2>{b.title}</h2>
            {text}
            {s.booking &&
              (live ? (
                schedule
              ) : (
                <div className="t-book-sample">
                  <CalendarDays /> Выбрать время занятия
                </div>
              ))}
            <div className="t-contacts">
              {links.map(({ key, label, url }) =>
                live ? (
                  <a
                    className="t-primary"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    key={key}
                  >
                    {label} <ArrowUpRight />
                  </a>
                ) : (
                  <span className="t-primary" key={key}>
                    {label} <ArrowUpRight />
                  </span>
                ),
              )}
              {!links.length && !s.booking && !live && (
                <button
                  type="button"
                  className="t-primary"
                  onClick={() => onSelect?.(b.id)}
                >
                  <Send /> Добавить мессенджер
                </button>
              )}
            </div>
          </div>
        );
    }
  }
  return (
    <div
      ref={root}
      className="teacher-page"
      style={vars}
      data-theme={s.theme}
      data-font={s.font}
      data-mode={mode}
    >
      <div className="t-inner">
        {blocks.map((b) => {
          const i = s.blocks.findIndex((z) => z.id === b.id);
          return (
            <section
              className="t-part"
              key={b.id}
              data-part={b.id}
              data-kind={b.kind}
              data-picked={edit && selected === b.id}
              onClick={
                edit
                  ? (e) => {
                      if (
                        !(e.target as HTMLElement).closest("a,button,summary")
                      )
                        onSelect?.(b.id);
                    }
                  : undefined
              }
            >
              {edit && (
                <div className="t-edit">
                  <button
                    type="button"
                    onClick={() => onSelect?.(b.id)}
                    aria-label={"Изменить блок «" + blockTitles[b.kind] + "»"}
                  >
                    <Pencil />
                    {blockTitles[b.kind]}
                  </button>
                  {i > 1 && i < s.blocks.length - 1 && (
                    <button
                      aria-label="Поднять блок"
                      type="button"
                      onClick={() => onMove?.(b.id, -1)}
                    >
                      <ArrowUp />
                    </button>
                  )}
                  {i > 0 && i < s.blocks.length - 2 && (
                    <button
                      aria-label="Опустить блок"
                      type="button"
                      onClick={() => onMove?.(b.id, 1)}
                    >
                      <ArrowDown />
                    </button>
                  )}
                </div>
              )}
              {content(b)}
            </section>
          );
        })}
        <footer className="t-bottom">
          <span>© {s.name}</span>
          {live && full && <a href="/cabinet/learn">Войти в кабинет</a>}
          {live ? (
            <a href="/">
              <img src="/mark.svg" alt="" />
              Сделано в «Паре»
            </a>
          ) : (
            <span>Сделано в «Паре»</span>
          )}
        </footer>
      </div>
    </div>
  );
}
