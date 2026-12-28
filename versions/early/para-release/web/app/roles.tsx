"use client";
import { Kitten } from "./kitten";
import { ChevronRight, CircleHelp } from "lucide-react";
import { Brand } from "./common";
import { zoneOrigin, currentZone } from "../lib/navigation";
export function RoleStart({ notice }: { notice?: string }) {
  const home = currentZone() ? zoneOrigin("hub") : "";
  return (
    <main className="entrance kit-menu role-start">
      <section className="login">
        <div className="cover">
          <Brand href={home + "/"} />
          <div className="cover-title">
            Время для
            <br />
            <span>занятий</span>
          </div>
          <Kitten />
        </div>
        <div className="stack pad">
          <div className="role-heading">
            <h1>Кто вы?</h1>
            <a className="where-link" href={home + "/about"}>
              <CircleHelp size={19} />
              Где я нахожусь?
            </a>
          </div>
          {notice && <p role="status">{notice}</p>}
          <div className="account-list">
            {(
              [
                ["parent", "Родитель", "Занятия и успехи ребёнка", "bloom"],
                ["student", "Ученик", "Расписание и задания", "pencils"],
                ["teacher", "Репетитор", "Ученики, уроки и оплата", "bell"],
              ] as const
            ).map(([role, label, detail, art]) => (
              <a
                key={role}
                className="account"
                href={home + "/account?role=" + role}
              >
                <span className={"role-icon " + role}>
                  <img alt="" src={`/${art}.webp`} width="72" height="50" />
                </span>
                <div>
                  {label}
                  <small>{detail}</small>
                </div>
                <ChevronRight size={20} />
              </a>
            ))}
          </div>
          <a className="link" href={home + "/account?mode=login"}>
            Уже есть аккаунт? Войти
          </a>
          <a className="role-demo" href={home + "/profiles?demo=1"}>
            Открыть демо-профили
          </a>
        </div>
      </section>
    </main>
  );
}
export const displayCode = (code: string) =>
  code.slice(0, 4) + "-" + code.slice(4, 8) + "-" + code.slice(8);
