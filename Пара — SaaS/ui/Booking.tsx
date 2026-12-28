"use client";
import { useState, useEffect, type FormEvent } from "react";
import { CalendarDays, ChevronDown, Check } from "lucide-react";
import { post, message, ApiError } from "../lib/client";
import { local, money, meetingName, type Meeting } from "../lib/shared";
import { DocLink } from "./Documents";
import { legalEdition } from "../lib/legal";
import { Times } from "./Times";
import "./booking.css";
type Choices = {
  version: number;
  starts: string[];
  zone: string;
  subject: string;
  options: Meeting[];
  minutes: number;
  amount: number;
};
type Receipt = { token: string; expires: string };
export function Booking({ slug, name }: { slug: string; name: string }) {
  const [loading, setBusy] = useState(false),
    [error, warn] = useState(""),
    [opened, toggle] = useState(false);
  const [list, show] = useState<Choices | null>(null),
    [start, pick] = useState(""),
    [mode, choose] = useState<Meeting>("online");
  const [done, finish] = useState<Receipt | null>(null),
    [status, change] = useState("request");
  const [given, save] = useState({ name: "", contact: "", goal: "" });
  const key = "para-booking:" + slug;
  useEffect(() => {
    let alive = true;
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(key);
    } catch {}
    if (token)
      post("receipt", { token })
        .then((r) => {
          if (!alive || !token) return;
          show({
            zone: r.zone,
            subject: r.subject,
            version: 0,
            starts: [],
            minutes: r.minutes,
            amount: 0,
            options: [r.meeting],
          });
          pick(r.begins);
          choose(r.meeting);
          change(r.status);
          finish({ token, expires: r.expires });
        })
        .catch((e) => {
          if (e instanceof ApiError && e.status === 410)
            try {
              sessionStorage.removeItem(key);
            } catch {}
        });
    return () => {
      alive = false;
    };
  }, [key]);
  async function load() {
    setBusy(true);
    warn("");
    try {
      const r = await post<Choices>("availability", { slug });
      show(r);
      pick("");
      choose(r.options[0]);
    } catch (e) {
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!list || !start || loading) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    warn("");
    setBusy(true);
    try {
      const r = await post<Receipt>("book", {
        ...data,
        slug,
        version: list.version,
        meeting: mode,
        start,
        agree: data.agree === "on",
        edition: legalEdition,
      });
      try {
        sessionStorage.setItem(key, r.token);
      } catch {}
      change("request");
      finish(r);
      save({ name: "", contact: "", goal: "" });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) await load();
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    if (!done) return;
    setBusy(true);
    warn("");
    try {
      const r = await post("receipt", { token: done.token });
      pick(r.begins);
      change(r.status);
    } catch (e) {
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (done && list)
    return (
      <div className="booking" role="status">
        <h3>
          <Check />{" "}
          {status === "request"
            ? "Заявка отправлена"
            : status === "planned"
              ? "Урок подтверждён"
              : status === "expired"
                ? "Резерв истёк"
                : status === "declined"
                  ? "Заявка отклонена"
                  : "Урок закрыт"}
        </h3>
        <p>
          {list.subject} · {local(start, list.zone).toFormat("d MMMM, HH:mm")} ·{" "}
          {meetingName(mode)}
        </p>
        {status === "request" && (
          <p>
            Время зарезервировано до{" "}
            {local(done.expires, list.zone).toFormat("HH:mm")} по часовому поясу
            преподавателя. Дождитесь подтверждения.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {status === "request" && (
          <button
            type="button"
            className="t-primary"
            onClick={refresh}
            disabled={loading}
          >
            {loading ? "Проверяем…" : "Проверить статус"}
          </button>
        )}
        {status !== "request" && (
          <button
            className="t-primary"
            type="button"
            onClick={() => {
              try {
                sessionStorage.removeItem(key);
              } catch {}
              finish(null);
              toggle(true);
              load();
            }}
          >
            Новая запись
          </button>
        )}
      </div>
    );
  return (
    <div className="booking" data-open={opened}>
      <button
        className="t-primary"
        type="button"
        aria-expanded={opened}
        onClick={() => {
          toggle(!opened);
          if (!opened && !loading) load();
        }}
      >
        <CalendarDays />
        {opened ? "Свернуть календарь" : "Выбрать время"}
        <ChevronDown />
      </button>
      {opened && (
        <>
          <div aria-live="polite">
            {loading && !list && "Проверяем расписание…"}
          </div>
          {list && (
            <form onSubmit={submit}>
              <h3>
                {list.subject} · {list.minutes} мин · {money(list.amount)}
              </h3>
              <Times
                starts={list.starts}
                zone={list.zone}
                start={start}
                pick={pick}
                options={list.options}
                meeting={mode}
                onMeeting={choose}
              />
              {!!list.starts.length && (
                <>
                  <label>
                    Имя
                    <input
                      required
                      name="name"
                      maxLength={65}
                      autoComplete="name"
                      value={given.name}
                      onChange={(e) => save({ ...given, name: e.target.value })}
                    />
                  </label>
                  <label>
                    Телефон, почта или Telegram
                    <input
                      required
                      name="contact"
                      minLength={4}
                      maxLength={120}
                      value={given.contact}
                      onChange={(e) =>
                        save({ ...given, contact: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Что хотите разобрать?{" "}
                    <textarea
                      name="goal"
                      maxLength={500}
                      placeholder="Необязательно"
                      rows={2}
                      value={given.goal}
                      onChange={(e) => save({ ...given, goal: e.target.value })}
                    />
                  </label>
                  <p>
                    В демо укажите вымышленные имя и контакт взрослого.{" "}
                    <DocLink id="privacy">Политика обработки данных</DocLink>
                  </p>
                  <label className="b-agree">
                    <input name="agree" type="checkbox" required />{" "}
                    <span>
                      Даю{" "}
                      <DocLink id="booking">
                        согласие на обработку данных
                      </DocLink>{" "}
                      для записи на урок. Заявку получит {name}.
                    </span>
                  </label>
                  <p>
                    {start
                      ? local(start, list.zone).toFormat("d MMMM в HH:mm") +
                        " · " +
                        meetingName(mode) +
                        ". "
                      : "Выберите время. "}
                    Преподавателю даётся 30 минут на подтверждение.
                  </p>
                  <button
                    type="submit"
                    className="t-primary"
                    disabled={!start || loading}
                  >
                    {loading ? "Проверяем…" : "Отправить заявку"}
                  </button>
                </>
              )}
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          {error && !list && (
            <button className="t-primary" onClick={load} disabled={loading}>
              Повторить
            </button>
          )}
        </>
      )}
    </div>
  );
}
