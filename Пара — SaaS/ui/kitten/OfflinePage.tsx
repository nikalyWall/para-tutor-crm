import { KittenArt } from "./KittenArt";

// The service worker only carries this generic document. It has no user props,
// client JS, remote fonts or images and it never needs an account response.
export function OfflinePage({ styles }: { styles: string }) {
  return (
    <html lang="ru">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>Пара · Нет связи</title>
        <style>{styles}</style>
      </head>
      <body>
        <main>
          <span
            className="emotion-cat"
            data-mood="offline"
            data-motion="live"
            aria-hidden="true"
          >
            <KittenArt prefix="offline-cat-" mood="offline" />
          </span>
          <h1>Нет связи</h1>
          <p>Проверьте подключение к интернету и откройте кабинет ещё раз.</p>
          <a href="">Повторить</a>
        </main>
      </body>
    </html>
  );
}
