#!/bin/zsh
set -eu
cd "${0:A:h}"
. scripts/local-env.sh
runtime="$PWD/.tools/runtime/bin/node"
if [[ ! -x "$runtime" ]]; then runtime="$(command -v node || true)"; fi
if [[ ! -x "$runtime" || ! -d node_modules/tsx ]]; then echo "Сначала настройте локальную среду проекта по README.md."; exit 1; fi
if /usr/bin/curl --noproxy '*' -fsS --max-time 1 http://127.0.0.1:8778/ 2>/dev/null | /usr/bin/grep -q '<title>Пара · Проверка Telegram</title>'; then
  open 'http://127.0.0.1:8778/'
  exit 0
fi
./telegram-mac/build-pilot.sh
echo 'Оставьте это окно открытым на время теста. Для завершения нажмите «Завершить тест» на странице.'
(sleep 1.5; open 'http://127.0.0.1:8778/') &
exec /usr/bin/env -i HOME="$HOME" PATH="$PATH" LANG="ru_RU.UTF-8" "$runtime" --import tsx scripts/telegram-pilot.ts
