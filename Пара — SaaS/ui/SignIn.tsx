"use client";
import { Documents } from "./Documents";
import { useState } from "react";
import { post, message } from "../lib/client";
import { Alert, Logo, Pass, Field } from "./Basics";
export function SignIn({ target }: { target: string }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="work">
      <div className="w-auth">
        <Logo />
        <section>
          <h1>Вход для преподавателя</h1>
          <form
            method="post"
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              setBusy(true);
              try {
                await post(
                  "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                location.replace(target);
              } catch (e) {
                setError(message(e));
                setBusy(false);
              }
            }}
          >
            <Field
              type="email"
              title="Электронная почта"
              autoComplete="email"
              required
              name="email"
              maxLength={250}
            />
            <Pass />
            <Alert error={error} />
            <button className="w-button bright" disabled={busy}>
              {busy ? "Входим…" : "Войти"}
            </button>
          </form>
          <a
            className="w-link"
            href={target.startsWith("/register?") ? target : "/#pricing"}
          >
            Создать аккаунт
          </a>
          <a className="w-link" href="/studio">
            Попробовать конструктор без регистрации
          </a>
        </section>
        <a className="w-hint" href="/cabinet/learn">
          Я ученик или родитель
        </a>
        <Documents />
      </div>
    </main>
  );
}
