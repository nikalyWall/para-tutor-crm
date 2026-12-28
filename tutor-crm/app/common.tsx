"use client";
import { Kitten } from "./kitten";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
  FormEvent,
} from "react";
import {
  Play,
  ChevronLeft,
  ChevronRight,
  Clock3,
  X,
  Check,
  ArrowUpRight,
  ArrowLeft,
  Send,
} from "lucide-react";
import {
  State,
  local,
  Slot,
  type Lesson,
  Person,
  money,
  labels,
  type Meeting,
  meetingOptions,
  meetingName,
  lessonFormat,
} from "../lib/shared";
import {
  bookingUrl,
  bookingReturn,
  currentZone,
  personalURL,
  sampleAccess,
  withSample,
  profilesUrl,
} from "../lib/navigation";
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
  href = withSample("/"),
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
  const tag = l.status === "planned" && Date.parse(l.ends) <= Date.parse(s.now)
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
      if (opener instanceof HTMLElement && opener.isConnected &&
          document.activeElement === document.body && !document.querySelector("dialog[open]")) {
        opener.focus({preventScroll:true});
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={() => show("")}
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
  const page = Math.max(0,Math.floor(days.indexOf(current)/5));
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
export function Public({
  data,
  run,
  busy,
  error,
}: {
  data: {
    teacher: Person;
    personal?: import("../lib/shared").Identity;
    demo: boolean;
    signedIn: boolean;
    trial?: boolean;
    slots: Slot[];
    viewer?: { name: string; contact: string };
  };
  run: Run;
  busy: boolean;
  error: string;
}) {
  const back =
    data.personal && !data.personal.full
      ? { href: personalURL("site"), query: "", label: "К расписанию" }
      : bookingReturn(data.demo, data.signedIn);
  const t = data.teacher,
    p = t.info,
    [start, pick] = useState(""),
    options = meetingOptions(p.format),
    [preferred, choose] = useState<Meeting>(options[0]),
    meeting = options.includes(preferred) ? preferred : options[0];
  const taken = !!start && !data.slots.some((slot) => slot.start === start);
  const [key] = useState(uid);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const f = fields(e);
    if (!start || taken) return;
    const r = await run("apply", {
      ...f,
      agree: !!f.agree,
      guest: true,
      key,
      teacher: t.id,
      start,
      source: {
        ...Object.fromEntries(new URLSearchParams(location.search)),
        referrer: document.referrer ? new URL(document.referrer).hostname : "",
      },
    });
    if (r)
      location.href = withSample(
        "/status" + back.query,
        sampleAccess(),
        r.token,
      );
  }
  return (
    <div className="public">
      <div className="spread pubhead">
        <Brand brand={data.personal?.brand} href={back.href} />
        {(!data.personal || data.personal.full) && (
          <a className="link return-link" href={back.href}>
            <ArrowLeft size={17} /> {back.label}
          </a>
        )}
      </div>
      <main className="pubgrid">
        <section className="offer">
          <div className="subject-cover">
            <div className="profileName">
              <Avatar name={t.name} />
              <div>
                <h2>{t.name}</h2>
                <span>Преподаватель · опыт {p.experience}</span>
              </div>
            </div>
            <h1>{p.subject}</h1>
            <p>
              {p.audience}
              <br />
              {p.format}
            </p>
            <img
              className="course-art"
              src={
                /математ|алгебр|геометр|физик/i.test(p.subject)
                  ? "/bell.webp"
                  : "/pencils.webp"
              }
              alt=""
              width={520}
              height={320}
            />
          </div>
          <div className="intro">
            <div className="spread">
              <h2>Пробное занятие</h2>
              <b>
                {money(Math.floor((p.price * p.minutes + 30) / 60))}{" "}
                <small>за {p.minutes} минут</small>
              </b>
            </div>
            <p>{p.bio}</p>
          </div>
        </section>
        <form onSubmit={submit} className="panel stack">
          <h2>Когда удобно заниматься?</h2>
          {data.trial && (
            <small>
              {data.personal?.full
                ? data.personal.auto
                  ? "Демо. Урок сразу появится в расписании."
                  : "Демо. Подтвердите заявку в кабинете преподавателя."
                : "Тестовая запись. Используйте вымышленные имя и контакт."}
            </small>
          )}
          <MeetingField
            value={meeting}
            format={p.format}
            student
            onChange={choose}
          />
          <Picker
            slots={data.slots}
            zone={t.zone}
            value={start}
            onPick={pick}
          />
          {data.viewer ? (
            <p>
              {data.personal ? "Демо-запись от имени" : "Запись из кабинета ·"}{" "}
              {data.viewer.name}
              {!data.personal && ", " + data.viewer.contact}
            </p>
          ) : (
            <div className="two">
              <Field name="name" label="Ваше имя" placeholder="Максим" />
              <Field
                name="contact"
                label="Как с вами связаться"
                placeholder="Телефон, почта или @ник"
              />
            </div>
          )}
          <Field
            name="goal"
            label="Цель занятия · по желанию"
            placeholder="Например, подготовка к ОГЭ"
            required={false}
          />
          <label className="check">
            <input name="agree" type="checkbox" required />
            Согласен на обработку имени, контакта и цели занятия для записи
          </label>
          <details>
            <summary>Как используются данные</summary>
            <p>
              Имя и контакт нужны преподавателю для ответа и организации
              занятия. Если вы хотите удалить заявку, обратитесь к
              преподавателю. В демо используйте только вымышленные данные.
            </p>
          </details>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {taken && !error && (
            <div role="alert" className="error">
              Это время больше недоступно. Выберите другое, остальные поля
              сохранены.
            </div>
          )}
          {start && !taken && (
            <div className="booking-choice" role="status">
              <Check /> {local(start, t.zone).toFormat("d MMMM, HH:mm")}–
              {local(start, t.zone)
                .plus({ minutes: p.minutes })
                .toFormat("HH:mm")}{" "}
              · {money(Math.floor((p.price * p.minutes + 30) / 60))} ·{" "}
              {meetingName(meeting)}
            </div>
          )}
          <button disabled={!start || taken || busy} className="primary">
            Записаться на пробный урок
          </button>
        </form>
      </main>
    </div>
  );
}
export function Status({
  s,
  run,
  token,
}: {
  s: Data;
  run: Run;
  token: string;
}) {
  const [link, set] = useState("");
  const fmt = (v: string) => local(v, s.zone).toFormat("d MMMM, HH:mm");
  const back =
    s.personal && !s.personal.full
      ? { href: personalURL("site"), query: "", label: "К расписанию" }
      : bookingReturn(s.demo, s.signedIn);
  return (
    <div className="centered">
      <div className="panel stack">
        <div className="spread">
          <Brand brand={s.personal?.brand} href={back.href} />
          <a className="link return-link" href={back.href}>
            <ArrowLeft />
            {back.label}
          </a>
        </div>
        <div className="icon">
          <Check />
        </div>
        <h2>
          {s.status === "request"
            ? "Заявка отправлена, ждём ответа преподавателя"
            : s.status === "planned"
              ? "Занятие назначено"
              : labels[s.status]}
        </h2>
        <p>
          {s.name} · {s.subject} · {lessonFormat(s)}
          <br />
          <b>
            {fmt(s.begins)} · {s.zone === "Europe/Moscow" ? "МСК" : s.zone}
          </b>
        </p>
        {s.status === "request" && (
          <span>
            Резерв до {fmt(s.expires)}.{" "}
            {s.meeting === "in_person" && "Адрес появится после подтверждения."}
          </span>
        )}
        {s.own &&
          s.status === "planned" &&
          s.place &&
          (/^https:\/\//i.test(s.place) && s.meeting !== "in_person" ? (
            <a className="link" href={s.place} target="_blank" rel="noreferrer">
              Ссылка на урок
            </a>
          ) : (
            <b className="lesson-place">{s.place}</b>
          ))}
        {s.reason && <p>{s.reason}</p>}
        {s.proposal && s.own && s.proposer === s.teacher && (
          <>
            <b>Новое время — {fmt(s.proposal)}</b>
            <button
              className="primary"
              onClick={() =>
                run("statusReply", { token, version: s.version, cmd: "move" })
              }
            >
              Согласовать перенос
            </button>
            <button
              onClick={() =>
                run("statusReply", { token, version: s.version, cmd: "keep" })
              }
            >
              Оставить как было
            </button>
          </>
        )}
        {s.own && s.status === "planned" && s.reply === "waiting" && (
          <div className="inline">
            {["yes", "cancel"].map((cmd) => (
              <button
                key={cmd}
                className={cmd === "yes" ? "primary" : ""}
                onClick={() =>
                  run("statusReply", { token, version: s.version, cmd })
                }
              >
                {cmd === "yes" ? "Подтвердить" : "Отказаться"}
              </button>
            ))}
          </div>
        )}
        {s.reply === "yes" && s.status === "planned" && (
          <b>Участие подтверждено</b>
        )}
        {s.own &&
          s.canBind &&
          !s.linked &&
          (link ? (
            <a className="primary btn" href={link}>
              Открыть бота
            </a>
          ) : (
            <button
              className="soft"
              onClick={async () => {
                const r = await run("statusBind", { token });
                if (r) set(r.link);
              }}
            >
              <Send />
              Получать ответ в Telegram
            </button>
          ))}
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(
                s.personal
                  ? withSample(
                      location.origin + "/status",
                      s.personal.site,
                      token,
                    )
                  : location.href,
              )
              .then(() => {
                document.getElementById("copy")!.textContent =
                  "Ссылка скопирована";
              })
          }
          id="copy"
        >
          Скопировать ссылку на статус
        </button>
        <small>
          Ссылка личная, действует 72 часа. Сохраните её, чтобы вернуться.
        </small>
        {s.personal?.full && (
          <a
            href={personalURL(s.status === "request" ? "teacher" : "student")}
            className="btn primary"
          >
            {s.status === "request"
              ? "Открыть кабинет преподавателя"
              : "Открыть кабинет ученика"}
          </a>
        )}
        <a href={withSample("/t/" + s.slug + back.query)} className="link">
          Выбрать другое время
        </a>
        <button onClick={() => location.reload()}>Обновить статус</button>
      </div>
    </div>
  );
}
export function Login({
  run,
  demo,
  signedIn,
  trial,
  remembered,
  busy,
  error,
}: {
  run: Run;
  demo: boolean;
  signedIn: boolean;
  trial?: boolean;
  remembered?: boolean;
  busy: boolean;
  error: string;
}) {
  const [code, setCode] = useState("");
  const zone = demo ? currentZone() : undefined;
  const role =
    zone === "teacher" ? "Преподаватель" : zone === "student" ? "Ученик" : null;
  return (
    <main className="entrance">
      <section className="login">
        <div className="cover">
          <Brand href={profilesUrl(demo)} />
          <div className="cover-title">
            Время для
            <br />
            <span>занятий</span>
          </div>
          <Kitten />
        </div>
        <div className="stack pad">
          <h1>
            {role === "Преподаватель"
              ? "Кабинет преподавателя"
              : role
                ? "Кабинет ученика"
                : demo
                  ? "Выберите профиль"
                  : "Личный кабинет"}
          </h1>
          {demo && (
            <>
              {role ? (
                <a href={profilesUrl(demo)} className="link return-link">
                  <ArrowLeft /> Все профили
                </a>
              ) : signedIn ? (
                <a className="link return-link" href="/">
                  <ArrowLeft /> Вернуться в кабинет
                </a>
              ) : (
                <a className="quick-showcase" href="/demo">
                  <Play size={16} />
                  Попробовать без кода <small>0:52 со звуком</small>
                </a>
              )}
              {!role && (
                <a className="link studio-access" href="/studio">
                  Создать персональную CRM <ArrowUpRight size={16} />
                </a>
              )}
              {!role && (
                <a className="link" href="/account">
                  Регистрация и вход по ключу
                </a>
              )}
              {trial && !remembered && (
                <label>
                  Код доступа к демо
                  <input
                    type="password"
                    inputMode="numeric"
                    name="code"
                    autoComplete="one-time-code"
                    maxLength={10}
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/[^0-9]/g, ""))
                    }
                    placeholder="Введите код"
                  />
                </label>
              )}
              {trial && error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              <div className="account-list">
                {[
                  ["anna", "Анна Белова", "Преподаватель"],
                  ["max", "Максим Соколов", "Ученик"],
                  ["ilya", "Илья Миронов", "Преподаватель"],
                ]
                  .filter(([, , label]) => !role || role === label)
                  .map(([key, name, label]) => (
                    <button
                      key={key}
                      className="account"
                      disabled={busy}
                      onClick={() =>
                        run(
                          "login",
                          trial
                            ? { profile: key, code }
                            : {
                                email: key + "@urok.test",
                                password: "Urok!2026demo",
                              },
                        )
                      }
                    >
                      <Avatar name={name} />
                      <div>
                        {name}
                        <small>{label}</small>
                      </div>
                      <ChevronRight />
                    </button>
                  ))}
              </div>
              <a
                className="link trial-link"
                href={
                  bookingUrl(demo, "anna") +
                  "?utm_source=vk&utm_campaign=algebra"
                }
              >
                Записаться на пробный урок <ArrowUpRight size={16} />
              </a>
            </>
          )}
          {trial && remembered && (
            <button className="text" onClick={() => run("logout")}>
              Забыть код на этом устройстве
            </button>
          )}
          {!trial && (
            <details open={!demo}>
              <summary>Вход по почте</summary>
              <form className="stack" onSubmit={(e) => run("login", fields(e))}>
                <Field label="Почта" type="email" name="email" />
                <Field label="Пароль" type="password" name="password" />
                <button className="primary" disabled={busy}>
                  Войти
                </button>
              </form>
            </details>
          )}
          {!trial && error && <div className="error">{error}</div>}
        </div>
      </section>
    </main>
  );
}
