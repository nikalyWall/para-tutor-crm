"use client";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Link2, LogOut } from "lucide-react";
import { Dialog, useApp } from "../app/common";
import { type Look } from "../practice/Studio";
import { type Dashboard, looks } from "./CRM";
import { BotPanel, InviteCopy, Thread } from "./FamilyTools";
import { InstallButton } from "./Install";
import { post, message } from "../lib/client";

const week = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export function SettingsView({
  look,
  choose,
}: {
  look: Look;
  choose: (s: Look) => void;
}) {
  const { s, run, busy, load, toast } = useApp();
  const me = s.me,
    p = me.info;
  const full = s.plan === "full";
  const [days, setDays] = useState(p.days);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    await run(
      "timetable",
      {
        ...Object.fromEntries(fields),
        days,
        remind: fields.get("remind") === "on",
      },
      "Настройки сохранены",
    );
  }
  return (
    <div className="crm-options">
      <form className="panel stack" onSubmit={save}>
        <h2>Рабочая неделя</h2>
        <div className="crm-days">
          {week.map((day, i) => (
            <button
              type="button"
              className={days.includes(i + 1) ? "selected" : "soft"}
              aria-pressed={days.includes(i + 1)}
              key={day}
              onClick={() =>
                setDays(
                  days.includes(i + 1)
                    ? days.filter((v) => v !== i + 1)
                    : [...days, i + 1],
                )
              }
            >
              {day}
            </button>
          ))}
        </div>
        <div className="crm-pair">
          <label>
            Начало дня
            <input name="from" type="time" required defaultValue={p.from} />
          </label>
          <label>
            Конец дня
            <input name="to" type="time" required defaultValue={p.to} />
          </label>
          <label>
            Перерыв с
            <input name="pause" type="time" required defaultValue={p.pause} />
          </label>
          <label>
            Перерыв до
            <input name="resume" type="time" required defaultValue={p.resume} />
          </label>
        </div>
        <small>
          Если нет перерыва, укажите одинаковое время в обоих полях.
        </small>
        <label>
          Часовой пояс
          <input
            list="zones"
            autoComplete="off"
            name="zone"
            defaultValue={s.zone}
            required
          />
        </label>
        <datalist id="zones">
          {[
            "Europe/Kaliningrad",
            "Europe/Moscow",
            "Europe/Samara",
            "Asia/Yekaterinburg",
            "Asia/Novosibirsk",
            "Asia/Almaty",
            "Asia/Irkutsk",
            "Asia/Vladivostok",
            "Asia/Kamchatka",
            "Europe/Berlin",
            "Asia/Tbilisi",
            "Asia/Yerevan",
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </datalist>
        <label>
          Выходные по датам
          <input
            name="off"
            defaultValue={p.off.join(", ")}
            placeholder="ГГГГ-ММ-ДД через запятую"
          />
        </label>
        <h3>Детали встречи</h3>
        <small>
          Покажем ученику после подтверждения. В открытой части сайта этих полей
          нет. Изменения применятся к новым урокам.
        </small>
        <label>
          Ссылка или инструкция для онлайн-урока
          <input name="place" maxLength={300} defaultValue={p.place} />
        </label>
        <label>
          Адрес для очного занятия
          <input name="address" maxLength={300} defaultValue={p.address} />
        </label>
        {full && (
          <>
            <label className="crm-switch">
              <input
                name="remind"
                defaultChecked={me.prefs.remind}
                type="checkbox"
              />
              Напоминать об уроках в Telegram
            </label>
            <label>
              За сколько минут предупредить
              <input
                name="before"
                defaultValue={me.prefs.before.join(",")}
                placeholder="1440,30"
              />
            </label>
            <small>
              До четырёх значений через запятую. Доставка требует подключения
              Telegram.
            </small>
          </>
        )}
        <button
          type="submit"
          disabled={busy || !days.length}
          className="primary"
        >
          Сохранить настройки
        </button>
        {!days.length && (
          <p role="alert">Выберите хотя бы один рабочий день.</p>
        )}
      </form>
      <div className="stack">
        <section className="panel stack">
          <h2>{me.name}</h2>
          <p>
            {p.subject} · {p.format}
          </p>
          <a className="link" href="/studio">
            Мой сайт <ArrowUpRight />
          </a>
          <a className="link" href="/studio?tab=contact">
            Настроить запись <ArrowUpRight />
          </a>
          <a className="link" href="/account">
            Аккаунт и тариф <ArrowUpRight />
          </a>
          <button
            type="button"
            className="soft"
            onClick={async () => {
              try {
                await post("logout", { workspace: me.id });
                location.replace("/");
              } catch (e) {
                toast(message(e));
              }
            }}
          >
            <LogOut />
            Выйти
          </button>
        </section>
        <section className="panel stack">
          <h2>Стиль кабинета</h2>
          <div className="crm-looks">
            {Object.entries(looks).map(([k, title]) => (
              <button
                type="button"
                key={k}
                className={look === k ? "selected" : "soft"}
                aria-pressed={look === k}
                onClick={() => choose(k as Look)}
              >
                {title}
              </button>
            ))}
          </div>
          <small>Сохраняется на этом устройстве.</small>
        </section>
        {full ? (
          <>
            <section className="panel">
              <BotPanel
                connected={me.linked}
                available={!!s.botReady}
                reload={load}
                workspace={me.id}
              />
            </section>
            <section className="panel">
              <InstallButton />
            </section>
          </>
        ) : (
          <section className="panel stack">
            <h3>Кабинеты для семьи</h3>
            <p>
              В тарифе «Вся Пара» есть доступ для ученика и родителя,
              Telegram-бот и установка приложения.
            </p>
            <a className="link" href="/account#plans">
              Сравнить тарифы
            </a>
          </section>
        )}
      </div>
    </div>
  );
}
type Role = "student" | "parent";
export function FamilyDialog({
  data,
  student,
}: {
  data: Dashboard;
  student: string;
}) {
  const { run, busy } = useApp();
  const [link, set] = useState<{ url: string; role: Role } | null>(null);
  const [confirm, ask] = useState<Role | null>(null);
  const card = data.cards.find((c) => c.student === student);
  if (!card) return null;
  async function perform(role: Role, revoke = false) {
    if (revoke && confirm !== role) {
      ask(role);
      return;
    }
    const r = await run(revoke ? "revoke" : "grant", { student, role });
    if (!r) return;
    ask(null);
    set(revoke ? null : { url: r.link, role });
  }
  return (
    <Dialog title={card.name}>
      <small>
        Откройте доступ только самому ученику и его родителю. Отправьте каждому
        свою ссылку. Она действует сутки и открывает кабинет на одном
        устройстве.
      </small>
      {(["student", "parent"] as const).map((role) => {
        const access = data.grants.filter(
          (g) => g.student === student && g.role === role,
        );
        const active = access.some((g) => g.kind === "session"),
          invite = access.some((g) => g.kind === "invite");
        return (
          <div key={role} className="crm-access">
            <div className="spread">
              <b>{role === "student" ? "Ученик" : "Родитель"}</b>
              <small>
                {active
                  ? "Есть доступ"
                  : invite
                    ? "Ссылка создана"
                    : "Нет доступа"}
              </small>
            </div>
            <small>
              {role === "student"
                ? "Уроки, переносы, задания и чат"
                : "Дневник, посещаемость, баланс и чат"}
            </small>
            <div className="actions">
              <button
                type="button"
                className="soft"
                disabled={busy}
                onClick={() => perform(role)}
              >
                <Link2 />
                {invite || active
                  ? "Новая ссылка"
                  : role === "student"
                    ? "Пригласить ученика"
                    : "Пригласить родителя"}
              </button>
              {(active || invite) && (
                <button
                  type="button"
                  disabled={busy}
                  className="text"
                  onClick={() => perform(role, true)}
                >
                  {confirm === role ? "Да, отозвать" : "Отозвать доступ"}
                </button>
              )}
            </div>
            {confirm === role && (
              <small>
                Завершатся все сеансы этой роли, старые ссылки перестанут
                работать.{" "}
                <button
                  type="button"
                  className="text"
                  onClick={() => ask(null)}
                >
                  Отмена
                </button>
              </small>
            )}
            {link?.role === role && (
              <>
                <InviteCopy value={link.url} />
                {link.url.startsWith("http://127.") && (
                  <small>Локальная ссылка для теста на этом компьютере.</small>
                )}
              </>
            )}
          </div>
        );
      })}
      <Thread student={student} workspace={data.me.id} who="teacher" />
    </Dialog>
  );
}
