"use client";
import { useState } from "react";
import { sampleAccess, zoneOrigin } from "../lib/navigation";
export async function accountRequest(action: string, data: object) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  const v = await r.json();
  if (!r.ok)
    throw Object.assign(Error(v.error || "Не удалось выполнить действие."), {
      status: r.status,
    });
  return v;
}
export function AccountExit() {
  const [error, warn] = useState("");
  return (
    <>
      <button
        className="text"
        onClick={async () => {
          try {
            await accountRequest("accountLogout", { access: sampleAccess() });
            localStorage.removeItem("para.parentDevice");
            location.replace("/account#login");
          } catch {
            warn("Не удалось выйти. Повторите попытку.");
          }
        }}
      >
        Выйти
      </button>
      {error && <small>{error}</small>}
    </>
  );
}
export function AccessPanel({ student }: { student: string }) {
  const [role, pick] = useState("student"),
    [approval, proof] = useState(""),
    [checked, check] = useState(false),
    [url, set] = useState(""),
    [note, show] = useState(""),
    [busy, wait] = useState(false),
    [confirm, ask] = useState(false);
  async function action(remove: boolean) {
    wait(true);
    show("");
    set("");
    proof("");
    try {
      const r = await accountRequest(
        remove ? "accountRemove" : "accountInvite",
        { access: sampleAccess(), student, role, checked },
      );
      proof(r.approval || "");
      check(false);
      if (remove)
        show("Доступ отозван. Ключи и прежние приглашения отключены.");
      else set(zoneOrigin("hub") + "/account#invite=" + r.invite);
    } catch (e) {
      show((e as Error).message);
    } finally {
      wait(false);
      ask(false);
    }
  }
  return (
    <>
      <label>
        Для кого
        <select
          disabled={busy}
          value={role}
          onChange={(e) => {
            pick(e.target.value);
            proof("");
            check(false);
            show("");
            set("");
            ask(false);
          }}
        >
          <option value="student">Ученик</option>
          <option value="parent">Родитель</option>
        </select>
      </label>
      <p>
        Только для проверки. Никаких сообщений не отправляем. Новое приглашение
        заменяет предыдущее и действует 24 часа.
      </p>
      {role === "parent" && (
        <label>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => check(e.target.checked)}
          />{" "}
          В учебном сценарии я проверил полномочия родителя именно этого ученика
        </label>
      )}
      <button
        className="primary"
        disabled={busy || (role === "parent" && !checked)}
        onClick={() => action(false)}
      >
        Создать тестовое приглашение
      </button>
      {approval && (
        <label>
          Отдельный код родителя
          <input readOnly value={approval} onFocus={(e) => e.target.select()} />
          <small>Скопируйте для проверки. В ссылке этого кода нет.</small>
        </label>
      )}
      {url && (
        <a className="link" href={url} target="_blank" rel="noreferrer">
          Проверить приглашение ↗
        </a>
      )}
      {note && <p role="status">{note}</p>}
      {confirm ? (
        <>
          <p>Отключить приглашение, ключи и все сеансы выбранного профиля?</p>
          <button
            className="danger"
            disabled={busy}
            onClick={() => action(true)}
          >
            Отключить доступ
          </button>
          <button disabled={busy} onClick={() => ask(false)}>
            Отмена
          </button>
        </>
      ) : (
        <button className="text" disabled={busy} onClick={() => ask(true)}>
          Отозвать доступ
        </button>
      )}
    </>
  );
}
export function CloseDemo() {
  const [ask, toggle] = useState(false),
    [error, warn] = useState("");
  return ask ? (
    <>
      <p>
        Все кабинеты, приглашения и сайт этого демо станут недоступны. Учебные
        записи останутся в базе. Вернуть доступ нельзя.
      </p>
      <button
        className="danger"
        onClick={async () => {
          try {
            await accountRequest("accountClose", {
              access: sampleAccess(),
              confirm: true,
            });
            location.replace(zoneOrigin("hub") + "/account");
          } catch {
            warn("Не удалось закрыть демо.");
          }
        }}
      >
        Отключить все кабинеты
      </button>
      <button onClick={() => toggle(false)}>Отмена</button>
      {error && <p>{error}</p>}
    </>
  ) : (
    <button className="text" onClick={() => toggle(true)}>
      Закрыть демо
    </button>
  );
}
const labels: Record<string, string> = {
  export: "Выгрузка данных",
  feedback: "Комментарий об успехах",
  join: "Вход по коду ученика",
  approveJoin: "Доступ разрешён",
  rejectJoin: "Запрос отклонён",
  erased: "Данные удалены",
  eraseRequest: "Запрос удаления",
  login: "Вход",
  logout: "Выход",
  exitAll: "Выход на всех устройствах",
  register: "Регистрация",
  backup: "Восстановление",
  invite: "Приглашение принято",
  "invite-parent": "Приглашение родителя",
  "invite-student": "Приглашение ученика",
  "remove-parent": "Доступ родителя отозван",
  "remove-student": "Доступ ученика отозван",
  wrongApproval: "Ошибка проверки родителя",
  wrongCode: "Неверный код",
  message: "Сообщение",
  settings: "Настройки",
  pay: "Оплата",
  done: "Урок проведён",
  absent: "Пропуск",
  student: "Новый ученик",
  create: "Новый урок",
  move: "Перенос",
  cancel: "Отмена",
  card: "Карточка ученика",
  clock: "Демо-часы",
  apply: "Заявка",
};
export function Audit() {
  const [audit, set] = useState<{
      sessions: number;
      events: { actor: string; at: string; event: string }[];
    }>(),
    [note, warn] = useState("");
  const actors: Record<string, string> = {
    teacher: "Преподаватель",
    parent: "Родитель",
    student: "Ученик",
    guest: "Гость",
    system: "Система",
  };
  async function run(exit = false) {
    try {
      warn("");
      const r = await accountRequest(exit ? "accountExitAll" : "accountAudit", {
        access: sampleAccess(),
      });
      if (exit) location.replace(zoneOrigin("hub") + "/account#login");
      else set(r);
    } catch {
      warn("Действие недоступно. Проверьте соединение и сеанс.");
    }
  }
  return (
    <>
      <button onClick={() => run()}>Журнал действий</button>
      {audit && (
        <div className="stack">
          <b>Активных сеансов во всех кабинетах — {audit.sessions}</b>
          <small>Последние 50 событий по времени устройства</small>
          <div style={{ maxHeight: 320, overflow: "auto" }}>
            {audit.events.map((e, i) => (
              <p key={i}>
                {labels[e.event] || "Изменение данных"}
                <small style={{ display: "block" }}>
                  {actors[e.actor]} · {new Date(e.at).toLocaleString("ru-RU")}
                </small>
              </p>
            ))}
          </div>
        </div>
      )}
      {note && <p role="alert">{note}</p>}
      <button onClick={() => run(true)}>Выйти на всех моих устройствах</button>
    </>
  );
}
export function Privacy() {
  const [role, pick] = useState("");
  async function erase(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const login = new FormData(event.currentTarget).get("login");
    wait(true);
    try {
      await accountRequest("accountEraseConfirm", {
        access: sampleAccess(),
        login,
        role,
        confirm: true,
      });
      if (role === "parent")
        try {
          localStorage.removeItem("para.parentDevice");
        } catch {}
      location.replace(zoneOrigin("hub") + "/account#erased");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const [pending, wait] = useState(false),
    [note, warn] = useState(""),
    [ask, confirm] = useState(false);
  async function run(erase: boolean) {
    wait(true);
    warn("");
    try {
      const v = await accountRequest(
        erase ? "accountEraseRequest" : "accountExport",
        { access: sampleAccess(), confirm: erase },
      );
      if (erase) {
        pick(v.role);
        warn("");
        confirm(false);
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(v, null, 2)], { type: "application/json" }),
      );
      a.download = "para-demo.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      warn("Действие недоступно. Проверьте сеанс и повторите позже.");
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Мои данные</summary>
      <div className="stack">
        <small>
          В файле будут данные вашего профиля, расписание и ваши сообщения. У
          родителя нет отдельной анкеты.
        </small>
        <button disabled={pending} onClick={() => run(false)}>
          Скачать данные JSON
        </button>
        {role ? (
          <form onSubmit={erase} className="stack">
            <strong>Подтвердите удаление в течение 15 минут</strong>
            <p>
              {role === "teacher"
                ? "Вся учебная CRM, включая кабинеты учеников и родителей, сайт, платежи и переписку, будет удалена."
                : role === "student"
                  ? "Удалятся ваша карточка, занятия, платежи, диалог и доступ родителя."
                  : "Удалятся ваш доступ и весь диалог с преподавателем. Занятия и карточка ребёнка сохранятся."}{" "}
              Отменить удаление нельзя. Ранее сделанные резервные копии не
              изменятся.
            </p>
            <label>
              Личный ключ входа
              <input
                required
                type="password"
                autoComplete="off"
                name="login"
                maxLength={110}
              />
            </label>
            <button className="danger" disabled={pending}>
              Удалить безвозвратно
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                pick("");
                warn("");
              }}
            >
              Не удалять
            </button>
          </form>
        ) : ask ? (
          <>
            <p>
              Заявка попадёт в журнал демо. Автоматического удаления и отправки
              писем нет.
            </p>
            <button disabled={pending} onClick={() => run(true)}>
              Записать заявку
            </button>
            <button onClick={() => confirm(false)}>Отмена</button>
          </>
        ) : (
          <button className="text" onClick={() => confirm(true)}>
            Запросить удаление
          </button>
        )}
        {note && <p role="status">{note}</p>}
      </div>
    </details>
  );
}
export function JoinDecision({
  student,
  number,
  role,
  refresh,
}: {
  student: string;
  number: string;
  role: string;
  refresh: () => Promise<void>;
}) {
  const [checked, check] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function decide(approve: boolean) {
    wait(true);
    try {
      await accountRequest("accountDecide", {
        access: sampleAccess(),
        student,
        number,
        role,
        approve,
        checked,
      });
      await refresh();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="code-box">
      <strong>{role === "parent" ? "Родитель" : "Ученик"} просит доступ</strong>
      <b className="join-number">{number}</b>
      <label>
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => check(e.target.checked)}
        />{" "}
        {role === "parent"
          ? "Я сверил номер запроса и полномочия родителя"
          : "Я сверил номер запроса с учеником"}
      </label>
      <button
        disabled={busy || !checked}
        className="primary"
        onClick={() => decide(true)}
      >
        Разрешить доступ
      </button>
      <button disabled={busy} onClick={() => decide(false)}>
        Отклонить
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
