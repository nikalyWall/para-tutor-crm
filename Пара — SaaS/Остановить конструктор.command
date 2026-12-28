#!/bin/zsh
set -eu
cd -- "${0:A:h}"
if [[ -x .tools/runtime/bin/node ]]; then
  export PATH="$PWD/.tools/runtime/bin:$PATH"
fi
node scripts/launch.mjs --stop
