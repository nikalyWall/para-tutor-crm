"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  CircleCheck,
  Compass,
  Copy,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from "lucide-react";
import { currentZone } from "../lib/navigation";

const key = "para.installGuide.seen";
const continuation = "#para-continue";
let seenInPage = false;

function onIPhone() {
  return (
    typeof window !== "undefined" && /\biPhone\b/i.test(navigator.userAgent)
  );
}

function standalone() {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function seen() {
  if (seenInPage) return true;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    try {
      return window.sessionStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  }
}

export function rememberGuide() {
  if (!onIPhone()) return;
  seenInPage = true;
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* The in-memory flag still survives navigation within the app. */
    }
  }
}

// The demo uses separate origins. Only the fact of an internal transition
// travels between them. Don't touch links with private fragments.
export function continueTo(href: string) {
  if (
    !onIPhone() ||
    !href.startsWith("http") ||
    href.includes("#") ||
    new URL(href).origin === location.origin
  )
    return href;
  return href + continuation;
}

function GuideContent({
  safari,
  close,
}: {
  safari: boolean;
  close: () => void;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "manual">("idle");
  const link = location.origin + location.pathname;
  const zone = currentZone();
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }
  return (
    <div className="install-body">
      <div className="install-art" aria-hidden="true">
        <svg
          viewBox="0 0 240 96"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M9 69C51 81 60 44 40 47C21 51 51 87 76 55M62 56l14-1-2 14"
            stroke="#408471"
            strokeWidth="2.4"
          />
          <path
            d="m166 28 8-11m0 20 17-5m-17 15 11 4"
            stroke="#e88447"
            strokeWidth="3.5"
          />
          <path
            fill="#f3b13e"
            d="M62 7Q63 20 74 21Q63 22 62 34Q61 22 50 21Q61 20 62 7M198 58Q199 69 208 70Q199 71 198 81Q197 71 188 70Q197 69 198 58"
          />
        </svg>
        <img src="/180.png?v=2" width={76} height={76} alt="" />
      </div>
      <h2 id="install-title" tabIndex={-1}>
        «Пара» на iPhone
      </h2>
      <button
        type="button"
        className="round close-guide"
        aria-label="Закрыть подсказку"
        onClick={close}
      >
        <X />
      </button>

      <p id="install-description">
        {zone === "hub"
          ? "Выберите профиль и добавьте его на главный экран. Значок откроет ваш кабинет."
          : "Добавьте значок на главный экран, чтобы открывать «Пару» одним касанием."}
      </p>
      {!safari && (
        <div className="safari-note">
          <b>
            <Compass />
            Откройте страницу в Safari
          </b>
          <p>Скопируйте ссылку и вставьте её в адресную строку Safari.</p>
          {copy === "manual" ? (
            <input
              readOnly
              aria-label="Ссылка для Safari"
              value={link}
              onFocus={(e) => e.currentTarget.select()}
            />
          ) : (
            <button type="button" onClick={copyLink} aria-live="polite">
              {copy === "copied" ? (
                <>
                  <Check />
                  Ссылка скопирована
                </>
              ) : (
                <>
                  <Copy />
                  Скопировать ссылку
                </>
              )}
            </button>
          )}
        </div>
      )}
      <ol className="install-steps">
        <li>
          <span>
            <Share />
          </span>
          <div>
            <b>Нажмите «Поделиться»</b>
            <small>В Safari эта кнопка может быть в меню «…».</small>
          </div>
        </li>
        <li>
          <span>
            <SquarePlus />
          </span>
          <div>
            <b>Выберите «На экран „Домой“»</b>
            <small>Прокрутите список действий вниз.</small>
          </div>
        </li>
        <li>
          <span>
            <CircleCheck />
          </span>
          <div>
            <b>Нажмите «Добавить»</b>
            <small>
              Если видите переключатель «Открыть как веб‑приложение», сначала
              включите его.
            </small>
          </div>
        </li>
      </ol>
      <details>
        <summary>
          Не вижу нужного пункта <ChevronDown />
        </summary>
        <p>
          Внизу меню «Поделиться» нажмите «Редактировать действия» и добавьте
          пункт «На экран „Домой“».
        </p>
      </details>
      <button type="button" className="primary guide-done" onClick={close}>
        Понятно
      </button>
    </div>
  );
}

export function InstallGuide() {
  const [browser, setBrowser] = useState<"safari" | "other">();
  const [opened, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (
      !onIPhone() ||
      window.self !== window.top ||
      ["/status", "/mini", "/connect"].includes(location.pathname)
    )
      return;
    if (location.hash === continuation) {
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
      rememberGuide();
    }
    const display = window.matchMedia("(display-mode: standalone)");
    const check = () => {
      if (standalone()) {
        setOpen(false);
        setBrowser(undefined);
        return;
      }
      const ua = navigator.userAgent;
      setBrowser(
        /Version\/.*Safari\//.test(ua) &&
          !/CriOS|FxiOS|EdgiOS|OPiOS|Telegram|Instagram|FBAN|FBAV/i.test(ua)
          ? "safari"
          : "other",
      );
      if (!seen() && document.visibilityState === "visible") setOpen(true);
    };
    check();
    display.addEventListener("change", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      display.removeEventListener("change", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!opened || !dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector("h2")?.focus({ preventScroll: true });
    rememberGuide();
  }, [opened]);

  if (!browser) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="install-link"
        onClick={() => setOpen(true)}
      >
        <Smartphone />
        На экран «Домой»
      </button>
      {opened &&
        createPortal(
          <dialog
            ref={ref}
            className="install-sheet"
            aria-labelledby="install-title"
            aria-describedby="install-description"
            onClick={(e) => {
              if (e.target === e.currentTarget) e.currentTarget.close();
            }}
            onClose={() => setOpen(false)}
          >
            <GuideContent
              safari={browser === "safari"}
              close={() => ref.current?.close()}
            />
          </dialog>,
          document.body,
        )}
    </>
  );
}
