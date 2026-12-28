"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Avatar, Brand } from "../common";
import { money, meetingName, exampleRoom } from "../../lib/shared";
import {
  advice,
  brief,
  cues,
  initial,
  palettes,
  period,
  restore,
  exampleHash,
  localExample,
  times,
  total,
  type Lesson,
  type Profile,
} from "./lesson";

const stamp = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
type Sheet = "profile" | "brief" | "reset" | "";
function Options({
  sheet,
  draft,
  close,
  apply,
}: {
  sheet: Sheet;
  draft: Lesson;
  close: () => void;
  apply: (l: Lesson) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [p, config] = useState(draft.profile);
  const [manualLink, fallback] = useState("");
  const [comment, write] = useState("");
  const [copied, result] = useState("");
  const [error, warn] = useState("");
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const request = brief(draft.profile, comment);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const teacher = String(data.get("teacher")).trim(),
      subject = String(data.get("subject")).trim();
    if (!teacher || !subject) return warn("Укажите имя и предмет.");
    const profile = {
      ...p,
      teacher,
      subject,
      hourly: Number(data.get("hourly")),
      length: Number(data.get("length")),
    };
    if ((e.nativeEvent as SubmitEvent).submitter?.id === "full-example") {
      location.href = "/studio" + exampleHash(profile);
      return;
    }
    if ((e.nativeEvent as SubmitEvent).submitter?.id === "share-example") {
      const url = location.origin + "/demo" + exampleHash(profile);
      try {
        await navigator.clipboard.writeText(url);
        result("Ссылка скопирована");
      } catch {
        fallback(url);
        result("Скопируйте ссылку из поля ниже");
      }
      return;
    }
    apply(initial(profile));
  }
  const title =
    sheet === "profile"
      ? "Ваши занятия"
      : sheet === "brief"
        ? "Моя версия «Пары»"
        : "Начать заново?";
  return (
    <dialog
      ref={ref}
      className="try-dialog"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="try-form" data-palette={p.theme}>
        <div className="spread">
          <h2>{title}</h2>
          <button className="round" aria-label="Закрыть" onClick={close}>
            <X />
          </button>
        </div>
        {sheet === "profile" ? (
          <form
            onSubmit={save}
            className="try-fields"
            onChange={() => {
              result("");
              fallback("");
              warn("");
            }}
          >
            <label>
              Как вас представить
              <input
                name="teacher"
                required
                maxLength={40}
                defaultValue={p.teacher}
                autoComplete="off"
              />
            </label>
            <label>
              Предмет
              <input
                name="subject"
                required
                maxLength={40}
                defaultValue={p.subject}
              />
            </label>
            <div className="try-pair">
              <label>
                Ставка, ₽ в час
                <input
                  name="hourly"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100000}
                  required
                  defaultValue={p.hourly}
                />
              </label>
              <label>
                Длительность
                <select name="length" defaultValue={p.length}>
                  {[30, 45, 60, 90].map((t) => (
                    <option key={t} value={t}>
                      {t} мин
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset>
              <legend>Оформление</legend>
              <div className="try-colors">
                {(Object.keys(palettes) as Profile["theme"][]).map((t) => (
                  <button
                    type="button"
                    key={t}
                    data-palette={t}
                    aria-pressed={p.theme === t}
                    onClick={() => {
                      config({ ...p, theme: t });
                      result("");
                      fallback("");
                    }}
                  >
                    <span>{p.theme === t && <Check size={16} />}</span>
                    {palettes[t]}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="try-check">
              <input
                type="checkbox"
                checked={p.auto}
                onChange={(e) => config({ ...p, auto: e.target.checked })}
              />
              Записывать сразу, без моего подтверждения
            </label>
            <small>
              {draft.step > 0
                ? "С новыми настройками пробный урок начнётся заново. "
                : ""}
              Для себя откройте страницу. Чтобы показать пример другому
              человеку, скопируйте ссылку. В неё войдут имя и настройки выше.
            </small>
            {error && <p role="alert">{error}</p>}
            <button className="try-solid">
              Открыть мою страницу <ArrowRight />
            </button>
            <button type="submit" id="share-example">
              <Copy />
              Скопировать ссылку на пример
            </button>
            <button type="submit" className="try-quiet" id="full-example">
              Настроить всю CRM <ArrowRight />
            </button>
            {copied && <small role="status">{copied}</small>}
            {manualLink && (
              <input
                aria-label="Ссылка на пример"
                value={manualLink}
                readOnly
                onFocus={(e) => e.target.select()}
              />
            )}
          </form>
        ) : sheet === "brief" ? (
          <>
            <p>
              Добавьте пожелания и передайте текст тому, кто показал вам демо.
            </p>
            <label>
              Что ещё вам нужно?
              <textarea
                maxLength={800}
                placeholder="Например, занятия в мини-группах и оплата за месяц"
                value={comment}
                onChange={(e) => {
                  result("");
                  write(e.target.value);
                }}
              />
            </label>
            <div className="try-summary">{request}</div>
            <button
              className="try-solid"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(request);
                  result("Скопировано");
                } catch {
                  result("Выделите текст выше и скопируйте вручную");
                }
              }}
            >
              <Copy />
              Скопировать пожелания
            </button>
            <small role="status">
              {copied || "Текст никуда не отправится автоматически."}
            </small>
          </>
        ) : (
          <>
            <p>
              Вернутся исходные настройки. Результат пробного урока удалится из
              этого браузера.
            </p>
            <button
              className="try-solid"
              onClick={() => apply(localExample(location.hash).lesson)}
            >
              Сбросить пример
            </button>
            <button onClick={close}>Отмена</button>
          </>
        )}
      </div>
    </dialog>
  );
}

function Exercise({
  d,
  update,
  playhead,
  open,
}: {
  d: Lesson;
  update: (x: Partial<Lesson>) => void;
  playhead: number | null;
  open: (x: Sheet) => void;
}) {
  const { step, time, profile: p, actual, proposed, paid } = d;
  const [reschedule, move] = useState(false);
  const [other, choose] = useState("");
  const [minutes, type] = useState(String(actual));
  const when = period(time, p.length);
  const watching = playhead !== null;
  const fact = watching ? actual : Number(minutes);
  const valid = Number.isInteger(fact) && fact >= 1 && fact <= 240;
  const options = Array.from(new Set([30, 45, 60, p.length])).sort(
    (a, b) => a - b,
  );
  const math = /математ|геометр|физик|алгебр/i.test(p.subject);
  const teacher = step === 0 || step === 2;
  const icon = teacher ? p.teacher : "Максим Соколов";
  const heading =
    step === 4
      ? paid
        ? "Оплачено"
        : money(total(p, actual))
      : step === 3
        ? "Сколько минут?"
        : p.subject;
  const trial = step === 0;
  const newTime = proposed || time;
  return (
    <div className="try-page" key={step}>
      <div className="try-paper">
        <div className="try-cover">
          <div className="try-person">
            <Avatar name={icon} />
            <div>
              <strong>{icon}</strong>
              <span>{teacher ? "Преподаватель" : "Ученик"}</span>
            </div>
          </div>
          <div className="try-subject">
            <h2>{heading}</h2>
            <div>
              {step === 4
                ? p.subject + " · " + durationText(actual)
                : step === 0
                  ? durationText(p.length) + " · " + money(total(p, p.length))
                  : (step === 1 && proposed ? "Перенос · " : "Сегодня · ") +
                    period(newTime, p.length)}
            </div>
          </div>
          <img
            alt=""
            className="try-art"
            src={step === 2 || !math ? "/pencils.webp" : "/bell.webp"}
          />
        </div>
        <div className="try-content">
          {trial && (
            <>
              <div
                className="try-times"
                role="group"
                aria-label="Формат занятия"
              >
                {(["online", "in_person"] as const).map((meeting) => (
                  <button
                    key={meeting}
                    aria-pressed={d.meeting === meeting}
                    onClick={() => update({ meeting })}
                  >
                    {meetingName(meeting)}
                  </button>
                ))}
              </div>
              <div className="try-heading">
                Свободное время <small>Сегодня · МСК</small>
              </div>
              <div className="try-times">
                {times.map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === time}
                    onClick={() => update({ time: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="try-line">
                <span>Ученик</span>
                <strong>Максим Соколов</strong>
              </div>
              <button
                className="try-solid"
                onClick={() => update({ step: p.auto ? 2 : 1 })}
              >
                {watching && playhead >= 12.8 ? (
                  <>
                    <Check />
                    Заявка отправлена
                  </>
                ) : (
                  <>
                    {p.auto ? "Записаться" : "Отправить заявку"} <ArrowRight />
                  </>
                )}
              </button>
            </>
          )}
          {step === 1 && (
            <>
              <div className="try-heading">
                {proposed ? "Перенос урока" : "Новая заявка"}
              </div>
              <div className="try-line">
                <span>{proposed ? "Было" : "Формат"}</span>
                <strong>
                  {proposed
                    ? when
                    : meetingName(d.meeting) + " · " + durationText(p.length)}
                </strong>
              </div>
              <div className="try-line">
                <span>{proposed ? "Новое время" : "Стоимость"}</span>
                <strong>
                  {proposed
                    ? period(proposed, p.length)
                    : money(total(p, p.length))}
                </strong>
              </div>
              <button
                className="try-solid"
                onClick={() => update({ step: 2, time: newTime, proposed: "" })}
              >
                <Check />
                {proposed ? "Подтвердить перенос" : "Подтвердить запись"}
              </button>
              {proposed && (
                <button onClick={() => update({ step: 2, proposed: "" })}>
                  Оставить прежнее время
                </button>
              )}
            </>
          )}
          {step === 2 && (
            <>
              {reschedule ? (
                <>
                  <div className="try-heading">Предложить время</div>
                  <div className="try-times">
                    {times
                      .filter((t) => t !== time)
                      .map((t) => (
                        <button
                          key={t}
                          aria-pressed={t === other}
                          onClick={() => choose(t)}
                        >
                          {t}
                        </button>
                      ))}
                  </div>
                  <button
                    className="try-solid"
                    disabled={!other}
                    onClick={() => update({ proposed: other, step: 1 })}
                  >
                    Предложить перенос
                  </button>
                  <button onClick={() => move(false)}>Назад к уроку</button>
                </>
              ) : (
                <>
                  <div className="try-heading">
                    Ближайший урок{" "}
                    <small>
                      <Check />
                      Подтверждён
                    </small>
                  </div>
                  <div className="try-line">
                    <span>Сегодня, {when}</span>
                    <strong>{money(total(p, p.length))}</strong>
                  </div>
                  <div className="try-line">
                    <span>{meetingName(d.meeting)}</span>
                    <strong>
                      {d.meeting === "in_person"
                        ? exampleRoom
                        : "Учебная встреча"}
                    </strong>
                  </div>
                  <button onClick={() => move(true)}>Перенести урок</button>
                  <button
                    className="try-solid"
                    onClick={() => update({ step: 3 })}
                  >
                    Урок прошёл <ArrowRight />
                  </button>
                </>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <div className="try-heading">
                Фактически <small>По плану {durationText(p.length)}</small>
              </div>
              <div className="try-times">
                {options.map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === fact}
                    onClick={() => type(String(t))}
                  >
                    {t} мин
                  </button>
                ))}
              </div>
              <label className="try-line">
                Минут за урок
                <input
                  type="number"
                  min={1}
                  max={240}
                  inputMode="numeric"
                  value={watching ? actual : minutes}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
              {!valid && (
                <small role="alert">Укажите от 1 до 240 целых минут.</small>
              )}
              <button
                disabled={!valid}
                className="try-solid"
                onClick={() => update({ step: 4, actual: fact })}
              >
                Внести в табель{valid && " · " + money(total(p, fact))}
              </button>
            </>
          )}
          {step === 4 && (
            <>
              <div className="try-line">
                <span>Ставка за час</span>
                <strong>{money(p.hourly * 100)}</strong>
              </div>
              <div className="try-line">
                <span>По плану</span>
                <strong>
                  {durationText(p.length)} · {money(total(p, p.length))}
                </strong>
              </div>
              <div className="try-line">
                <span>Фактически</span>
                <strong>
                  {durationText(actual)} · {money(total(p, actual))}
                </strong>
              </div>
              <div className="try-heading">
                К оплате <b>{money(paid ? 0 : total(p, actual))}</b>
              </div>
              {paid ? (
                <>
                  <button className="try-solid" onClick={() => open("brief")}>
                    <Copy />
                    Собрать пожелания
                  </button>
                  <button
                    className="try-quiet"
                    onClick={() => update({ paid: false })}
                  >
                    Отменить отметку об оплате
                  </button>
                </>
              ) : (
                <button
                  className="try-solid"
                  onClick={() => update({ paid: true })}
                >
                  <Check />
                  Отметить оплату
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function durationText(n: number) {
  return n + " мин";
}

export default function Showcase() {
  const [draft, set] = useState<Lesson>(() => initial());
  const [sheet, open] = useState<Sheet>("");
  const audio = useRef<HTMLAudioElement>(null);
  const [pos, seek] = useState<number | null>(null);
  const [playing, play] = useState(false);
  const [audioError, failed] = useState(false);
  const [privateMode, warn] = useState(false);
  const [epoch, change] = useState(0);
  const [ready, loaded] = useState(false);
  const tour = pos !== null;
  const at = pos ?? 0;
  const index = cues.reduce((n, c, i) => (at >= c.at ? i : n), 0);
  const frame = cues[index];
  const d = tour
    ? { ...initial(), step: frame.step, actual: at < 33.7 ? 60 : 45 }
    : draft;
  const { step, profile: p } = d;
  const paid = d.paid;
  const intro = step === 0 && !tour;
  const finished = at >= 51.8 && !playing;
  const activeKey = useRef("");
  useEffect(() => {
    function readExercise() {
      stop();
      open("");
      change((n) => n + 1);
      const example = localExample(location.hash);
      activeKey.current = example.key;
      try {
        const saved = localStorage.getItem(example.key);
        set(saved ? restore(saved) : example.lesson);
      } catch {
        set(example.lesson);
        warn(true);
      }
      loaded(true);
    }
    readExercise();
    window.addEventListener("hashchange", readExercise);
    return () => window.removeEventListener("hashchange", readExercise);
  }, []);
  function persist(s: Lesson) {
    set(s);
    try {
      localStorage.setItem(activeKey.current, JSON.stringify(s));
    } catch {
      warn(true);
    }
  }
  function stop() {
    audio.current?.pause();
    seek(null);
    play(false);
  }
  function show(s: Sheet) {
    stop();
    open(s);
  }
  function update(delta: Partial<Lesson>) {
    if (tour) return;
    persist({ ...draft, ...delta });
  }
  function jump(t: number) {
    const a = audio.current!;
    a.currentTime = t;
    seek(t);
  }
  async function toggle() {
    const a = audio.current!;
    if (!a.paused) {
      a.pause();
      return;
    }
    if (!tour || finished) jump(0);
    failed(false);
    try {
      await a.play();
    } catch {
      failed(true);
      play(false);
    }
  }
  const title = paid
    ? "Урок оплачен"
    : step === 1 && d.proposed
      ? "Новое время"
      : advice[step][0];
  const body = paid
    ? "Баланс закрыт. Соберите пожелания к своей версии «Пары» и сохраните их для обсуждения."
    : step === 1 && d.proposed
      ? "Максим предложил перенос. Согласуйте новое время или сохраните прежнее."
      : advice[step][1];
  const reset = () => {
    persist(initial(draft.profile));
    change((n) => n + 1);
  };
  return (
    <main className="showcase" data-palette={p.theme}>
      <header className="try-top">
        <Brand href="/profiles" />
        <a className="try-enter" href="/profiles">
          Войти по коду <ArrowUpRight />
        </a>
      </header>
      <div className="try-stage">
        <section className="try-lead">
          {intro ? (
            <div className="try-kicker">Демо для преподавателей</div>
          ) : (
            <div className="try-kicker">
              {tour ? "Рассказ Анны" : "Пробный урок"} ·{" "}
              {tour
                ? index + 1 + " / " + cues.length
                : paid
                  ? "готово"
                  : (p.auto && step > 1 ? step : step + 1) +
                    " / " +
                    (p.auto && !(step === 1 && d.proposed) ? 4 : 5)}
            </div>
          )}
          <h1 aria-live="polite">
            {intro ? (
              <>
                Ваши уроки <span>в «Паре»</span>
              </>
            ) : (
              title
            )}
          </h1>
          <p className="try-copy">
            {tour
              ? frame.text
              : intro
                ? "Запишите Максима на урок и проверьте, как «Пара» посчитает часы и оплату. Можно указать свою ставку."
                : body}
          </p>
          <audio
            ref={audio}
            src="/para-tour.m4a"
            preload="none"
            onTimeUpdate={(e) => {
              const time = e.currentTarget.currentTime;
              seek((prev) => (prev === null ? null : time));
            }}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onEnded={() => {
              play(false);
              seek(51.84);
            }}
          />
          {tour ? (
            <div className="try-player">
              <button
                className="try-play"
                aria-label={
                  playing
                    ? "Пауза"
                    : finished
                      ? "Слушать заново"
                      : "Продолжить рассказ"
                }
                onClick={toggle}
              >
                {playing ? <Pause /> : finished ? <RotateCcw /> : <Play />}
              </button>
              <div className="try-seek">
                <div>
                  <strong>
                    {finished
                      ? "Рассказ завершён"
                      : playing
                        ? "Говорит Анна"
                        : "Пауза"}
                  </strong>
                  <small>{stamp(at)} / 0:52</small>
                </div>
                <input
                  type="range"
                  min={0}
                  max={51.84}
                  step={0.1}
                  value={at}
                  aria-label="Время рассказа"
                  onChange={(e) => jump(Number(e.target.value))}
                />
              </div>
              <button
                className="try-quiet"
                aria-label="Предыдущий фрагмент"
                disabled={!index}
                onClick={() => jump(cues[index - 1].at)}
              >
                <ChevronLeft />
              </button>
              <button
                className="try-quiet"
                aria-label="Следующий фрагмент"
                disabled={index === cues.length - 1}
                onClick={() => jump(cues[index + 1].at)}
              >
                <ChevronRight />
              </button>
            </div>
          ) : (
            <button className="try-listen" onClick={toggle}>
              <span>
                <Play />
              </span>
              <strong>
                {draft.profile.teacher === "Анна Белова"
                  ? "Как это работает"
                  : "Пример Анны"}
              </strong>
              <small>0:52</small>
            </button>
          )}
          {audioError && (
            <small role="alert">
              Звук недоступен. Листайте рассказ стрелками.
            </small>
          )}
          <div className="try-tools">
            <button
              className={
                tour && index === cues.length - 1 ? "try-solid" : "try-quiet"
              }
              onClick={() => show("profile")}
            >
              <SlidersHorizontal />
              Настроить под себя
            </button>
            {tour ? (
              <button className="try-quiet" onClick={stop}>
                <X />
                Выйти из показа
              </button>
            ) : step === 4 ? (
              <button className="try-quiet" onClick={reset}>
                <RotateCcw />
                Ещё урок
              </button>
            ) : null}
          </div>
        </section>
        <div className="try-example">
          <div inert={tour || !ready}>
            <Exercise
              key={String(tour) + step + "-" + epoch}
              {...{ d, update, playhead: pos, open: show }}
            />
          </div>
          {tour ? (
            <button className="try-quiet try-resume" onClick={stop}>
              {draft.step ? "Вернуться к моему уроку" : "Попробовать самому"}
              <ArrowRight />
            </button>
          ) : (
            <div className="try-base">
              <small>
                {privateMode
                  ? "Без сохранения · только на этой странице"
                  : "Пример хранится в этом браузере"}
              </small>
              <button className="try-quiet" onClick={() => open("reset")}>
                <RotateCcw />
                Сбросить
              </button>
            </div>
          )}
        </div>
      </div>
      <footer className="try-footer">
        <div className="try-apps">
          <img alt="" src="/student/180.png" />
          <img alt="" src="/teacher/180.png" />
          <span>Отдельные кабинеты ученика и преподавателя</span>
        </div>
        <button className="try-quiet" onClick={() => show("brief")}>
          Моя версия «Пары» <ArrowRight />
        </button>
      </footer>
      {sheet && (
        <Options
          sheet={sheet}
          draft={draft}
          close={() => open("")}
          apply={(v) => {
            persist(v);
            change((n) => n + 1);
            open("");
          }}
        />
      )}
    </main>
  );
}
