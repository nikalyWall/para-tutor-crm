"use client";
import { Brand, roles } from "../hero-and-navigation/Para";
import { ArrowUp } from "lucide-react";
export default function Footer({ open, selectRole }) {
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
        <strong>Оформление</strong>
        <a href="#styles">Выбрать стиль</a>
        <a href="#start">
          Наверх <ArrowUp />
        </a>
      </div>
      <p>© Пара, 2026</p>
      <p>Демо с учебными данными</p>
    </footer>
  );
}
