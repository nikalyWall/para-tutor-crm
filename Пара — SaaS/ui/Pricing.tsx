import "./pricing.css";
import { Check, ArrowUpRight } from "lucide-react";
import { plans, planIds, rub, planDestination, type Plan } from "../lib/plans";
type Props = {
  signed?: boolean;
  pilot?: boolean;
  active?: Plan;
  requested?: Plan | null;
  choose?: (p: Plan) => void;
  busy?: boolean;
};
export function Pricing({
  signed,
  pilot,
  active,
  requested,
  choose,
  busy,
}: Props) {
  return (
    <section className="p-pricing" id="pricing">
      {!choose && (
        <div className="p-price-title">
          <h2>Тарифы для преподавателя</h2>
          <p>
            {pilot
              ? "В демо можно попробовать любой тариф без оплаты."
              : "Выберите набор возможностей. Подключение по заявке, без оплаты на сайте."}
          </p>
        </div>
      )}
      <div className="p-prices">
        {planIds.map((plan) => {
          const t = plans[plan];
          return (
            <article key={plan} data-current={plan === active}>
              <div>
                <h3>{t.title}</h3>
                <p>{t.intro}</p>
              </div>
              <div className="p-rate">
                {rub(t.monthly)} <span>/ месяц</span>
              </div>
              <ul>
                {t.includes.map((item) => (
                  <li key={item}>
                    <Check />
                    {item}
                  </li>
                ))}
              </ul>
              {choose ? (
                <button
                  className="p-choose"
                  disabled={
                    busy ||
                    plan === requested ||
                    (plan === active && !requested)
                  }
                  onClick={() => choose(plan)}
                >
                  {plan === requested
                    ? "Заявка отправлена"
                    : plan === active
                      ? requested
                        ? "Отменить заявку"
                        : "Ваш тариф"
                      : pilot
                        ? "Выбрать тариф"
                        : "Подать заявку"}
                </button>
              ) : (
                <a href={planDestination(plan, active)} className="p-choose">
                  {signed
                    ? plan === active
                      ? "Мой сайт"
                      : "Сменить тариф"
                    : "Выбрать тариф"}{" "}
                  <ArrowUpRight />
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
