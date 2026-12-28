#!/bin/zsh
set -eu
cd -- "${0:A:h}"
if [[ -x .tools/runtime/bin/node ]]; then
  export PATH="$PWD/.tools/runtime/bin:$PATH"
fi
if ! command -v node >/dev/null; then
  echo "Для запуска нужен Node.js 24 с npm."
  exit 1
fi
node scripts/launch.mjs --open --home
