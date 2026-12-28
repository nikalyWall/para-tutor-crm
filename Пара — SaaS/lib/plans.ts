export const plans = {
  site: {
    title: "Сайт",
    monthly: 990,
    intro: "Для первой записи через мессенджер",
    includes: [
      "Свой адрес и страница о занятиях",
      "Блоки, оформление и фотографии",
      "Запись в Telegram, MAX или ВКонтакте",
    ],
  },
  crm: {
    title: "Сайт и CRM",
    monthly: 1990,
    intro: "Для ведения занятий и расчётов",
    includes: [
      "Всё из тарифа «Сайт»",
      "Запись по свободным часам и заявки",
      "Расписание и карточки учеников",
      "Посещаемость, задания и учёт оплат",
    ],
  },
  full: {
    title: "Вся Пара",
    monthly: 4990,
    intro: "Для совместной работы с учениками",
    includes: [
      "Всё из тарифа «Сайт и CRM»",
      "Кабинеты ученика и родителя",
      "Семейный чат и дневник",
      "Приложение на главный экран (PWA)",
      "Telegram-бот и напоминания",
    ],
  },
} as const;
export type Plan = keyof typeof plans;
export const planIds = Object.keys(plans) as Plan[];
export type Feature = "editor" | "crm" | "booking" | "portal" | "pwa" | "bot";
export function entitled(plan: Plan, feature: Feature) {
  if (!planIds.includes(plan)) return false;
  if (feature === "editor") return true;
  if (feature === "crm" || feature === "booking") return plan !== "site";
  return plan === "full" && ["portal", "pwa", "bot"].includes(feature);
}
export const isPlan = (x: unknown): x is Plan => planIds.includes(x as Plan);
export const rub = (price: number) =>
  new Intl.NumberFormat("ru-RU").format(price) + " ₽";

// Only a confirmed action inside the account can switch a signed-in teacher's plan.
export function planDestination(plan: Plan, active?: Plan) {
  if (!active) return "/register?plan=" + plan;
  return active === plan ? "/studio" : "/account?plan=" + plan + "#plans";
}
