import { currentSpace } from "../../lib/server";
import { pilotMode } from "../../lib/db";
import { Logo } from "../../ui/Basics";
import { Pricing } from "../../ui/Pricing";
import "../../ui/account.css";
export const metadata = { title: "Тарифы" };
export default async function Page() {
  const w = await currentSpace();
  return (
    <main className="work">
      <div className="account">
        <header className="w-flex spread">
          <Logo />
          <div className="w-flex">
            <a className="w-button quiet" href={w ? "/account" : "/login"}>
              {w ? "Аккаунт" : "Войти"}
            </a>
            <a className="w-button bright" href="/studio">
              {w ? "Мой сайт" : "Конструктор"}
            </a>
          </div>
        </header>
        <Pricing signed={!!w} active={w?.plan} pilot={pilotMode} />
      </div>
    </main>
  );
}
