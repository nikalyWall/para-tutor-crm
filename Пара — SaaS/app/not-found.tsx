import { Logo } from "../ui/Basics";
export default function Missing() {
  return (
    <main className="work">
      <div className="w-auth">
        <Logo />
        <section>
          <h1>Страница недоступна</h1>
          <p>
            Проверьте адрес. Возможно, преподаватель ещё редактирует свой сайт.
          </p>
          <a className="w-button bright" href="/">
            На главную
          </a>
        </section>
      </div>
    </main>
  );
}
