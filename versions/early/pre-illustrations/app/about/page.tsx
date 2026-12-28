import Tour from "./tour";
import "./tour.css";
export const metadata = {
  title: "Как работает «Пара» — демо для гостей",
  description:
    "Проведите пробный урок и загляните в кабинеты репетитора, ученика и родителя. Без регистрации.",
};
export default function Page() {
  return <Tour />;
}
