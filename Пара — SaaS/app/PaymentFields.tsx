"use client";
import { useMemo, useState } from "react";
import { useApp } from "./common";
import { studentDirectory } from "../lib/desk";
import { cents, cost, duration, local, money } from "../lib/shared";

const limit = 100000000;
function dueText(due: number) {
  return due > 0
    ? "К оплате " + money(due)
    : due < 0
      ? "Аванс " + money(-due)
      : "Долга нет";
}

// Both editions record a receipt. They never charge a card or send a notice.
export function PaymentFields({ student }: { student: string }) {
  const { s } = useApp();
  const rows = useMemo(() => studentDirectory(s), [s]);
  const [who, choose] = useState(student);
  const current = rows.find((r) => r.card.student === who) ?? rows[0];
  const [entered, setAmount] = useState<string>();
  if (!current) return null;
  const { card, due } = current;
  const amount = entered ?? (due > 0 && due <= limit ? String(due / 100) : "");
  const value = cents(amount);
  const typical = cost(card.price ?? s.me.info.price, s.me.info.minutes);
  const valid = value > 0 && value <= limit;
  return (
    <>
      <label>
        Ученик
        <select
          name="student"
          required
          value={card.student}
          onChange={(e) => {
            choose(e.target.value);
            setAmount(undefined);
          }}
        >
          {rows.map(({ card: c }) => (
            <option key={c.student} value={c.student}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="payment-review" role="status">
        <div>
          <small>Сейчас</small>
          <strong>{dueText(due)}</strong>
        </div>
        <div>
          <small>После записи</small>
          <strong>{valid ? dueText(due - value) : "Укажите сумму"}</strong>
        </div>
      </div>
      <div className="pay-amount">
        <label>
          Сумма, ₽
          <input
            name="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            max={limit / 100}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <div className="pay-presets">
          {due > 0 && due <= limit && (
            <button
              type="button"
              className="soft"
              onClick={() => setAmount(String(due / 100))}
            >
              Весь долг · {money(due)}
            </button>
          )}
          {typical > 0 && typical <= limit && typical !== due && (
            <button
              type="button"
              className="soft"
              onClick={() => setAmount(String(typical / 100))}
            >
              За {duration(s.me.info.minutes)} · {money(typical)}
            </button>
          )}
        </div>
      </div>
      <label>
        Дата оплаты
        <input
          type="date"
          name="paid"
          defaultValue={local(s.now, s.zone).toISODate()!}
          required
        />
      </label>
      <small>
        {s.practice
          ? "Учебная запись в табеле. Деньги не списываются."
          : "Запишите уже полученную сумму. Деньги с ученика не списываются."}
      </small>
    </>
  );
}
