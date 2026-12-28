"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Link2, Copy, Check } from "lucide-react";
import { post, message, copy } from "../lib/client";
import "./family-tools.css";
type Who = "teacher" | "student" | "parent";
const roles = {
  teacher: "Преподаватель",
  student: "Ученик",
  parent: "Родитель",
};
type Message = { id: string; sent: string; sender: Who; body: string };
export function Thread({
  student,
  workspace,
  who,
}: {
  student?: string;
  workspace?: string;
  who: Who;
}) {
  const [rows, set] = useState<Message[]>([]),
    [text, write] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    request = useRef(0);
  const role = who === "teacher" ? "owner" : "family";
  async function run(sending: boolean) {
    if (sending && (!text.trim() || busy)) return;
    const n = ++request.current;
    if (sending) wait(true);
    try {
      const r = await post<{ messages: Message[] }>(
        sending ? "send" : "thread",
        { student, workspace, text: sending ? text : undefined },
        role,
      );
      if (n !== request.current) return;
      if (sending) write("");
      warn("");
      const box = list.current;
      const follow =
        sending ||
        !box ||
        box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      set(r.messages);
      if (follow)
        requestAnimationFrame(() => {
          if (list.current) list.current.scrollTop = list.current.scrollHeight;
        });
    } catch (e) {
      if (n === request.current) warn(message(e));
    } finally {
      if (sending) wait(false);
    }
  }
  useEffect(() => {
    if (busy) return;
    run(false);
    const timer = setInterval(() => {
      if (!document.hidden) run(false);
    }, 12000);
    return () => {
      clearInterval(timer);
    };
  }, [busy, student, workspace, who]);
  return (
    <section className="ft-thread">
      <h3>
        <MessageCircle /> Общий чат
      </h3>
      <p>Сообщения видят преподаватель, ученик и подключённый родитель.</p>
      <div className="ft-log" role="log" ref={list}>
        {!rows.length && <span>Здесь появятся ваши сообщения</span>}
        {rows.map((m) => (
          <div className="ft-message" key={m.id} data-mine={m.sender === who}>
            <small>
              {roles[m.sender]} ·{" "}
              {new Date(m.sent).toLocaleString("ru-RU", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </small>
            <div>{m.body}</div>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(true);
        }}
      >
        <textarea
          rows={2}
          name="text"
          maxLength={1500}
          aria-label="Сообщение"
          placeholder="Написать сообщение"
          value={text}
          disabled={busy}
          onChange={(e) => write(e.target.value)}
        />
        <button
          aria-label="Отправить сообщение"
          disabled={busy || !text.trim()}
          type="submit"
        >
          <Send />
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function InviteCopy({ value }: { value: string }) {
  const [copied, save] = useState(false);
  const link = useRef<HTMLInputElement>(null);
  return (
    <div className="ft-copy">
      <input
        ref={link}
        aria-label="Одноразовая ссылка"
        readOnly
        value={value}
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        onClick={async () => {
          if (await copy(value)) {
            save(true);
            setTimeout(() => save(false), 2400);
          } else link.current?.select();
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Готово" : "Копировать"}
      </button>
    </div>
  );
}
export function BotPanel({
  connected,
  available,
  reload,
  workspace,
  family = false,
}: {
  connected: boolean;
  available: boolean;
  reload: () => Promise<void>;
  workspace?: string;
  family?: boolean;
}) {
  const [url, update] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const [confirm, ask] = useState(false);
  async function go() {
    if (connected && !confirm) {
      ask(true);
      return;
    }
    wait(true);
    warn("");
    try {
      const result = await post(
        connected ? "unlink" : "bind",
        { workspace },
        family ? "family" : "owner",
      );
      ask(false);
      update(result.link || "");
      await reload();
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ft-bot">
      <h3>
        <Send /> Telegram-бот
      </h3>
      <p>
        {connected
          ? "Профиль связан с Telegram. Уведомления приходят в личный чат."
          : available
            ? "Получайте напоминания и согласовывайте переносы в Telegram."
            : "Бот пока не настроен на сервере. Уведомления в Telegram отключены."}
      </p>
      {(connected || available) && (
        <button
          type="button"
          className="soft w-button"
          disabled={busy}
          onClick={go}
        >
          <Link2 />
          {connected
            ? confirm
              ? "Да, отключить"
              : "Отключить Telegram"
            : "Подключить Telegram"}
        </button>
      )}
      {confirm && (
        <button
          className="soft w-button"
          type="button"
          onClick={() => ask(false)}
        >
          Отмена
        </button>
      )}
      {url && !connected && (
        <>
          <p>
            Откройте ссылку в своём Telegram и нажмите «Старт». Ссылка действует
            10 минут. Не пересылайте её другим людям.
          </p>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="link w-link"
          >
            Перейти в Telegram
          </a>
          <button
            className="soft w-button"
            type="button"
            onClick={() => reload()}
          >
            Проверить подключение
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
