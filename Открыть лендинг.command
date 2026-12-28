#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/local-env.sh
node scripts/build-landing.mjs
if [[ "${1:-}" != "--check" ]]; then
  open "$PWD/outputs/Пара — лендинг.html"
fi
