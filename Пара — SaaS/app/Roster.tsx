"use client";
import { useMemo, useState, useRef } from "react";
import { CalendarPlus, ChevronRight, Search, Wallet, X } from "lucide-react";
import { Avatar, useApp } from "./common";
import { EmotionCat } from "./EmotionCat";
import { local, money } from "../lib/shared";
import {
  byStart,
  matchesSearch,
  studentDirectory,
  type StudentEntry,
} from "../lib/desk";

const groups = [
  ["all", "Все", () => true],
  ["debt", "К оплате", (s: StudentEntry) => s.due > 0],
  ["credit", "С авансом", (s: StudentEntry) => s.due < 0],
  ["pending", "Без отметки", (s: StudentEntry) => s.pending > 0],
  ["open", "Нет следующего урока", (s: StudentEntry) => !s.next],
] as const;
type Group = (typeof groups)[number][0];
const names = new Intl.Collator("ru", { sensitivity: "base", numeric: true });
export function Roster() {
  const { s, show } = useApp();
  const [query, search] = useState("");
  const [group, filter] = useState<Group>("all");
  const [order, sort] = useState("name");
  const input = useRef<HTMLInputElement>(null);
  const rows = useMemo(() => studentDirectory(s), [s]);
  const matched = rows.filter((r) => matchesSearch(query, r.searchText));
  const selected = groups.find((g) => g[0] === group)!;
  const list = matched.filter(selected[2]).sort((a, b) => {
    const byName = () => names.compare(a.card.name, b.card.name);
    if (order === "debt") return b.due - a.due || byName();
    if (order === "next") {
      if (a.next && b.next) return byStart(a.next, b.next) || byName();
      return Number(!!b.next) - Number(!!a.next) || byName();
    }
    return byName();
  });
  const reset = (all = false) => {
    search("");
    if (all) filter("all");
    input.current?.focus();
  };
  return (
    <section className="panel directory" aria-label="Список учеников">
      <div className="directory-head">
        <div className="query-field">
          <Search aria-hidden="true" />
          <input
            ref={input}
            aria-label="Поиск"
            autoComplete="off"
            placeholder="Имя, контакт или предмет"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                reset();
              }
            }}
          />
          {query && (
            <button
              type="button"
              className="round"
              aria-label="Убрать текст"
              onClick={() => reset()}
            >
              <X />
            </button>
          )}
        </div>
        {matched.length > 0 && (
          <select
            aria-label="Сортировка учеников"
            value={order}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="name">По имени</option>
            <option value="next">Ближайший урок</option>
            <option value="debt">Сначала с долгом</option>
          </select>
        )}
      </div>
      {matched.length > 0 && (
        <div
          className="directory-tabs"
          role="group"
          aria-label="Фильтр учеников"
        >
          {groups.map(([key, title, applies]) => (
            <button
              key={key}
              type="button"
              aria-pressed={group === key}
              onClick={() => filter(key)}
            >
              {title}
              <b>{matched.filter(applies).length}</b>
            </button>
          ))}
        </div>
      )}
      {list.length > 0 && (
        <div className="directory-total">
          <small role="status">
            Показано {list.length} из {rows.length}
          </small>
          {(group !== "all" || !!query) && (
            <button type="button" onClick={() => reset(true)}>
              Сбросить фильтры
            </button>
          )}
        </div>
      )}
      {list.map(({ card: c, due, next, last, pending }) => {
        const lesson = next
          ? "Далее · " + local(next.begins, s.zone).toFormat("d MMM, HH:mm")
          : last
            ? "Последний урок · " + local(last.begins, s.zone).toFormat("d MMM")
            : "Нет следующего урока";
        return (
          <article className="directory-entry" key={c.student}>
            <button
              type="button"
              className="requestrow"
              onClick={() => show("card", c.student)}
            >
              <Avatar name={c.name} />
              <span className="directory-name">
                <b>{c.name}</b>
                <small>
                  {[c.subject, c.contact].filter(Boolean).join(" · ")}
                </small>
              </span>
              <span className="directory-next">
                <span>{lesson}</span>
                {pending > 0 && <small>Без отметки · {pending}</small>}
              </span>
              <span
                className="directory-balance"
                data-balance={due > 0 ? "debt" : due < 0 ? "credit" : "clear"}
              >
                <b>
                  {due === 0
                    ? "Долга нет"
                    : (due > 0 ? "К оплате " : "Аванс ") + money(Math.abs(due))}
                </b>
                <small>{money(c.price ?? s.me.info.price)}/ч</small>
              </span>
              <ChevronRight className="directory-caret" />
            </button>
            <div className="directory-actions">
              <button
                type="button"
                title="Назначить урок"
                aria-label={"Назначить урок · " + c.name}
                onClick={() => show("create", c.student)}
              >
                <CalendarPlus />
                <span>Урок</span>
              </button>
              <button
                type="button"
                title="Внести оплату"
                aria-label={"Внести оплату · " + c.name}
                onClick={() => show("pay", c.student)}
              >
                <Wallet />
                <span>Оплата</span>
              </button>
            </div>
          </article>
        );
      })}
      {!list.length && (
        <div className="roster-empty">
          {!!query.trim() && !matched.length && <EmotionCat mood="curious" />}
          <p role="status">
            {!rows.length
              ? "Пока нет учеников"
              : !matched.length
                ? "Нет совпадений"
                : query.trim()
                  ? "Совпадения есть в другой группе"
                  : "В этой группе нет учеников"}
          </p>
          <div className="actions">
            {group !== "all" && matched.length > 0 && !!query.trim() && (
              <button
                type="button"
                className="soft"
                onClick={() => filter("all")}
              >
                Искать во всех группах
              </button>
            )}
            {!!query.trim() && (
              <button type="button" className="soft" onClick={() => reset()}>
                Очистить поиск
              </button>
            )}
            {group !== "all" && (
              <button type="button" onClick={() => reset(true)}>
                Все ученики
              </button>
            )}
            <button type="button" onClick={() => show("student")}>
              Добавить ученика
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
