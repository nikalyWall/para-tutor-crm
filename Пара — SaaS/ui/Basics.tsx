"use client";
import {
  useRef,
  useEffect,
  useState,
  type ReactNode,
  type InputHTMLAttributes,
} from "react";
import { Check, Copy, Eye, EyeOff, X, LogOut } from "lucide-react";
import { post, copy, message } from "../lib/client";
import "./work.css";
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <a href={href} className="w-logo" aria-label="Пара, на главную">
      <img src="/mark.svg" width="24" height="24" alt="" />
      Пара
    </a>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      className="w-sheet"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="w-flex spread">
          <h2>{title}</h2>
          <button
            className="w-icon"
            aria-label="Закрыть"
            type="button"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Pass({
  title = "Пароль",
  name = "password",
  newPass = false,
}: {
  title?: string;
  name?: string;
  newPass?: boolean;
}) {
  const [plain, show] = useState(false);
  return (
    <label className="w-label">
      {title}
      <span className="w-pw">
        <input
          className="w-input"
          name={name}
          minLength={10}
          maxLength={200}
          required
          type={plain ? "text" : "password"}
          autoComplete={newPass ? "new-password" : "current-password"}
          placeholder={newPass ? "Не менее 10 символов" : ""}
        />
        <button
          type="button"
          className="w-icon"
          aria-label={plain ? "Скрыть пароль" : "Показать пароль"}
          onClick={() => show(!plain)}
        >
          {plain ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
export function Field({
  title,
  ...props
}: { title: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="w-label">
      {title}
      <input className="w-input" {...props} />
    </label>
  );
}
export function CopyLink({
  url,
  label = "Скопировать ссылку",
  open = false,
}: {
  url: string;
  label?: string;
  open?: boolean;
}) {
  const [copied, set] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="w-copy">
      <input
        ref={ref}
        aria-label="Ссылка"
        value={url}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        title={copied ? "Скопировано" : label}
        aria-label={copied ? "Скопировано" : label}
        onClick={async () => {
          const ok = await copy(url);
          set(ok);
          if (!ok) ref.current?.select();
          setTimeout(() => set(false), 2200);
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Готово" : "Копировать"}
      </button>
      {open && (
        <a href={url} target="_blank" rel="noreferrer">
          Открыть
        </a>
      )}
    </div>
  );
}
export function Exit({
  family = false,
  workspace,
}: {
  family?: boolean;
  workspace: string;
}) {
  const [error, set] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await post("logout", { workspace }, family ? "family" : "owner");
            location.replace(family ? "/join" : "/");
          } catch (e) {
            set(message(e));
          }
        }}
        className="w-button quiet"
      >
        <LogOut />
        Выйти
      </button>
      {error && (
        <div className="w-err" role="alert">
          {error}
        </div>
      )}
    </>
  );
}
export function Alert({ error }: { error: string }) {
  return error ? (
    <p className="w-err" role="alert">
      {error}
    </p>
  ) : null;
}
