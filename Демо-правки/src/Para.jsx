"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Film from "./Film";
import Hero from "./sections/hero-and-navigation/Para";
import Subjects from "./sections/customer-logos/Para";
import Teacher from "./sections/sana-learn/Para";
import Lesson from "./sections/spotify-testimonial/Para";
import Family from "./sections/sana-enterprise-ai-platform/Para";
import Styles from "./sections/sana-ai-summit/Para";
import Footer from "./sections/footer/Para";
import "./para.css";

function Cabinet({ role, look, done, close }) {
  const ref = useRef(null);
  const [documentText, setText] = useState(""),
    [error, fail] = useState(false);
  useLayoutEffect(() => {
    const dialog = ref.current,
      restore = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    const ctrl = new AbortController();
    const local = document.getElementById("para-practice-data");
    const html = local
      ? Promise.resolve(JSON.parse(local.textContent))
      : fetch("/landing/demo", { signal: ctrl.signal }).then((response) => {
          if (!response.ok) throw new Error("Demo unavailable");
          return response.text();
        });
    html
      .then((source) => {
        if (!ctrl.signal.aborted)
          setText(
            source.replace(
              '<html lang="ru"',
              `<html lang="ru" data-landing-role="${role}" data-landing-look="${look}" data-lesson="${done ? "done" : "planned"}"`,
            ),
          );
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => {
      ctrl.abort();
      dialog.close();
      document.body.style.overflow = restore;
    };
  }, [role, look, done]);
  function connectFrame(event) {
    const doc = event.currentTarget.contentDocument;
    if (!doc) return;
    doc.addEventListener("keydown", (key) => {
      if (
        key.key !== "Escape" ||
        key.defaultPrevented ||
        doc.querySelector('dialog[open], [role="dialog"]')
      )
        return;
      key.preventDefault();
      close();
    });
  }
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
        <span>Пара · Пробный кабинет</span>
        <button aria-label="Закрыть демо" onClick={close}>
          Закрыть <X />
        </button>
      </div>
      {documentText ? (
        <iframe onLoad={connectFrame} title="Демо Пары" srcDoc={documentText} />
      ) : (
        <p role="status">
          {error
            ? "Демо недоступно. Запустите «Открыть лендинг.command» в папке проекта."
            : "Открываем кабинет…"}
        </p>
      )}
    </dialog>
  );
}
export default function Landing() {
  const [modal, show] = useState(null),
    [role, setRole] = useState("student"),
    [done, mark] = useState(false);
  const film = () => show("film");
  const open = (role = "today", look = "glass") => show({ role, look });
  const selectRole = (id) => {
    if (id !== "today") setRole(id);
  };
  return (
    <div className="para-landing" id="start">
      <div className="hero-and-navigation-root">
        <Hero open={open} selectRole={selectRole} />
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
      </main>
      <div className="footer-root">
        <Footer open={open} selectRole={selectRole} />
      </div>
      {modal === "film" ? (
        <Film close={() => show(null)} />
      ) : (
        modal && <Cabinet {...modal} done={done} close={() => show(null)} />
      )}
    </div>
  );
}
