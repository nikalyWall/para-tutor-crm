"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
  FormEvent,
} from "react";
import { ChevronLeft, ChevronRight, Clock3, X } from "lucide-react";
import {
  State,
  local,
  Slot,
  type Lesson,
  labels,
  type Meeting,
  meetingOptions,
  meetingName,
} from "../lib/shared";
export type Data = Record<string, any>;
type Run = (action: string, data?: Data, note?: string) => Promise<any>;
export const App = createContext<{
  s: State;
  run: Run;
  show: (type: string, id?: string) => void;
  go: (page: string, day?: string) => void;
  page: string;
  busy: boolean;
  connectionNotice?: ReactNode;
  error: string;
  toast: (msg: string) => void;
  load: () => Promise<void>;
}>(null!);
export const useApp = () => useContext(App);
export const uid = () => crypto.randomUUID();
export function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
export function Brand({
  href = "/",
  brand,
}: {
  href?: string;
  brand?: string;
}) {
  return (
    <a className="brand" href={href}>
      <span aria-hidden="true" className="book-mark" />
      <span className="brand-title">{brand || "Пара"}</span>
    </a>
  );
}
export function Avatar({ name }: { name: string }) {
  const image = new Map([
    ["Анна Белова", "/anna.svg"],
    ["Максим Соколов", "/max.svg"],
    ["Илья Миронов", "/ilya.svg"],
  ]).get(name);
  if (image)
    return (
      <img
        className="avatar portrait"
        src={image}
        alt=""
        width={44}
        height={44}
      />
    );
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((q) => q[0])
    .join("");
  return (
    <span
      aria-hidden
      className={"avatar shade" + ((name.charCodeAt(1) || 1) % 6)}
    >
      {initials}
    </span>
  );
}
export function Field({
  label,
  name,
  value,
  type = "text",
  required = true,
  placeholder,
  min,
  max,
}: {
  label: string;
  name: string;
  value?: any;
  type?: string;
  required?: boolean;
  placeholder?: string;
  min?: any;
  max?: any;
}) {
  return (
    <label>
      {label}
      {type === "area" ? (
        <textarea
          name={name}
          defaultValue={value}
          required={required}
          placeholder={placeholder}
        />
      ) : (
        <input
          name={name}
          type={type}
          required={required}
          defaultValue={value}
          min={min}
          max={max}
          placeholder={placeholder}
        />
      )}
    </label>
  );
}
export function Badge({ l }: { l: Lesson }) {
  const { s } = useApp();
  const tag =
    l.status === "planned" && Date.parse(l.ends) <= Date.parse(s.now)
      ? "mark"
      : l.proposal
        ? "move"
        : l.status === "planned"
          ? l.reply
          : l.status;
  return (
    <span className={"badge " + tag}>
      {tag === "mark"
        ? "Без отметки"
        : tag === "move"
          ? "Перенос"
          : tag === "waiting" && s.me.role === "student"
            ? "Нужен ваш ответ"
            : labels[tag]}
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Dialog({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { show, error, connectionNotice } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      // React may detach the dialog before the browser can restore its opener.
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        document.activeElement === document.body &&
        (opener.closest("dialog[open]") ||
          !document.querySelector("dialog[open]"))
      ) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.stopPropagation();
        show("");
      }}
      onClick={(e) => {
        if (e.target === ref.current) show("");
      }}
    >
      <div className="stack">
        <div className="spread">
          <h2>{title}</h2>
          <button
            className="round"
            aria-label="Закрыть"
            onClick={() => show("")}
          >
            <X />
          </button>
        </div>
        {connectionNotice}
        {children}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
      </div>
    </dialog>
  );
}
export function MeetingField({
  format,
  student = false,
  onChange,
  value,
}: {
  value?: Meeting;
  format: string;
  student?: boolean;
  onChange?: (value: Meeting) => void;
}) {
  const options = meetingOptions(format);
  const [selected, setSelected] = useState(options[0]);
  const preferred = value ?? selected;
  const choice = options.includes(preferred) ? preferred : options[0];
  return (
    <div className="meeting-field">
      {options.length === 1 ? (
        <>
          <input type="hidden" name="meeting" value={choice} />
          <b>Формат · {meetingName(choice)}</b>
        </>
      ) : (
        <fieldset>
          <legend>Формат занятия</legend>
          <div>
            {options.map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="meeting"
                  value={m}
                  checked={choice === m}
                  onChange={() => {
                    if (onChange) onChange(m);
                    else setSelected(m);
                  }}
                />
                {meetingName(m)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {student && (
        <small>
          {choice === "in_person"
            ? "Точный адрес появится после подтверждения занятия."
            : "Данные для подключения появятся после подтверждения занятия."}
        </small>
      )}
    </div>
  );
}
export function Picker({
  initialDay = "",
  slots,
  zone,
  onPick,
  value,
}: {
  initialDay?: string;
  slots: Slot[];
  zone: string;
  onPick: (s: string) => void;
  value: string;
}) {
  const days = [
    ...new Set(slots.map((x) => local(x.start, zone).toISODate()!)),
  ];
  const [day, setDay] = useState(initialDay);
  const current = days.includes(day) ? day : days[0];
  const page = Math.max(0, Math.floor(days.indexOf(current) / 5));
  if (!days.length)
    return (
      <Empty>Сейчас нет свободных мест. Проверьте расписание позже.</Empty>
    );
  const d = local(current, zone);
  return (
    <div className="picker stack">
      <div className="spread">
        <b className="cap">{d.toFormat("LLLL yyyy")}</b>
        <div className="inline">
          <button
            aria-label="Раньше"
            type="button"
            className="round"
            disabled={page === 0}
            onClick={() => {
              setDay(days[(page - 1) * 5]);
              onPick("");
            }}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="round"
            disabled={(page + 1) * 5 >= days.length}
            aria-label="Позже"
            onClick={() => {
              setDay(days[(page + 1) * 5]);
              onPick("");
            }}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="days">
        {days.slice(page * 5, page * 5 + 5).map((x) => (
          <button
            type="button"
            key={x}
            aria-pressed={x === current}
            title={local(x, zone).toFormat("cccc, d MMMM")}
            className={x === current ? "selected" : ""}
            onClick={() => {
              setDay(x);
              onPick("");
            }}
          >
            {local(x, zone).toFormat("ccc")}
            <b>{local(x, zone).day}</b>
          </button>
        ))}
      </div>
      <small className="inline">
        <Clock3 size={15} />
        {d.toFormat("d MMMM")} ·{" "}
        {zone === "Europe/Moscow" ? "Московское время" : zone}
      </small>
      <div className="times">
        {slots
          .filter((x) => local(x.start, zone).toISODate() === current)
          .map((x) => (
            <button
              key={x.start}
              type="button"
              aria-pressed={value === x.start}
              className={value === x.start ? "selected" : ""}
              onClick={() => onPick(x.start)}
            >
              {local(x.start, zone).toFormat("HH:mm")}
            </button>
          ))}
      </div>
    </div>
  );
}
