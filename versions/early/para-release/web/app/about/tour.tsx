"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  RotateCcw,
  GraduationCap,
  HeartHandshake,
  Presentation,
  BookOpen,
  CalendarDays,
  Wallet,
  Play,
} from "lucide-react";
import { Brand, Avatar } from "../common";
import { Kitten } from "../kitten";
const people = [
  {
    label: "Репетитор",
    icon: Presentation,
    name: "Анна Белова",
    copy: "Анна принимает заявки на своей странице, ведёт расписание и отмечает, сколько длился урок и сколько за него заплатили.",
  },
  {
    label: "Ученик",
    icon: GraduationCap,
    name: "Максим Соколов",
    copy: "Максим открывает свой кабинет, чтобы свериться с расписанием, посмотреть задание и вспомнить, что получилось на уроке.",
  },
  {
    label: "Родитель",
    icon: HeartHandshake,
    name: "Мама Максима",
    copy: "Мама видит посещаемость и задания своего ребёнка. Если остались вопросы, она может написать Анне в чате.",
  },
];
export default function Tour() {
  const [role, pick] = useState(0),
    [done, finish] = useState(false),
    [count, setCount] = useState(4);
  const p = people[role];
  return (
    <main className="guest">
      <div className="guest-wrap">
        <div className="guest-nav">
          <Brand href="/" />
          <a href="#prices">Цены</a>
          <a href="/">
            <ArrowLeft size={17} />К выбору роли
          </a>
        </div>
        <div className="guest-hero">
          <div>
            <span className="guest-kicker">Знакомство с «Парой»</span>
            <h1>
              Один урок.
              <br />
              Три кабинета.
            </h1>
            <p>
              «Пара» помогает репетитору, ученику и родителю договориться о
              занятии и видеть, что дальше. От первой записи до домашнего
              задания.
            </p>
            <a className="guest-go" href="#lesson">
              Посмотреть демо <ArrowRight size={19} />
            </a>
          </div>
          <div className="cover guest-art">
            <Kitten />
          </div>
        </div>
        <section id="lesson">
          <div className="guest-heading">
            <h2>Как проходит урок</h2>
            <span>Без регистрации · Пример на вымышленных данных</span>
          </div>
          <div className="guest-stage">
            <div>
              <p>
                Сегодня у Максима математика.{" "}
                {done
                  ? "Анна отметила урок. Переключите кабинет и посмотрите, что увидит семья."
                  : "Нажмите «Провести урок», затем загляните в каждый кабинет."}
              </p>
              <div
                className="guest-roles"
                role="group"
                aria-label="Посмотреть кабинет"
              >
                {people.map(({ label, icon: Icon }, i) => (
                  <button
                    key={label}
                    aria-pressed={i === role}
                    onClick={() => pick(i)}
                  >
                    <Icon size={20} />
                    {label}
                  </button>
                ))}
              </div>
              <p>{p.copy}</p>
              <button className="guest-go" onClick={() => finish(!done)}>
                {done ? (
                  <>
                    <RotateCcw size={17} />
                    Начать заново
                  </>
                ) : (
                  <>
                    <Check size={18} />
                    Провести урок
                  </>
                )}
              </button>
            </div>
            <div className="guest-screen" aria-live="polite">
              <div className="guest-id">
                {role === 2 ? (
                  <HeartHandshake size={34} />
                ) : (
                  <Avatar name={p.name} />
                )}
                <div>
                  <small>{p.label}</small>
                  <strong>{p.name}</strong>
                </div>
              </div>
              <div className="guest-subject">
                <img
                  alt=""
                  width="110"
                  height="76"
                  src={["/bell.webp", "/pencils.webp", "/bloom.webp"][role]}
                />
                <span>{done ? "Урок проведён" : "Сегодня в 16:00"}</span>
                <h3>Математика</h3>Сложение дробей · 45 минут
              </div>
              <div className="guest-line">
                <CalendarDays />
                <div>
                  <small>{role === 2 ? "Посещаемость" : "Расписание"}</small>
                  {done
                    ? role === 2
                      ? "Максим был на занятии"
                      : "Следующий урок в пятницу, 16:00"
                    : "Сегодня, 16:00–16:45"}
                </div>
              </div>
              <div className="guest-line">
                <BookOpen />
                <div>
                  <small>Домашнее задание</small>
                  {done
                    ? "Сложить ½ и ⅓. Нарисовать ответ на круге."
                    : "Появится после занятия"}
                </div>
              </div>
              <div className="guest-line">
                {role === 0 ? (
                  <Wallet />
                ) : role === 1 ? (
                  <GraduationCap />
                ) : (
                  <HeartHandshake />
                )}
                <div>
                  <small>
                    {["Учёт оплаты", "Комментарий Анны", "Чат с Анной"][role]}
                  </small>
                  {role === 0
                    ? done
                      ? "Начислено 900 ₽ · Ждём оплату"
                      : "1 200 ₽ в час · За урок 900 ₽"
                    : done
                      ? role === 1
                        ? "Ты сам нашёл общий знаменатель!"
                        : "Максим сам решил три примера. На следующем уроке разберём вычитание."
                      : role === 1
                        ? "Приготовь тетрадь и цветные карандаши."
                        : "Сегодня начнём складывать дроби."}
                </div>
              </div>
            </div>
          </div>
          <a className="guest-next" href="/demo">
            <Play size={18} />
            Попробовать запись, перенос и оплату <ArrowRight size={18} />
          </a>
        </section>
        <section className="guest-idea">
          <h2>Почему «Пара»?</h2>
          <div>
            <p>
              Мы назвали сервис «Пара», потому что учитель и ученик работают в
              паре. Учитель помогает разобраться в сложной теме, а ученик
              пробует, задаёт вопросы и постепенно учится справляться сам.
            </p>
            <p>
              Ещё вчера Максим складывал дроби только с подсказкой. Сегодня он
              сам нашёл общий знаменатель и решил три примера. Такие маленькие
              победы легко упустить, если смотреть только на оценки.
            </p>
            <p>
              В «Паре» учитель может рассказать, что уже получается и над чем
              стоит поработать дальше. Максим видит, что повторить к следующему
              уроку, а родители знают, за что его похвалить и где ему ещё нужна
              поддержка.
            </p>
          </div>
        </section>
        <section id="prices">
          <h2>Сколько это стоит</h2>
          <div className="guest-price-grid">
            <div>
              <span className="guest-kicker">Сервис «Пара»</span>
              <h3>Демо бесплатно</h3>
              <p>
                Посмотреть кабинеты и пройти пробный урок можно без карты.
                Деньги не списываются.
              </p>
              <strong>Пример будущего тарифа</strong>
              <p>
                В этом примере репетитор платит 490 ₽ в месяц за всех учеников.
                Для учеников и родителей доступ бесплатный. Комиссии с уроков
                нет.
              </p>
              <small>
                Это пример расчёта. Тарифы пока не утверждены, подписка не
                продаётся.
              </small>
            </div>
            <div>
              <span className="guest-kicker">Занятия с репетитором</span>
              <h3>900 ₽ за 45 минут</h3>
              <p>
                Цену задаёт сам преподаватель. Например, у Анны час стоит 1 200
                ₽. Выберите число уроков за месяц.
              </p>
              <div className="guest-count">
                {[1, 4, 8, 12].map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === count}
                    onClick={() => setCount(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="guest-total" aria-live="polite">
                {count} × 900 ₽ = {(count * 900).toLocaleString("ru-RU")} ₽
              </div>
              <small>
                Это оплата преподавателю за занятия. Подписка в эту сумму не
                входит.
              </small>
            </div>
          </div>
        </section>
        <div className="guest-bottom">
          <a className="guest-go" href="/">
            Выбрать свою роль <ArrowRight size={18} />
          </a>
          <a href="#lesson">Вернуться к демо</a>
        </div>
      </div>
    </main>
  );
}
