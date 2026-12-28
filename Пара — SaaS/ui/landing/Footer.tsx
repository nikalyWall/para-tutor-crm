import { Documents } from "../Documents";
import type { NavProps } from "./types";
import { Brand, roles } from "./Hero";
import { ArrowUp } from "lucide-react";
export default function Footer({ open, selectRole, signed }: NavProps) {
  return (
    <footer>
      <Brand />
      <div>
        <strong>Кабинеты</strong>
        {roles.map(([id, text]) => (
          <button key={id} onClick={() => open(id)}>
            {text}
          </button>
        ))}
      </div>
      <div>
        <strong>Знакомство</strong>
        <a href="#teacher">Репетитору</a>
        <a href="#family" onClick={() => selectRole("family")}>
          Семье
        </a>
        <a href="#lesson">Пробный урок</a>
      </div>
      <div>
        <strong>Преподавателю</strong>
        <a href="#styles">Выбрать стиль</a>
        <a href="#pricing">Тарифы</a>
        <a href={signed ? "/studio" : "#pricing"}>
          {signed ? "Мой сайт" : "Создать сайт"}
        </a>
        <a href={signed ? "/account" : "/login"}>
          {signed ? "Аккаунт" : "Войти"}
        </a>
        <a href="#start">
          Наверх <ArrowUp />
        </a>
      </div>
      <p>© Пара, 2026 · Демо с учебными данными</p>
      <Documents />
    </footer>
  );
}
