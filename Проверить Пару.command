#!/bin/zsh
set -eu
cd "${0:A:h}"
source scripts/local-env.sh
node scripts/progress.mjs --check
