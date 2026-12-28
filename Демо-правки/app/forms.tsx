"use client";
import { displayCode } from "./roles";
import { CloseDemo, Audit, Privacy } from "./access-panel";
import { useState, useRef, FormEvent } from "react";
import { previewStart } from "../lib/agenda";
import { Preferences, CopyLink } from "./personal";
import { personalURL } from "../lib/navigation";
import { Link2 } from "lucide-react";
import {
  Field,
  Dialog,
  Picker,
  MeetingField,
  useApp,
  fields,
  uid,
  Empty,
  Data,
} from "./common";
import { LessonDetails, LessonRow } from "./views";
import { PaymentFields } from "./PaymentFields";
import {
  local,
  money,
  duration,
  lessonFormat,
  formats,
  normalizedFormat,
  meetingOptions,
} from "../lib/shared";
const titles: Record<string, string> = {
  lesson: "Занятие",
  create: "Новый урок",
  student: "Новый ученик",
  card: "Карточка ученика",
  fact: "Фактическое время",
  correct: "Исправить отметку",
  cancel: "Отмена занятия",
  pay: "Внести оплату",
  clock: "Демо-часы",
  book: "Запись на урок",
  propose: "Предложить другое время",
  accept: "Подтверждение заявки",
  decline: "Отклонить заявку",
};
function LinkBot({ student }: { student?: string }) {
  const { run, toast } = useApp(),
    [url, set] = useState("");
  return (
    <div className="stack">
      <button
        className="soft"
        type="button"
        onClick={async () => {
          const r = await run("bind", { student });
          if (r) set(r.link);
        }}
      >
        <Link2 />
        {student ? "Получить ссылку для ученика" : "Подключить Telegram"}
      </button>
      {url && (
        <>
          <small>
            Одноразовая ссылка действует 10 минут. Передайте её только владельцу
            профиля.
          </small>
          <a className="link" href={url}>
            Открыть бота
          </a>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard
                .writeText(url)
                .then(() => toast("Скопировано"))
            }
          >
            Скопировать ссылку
          </button>
        </>
      )}
    </div>
  );
}
export function Modal({ type, id }: { type: string; id: string }) {
  const { s, run, show, busy } = useApp(),
    [key] = useState(uid),
    [preview, setPreview] = useState<string[]>([]),
    revision = useRef(0),
    [dateError, setDateError] = useState(""),
    [time, pick] = useState("");
  const l = s.lessons.find((x) => x.id === id)!,
    c = s.cards.find((x) => x.student === id);
  const [teacher, setTeacher] = useState(
    () => l?.teacher || (type==="book"&&id
      ? s.slots.find(a=>Date.parse(a.start)>Date.parse(s.now)+1800000 && local(a.start,s.zone).toISODate()===id)?.teacher
      : "") || s.cards[0]?.teacher || "",
  );
  const now = local(s.now, s.zone),
    p = s.me.info;
  const dt = (iso: string) => local(iso, s.zone).toFormat("yyyy-MM-dd'T'HH:mm");
  const targets = s.slots.filter(
    (q) =>
      q.teacher === teacher && +new Date(q.start) > +new Date(s.now) + 1800000,
  );
  const taken = !!time && !targets.some((slot) => slot.start === time);
  const cards = (
    <label>
      Ученик
      <select
        name="student"
        defaultValue={c?.student || s.cards[0]?.student}
        required
      >
        {s.cards.map((c) => (
          <option key={c.student} value={c.student}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    const data = fields(e);
    const payload: Data = { key, id, version: l?.version, ...data };
    if (type === "clock")
      payload.time = local(data.time, s.zone).toUTC().toISO();
    if (type === "card") payload.student = id;
    if (type === "book" || type === "propose") {
      if (!time || taken) return;
      payload.teacher = teacher;
      payload.start = time;
    }
    if (type === "create") {
      payload.start = previewStart(data.start, s.zone, next?.start);
      if (!payload.start) {
        setDateError("Такого местного времени нет. Выберите другое начало урока.");
        return;
      }
      if (!preview.length) {
        const checked = revision.current;
        const r = await run("preview", payload);
        if (r && checked === revision.current) setPreview(r.preview);
        return;
      }
    }
    await run(
      ({ fact: "done", book: "apply" } as Record<string, string>)[type] || type,
      payload,
      type === "book"
        ? s.personal?.auto
          ? "Вы записаны на урок"
          : "Заявка отправлена"
        : "Сохранено",
    );
  }
  const next = type === "create" ? s.slots.find((a) =>
    a.teacher === s.me.id && Date.parse(a.start) > +now &&
    (id.startsWith("time:")
      ? id.slice(5) === a.start
      : !id || c || local(a.start, s.zone).toISODate() === id),
  ) : undefined;
  const manual = !next && /^\d{4}-\d{2}-\d{2}$/.test(id);
  return (
    <Dialog title={titles[type]}>
      {type === "lesson" ? (
        <LessonDetails l={l} />
      ) : ["pay", "create"].includes(type) && !s.cards.length ? (
        <button onClick={() => show("student")}>
          Сначала добавьте ученика
        </button>
      ) : (
        <form
          className="stack"
          onSubmit={submit}
          onChange={() => {
            if (type !== "create") return;
            revision.current++;
            setPreview([]);
            setDateError("");
          }}
        >
          {type === "student" && (
            <>
              <Field label="Имя и фамилия" name="name" />
              <Field label="Контакт" name="contact" />
            </>
          )}
          {type === "pay" && <PaymentFields student={id} />}
          {type === "clock" && (
            <>
              <p>
                Общее время этого демо для всех ролей. Часы зафиксированы до
                следующего изменения. Часовой пояс — {s.zone}.
              </p>
              <Field
                type="datetime-local"
                label="Дата и время"
                name="time"
                value={dt(s.now)}
              />
              <button
                type="button"
                onClick={() =>
                  run("clock", { time: null }, "Включено реальное время")
                }
              >
                Вернуть системное время
              </button>
            </>
          )}
          {type === "create" && (
            <>
              {cards}
              <MeetingField format={p.format} />
              <Field
                type="datetime-local"
                label={"Начало · " + s.zone}
                name="start"
                value={next ? dt(next.start) : manual ? id + "T" + p.from : undefined}
              />
              {manual && !preview.length && <small>{id < local(s.now,s.zone).toISODate()! ? "Этот день уже прошёл. Выберите будущую дату и время." : "Подставлено начало рабочего дня. Выберите время и проверьте его перед записью."}</small>}
              {dateError && <p className="error" role="alert">{dateError}</p>}
              <div className="two">
                <Field
                  type="number"
                  label="Длительность, мин"
                  name="minutes"
                  value={p.minutes}
                  min={5}
                  max={480}
                />
                <Field
                  type="number"
                  label="Уроков раз в неделю"
                  name="count"
                  value={1}
                  min={1}
                  max={16}
                />
              </div>
              <small>
                {p.subject} · {money(p.price)}/ч, если нет индивидуальной
                ставки. Для разовой встречи оставьте 1.
              </small>
              {preview.length > 0 && (
                <div className="hint" role="status">
                  Время свободно
                  {preview.map((x) => (
                    <div key={x}>
                      {local(x, s.zone).toFormat("ccc, d MMMM, HH:mm")}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {type === "card" && c && (
            <>
              <h3>{c.name}</h3>
              <span>
                {c.contact} · {c.subject}
              </span>
              <b>
                Баланс ·{" "}
                {money(
                  s.payments
                    .filter((m) => m.student === id)
                    .reduce((a, p) => a + p.amount, 0) -
                    s.lessons
                      .filter((m) => m.student === id)
                      .reduce((a, p) => a + p.cost, 0),
                )}
              </b>
              <div className="actions">
                <button type="button" onClick={() => show("create", id)}>
                  Назначить урок
                </button>
                <button type="button" onClick={() => show("pay", id)}>
                  Внести оплату
                </button>
              </div>
              <Field
                label="Ставка за час, ₽"
                name="price"
                value={c.price ? c.price / 100 : ""}
                placeholder={"По умолчанию " + money(p.price)}
                required={false}
              />
              <Field
                label="Домашнее задание"
                type="area"
                name="homework"
                required={false}
                value={c.homework}
              />
              <Field
                type="area"
                label="Заметки · видны только вам"
                name="notes"
                required={false}
                value={c.notes}
              />
            </>
          )}
          {["fact", "correct"].includes(type) && (
            <>
              <p>
                {l.sname} · План {duration(l.minutes)} · {money(l.rate)}/ч
              </p>
              <Field
                label="Проведено минут"
                name="fact"
                type="number"
                min={type === "correct" ? 0 : 1}
                max={720}
                value={l.fact || l.minutes}
              />
              {type === "correct" && (
                <Field name="reason" label="Почему меняете отметку?" />
              )}
            </>
          )}
          {type === "decline" && (
            <Field name="reason" type="area" label="Пояснение для ученика" />
          )}
          {type === "accept" && (
            <>
              <p>
                {l.sname} · {l.contact}
              </p>
              <small>
                {local(l.begins, s.zone).toFormat("dd.MM HH:mm")} ·{" "}
                {lessonFormat(l)}.{" "}
                {s.practice
                  ? "После подтверждения урок появится в обоих расписаниях."
                  : "Убедитесь, что контакты совпадают, прежде чем выбрать существующего ученика."}
              </small>
              {l.source?.source === "Сайт" && (
                <label>
                  Карточка ученика
                  <select name="student">
                    <option value="">Создать новую карточку</option>
                    {s.cards.map((c) => (
                      <option value={c.student} key={c.student}>
                        {c.name} · {c.contact}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          {type === "cancel" && (
            <p>
              Освободить время {local(l.begins, s.zone).toFormat("dd.MM HH:mm")}{" "}
              и отменить все напоминания?
            </p>
          )}
          {type === "book" && s.cards.length === 1 && (
            <div>
              <small>Преподаватель</small>
              <b>
                {s.cards[0].name} · {s.cards[0].subject}
              </b>
            </div>
          )}
          {type === "book" && s.cards.length > 1 && (
            <label>
              Преподаватель
              <select
                value={teacher}
                onChange={(e) => {
                  setTeacher(e.target.value);
                  pick("");
                }}
              >
                {s.cards.map((c) => (
                  <option value={c.teacher} key={c.teacher}>
                    {c.name} · {c.subject}
                  </option>
                ))}
              </select>
            </label>
          )}
          {type === "book" && (
            <MeetingField
              key={"meeting-" + teacher}
              student
              format={
                s.teachers.find((t) => t.id === teacher)?.info.format ||
                formats[0]
              }
            />
          )}
          {type === "propose" && s.practice && (
            <small>
              В этом примере вторая сторона согласится на выбранное время
              автоматически.
            </small>
          )}
          {["book", "propose"].includes(type) && (
            <Picker
              key={teacher}
              initialDay={type==="book"?id:""}
              slots={targets}
              zone={s.zone}
              value={time}
              onPick={pick}
            />
          )}
          {taken && (
            <div role="alert" className="error">
              Это время больше недоступно. Выберите другое.
            </div>
          )}
          <button
            disabled={
              busy || (["book", "propose"].includes(type) && (!time || taken))
            }
            className={type === "cancel" ? "danger" : "primary"}
          >
            {(
              {
                create: preview.length ? "Назначить" : "Проверить время",
                book: s.personal?.auto ? "Записаться" : "Отправить заявку",
                propose: s.practice ? "Перенести урок" : "Предложить время",
                accept: s.practice
                  ? "Принять заявку"
                  : "Подтвердить и пригласить",
                decline: "Отклонить",
                cancel: "Да, отменить",
                fact: "Отметить проведённым",
                pay: "Сохранить оплату",
              } as Record<string, string>
            )[type] || "Сохранить"}
          </button>
        </form>
      )}
      {c && type === "card" && (
        <>
          {!c.linked && !s.personal && <LinkBot student={id} />}
          <h3>История занятий</h3>
          {s.lessons
            .filter((l) => l.student === id)
            .map((l) => (
              <LessonRow l={l} key={l.id} date />
            ))}
        </>
      )}
    </Dialog>
  );
}
export function SettingsPage() {
  const { s, run, busy, show, go } = useApp(),
    m = s.me,
    p = m.info,
    f = m.prefs,
    t = m.role === "teacher";
  const [format, setFormat] = useState(() => normalizedFormat(p.format));
  const options = meetingOptions(format);
  const oldRoom =
    meetingOptions(p.format).length === 1 &&
    meetingOptions(p.format)[0] === "in_person";
  function save(e: FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    run(
      "settings",
      { ...fields(e), days: data.getAll("days") },
      "Настройки сохранены",
    );
  }
  return (
    <div className="dash">
      <form onSubmit={save} className="panel stack">
        {t && (
          <>
            {s.personal && (
              <>
                <h2>Сайт и кабинеты</h2>
                <Preferences value={s.personal} />
              </>
            )}
            <h2>Публичная страница</h2>
            <Field label="Имя" name="name" value={m.name} />
            <div className="two">
              {[
                ["subject", "Предмет"],
                ["audience", "Для кого"],
                ["experience", "Опыт"],
                ["price", "Ставка за 60 минут, ₽"],
                ["minutes", "Длительность, мин"],
              ].map(([k, l]) => (
                <Field
                  key={k}
                  name={k}
                  label={l}
                  value={k === "price" ? p.price / 100 : (p as any)[k]}
                />
              ))}
            </div>
            <label>
              Формат занятий
              <select
                name="format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {formats.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <div hidden={!options.includes("online")}>
              <Field
                name="place"
                label="Ссылка или способ подключения"
                value={oldRoom ? "" : p.place}
                required={options.includes("online")}
              />
            </div>
            <div hidden={!options.includes("in_person")}>
              <Field
                name="address"
                label="Адрес и кабинет"
                value={p.address || (oldRoom ? p.place : "")}
                required={options.includes("in_person")}
              />
            </div>
            <small>
              Ученик увидит место встречи после подтверждения. Изменения
              действуют только для новых записей.
            </small>
            <Field type="area" name="bio" label="О занятиях" value={p.bio} />
            <label className="check">
              <input
                name="publish"
                type="checkbox"
                defaultChecked={p.publish}
              />
              Открыть запись на сайте
            </label>
            <h2>Рабочее время</h2>
            <div className="actions">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day, i) => (
                <label key={day} className="check">
                  <input
                    name="days"
                    type="checkbox"
                    value={i + 1}
                    defaultChecked={p.days.includes(i + 1)}
                  />
                  {day}
                </label>
              ))}
            </div>
            <div className="two">
              {[
                ["from", "С"],
                ["to", "До"],
                ["pause", "Перерыв с"],
                ["resume", "Перерыв до"],
              ].map(([k, l]) => (
                <Field
                  key={k}
                  type="time"
                  name={k}
                  label={l}
                  value={(p as any)[k]}
                />
              ))}
            </div>
            <Field
              name="off"
              label="Исключить даты через запятую"
              required={false}
              placeholder="2027-01-01, 2027-01-02"
              value={p.off.join(", ")}
            />
          </>
        )}
        <h2>Уведомления</h2>
        <Field label="Часовой пояс" name="zone" value={m.zone} />
        <label className="check">
          <input name="remind" type="checkbox" defaultChecked={f.remind} />
          Напоминать {t ? "об отметке после урока" : "об уроках"}
        </label>
        <label className="check">
          <input name="motivate" type="checkbox" defaultChecked={f.motivate} />
          Подсказки к урокам
        </label>
        <div hidden={t}>
          <Field
            name="before"
            label="За сколько минут напомнить"
            value={f.before.join(", ")}
          />
        </div>
        <div className="two">
          <Field
            name="quietFrom"
            type="number"
            label="Тихие часы с"
            value={f.quietFrom}
            min={0}
            max={23}
          />
          <Field
            name="quietTo"
            label="До"
            type="number"
            value={f.quietTo}
            min={0}
            max={23}
          />
        </div>
        <button className="primary" disabled={busy}>
          Сохранить настройки
        </button>
      </form>
      <div className="stack">
        {s.personal ? (
          <section className="panel stack">
            <h2>Персональное демо</h2>
            {s.profileCode && (
              <div className="code-box">
                <small>
                  {t ? "Код репетитора" : "Код ученика для родителя"}
                </small>
                <b>{displayCode(s.profileCode)}</b>
                <CopyLink url={displayCode(s.profileCode)}>
                  Скопировать код
                </CopyLink>
              </div>
            )}
            {s.personal.scoped ? (
              <p>
                {t ? "Для приглашений откройте «Родители». " : ""}Храните ключи
                входа и восстановления отдельно.
              </p>
            ) : (
              <>
                <p>
                  Для знакомства с CRM используйте полную ссылку. Она открывает
                  сайт и все кабинеты.
                </p>
                <CopyLink url={personalURL("hub")}>Ссылка на всю CRM</CopyLink>
              </>
            )}
            {s.personal.scoped && <Privacy />}
            {t && s.personal.scoped && (
              <>
                <Audit />
                <CloseDemo />
              </>
            )}
            {t && s.personal.published && (
              <>
                <p>Гостям доступна только запись.</p>
                <CopyLink url={personalURL("site", s.personal.site)}>
                  Ссылка только на сайт
                </CopyLink>
              </>
            )}
          </section>
        ) : (
          <section className="panel stack">
            <h2>Telegram</h2>
            {m.linked ? (
              <>
                <span>Аккаунт подключён</span>
                {s.sim && (
                  <button className="soft" onClick={() => go("bot")}>
                    Открыть симулятор
                  </button>
                )}
                <button onClick={() => run("unlink")}>
                  Отключить Telegram
                </button>
              </>
            ) : (
              <LinkBot />
            )}
          </section>
        )}
        <section className="panel stack">
          <h2>На iPhone</h2>
          <p>Откройте страницу в Safari → Поделиться → На экран «Домой».</p>
          {s.demo && t && (
            <button onClick={() => show("clock")}>Демо-часы</button>
          )}
        </section>
      </div>
    </div>
  );
}
export function Messenger() {
  const { s, run, go, busy } = useApp();
  const click = (key: string) =>
    key === "open" ? go("today") : run("bot", { command: key });
  const menu =
    s.me.role === "teacher"
      ? [
          ["Сегодня", "today"],
          ["Новые заявки", "requests"],
          ["Отметить урок", "marks"],
        ]
      : [
          ["Ближайший урок", "next"],
          ["Быстрая запись", "book"],
          ["Свободные окна", "windows"],
          ["Мой прогресс", "progress"],
          ["Открыть кабинет", "open"],
        ];
  return (
    <div className="chat stack">
      <section className="panel stack">
        <h2>Симулятор бота</h2>
        <small>
          Сообщения остаются на этом устройстве. Новые показаны сверху.
        </small>
        {!s.me.linked ? (
          <LinkBot />
        ) : (
          <div className="actions">
            {menu.map(([n, k]) => (
              <button key={k} className="soft" onClick={() => click(k)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </section>
      {s.messages.map((n) => (
        <div className="bubble stack" key={n.id}>
          <div>{n.body}</div>
          <div className="actions">
            {n.buttons.map((b) => (
              <button
                disabled={busy || !s.me.linked}
                key={b.key}
                onClick={() => click(b.key)}
              >
                {b.label}
              </button>
            ))}
          </div>
          <small>{local(n.due, s.zone).toFormat("dd.MM · HH:mm")}</small>
        </div>
      ))}
      {!s.messages.length && (
        <Empty>Выберите действие в меню, чтобы начать диалог.</Empty>
      )}
    </div>
  );
}
