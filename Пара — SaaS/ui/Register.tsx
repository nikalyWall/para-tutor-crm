"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Field, Logo, Pass } from "./Basics";
import { plans, planIds, rub, type Plan } from "../lib/plans";
import type { Site } from "../lib/site";
import { post, message } from "../lib/client";
import { Agreements, DocLink } from "./Documents";
import { legalEdition } from "../lib/legal";
import { readGuest, forgetGuest } from "./guest";

type FormProps = {
  plan: Plan;
  choose: (plan: Plan) => void;
  pilot: boolean;
  draft?: Site;
  embedded?: boolean;
  busy: boolean;
  setBusy: (v: boolean) => void;
  complete: () => Promise<void> | void;
};

export function RegistrationForm({
  plan,
  choose,
  pilot,
  draft,
  embedded = false,
  busy,
  setBusy,
  complete,
}: FormProps) {
  const [error, warn] = useState("");
  const [include, keep] = useState(true);
  const useSite = !!draft && (embedded || include);

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const name = String(data.name).trim();
    if (name.length < 2) {
      warn("Укажите имя из двух или более букв.");
      return;
    }
    warn("");
    setBusy(true);
    try {
      await post("register", {
        name,
        email: data.email,
        password: data.password,
        terms: data.terms === "on",
        processing: data.processing === "on",
        edition: legalEdition,
        plan,
        draft: useSite ? { ...draft, name } : undefined,
      });
      if (useSite) forgetGuest();
      await complete();
    } catch (e) {
      warn(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="w-stack" method="post" onSubmit={register}>
      {embedded && (
        <p>
          Создайте аккаунт, чтобы сохранить черновик, вернуться к нему позже и
          опубликовать страницу.
        </p>
      )}
      <label className="w-label">
        Тариф
        <select
          aria-label="Тариф"
          className="w-input"
          value={plan}
          disabled={busy}
          onChange={(e) => choose(e.target.value as Plan)}
        >
          {planIds.map((p) => (
            <option value={p} key={p}>
              {plans[p].title} · {rub(plans[p].monthly)}/мес.
            </option>
          ))}
        </select>
      </label>
      {draft && !embedded && (
        <label className="w-check">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => keep(e.target.checked)}
            disabled={busy}
          />
          <span>
            Продолжить черновик из этой вкладки
            {draft.blocks[0].title ? " «" + draft.blocks[0].title + "»" : ""}
          </span>
        </label>
      )}
      <Field
        title="Ваше имя"
        name="name"
        defaultValue={draft?.name}
        required
        autoComplete="name"
        minLength={2}
        maxLength={65}
      />
      <Field
        title="Электронная почта"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={250}
      />
      <Pass newPass />
      <p className="w-hint">
        {pilot
          ? "Демо без оплаты. Используйте вымышленные данные."
          : plan === "site"
            ? "Списание денег при регистрации не предусмотрено."
            : "Отправим заявку на выбранный тариф. До подтверждения доступен «Сайт». Списаний нет."}
        <br />
        <DocLink id="privacy">Политика обработки данных</DocLink>
      </p>
      <Agreements />
      <Alert error={error} />
      <button className="w-button bright" disabled={busy}>
        {busy
          ? "Создаём аккаунт…"
          : embedded
            ? "Создать аккаунт и сохранить"
            : "Зарегистрироваться"}
      </button>
      <a className="w-link" href={embedded ? "/login" : "/login?plan=" + plan}>
        Уже есть аккаунт? Войти
      </a>
    </form>
  );
}

export function Register({
  initial,
  pilot,
}: {
  initial: Plan;
  pilot: boolean;
}) {
  const [plan, change] = useState(initial);
  const [busy, wait] = useState(false);
  const [draft, load] = useState<Site>();
  useEffect(() => {
    load(readGuest()?.site);
  }, []);
  return (
    <main className="work">
      <div className="w-auth w-register">
        <Logo />
        <section>
          <h1>Создать аккаунт</h1>
          <RegistrationForm
            plan={plan}
            choose={(next) => {
              change(next);
              history.replaceState(history.state, "", "/register?plan=" + next);
            }}
            pilot={pilot}
            draft={draft}
            busy={busy}
            setBusy={wait}
            complete={() => location.replace("/studio")}
          />
        </section>
        <a className="w-hint" href="/#pricing">
          Вернуться к тарифам
        </a>
      </div>
    </main>
  );
}
