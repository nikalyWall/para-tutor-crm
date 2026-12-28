"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Search,
  X,
  Wallet,
  NotebookPen,
  UserRoundPlus,
  Command,
} from "lucide-react";
import { Avatar, Dialog, useApp } from "./common";
import { local, lessonFormat, money, labels } from "../lib/shared";
import {
  studentDirectory,
  matchesSearch,
  lessonIndex,
  isPending,
} from "../lib/desk";
import { EmotionCat } from "./EmotionCat";

export function SearchKeys() {
  const [apple, setApple] = useState(false);
  useEffect(() => {
    setApple(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);
  return <kbd aria-hidden="true">{apple ? <Command /> : "Ctrl"} K</kbd>;
}

export function useFinderShortcut(
  allowed: boolean,
  open: () => void,
  insideTrial = false,
) {
  useEffect(() => {
    if (!allowed) return;
    const listen = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        !(e.ctrlKey || e.metaKey) ||
        e.shiftKey ||
        e.code !== "KeyK" ||
        document.querySelector(
          insideTrial ? "dialog[open]:not(.para-dialog)" : "dialog[open]",
        )
      )
        return;
      e.preventDefault();
      open();
    };
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [allowed, open, insideTrial]);
}

const pageSize = { students: 5, lessons: 6 };
type Group = keyof typeof pageSize;

export function Finder() {
  const { s, show, go } = useApp();
  const [query, update] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const resume = useRef<{ group: Group; index: number } | null>(null);
  const directory = useMemo(() => studentDirectory(s), [s]);
  const search = useMemo(() => lessonIndex(s), [s]);
  const students = useMemo(
    () => directory.filter((d) => matchesSearch(query, d.searchText)),
    [directory, query],
  );
  const { results: lessons, target } = useMemo(
    () => search(query),
    [search, query],
  );
  const active = !!query.trim();
  const now = local(s.now, s.zone);
  const change = (value: string) => {
    resume.current = null;
    update(value);
    setLimit(pageSize);
    if (list.current) list.current.scrollTop = 0;
  };
  const clear = () => {
    change("");
    input.current?.focus();
  };
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const previous = resume.current;
    if (!previous) return;
    resume.current = null;
    const section = list.current?.querySelector(
      '[data-group="' + previous.group + '"]',
    );
    section
      ?.querySelectorAll<HTMLButtonElement>(".find-row")
      [previous.index]?.focus();
  }, [limit]);
  function more(group: Group, count: number) {
    const rest = count - limit[group];
    if (rest <= 0) return null;
    const title = group === "students" ? "Ещё ученики" : "Ещё занятия";
    return (
      <button
        type="button"
        className="text find-more"
        data-option=""
        onClick={() => {
          resume.current = { group, index: limit[group] };
          setLimit({ ...limit, [group]: limit[group] + Math.min(12, rest) });
        }}
      >
        {title} · осталось {rest}
      </button>
    );
  }
  const actions = [
    ["create", "Назначить урок", CalendarDays],
    ["pay", "Внести оплату", Wallet],
    ["student", "Добавить ученика", UserRoundPlus],
  ] as const;
  return (
    <Dialog title="Быстрый поиск">
      <div
        className="finder"
        onKeyDown={(e) => {
          if (
            e.nativeEvent.isComposing ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            e.shiftKey
          )
            return;
          const editing = e.target === input.current;
          const arrows = e.key === "ArrowDown" || e.key === "ArrowUp";
          const edge = !editing && (e.key === "Home" || e.key === "End");
          if (!arrows && !edge && !(e.key === "Enter" && editing && active))
            return;
          const choices = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              "[data-option]",
            ),
          );
          if (!choices.length) return;
          const previous = choices.findIndex((el) => el === e.target);
          e.preventDefault();
          if (e.key === "Enter") choices[0].click();
          else if (e.key === "Home" || (e.key === "ArrowUp" && previous <= 0))
            input.current?.focus();
          else if (e.key === "End") choices.at(-1)?.focus();
          else
            choices[
              Math.min(
                choices.length - 1,
                previous + (e.key === "ArrowDown" ? 1 : -1),
              )
            ].focus();
        }}
      >
        <div className="query-field">
          <Search aria-hidden="true" />
          <input
            ref={input}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            aria-label="Поиск по кабинету"
            aria-describedby="finder-help"
            placeholder="Имя, урок или дата"
            value={query}
            onChange={(e) => change(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="round find-clear"
              aria-label="Очистить запрос"
              onClick={clear}
            >
              <X />
            </button>
          )}
        </div>
        <small id="finder-help" role="status">
          {active
            ? "Учеников найдено — " +
              students.length +
              " · занятий — " +
              lessons.length
            : "Можно искать по контакту, предмету или времени. Например, «завтра 16:00»."}
        </small>
        <div ref={list} className="find-results">
          {!active && (
            <div className="find-shortcuts">
              {actions.map(([key, label, Icon]) => (
                <button
                  type="button"
                  data-option=""
                  onClick={() => show(key)}
                  key={key}
                >
                  <Icon aria-hidden />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
          {target && (
            <button
              type="button"
              data-option=""
              className="soft find-date"
              onClick={() => go("week", target)}
            >
              <CalendarDays aria-hidden />
              <span>
                Расписание на {local(target, s.zone).toFormat("d MMMM yyyy")}
              </span>
              <ChevronRight aria-hidden />
            </button>
          )}
          {students.length > 0 && (
            <section data-group="students">
              <h3>Ученики</h3>
              {students.slice(0, limit.students).map(({ card, due }) => (
                <button
                  type="button"
                  className="find-row"
                  data-option=""
                  key={card.student}
                  onClick={() => show("card", card.student)}
                >
                  <Avatar name={card.name} />
                  <span>
                    <b>{card.name}</b>
                    <small>
                      {card.subject}
                      {due > 0 ? " · к оплате " + money(due) : ""}
                    </small>
                  </span>
                  <ChevronRight aria-hidden />
                </button>
              ))}
              {more("students", students.length)}
            </section>
          )}
          {lessons.length > 0 && (
            <section data-group="lessons">
              <h3>
                Занятия{" "}
                <small>{s.zone === "Europe/Moscow" ? "МСК" : s.zone}</small>
              </h3>
              {lessons.slice(0, limit.lessons).map((l) => {
                const date = local(l.begins, s.zone);
                const status = isPending(l, s.now)
                  ? "Без отметки"
                  : labels[l.status];
                return (
                  <button
                    type="button"
                    className="find-row"
                    data-option=""
                    key={l.id}
                    onClick={() => show("lesson", l.id)}
                  >
                    <CalendarDays aria-hidden />
                    <span>
                      <b>
                        <time dateTime={l.begins}>
                          {date.toFormat(
                            date.year === now.year
                              ? "d MMMM, HH:mm"
                              : "d MMMM yyyy, HH:mm",
                          )}
                        </time>{" "}
                        · {l.sname}
                      </b>
                      <small>
                        {l.subject} · {lessonFormat(l)} · {status}
                      </small>
                    </span>
                    <ChevronRight aria-hidden />
                  </button>
                );
              })}
              {more("lessons", lessons.length)}
            </section>
          )}
          {!students.length && !lessons.length && !target && (
            <div className="roster-empty">
              <EmotionCat mood="curious" />
              <p>Совпадений нет</p>
              <button className="soft" type="button" onClick={clear}>
                Искать заново
              </button>
            </div>
          )}
          {!active && (
            <button
              type="button"
              data-option=""
              className="text"
              onClick={() => go("ledger")}
            >
              <NotebookPen aria-hidden />
              Открыть табель
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
