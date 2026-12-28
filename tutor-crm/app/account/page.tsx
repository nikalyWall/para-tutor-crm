"use client";
import { formats } from "../../lib/shared";
import { Kitten } from "../kitten";
import { useEffect, useState, type FormEvent } from "react";
import { currentZone, zoneOrigin } from "../../lib/navigation";
import { RoleStart, displayCode } from "../roles";
import { Brand } from "../common";
import { CopyLink } from "../personal";
import { accountRequest } from "../access-panel";

const forms = {
  Join: "Запросить доступ",
  Register: "Регистрация репетитора",
  Login: "Войти по ключу",
  Recover: "Восстановить доступ",
  Accept: "Принять приглашение",
};
const roles = {
  teacher: "Репетитор",
  student: "Ученик",
  parent: "Родитель",
};
type Result = {
  role: keyof typeof roles;
  login?: string;
  backup?: string;
  ticket: string;
  profileCode?: string;
};
export default function Account() {
  const [role, pick] = useState<keyof typeof roles>(),
    [start, home] = useState<boolean>(),
    [pending, request] = useState<{
      access: string;
      number: string;
      expires: string;
    }>();
  const [mode, choose] = useState<keyof typeof forms>("Register"),
    [invite, setInvite] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [mail, receive] = useState<{
      challenge: string;
      mailbox: string;
      demoCode: string;
    }>(),
    [result, set] = useState<Result>(),
    [code, need] = useState<boolean>();
  useEffect(() => {
    if (currentZone() !== "hub") {
      location.replace(
        zoneOrigin("hub") + "/account" + location.search + location.hash,
      );
      return;
    }
    home(true);
    const params = new URLSearchParams(location.search);
    const intent = params.get("role");
    if (intent === "teacher" || intent === "student" || intent === "parent") {
      home(false);
      pick(intent);
      if (intent !== "teacher" && !location.hash && !params.has("mode")) {
        try {
          const key = "para.join." + intent;
          const saved = JSON.parse(sessionStorage.getItem(key) || "null");
          if (
            saved?.access &&
            saved.number &&
            Date.parse(saved.expires) > Date.now()
          )
            request(saved);
          else sessionStorage.removeItem(key);
        } catch {}
      }
      choose(intent === "teacher" ? "Register" : "Join");
    }
    if (location.hash === "#login" || params.get("mode") === "login") {
      home(false);
      choose("Login");
    }
    const key = new URLSearchParams(location.hash.slice(1)).get("invite");
    if (key) {
      home(false);
      choose("Accept");
      setInvite(key);
    } else if (location.hash === "#erased")
      warn("Учебные данные удалены. Сеанс завершён.");
    else if (location.hash === "#login") choose("Login");
    if (!intent && !key && !location.hash && !params.has("mode")) return;
    accountRequest("state", {})
      .then((s) => need(s.trial && !s.remembered))
      .catch(() => need(true));
  }, []);
  function clearRequest() {
    try {
      sessionStorage.removeItem("para.join." + role);
    } catch {}
    request(undefined);
  }
  useEffect(() => {
    if (!pending) return;
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (stopped || !pending) return;
      if (Date.parse(pending.expires) <= Date.now()) {
        clearRequest();
        warn("Срок запроса истёк. Отправьте новый запрос.");
        return;
      }
      try {
        const r = await accountRequest("accountJoinPoll", {
          access: pending.access,
        });
        if (stopped) return;
        warn("");
        if (!r.waiting) {
          set(r);
          clearRequest();
          history.replaceState(null, "", "/account");
          return;
        }
      } catch (e) {
        if (stopped) return;
        if (
          [400, 401, 403, 404, 410].includes((e as { status: number }).status)
        ) {
          clearRequest();
          warn((e as Error).message);
          return;
        }
        warn("Связь прервалась. Повторяем проверку…");
      }
      timer = setTimeout(poll, 3500);
    }
    timer = setTimeout(poll, 1800);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pending]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    warn("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await accountRequest(
        mail ? "accountVerify" : "account" + mode,
        mail
          ? { access: mail.challenge, pin: data.pin }
          : mode === "Accept"
            ? { access: invite, approval: data.approval }
            : mode === "Join"
              ? { code: data.code, role }
              : data,
      );
      if (r.number) {
        try {
          sessionStorage.setItem("para.join." + role, JSON.stringify(r));
        } catch {}
        request(r);
        return;
      }
      if (r.challenge) {
        receive(r);
        window.scrollTo(0, 0);
        return;
      }
      set(r);
      window.history.replaceState(null, "", "/account");
      window.scrollTo(0, 0);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (start === undefined)
    return <main className="entrance" aria-busy="true" />;
  if (start) return <RoleStart notice={error} />;
  return (
    <main className="entrance kit-menu">
      <section className="login">
        <div className="cover">
          <Brand href="/" />
          <div className="cover-title">Мой кабинет</div>
          <Kitten />
        </div>
        <div className="stack pad">
          {!result && !pending && (
            <a className="link" href="/">
              ← Выбрать другую роль
            </a>
          )}
          <small>Учебная среда · Без рассылок</small>
          {result ? (
            <>
              <h1>{roles[result.role]}</h1>
              {result.profileCode && (
                <div className="code-box">
                  <small>Мой код</small>
                  <b>{displayCode(result.profileCode)}</b>
                </div>
              )}
              {result.login && result.backup && (
                <>
                  <p>
                    Сохраните оба ключа отдельно. После закрытия страницы их
                    нельзя посмотреть снова. Никому их не передавайте.
                  </p>
                  {[
                    [result.login, "Ключ входа · 90 дней"],
                    [result.backup, "Резервный ключ · 180 дней"],
                  ].map(([key, title]) => (
                    <div key={title} className="stack">
                      <label>
                        {title}
                        <input
                          readOnly
                          value={key}
                          onFocus={(e) => e.target.select()}
                        />
                      </label>
                      <CopyLink url={key}>Скопировать ключ</CopyLink>
                    </div>
                  ))}
                </>
              )}
              <a
                className="btn primary"
                href={
                  zoneOrigin(result.role === "parent" ? "hub" : result.role) +
                  "/enter#" +
                  result.ticket
                }
              >
                Открыть кабинет
              </a>
              <small>
                Сеанс действует 12 часов. Для повторного входа откройте «Войти
                по ключу».
              </small>
            </>
          ) : pending ? (
            <>
              <h1>Ждём подтверждения</h1>
              <p>
                Покажите репетитору номер запроса. После подтверждения кабинет
                будет доступен здесь.
              </p>
              <div className="code-box">
                <small>Номер запроса · {role && roles[role]}</small>
                <b className="join-number">{pending.number}</b>
              </div>
              <small>Запрос действует 15 минут. Страницу можно обновить.</small>
              {error && <p role="status">{error}</p>}
              <button
                onClick={async () => {
                  try {
                    await accountRequest("accountJoinCancel", {
                      access: pending.access,
                    });
                  } catch {}
                  clearRequest();
                  warn("");
                }}
              >
                Отменить запрос
              </button>
            </>
          ) : (
            <>
              <h1>
                {mode === "Join" && role
                  ? roles[role]
                  : mail
                    ? "Подтверждение входа"
                    : forms[mode]}
              </h1>
              <form
                key={mail ? "verify" : mode}
                className="stack"
                onSubmit={submit}
                autoComplete="off"
              >
                {mail ? (
                  <>
                    <details className="panel">
                      <summary>Открыть учебное письмо</summary>
                      <p>{mail.mailbox}</p>
                      <p>
                        Ваш код <b data-demo-code>{mail.demoCode}</b>
                      </p>
                    </details>
                    <small>
                      Письмо доступно только здесь. Код действует 10 минут,
                      доступно пять попыток.
                    </small>
                    <label>
                      Код из письма
                      <input
                        name="pin"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        required
                        maxLength={6}
                        autoComplete="one-time-code"
                      />
                    </label>
                  </>
                ) : mode === "Join" ? (
                  <>
                    <p>
                      {role === "parent"
                        ? "Введите код ребёнка из его кабинета или попросите его у репетитора."
                        : "Введите свой код. Его можно получить у репетитора."}
                    </p>
                    <label>
                      {role === "parent" ? "Код ребёнка" : "Код ученика"}
                      <input
                        name="code"
                        required
                        autoCapitalize="characters"
                        maxLength={32}
                        placeholder="AB12-CD34-123456"
                      />
                    </label>
                    <small>
                      Доступ откроется после подтверждения репетитором.
                    </small>
                  </>
                ) : mode === "Register" ? (
                  <>
                    <p>
                      Создайте отдельную CRM с тестовым учеником. Используйте
                      вымышленное имя.
                    </p>
                    <label>
                      Имя преподавателя
                      <input
                        name="teacher"
                        required
                        maxLength={60}
                        placeholder="Анна Волкова"
                      />
                    </label>
                    <label>
                      Предмет
                      <input
                        name="subject"
                        required
                        maxLength={60}
                        placeholder="Математика"
                      />
                    </label>
                    <label>
                      Формат занятий
                      <select name="format" defaultValue={formats[2]}>
                        {formats.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <small>
                        Для очных встреч в демо указан вымышленный кабинет.
                      </small>
                    </label>
                    <label>
                      Стоимость часа, ₽
                      <input
                        type="number"
                        inputMode="numeric"
                        name="hourly"
                        min="1"
                        max="100000"
                        required
                        defaultValue="1800"
                      />
                    </label>
                    {code && (
                      <label>
                        Код доступа к демо
                        <input
                          name="code"
                          type="password"
                          inputMode="numeric"
                          pattern="[0-9]{8}"
                          required
                        />
                      </label>
                    )}
                  </>
                ) : mode === "Accept" ? (
                  <>
                    <p>
                      Откроется учебный профиль. Приглашение станет
                      недействительным после подтверждения.
                    </p>
                    <label>
                      Код преподавателя для родителя
                      <input
                        name="approval"
                        placeholder="Ученику не нужен"
                        maxLength={32}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    {mode === "Recover" && (
                      <p>
                        Вы получите новую пару ключей. Все прежние ключи и
                        открытые сеансы этого профиля перестанут работать.
                      </p>
                    )}
                    <label>
                      {mode === "Login"
                        ? "Ключ входа"
                        : "Одноразовый резервный ключ"}
                      <input
                        name="access"
                        type="password"
                        required
                        maxLength={110}
                      />
                    </label>
                  </>
                )}
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button
                  className="primary"
                  disabled={busy || code === undefined}
                >
                  {busy
                    ? "Подождите…"
                    : mail
                      ? "Подтвердить код"
                      : mode === "Register"
                        ? "Создать кабинет"
                        : forms[mode]}
                </button>
              </form>
              {mail && (
                <button
                  className="text"
                  disabled={busy}
                  onClick={() => {
                    receive(undefined);
                    warn("");
                  }}
                >
                  Начать заново
                </button>
              )}
              {(
                [
                  "Login",
                  "Recover",
                  ...(role
                    ? [
                        role === "teacher"
                          ? ("Register" as const)
                          : ("Join" as const),
                      ]
                    : []),
                ] as const
              )
                .filter((m) => m !== mode)
                .map((m) => (
                  <button
                    type="button"
                    className="text"
                    key={m}
                    disabled={busy}
                    onClick={() => {
                      receive(undefined);
                      choose(m);
                      warn("");
                    }}
                  >
                    {forms[m]}
                  </button>
                ))}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
