"use client";
import { useState, useRef, FormEvent } from "react";
import { previewStart } from "../lib/agenda";
import { Link2 } from "lucide-react";
import {
  Field,
  Dialog,
  Picker,
  MeetingField,
  useApp,
  fields,
  uid,
  Data,
} from "./common";
import { LessonDetails, LessonRow } from "./views";
import { PaymentFields } from "./PaymentFields";
import { local, money, duration, lessonFormat } from "../lib/shared";
const titles: Record<string, string> = {
  lesson: "Занятие",
  create: "Новый урок",
  student: "Новый ученик",
  card: "Карточка ученика",
  fact: "Фактическое время",
  correct: "Исправить отметку",
  cancel: "Отмена занятия",
  pay: "Внести оплату",
  propose: "Предложить другое время",
  accept: "Подтверждение заявки",
  decline: "Отклонить заявку",
};
export function Modal({ type, id }: { type: string; id: string }) {
  const { s, run, show, busy } = useApp(),
    [key] = useState(uid),
    [preview, setPreview] = useState<string[]>([]),
    revision = useRef(0),
    [dateError, setDateError] = useState(""),
    [time, pick] = useState("");
  const l = s.lessons.find((x) => x.id === id)!,
    c = s.cards.find((x) => x.student === id);
  const teacher = s.me.id;
  const now = local(s.now, s.zone),
    p = s.me.info;
  const dt = (iso: string) => local(iso, s.zone).toFormat("yyyy-MM-dd'T'HH:mm");
  const targets = s.slots.filter(
    (q) =>
      q.teacher === teacher && +new Date(q.start) > +new Date(s.now) + 1800000,
  );
  const canAsk =
    s.plan === "full" &&
    !!l &&
    (!!l.linked ||
      s.grants?.some(
        (g) =>
          g.student === l.student &&
          g.role === "student" &&
          g.kind === "session",
      ));
  const [agreed, agree] = useState(false);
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
    if (type === "card") payload.student = id;
    if (type === "propose") {
      if (!time || taken) return;
      payload.teacher = teacher;
      payload.start = time;
    }
    if (type === "create") {
      payload.start = previewStart(data.start, s.zone, next?.start);
      if (!payload.start) {
        setDateError(
          "Такого местного времени нет. Выберите другое начало урока.",
        );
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
      (
        { fact: "done", propose: agreed ? "moveAgreed" : "propose" } as Record<
          string,
          string
        >
      )[type] || type,
      payload,
      "Сохранено",
    );
  }
  const next =
    type === "create"
      ? s.slots.find(
          (a) =>
            a.teacher === s.me.id &&
            Date.parse(a.start) > +now &&
            (id.startsWith("time:")
              ? id.slice(5) === a.start
              : !id || c || local(a.start, s.zone).toISODate() === id),
        )
      : undefined;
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
          {type === "create" && (
            <>
              {cards}
              <MeetingField format={p.format} />
              <Field
                type="datetime-local"
                label={"Начало · " + s.zone}
                name="start"
                value={
                  next ? dt(next.start) : manual ? id + "T" + p.from : undefined
                }
              />
              {manual && !preview.length && (
                <small>
                  {id < local(s.now, s.zone).toISODate()!
                    ? "Этот день уже прошёл. Выберите будущую дату и время."
                    : "Подставлено начало рабочего дня. Выберите время и проверьте его перед записью."}
                </small>
              )}
              {dateError && (
                <p className="error" role="alert">
                  {dateError}
                </p>
              )}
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
                {lessonFormat(l)}. Убедитесь, что контакты совпадают, прежде чем
                выбрать существующего ученика.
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
          {type === "propose" && (
            <>
              <small>
                {canAsk
                  ? "Можно предложить перенос в кабинете или сразу записать время, согласованное лично."
                  : "Сначала согласуйте время с учеником в переписке."}
              </small>
              <label className="crm-agreed">
                <input
                  type="checkbox"
                  checked={agreed}
                  required={!canAsk}
                  onChange={(e) => agree(e.target.checked)}
                />
                Время уже согласовано с учеником
              </label>
            </>
          )}
          {type === "propose" && (
            <Picker
              key={teacher}
              initialDay=""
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
            disabled={busy || (type === "propose" && (!time || taken))}
            className={type === "cancel" ? "danger" : "primary"}
          >
            {(
              {
                create: preview.length ? "Назначить" : "Проверить время",
                propose:
                  agreed || !canAsk ? "Перенести урок" : "Предложить время",
                accept: "Подтвердить запись",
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
          {s.plan === "full" && (
            <button
              type="button"
              className="soft"
              onClick={() => show("family", id)}
            >
              <Link2 />
              Кабинеты и чат
            </button>
          )}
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
