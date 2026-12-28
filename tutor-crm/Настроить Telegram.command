#!/bin/zsh
set -eu
cd "${0:A:h}"
app="$HOME/Applications/ParaTelegram.app"
if [[ ! -x "$app/Contents/MacOS/ParaTelegram" || telegram-mac/main.swift -nt "$app/Contents/MacOS/ParaTelegram" || telegram-mac/build.sh -nt "$app/Contents/MacOS/ParaTelegram" ]] || ! codesign --verify --strict "$app"; then
  ./telegram-mac/build.sh
fi
open "$app"
