"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import Film from "./Film";
import Hero from "./Hero";
import Subjects from "./Subjects";
import Teacher from "./Teacher";
import Lesson from "./Lesson";
import Family from "./Family";
import Styles from "./Styles";
import Footer from "./Footer";
import type { DemoRole, DemoLook, FamilyRole, OpenDemo } from "./types";
import "./para.css";

type Demo = { role: DemoRole; look: DemoLook };

// The original practice bundle is tab-local. Only these closed sets of demo
// values are passed to the iframe. Real account data is never embedded here.
function Cabinet({
  role,
  look,
  done,
  signed,
  close,
}: Demo & { done: boolean; signed: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const restore = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = restore;
    };
  }, []);
  const frame = `<!doctype html><html lang="ru" data-landing-role="${role}" data-landing-look="${look}" data-lesson="${done ? "done" : "planned"}">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; form-action 'none'; object-src 'none'">
  <title>Пара · Пробный кабинет</title><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/guest.css"></head>
  <body><div id="root"></div><script src="/guest.js"></script></body></html>`;
  return (
    <dialog
      className="para-dialog"
      aria-label="Пробный кабинет"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <span className="para-dialog-title">
          <span>Пара · </span>Пробный кабинет
        </span>
        <a
          className="para-demo-start"
          href={signed ? "/studio" : "#pricing"}
          onClick={close}
        >
          {signed ? "Мой сайт" : "Создать сайт"}
        </a>
        <button aria-label="Закрыть демо" onClick={close} autoFocus>
          <span>Закрыть</span> <X />
        </button>
      </div>
      <iframe title="Демо Пары" srcDoc={frame} />
    </dialog>
  );
}

export function Landing({
  signed,
  children,
}: {
  signed: boolean;
  children: ReactNode;
}) {
  const [modal, show] = useState<Demo | "film" | null>(null),
    [role, setRole] = useState<FamilyRole>("student"),
    [done, mark] = useState(false);

  useLayoutEffect(() => {
    function readHash() {
      if (location.hash === "#demo") {
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        show({ role: "today", look: "glass" });
      }
    }
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  const film = () => show("film");
  const open: OpenDemo = (role, look = "glass") => show({ role, look });
  const selectRole = (id: DemoRole) => {
    if (id !== "today") setRole(id);
  };
  return (
    <div className="para-landing" id="start">
      <div className="hero-and-navigation-root">
        <Hero signed={signed} open={open} selectRole={selectRole} />
      </div>
      <main>
        <div className="customer-logos-root">
          <Subjects />
        </div>
        <div className="sana-learn-root">
          <Teacher film={film} open={open} done={done} />
        </div>
        <div className="spotify-testimonial-root">
          <Lesson
            film={film}
            done={done}
            toggle={() => {
              mark(!done);
              setRole("family");
            }}
          />
        </div>
        <div className="sana-enterprise-ai-platform-root">
          <Family role={role} setRole={setRole} open={open} done={done} />
        </div>
        <div className="sana-ai-summit-root">
          <Styles open={open} />
        </div>
        {children}
      </main>
      <div className="footer-root">
        <Footer signed={signed} open={open} selectRole={selectRole} />
      </div>
      {modal === "film" ? (
        <Film close={() => show(null)} />
      ) : (
        modal && (
          <Cabinet
            {...modal}
            signed={signed}
            done={done}
            close={() => show(null)}
          />
        )
      )}
    </div>
  );
}
