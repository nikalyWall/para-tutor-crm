import { cookies } from "next/headers";
import { familyCookie } from "../../../lib/account";
import { family, portal } from "../../../lib/families";
import { tx } from "../../../lib/db";
import { AppMeta, RegisterApp } from "../../../ui/Install";
import { Logo } from "../../../ui/Basics";
import { Portal } from "../../../ui/Portal";
export const metadata = { title: "Дневник" };
export default async function Page() {
  const raw = (await cookies()).get(familyCookie)?.value;
  const state = await tx(async (d) => {
    const id = await family(d, raw);
    return id ? portal(d, id, { action: "portal" }) : null;
  });
  if (!state)
    return (
      <main className="work">
        <RegisterApp role="learn" enabled={false} />
        <div className="w-auth">
          <Logo />
          <section>
            <h1>Вход по приглашению</h1>
            <p>
              Откройте ссылку, которую прислал преподаватель. Для ученика и
              родителя нужны разные приглашения.
            </p>
            <p>Если срок доступа закончился, попросите новую ссылку.</p>
            <a href="/login?to=crm" className="w-link">
              Я преподаватель
            </a>
          </section>
        </div>
      </main>
    );
  return (
    <>
      <AppMeta role="learn" />
      <Portal initial={JSON.parse(JSON.stringify(state))} />
    </>
  );
}
