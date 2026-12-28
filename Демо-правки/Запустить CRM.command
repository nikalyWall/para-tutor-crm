#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/local-env.sh
node scripts/build-practice.mjs --preview
node scripts/build-practice.mjs --styles --preview
if [[ "${1:-}" != "--check" ]]; then
  open "$PWD/.tools/preview/Пара — четыре стиля.html"
fi
