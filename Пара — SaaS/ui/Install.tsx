"use client";
import { useState, useEffect } from "react";
import { Smartphone } from "lucide-react";
type BeforeInstall = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function AppMeta({ role }: { role: "crm" | "learn" }) {
  return (
    <>
      <link
        rel="manifest"
        href={"/cabinet/" + role + "/manifest.webmanifest"}
        crossOrigin="use-credentials"
      />
      <link rel="apple-touch-icon" href="/180.png" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta
        name="apple-mobile-web-app-title"
        content={role === "crm" ? "Пара" : "Дневник"}
      />
    </>
  );
}
let ready: BeforeInstall | null = null;
export function RegisterApp({
  role,
  enabled,
}: {
  role: "crm" | "learn";
  enabled: boolean;
}) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const scope = "/cabinet/" + role;
    const prompt = (e: Event) => {
      e.preventDefault();
      ready = e as BeforeInstall;
      window.dispatchEvent(new Event("para-ready"));
    };
    if (enabled) {
      window.addEventListener("beforeinstallprompt", prompt);
      navigator.serviceWorker
        .register(scope + "/worker.js", { scope, updateViaCache: "none" })
        .catch(() => {});
    } else
      navigator.serviceWorker
        .getRegistrations()
        .then((list) =>
          Promise.all(
            list
              .filter((r) => r.scope === location.origin + scope)
              .map((r) => r.unregister()),
          ),
        )
        .catch(() => {});
    return () => window.removeEventListener("beforeinstallprompt", prompt);
  }, [role, enabled]);
  return null;
}
export function InstallButton() {
  const [prompt, set] = useState(false),
    [installed, done] = useState(false);
  useEffect(() => {
    const check = () => set(!!ready);
    const finish = () => done(true);
    check();
    done(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    window.addEventListener("para-ready", check);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("para-ready", check);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);
  return (
    <div className="para-install">
      <h3>
        <Smartphone size={18} /> Приложение
      </h3>
      {installed ? (
        <p>Кабинет открыт как приложение.</p>
      ) : (
        <>
          {prompt && (
            <button
              type="button"
              className="w-button soft"
              onClick={async () => {
                if (ready) {
                  await ready.prompt();
                  await ready.userChoice;
                  ready = null;
                  set(false);
                }
              }}
            >
              Установить на устройство
            </button>
          )}
          <p>
            На iPhone откройте кабинет в Safari, нажмите «Поделиться» и выберите
            «На экран Домой». На Android выберите «Установить приложение» в меню
            Chrome.
          </p>
          <p>Для загрузки занятий потребуется интернет.</p>
        </>
      )}
    </div>
  );
}
