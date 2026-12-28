import { EmotionCat } from "../../app/EmotionCat";
import { Check, Play, RotateCcw } from "lucide-react";
export default function Lesson({
  done,
  toggle,
  film,
}: {
  done: boolean;
  toggle: () => void;
  film: () => void;
}) {
  return (
    <section className="para-lesson" id="lesson" aria-label="Пробный урок">
      <div className="para-example">
        <strong>Математика · 09:00–10:00</strong>
        <h2 aria-live="polite">
          {done
            ? "Урок прошёл. В табеле появился ещё один час."
            : "Максим закончил урок. Отметим его в расписании?"}
        </h2>
        <p>
          {done
            ? "Родитель видит, что Максим был на занятии."
            : "Попробуйте на учебном примере."}
        </p>
        <button className="para-action" onClick={toggle}>
          {done ? <RotateCcw /> : <Check />}
          {done ? "Повторить" : "Урок проведён"}
        </button>
        <button className="para-film-link" onClick={film}>
          <Play /> Смотреть видео
        </button>
      </div>
      <div className="para-pet">
        <EmotionCat mood={done ? "happy" : "curious"} />
      </div>
    </section>
  );
}
