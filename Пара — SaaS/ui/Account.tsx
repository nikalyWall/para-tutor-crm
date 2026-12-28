"use client";
import { Documents } from "./Documents";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronRight, LockKeyhole } from "lucide-react";
import { entitled, plans, rub, type Plan } from "../lib/plans";
import type { Space } from "../lib/site";
import { post, message } from "../lib/client";
import { Pricing } from "./Pricing";
import { Logo, Pass, Sheet, Alert, Exit } from "./Basics";
import "./account.css";

export function Account({
  initial: w,
  suggested,
}: {
  initial: Space;
  suggested: Plan | null;
}) {
  const [plan, activate] = useState(w.plan),
    [request, setRequest] = useState(w.requested);
  const [target, choose] = useState<Plan | null>(
      suggested !== w.plan && suggested !== w.requested ? suggested : null,
    ),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [note, notify] = useState("");
  const [change, toggle] = useState(false);
  useEffect(() => {
    if (suggested) history.replaceState(history.state, "", "/account#plans");
  }, [suggested]);
  async function confirm() {
    if (!target) return;
    wait(true);
    warn("");
    try {
      const r = await post("plan", { plan: target, workspace: w.teacher });
      notify(
        r.requested
          ? "Заявка на смену тарифа сохранена. Текущий тариф действует до подтверждения."
          : r.plan === plan
            ? "Заявка отменена."
            : "Тариф «" + plans[target].title + "» подключён. Списаний нет.",
      );
      setRequest(r.requested);
      activate(r.plan);
      choose(null);
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    warn("");
    try {
      await post("password", {
        workspace: w.teacher,
        ...Object.fromEntries(new FormData(e.currentTarget)),
      });
      toggle(false);
      notify("Пароль изменён. Остальные сеансы завершены.");
      window.scrollTo(0, 0);
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  const close = () => {
    if (!busy) {
      warn("");
      toggle(false);
      choose(null);
    }
  };
  return (
    <main className="work">
      <div className="account">
        <header className="w-flex spread">
          <Logo />
          <div className="w-flex">
            <a className="w-button" href="/studio">
              Мой сайт
            </a>
            <Exit workspace={w.teacher} />
          </div>
        </header>
        <div className="a-heading">
          <div>
            <h1>Аккаунт</h1>
            <p>{w.email}</p>
          </div>
          <button className="w-button quiet" onClick={() => toggle(true)}>
            <LockKeyhole />
            Сменить пароль
          </button>
        </div>
        <div className="a-current">
          <div>
            <h2>
              {plans[plan].title} · {rub(plans[plan].monthly)}/мес.
            </h2>
            <p>
              {request
                ? "На рассмотрении переход на «" + plans[request].title + "»"
                : w.pilot
                  ? "Пилотный режим. Списаний нет."
                  : "Онлайн-оплата отключена. Смена тарифа по заявке."}
            </p>
          </div>
          <div className="w-flex wrap">
            {w.slug && (
              <a
                className="w-button"
                href={"/t/" + w.slug}
                target="_blank"
                rel="noreferrer"
              >
                Открыть сайт <ArrowUpRight />
              </a>
            )}
            {entitled(plan, "crm") && (
              <a className="w-button bright" href="/cabinet/crm">
                В CRM <ChevronRight />
              </a>
            )}
          </div>
        </div>
        <div className="a-plans" id="plans">
          <h2>Тарифы</h2>
          {note && (
            <p role="status" className="w-note">
              {note}
            </p>
          )}
          <Pricing
            active={plan}
            pilot={w.pilot}
            requested={request}
            busy={busy}
            choose={(p) => {
              warn("");
              choose(p);
            }}
          />
        </div>
        {target && (
          <Sheet
            title={
              target === plan
                ? "Отменить заявку?"
                : w.pilot
                  ? "Перейти на «" + plans[target].title + "»?"
                  : "Оставить заявку?"
            }
            close={close}
          >
            {target !== plan && (
              <p>
                Тариф «{plans[target].title}» стоит {rub(plans[target].monthly)}{" "}
                в месяц.{" "}
                {w.pilot
                  ? "В пилоте смена тарифа происходит сразу."
                  : "До подтверждения продолжит действовать текущий тариф."}{" "}
                Деньги не спишутся.
              </p>
            )}
            {target !== plan && plan === "full" && (
              <p>
                После перехода кабинеты учеников, родителей, PWA и бот
                отключатся. Для повторного подключения понадобятся новые
                приглашения.
              </p>
            )}
            {target !== plan && target === "site" && (
              <p>
                Календарь на сайте и CRM будут недоступны. Записи и ученики
                сохранятся. На странице должна быть ссылка на мессенджер.
              </p>
            )}
            <Alert error={error} />
            <button
              className="w-button bright"
              disabled={busy}
              onClick={confirm}
            >
              {target === plan
                ? "Отменить заявку"
                : w.pilot
                  ? "Подключить без оплаты"
                  : "Подать заявку"}
            </button>
          </Sheet>
        )}
        {change && (
          <Sheet title="Сменить пароль" close={close}>
            <form className="w-stack" onSubmit={password}>
              <input
                autoComplete="username"
                type="email"
                hidden
                value={w.email}
                readOnly
              />
              <Pass title="Текущий пароль" name="current" />
              <Pass newPass title="Новый пароль" />
              <p className="w-hint">
                После смены пароля остальные устройства выйдут из аккаунта.
              </p>
              <Alert error={error} />
              <button className="w-button bright" disabled={busy}>
                Сохранить пароль
              </button>
            </form>
          </Sheet>
        )}
        <Documents />
      </div>
    </main>
  );
}
