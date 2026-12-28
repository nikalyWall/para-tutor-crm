"use client";
import { useState, type ReactNode, type RefObject } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Heart,
  MessageCircle,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Undo2,
} from "lucide-react";
import { Avatar, useApp } from "../app/common";
import { SearchKeys, useFinderShortcut } from "../app/Finder";
import { EmotionCat } from "../app/EmotionCat";
import { local, type State } from "../lib/shared";
import { Logo, Nav, StudioDay, type Look } from "./Studio";
export type StudioProps = {
  teacher: State;
  look: Look;
  setLook: (look: Look) => void;
  title: string;
  person: string;
  onSelect: (person: string) => void;
  onUndo: () => void;
  canUndo: boolean;
  onPrimary: () => void;
  onStep: () => void;
  stepName?: string;
  celebrate: boolean;
  progress: number;
  heading: RefObject<HTMLHeadingElement | null>;
  message: string;
  memory: boolean;
  children: ReactNode;
};

const looks = [
  ["mint", "Мята"],
  ["tempo", "Ритм"],
  ["dusk", "Вечер"],
  ["glass", "Стекло"],
] as const;
const starKey = "para-looks-favorite-v1";
function readFavorite() {
  try {
    const value = localStorage.getItem(starKey);
    return looks.find(([key]) => key === value)?.[0];
  } catch {
    return undefined;
  }
}

function StylePicker({
  look,
  setLook,
  person,
}: {
  look: Look;
  setLook: (value: Look) => void;
  person: string;
}) {
  const { go, toast } = useApp();
  const [favorite, save] = useState(readFavorite);
  const [blocked, setBlocked] = useState(false);
  const toggle = () => {
    const value = favorite === look ? undefined : look;
    save(value);
    try {
      if (value) localStorage.setItem(starKey, value);
      else localStorage.removeItem(starKey);
      setBlocked(false);
      toast(value ? "Выбор сохранён в этом браузере" : "Выбор снят");
    } catch {
      setBlocked(true);
      toast("Браузер ограничил сохранение. Выбор доступен в этой вкладке.");
    }
  };
  return (
    <header className="look-bar">
      <div className="look-tabs" role="group" aria-label="Стиль кабинета">
        <span>
          <Palette /> Стиль
        </span>
        {looks.map(([key, title]) => (
          <button
            type="button"
            key={key}
            data-swatch={key}
            aria-pressed={look === key}
            onClick={() => setLook(key)}
          >
            <i aria-hidden="true" />
            {title}
            {favorite === key && <Heart aria-hidden="true" />}
          </button>
        ))}
      </div>
      <button
        className="look-star"
        title={favorite === look ? "Снять выбор" : "Запомнить этот стиль"}
        aria-label={favorite === look ? "Снять выбор" : "Запомнить этот стиль"}
        aria-pressed={favorite === look}
        onClick={toggle}
      >
        <Heart />
        <span>
          {favorite === look
            ? blocked
              ? "В этой вкладке"
              : "Мой выбор"
            : "Запомнить"}
        </span>
      </button>
      <div className="look-roles" role="group" aria-label="Посмотреть глазами">
        {(
          [
            ["today", "Репетитор"],
            ["student", "Ученик"],
            ["family", "Родитель"],
          ] as const
        ).map(([key, title]) => (
          <button
            type="button"
            key={key}
            aria-pressed={person === key}
            onClick={() => go(key)}
          >
            {title}
          </button>
        ))}
      </div>
    </header>
  );
}

function Tools({ canUndo, onUndo }: { canUndo: boolean; onUndo: () => void }) {
  const { show } = useApp();
  return (
    <div className="studio-tools">
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Отменить последнее действие"
        title="Отменить последнее действие"
      >
        <Undo2 />
      </button>
      <button
        type="button"
        onClick={() => show("feedback")}
        aria-label="Оставить отзыв"
        title="Оставить отзыв"
      >
        <MessageCircle />
      </button>
      <button
        type="button"
        onClick={() => show("reset")}
        aria-label="Начать заново"
        title="Начать заново"
      >
        <RotateCcw />
      </button>
    </div>
  );
}

export function Studio(props: StudioProps) {
  const { page, show, go } = useApp();
  const t = props.teacher;
  const { look, setLook } = props;
  const teacher = page !== "student" && page !== "family";
  const who = teacher ? "today" : page;
  useFinderShortcut(teacher, () => show("finder"), true);
  const day = local(t.now, t.zone);
  const roleName = teacher
    ? t.me.name
    : t.cards.find((c) => c.student === props.person)!.name;
  const first = t.me.name.trim().split(/\s+/)[0];
  const hello =
    day.hour < 6 || day.hour >= 18
      ? "Добрый вечер"
      : day.hour < 12
        ? "Доброе утро"
        : "Добрый день";
  const action =
    page === "students"
      ? "Добавить ученика"
      : page === "ledger"
        ? "Внести оплату"
        : page === "student"
          ? "Записаться"
          : "Добавить урок";
  return (
    <>
      <a
        className="studio-skip"
        href="#studio-main"
        onClick={(e) => {
          e.preventDefault();
          props.heading.current?.focus();
        }}
      >
        К содержанию
      </a>
      <StylePicker look={look} setLook={setLook} person={who} />
      <div className="studio-frame" data-teacher={teacher}>
        <div className="studio-rail">
          <Logo />
          <Nav teacher={teacher} />
          <div className="rail-foot">
            {teacher && (
              <button
                type="button"
                onClick={() => show("guide")}
                className="demo-guide"
              >
                <BookOpen /> <span>Пробный день</span>
                <strong>{props.progress}/4</strong>
              </button>
            )}
            <div className="studio-profile">
              <Avatar name={roleName} />
              <span>
                <b>{roleName}</b>
                <small>
                  {teacher
                    ? "Репетитор"
                    : page === "student"
                      ? "Ученик"
                      : "Семья"}
                </small>
              </span>
            </div>
          </div>
        </div>
        <main className="studio-main" id="studio-main" tabIndex={-1}>
          <div className="studio-utility">
            <Logo />
            {teacher && (
              <button
                type="button"
                className="desk-search"
                aria-label="Быстрый поиск"
                onClick={() => show("finder")}
              >
                <Search />
                <span>Найти ученика или урок</span>
                <SearchKeys />
              </button>
            )}
            {teacher && <Tools canUndo={props.canUndo} onUndo={props.onUndo} />}
            {teacher && (
              <button
                className="guide-counter"
                aria-label="Задачи пробного дня"
                onClick={() => show("guide")}
              >
                <BookOpen /> {props.progress}/4
              </button>
            )}
            <Avatar name={roleName} />
          </div>
          <header className="studio-heading">
            <div>
              <small>
                <span className="day-full">{day.toFormat("cccc, d MMMM")}</span>
                <span className="day-short">
                  {day.toFormat("ccc, d MMM")}
                </span>{" "}
                <i /> <span>{day.toFormat("HH:mm")} МСК</span>
              </small>
              <h1 tabIndex={-1} ref={props.heading}>
                {page === "today"
                  ? look === "tempo" || look === "glass"
                    ? "Сегодня"
                    : look === "dusk"
                      ? "Твой день, " + first
                      : hello + ", " + first + "!"
                  : props.title}
              </h1>
            </div>
            {page !== "family" && page !== "requests" && (
              <button
                type="button"
                className="primary"
                onClick={props.onPrimary}
              >
                <Plus />
                {action}
              </button>
            )}
          </header>
          {!teacher && (
            <div className="studio-person">
              <label>
                <span>Ученик</span>
                <select
                  value={props.person}
                  onChange={(e) => props.onSelect(e.target.value)}
                >
                  {t.cards.map((c) => (
                    <option key={c.student} value={c.student}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => go("today")}>
                <ChevronLeft />К репетитору
              </button>
            </div>
          )}
          {teacher && props.celebrate && (
            <div className="studio-finish">
              <EmotionCat mood="happy" />
              <b>Пробный день пройден</b>
              <button type="button" className="soft" onClick={props.onStep}>
                К ученику <ArrowRight />
              </button>
            </div>
          )}
          {page === "today" ? (
            <>
              {props.memory && (
                <p role="status">Изменения доступны в этой вкладке.</p>
              )}
              {props.message && (
                <p role="alert" className="error">
                  {props.message}
                </p>
              )}
              <StudioDay look={look} />
            </>
          ) : (
            props.children
          )}
          <footer className="studio-foot">
            <small>Учебные данные · без рассылок</small>
            {teacher && (
              <button type="button" onClick={props.onStep}>
                {props.stepName || "Результат в кабинете ученика"}{" "}
                <ArrowRight />
              </button>
            )}
          </footer>
        </main>
      </div>
    </>
  );
}
