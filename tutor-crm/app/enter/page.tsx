"use client";
import { useEffect, useRef, useState } from "react";
import { currentZone, zoneOrigin } from "../../lib/navigation";
import { accountRequest } from "../access-panel";
export default function Enter() {
  const init = useRef(false),
    [error, set] = useState(false);
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    const access = location.hash.slice(1);
    history.replaceState(null, "", "/enter");
    accountRequest("accountExchange", { access })
      .then(({ marker }) => {
        if (!/^device-[a-f0-9]{20}$/.test(marker)) throw Error();
        location.replace(
          (currentZone() === "hub" ? "/parent" : "/") + "#crm=" + marker,
        );
      })
      .catch(() => set(true));
  }, []);
  return (
    <main className="entrance">
      <section className="panel stack">
        {error ? (
          <>
            <h1>Повторите вход</h1>
            <p>Билет уже использован или истёк.</p>
            <a className="link" href={zoneOrigin("hub") + "/account#login"}>
              Войти по ключу
            </a>
          </>
        ) : (
          <h1>Открываем кабинет…</h1>
        )}
      </section>
    </main>
  );
}
