"use client";
import { useMemo, useState } from "react";
import {
  ChevronRight,
  Download,
  ChevronDown,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import { useApp, Empty } from "./common";
import { duration, local, money } from "../lib/shared";
import {
  asCsv,
  balanceTotals,
  settledLessons,
  studentDirectory,
} from "../lib/desk";

export function Ledger() {
  const { s, show } = useApp();
  const [student, filter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [payments, cash] = useState(false);
  const [unpaid, onlyDue] = useState(false);
  const [opened, toggle] = useState(false);
  const [custom, expand] = useState(false);
  const invalid = !!to && from > to;
  const now = local(s.now, s.zone);
  const ranges = [
    ["Всё время", "", ""],
    [
      "Неделя",
      now.startOf("week").toISODate()!,
      now.endOf("week").toISODate()!,
    ],
    [
      "Месяц",
      now.startOf("month").toISODate()!,
      now.endOf("month").toISODate()!,
    ],
    [
      "Прошлый месяц",
      now.minus({ months: 1 }).startOf("month").toISODate()!,
      now.minus({ months: 1 }).endOf("month").toISODate()!,
    ],
  ] as const;
  const all = useMemo(() => studentDirectory(s), [s]);
  const names = new Map(all.map(({ card }) => [card.student, card.name]));
  const selected = all.filter((r) => !student || r.card.student === student);
  const balances = balanceTotals(selected);
  const people = selected
    .filter((r) => r.due !== 0)
    .sort((a, b) => b.due - a.due);
  const prepared = useMemo(
    () =>
      settledLessons(s).map((l) => {
        const start = local(l.begins, s.zone);
        return {
          ...l,
          day: start.toISODate()!,
          label: start.toFormat("dd.MM.yyyy HH:mm"),
        };
      }),
    [s],
  );
  const inRange = (id: string, date: string) =>
    (!student || id === student) && date >= from && (!to || date <= to);
  const lessons = prepared
    .filter((l) => inRange(l.student, l.day) && (!unpaid || l.balance > 0))
    .reverse();
  const receipts = s.payments
    .filter((p) => p.teacher === s.me.id && inRange(p.student, p.paid))
    .sort((a, b) => b.paid.localeCompare(a.paid));
  const paid = receipts.reduce((v, r) => v + r.amount, 0);
  const sum = (key: "minutes" | "fact" | "cost" | "paid" | "balance") =>
    lessons.reduce((v, l) => v + l[key], 0);
  const totals = payments
    ? [
        ["Платежей", String(receipts.length)],
        ["Учеников", String(new Set(receipts.map((p) => p.student)).size)],
        ["Получено", money(paid)],
      ]
    : [
        ["План", duration(sum("minutes"))],
        ["Факт", duration(sum("fact"))],
        ["Начислено", money(sum("cost"))],
        ["Оплачено", money(sum("paid"))],
        ["Остаток", money(sum("balance"))],
      ];
  const columns = payments
    ? ["Дата оплаты", "Ученик", "Получено"]
    : [
        "Дата",
        "Ученик",
        "План",
        "Факт",
        "Ставка",
        "Начислено",
        "Оплачено",
        "Остаток",
      ];
  const data = payments
    ? receipts.map((p) => [
        p.paid.split("-").reverse().join("."),
        names.get(p.student) || "Ученик",
        money(p.amount),
      ])
    : lessons.map((l) => [
        l.label,
        l.sname + " · " + l.subject,
        duration(l.minutes),
        duration(l.fact),
        money(l.rate),
        money(l.cost),
        money(l.paid),
        money(l.balance),
      ]);
  const reset = () => {
    setFrom("");
    setTo("");
    filter("");
    onlyDue(false);
    expand(false);
  };
  const filtered = from || to || student || (!payments && unpaid);
  return (
    <div className="accounts-book stack">
      <section className="panel ledger-status" aria-label="Баланс за всё время">
        <div>
          <small>
            {student ? names.get(student) : "Все ученики"} · за всё время
          </small>
          <div className="ledger-numbers">
            <div>
              <span>К оплате</span>
              <strong>{money(balances.due)}</strong>
            </div>
            <div>
              <span>{student ? "Аванс" : "Авансы"}</span>
              <strong>{money(balances.credit)}</strong>
            </div>
          </div>
        </div>
        {!student && people.length > 0 && (
          <button
            type="button"
            className="soft"
            aria-expanded={opened}
            onClick={() => toggle(!opened)}
          >
            По ученикам <ChevronDown />
          </button>
        )}
        {student && (
          <button
            type="button"
            className="soft"
            onClick={() => show("pay", student)}
          >
            <Wallet />
            Оплата за ученика
          </button>
        )}
        {opened && !student && people.length > 0 && (
          <div className="ledger-people">
            {people.map(({ card, due }) => (
              <button
                type="button"
                key={card.student}
                onClick={() => {
                  filter(card.student);
                  toggle(false);
                }}
              >
                <span>{card.name}</span>
                <b>
                  {due > 0 ? "К оплате " : "Аванс "}
                  {money(Math.abs(due))}
                </b>
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
      </section>
      <div className="panel ledger-control">
        <div className="ledger-toolbar">
          <div className="ledger-switch" role="group" aria-label="Вид табеля">
            <button
              type="button"
              aria-pressed={!payments}
              onClick={() => cash(false)}
            >
              Уроки
            </button>
            <button
              type="button"
              aria-pressed={payments}
              onClick={() => cash(true)}
            >
              Платежи
            </button>
          </div>
          <button
            type="button"
            className="ledger-expand"
            aria-expanded={custom}
            aria-controls="ledger-options"
            onClick={() => expand(!custom)}
          >
            <SlidersHorizontal />
            Фильтры
            {filtered
              ? " · " +
                (Number(!!student) +
                  Number(!!(from || to)) +
                  Number(!payments && unpaid))
              : ""}
          </button>
        </div>
        <div id="ledger-options" hidden={!custom}>
          <div className="ledger-range" role="group" aria-label="Период">
            {ranges.map(([key, a, b]) => (
              <button
                key={key}
                type="button"
                aria-pressed={a === from && b === to}
                onClick={() => {
                  setFrom(a);
                  setTo(b);
                }}
              >
                {key}
              </button>
            ))}
          </div>
          <div className="filters">
            <label>
              Ученик
              <select value={student} onChange={(e) => filter(e.target.value)}>
                <option value="">Все ученики</option>
                {all.map(({ card: c }) => (
                  <option key={c.student} value={c.student}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              С
              <input
                type="date"
                aria-invalid={invalid}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              По
              <input
                type="date"
                aria-invalid={invalid}
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>
          <div className="ledger-extra">
            {!payments && (
              <label>
                <input
                  type="checkbox"
                  checked={unpaid}
                  onChange={(e) => onlyDue(e.target.checked)}
                />
                Только с остатком
              </label>
            )}
          </div>
        </div>
        {filtered && (
          <div className="ledger-applied">
            <small>
              {[
                student && names.get(student),
                (from || to) &&
                  (from
                    ? local(from, s.zone).toFormat("dd.MM.yyyy")
                    : "Начало") +
                    " — " +
                    (to
                      ? local(to, s.zone).toFormat("dd.MM.yyyy")
                      : "без ограничения"),
                !payments && unpaid && "Только с остатком",
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <button type="button" className="text" onClick={reset}>
              Сбросить фильтры
            </button>
          </div>
        )}
        {invalid ? (
          <p role="alert" className="error">
            Конец периода раньше начала. Измените одну из дат.
          </p>
        ) : (
          <small>
            {payments
              ? "Период по дате получения денег, включая авансы."
              : "Период по дате урока. Оплаты зачтены от старых уроков к новым. Неиспользованные авансы показаны отдельно."}
          </small>
        )}
      </div>
      {!invalid && (
        <>
          <div
            role="status"
            className={"totals" + (payments ? " cash-totals" : "")}
          >
            {totals.map(([key, value]) => (
              <div key={key}>
                <small>{key}</small>
                <b>{value}</b>
              </div>
            ))}
          </div>
          {data.length > 0 && (
            <div className="ledger-export">
              <span>
                {payments ? "Платежей" : "Занятий"} · {data.length}
              </span>
              <a
                className="btn soft"
                download={payments ? "Платежи.csv" : "Табель.csv"}
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(asCsv([columns, ...data]))
                }
              >
                <Download />
                Экспорт CSV
              </a>
            </div>
          )}
          {payments ? (
            <section className="panel receipt-list">
              <h2>История платежей</h2>
              {receipts.map((p, i) => (
                <div className="receipt" key={p.id}>
                  <span>
                    <b>{data[i][1]}</b>
                    <small>{data[i][0]}</small>
                  </span>
                  <strong>{data[i][2]}</strong>
                </div>
              ))}
              {!receipts.length && (
                <Empty>Нет оплат с выбранными условиями.</Empty>
              )}
            </section>
          ) : (
            <section className="panel list ledger">
              {lessons.length > 0 && (
                <div className="tr">
                  {columns.map((c) => (
                    <small key={c}>{c}</small>
                  ))}
                </div>
              )}
              {data.map((row, i) => (
                <button
                  type="button"
                  className="tr"
                  key={lessons[i].id}
                  onClick={() => show("lesson", lessons[i].id)}
                >
                  {row.map((v, k) => (
                    <span key={k} data-title={columns[k]}>
                      {v}
                    </span>
                  ))}
                  <ChevronRight className="ledger-more" />
                </button>
              ))}
              {!lessons.length && (
                <Empty>
                  {unpaid
                    ? "Нет уроков с остатком по этому фильтру."
                    : "Нет уроков за этот период."}
                  {receipts.length > 0 && (
                    <div>
                      <button
                        type="button"
                        className="text"
                        onClick={() => cash(true)}
                      >
                        Посмотреть платежи <ChevronRight />
                      </button>
                    </div>
                  )}
                </Empty>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
