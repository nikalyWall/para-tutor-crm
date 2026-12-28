import type { NavProps, DemoRole } from "./types";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <a
      className="para-brand"
      href="#start"
      aria-label="Пара, в начало"
      onClick={onClick}
    >
      <img src="/mark.svg" width="24" height="24" alt="" />
      Пара
    </a>
  );
}
export const roles: [DemoRole, string][] = [
  ["today", "Репетитор"],
  ["student", "Ученик"],
  ["family", "Родитель"],
];

export default function Hero({ open, selectRole, signed }: NavProps) {
  const [menu, setMenu] = useState("");
  const hover = useRef(false);
  const demoButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  function close() {
    hover.current = false;
    setMenu("");
  }
  useEffect(() => {
    if (!menu) return;
    const outside = (e: Event) => {
      if (!(e.target instanceof Node)) return;
      if (
        !header.current?.querySelector(".para-menu." + menu)?.contains(e.target)
      )
        close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!hover.current || header.current?.contains(document.activeElement))
          header.current
            ?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')
            ?.focus({ preventScroll: true });
        close();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  useEffect(() => {
    const mobile = matchMedia("(max-width:950px)");
    mobile.addEventListener("change", close);
    return () => mobile.removeEventListener("change", close);
  }, []);
  const trigger = (
    name: "roles" | "open" | "mobile",
    label: ReactNode,
    body: ReactNode,
  ) => (
    <div
      className={"para-menu " + name}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse" || menu === name || innerWidth <= 950)
          return;
        if (header.current?.querySelector(".para-pop:focus-within")) return;
        hover.current = true;
        setMenu(name);
      }}
      onPointerLeave={(event) => {
        if (
          event.pointerType === "mouse" &&
          menu === name &&
          hover.current &&
          !event.currentTarget.contains(document.activeElement)
        )
          close();
      }}
    >
      <button
        ref={name === "open" ? demoButton : undefined}
        type="button"
        aria-label={name === "open" ? "Открыть демо" : undefined}
        aria-controls={"nav-" + name}
        aria-expanded={menu === name}
        onClick={() => {
          const active = menu === name && !hover.current;
          hover.current = false;
          setMenu(active ? "" : name);
        }}
      >
        {label}
        {name !== "mobile" && <ChevronDown />}
      </button>
      <div className="para-pop" id={"nav-" + name} hidden={menu !== name}>
        {body}
      </div>
    </div>
  );
  const contents = roles.map(([id, text]) => (
    <a
      href={id === "today" ? "#teacher" : "#family"}
      onClick={() => {
        close();
        selectRole(id);
      }}
      key={id}
    >
      {text}
    </a>
  ));
  const start = (
    <a
      className="para-create"
      href={signed ? "/studio" : "#pricing"}
      onClick={close}
    >
      {signed ? "Мой сайт" : "Создать сайт"}
    </a>
  );
  const login = (
    <a
      className="para-login"
      href={signed ? "/account" : "/login"}
      onClick={close}
    >
      {signed ? "Аккаунт" : "Войти"}
    </a>
  );
  const links = (
    <>
      <a href="#lesson" onClick={close}>
        Пробный урок
      </a>
      <a href="#styles" onClick={close}>
        Оформление
      </a>
      <a href="#pricing" onClick={close}>
        Тарифы
      </a>
    </>
  );
  return (
    <>
      <header ref={header}>
        <div className="para-nav">
          <Brand onClick={close} />
          <nav aria-label="Навигация">
            {trigger("roles", "Кабинеты", contents)}
            {links}
          </nav>
          <div className="para-access">
            {login}
            {trigger(
              "open",
              <>
                <span className="para-wide-demo">Открыть демо</span>
                <span className="para-short-demo">Демо</span>
              </>,
              roles.map(([id, text]) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    demoButton.current?.focus({ preventScroll: true });
                    close();
                    open(id);
                  }}
                >
                  {text}
                  <ArrowUpRight />
                </button>
              )),
            )}
            {start}
          </div>
          {trigger(
            "mobile",
            <>
              <span className="visually-hidden">
                {menu === "mobile" ? "Закрыть меню" : "Меню"}
              </span>
              {menu === "mobile" ? <X /> : <Menu />}
            </>,
            <>
              {login}
              {contents}
              {links}
            </>,
          )}
        </div>
      </header>
      <div className="para-hero">
        <h1>Один урок. Три кабинета.</h1>
        <p>
          «Пара» — расписание, задания и оплаты для репетитора, ученика и
          родителей
        </p>
      </div>
    </>
  );
}
