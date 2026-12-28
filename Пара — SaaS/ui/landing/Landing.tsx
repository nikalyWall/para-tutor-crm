"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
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

const Practice = dynamic(() => import("../../practice/Practice"), {
  loading: () => (
    <p role="status" className="trial-status">
      Открываем кабинет…
    </p>
  ),
});

function Cabinet({
  role,
  look,
  done,
  signed,
  close,
}: Demo & { done: boolean; signed: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState(look);
  const [styles, setStyles] = useState<"pending" | "ready" | "error">(
    "pending",
  );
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
  return (
    <dialog
      className="para-dialog"
      aria-label="Пробный кабинет"
      ref={ref}
      onCancel={(e) => {
        // A nested dialog (e.g. search) owns the first Escape.
        if (e.target === e.currentTarget) close();
      }}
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
      <section className="trial-viewport" aria-label="Демо Пары">
        <link
          rel="stylesheet"
          href="/practice.css"
          onLoad={() => setStyles("ready")}
          onError={() => setStyles("error")}
        />
        {styles === "error" ? (
          <p role="alert" className="trial-status">
            Не удалось загрузить оформление. Закройте кабинет и попробуйте ещё
            раз.
          </p>
        ) : (
          <>
            {styles === "pending" && (
              <p className="trial-status" role="status">
                Открываем кабинет…
              </p>
            )}
            <div
              className="trial-scroll"
              data-look={theme}
              hidden={styles !== "ready"}
            >
              <div className="trial-body">
                <Practice
                  role={role}
                  look={theme}
                  setLook={setTheme}
                  done={done}
                />
              </div>
            </div>
          </>
        )}
      </section>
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
