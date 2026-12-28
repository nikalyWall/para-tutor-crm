import { currentPlan } from "../../lib/server";
import { pilotMode } from "../../lib/db";
import { Documents } from "../../ui/Documents";
import { Logo } from "../../ui/Basics";
import { Pricing } from "../../ui/Pricing";
import "../../ui/account.css";
export const metadata = { title: "Тарифы" };
export default async function Page() {
  const active = await currentPlan();
  return (
    <main className="work">
      <div className="account">
        <header className="w-flex spread">
          <Logo />
          <div className="w-flex">
            <a className="w-button quiet" href={active ? "/account" : "/login"}>
              {active ? "Аккаунт" : "Войти"}
            </a>
            <a className="w-button bright" href="/studio">
              {active ? "Мой сайт" : "Конструктор"}
            </a>
          </div>
        </header>
        <Pricing
          signed={!!active}
          active={active ?? undefined}
          pilot={pilotMode}
        />
        <Documents />
      </div>
    </main>
  );
}
