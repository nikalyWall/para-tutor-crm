"use client";
import { useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Copy } from "lucide-react";
import { personalURL, familyURL } from "../lib/navigation";
import type { Branding, Identity } from "../lib/shared";
import { Brand, Avatar } from "./common";

export function CopyLink({
  url,
  children,
}: {
  url: string;
  children: React.ReactNode;
}) {
  const [done, set] = useState<"copied" | "manual" | "">("");
  return (
    <div className="kit-copy">
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            set("copied");
            setTimeout(() => set(""), 2300);
          } catch {
            set("manual");
          }
        }}
      >
        {done === "copied" ? (
          <>
            <Check />
            Ссылка скопирована
          </>
        ) : (
          <>
            <Copy />
            {children}
          </>
        )}
      </button>
      {done === "manual" && (
        <label>
          Скопируйте ссылку
          <input readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
export function KitMenu({ kit }: { kit: Identity }) {
  return (
    <main className="entrance kit-menu">
      <section className="login">
        <div className="cover">
          <Brand brand={kit.brand} href={personalURL("hub")} />
          <div className="cover-title">{kit.subject}</div>
          <img
            alt=""
            src={
              /математ|геометр|физик|алгебр/i.test(kit.subject)
                ? "/geometry.svg"
                : "/study.svg"
            }
          />
        </div>
        <div className="stack pad">
          <small>Персональное демо</small>
          <h1>Выберите, с чего начать</h1>
          <p>
            Запишите ученика на сайте, затем откройте расписание преподавателя.
            Изменения увидят все, у кого есть эта ссылка.
          </p>
          <div className="account-list">
            {kit.published ? (
              <a className="account" href={personalURL("site")}>
                <span className="book-mark" />
                <div>
                  Сайт записи<small>{kit.subject}</small>
                </div>
                <ArrowUpRight />
              </a>
            ) : (
              <p>Запись закрыта в настройках преподавателя.</p>
            )}
            {(["teacher", "student"] as const).map((role) => (
              <a key={role} href={personalURL(role)} className="account">
                <Avatar name={kit[role] || "Ученик"} />
                <div>
                  {kit[role]}
                  <small>
                    Кабинет {role === "teacher" ? "преподавателя" : "ученика"}
                  </small>
                </div>
                <ChevronRight />
              </a>
            ))}
            {kit.family && (
              <a href={familyURL(kit.family) + "&from=hub"} className="account">
                <img alt="" className="avatar" src="/180.png" />
                <div>
                  Кабинет родителя<small>Посещения и чат</small>
                </div>
                <ChevronRight />
              </a>
            )}
          </div>
          <small>
            Демо работает на учебных данных. Используйте вымышленные контакты.
          </small>
          <CopyLink url={personalURL("hub")}>
            Скопировать ссылку на всю CRM
          </CopyLink>
        </div>
      </section>
    </main>
  );
}

export function Preferences({
  value,
  onTheme,
}: {
  value: Branding;
  onTheme?: (theme: Branding["theme"]) => void;
}) {
  return (
    <>
      <div className="kit-pair">
        <label>
          Название сайта
          <input
            name="brand"
            required
            maxLength={28}
            defaultValue={value.brand}
          />
        </label>
        <label>
          Оформление
          <select
            name="theme"
            defaultValue={value.theme}
            onChange={(e) => onTheme?.(e.target.value as Branding["theme"])}
          >
            <option value="pine">Хвоя</option>
            <option value="sea">Индиго</option>
            <option value="clay">Терракота</option>
          </select>
        </label>
      </div>
      <div className="kit-pair">
        <label>
          Telegram · по желанию
          <input
            name="telegram"
            maxLength={150}
            defaultValue={value.telegram}
            placeholder="@имя или t.me/…"
          />
        </label>
        <label>
          ВКонтакте · по желанию
          <input
            name="vk"
            maxLength={150}
            defaultValue={value.vk}
            placeholder="vk.com/…"
          />
        </label>
      </div>
      <div className="kit-options">
        <label className="check">
          <input name="auto" type="checkbox" defaultChecked={value.auto} />
          Записывать сразу, без подтверждения преподавателя
        </label>
        <label className="check">
          <input
            name="homework"
            type="checkbox"
            defaultChecked={value.homework}
          />
          Домашние задания в кабинете ученика
        </label>
        <label className="check">
          <input
            name="progress"
            type="checkbox"
            defaultChecked={value.progress}
          />
          Прогресс ученика за неделю
        </label>
      </div>
    </>
  );
}
