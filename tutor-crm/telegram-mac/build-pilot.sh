#!/bin/zsh
set -eu
cd "${0:A:h}/.."
umask 077
dir="$HOME/Library/Application Support/Para"
app="$dir/ParaTelegramTest"
mkdir -p "$dir"
if [[ ! -x "$app" || telegram-mac/pilot.swift -nt "$app" || telegram-mac/build-pilot.sh -nt "$app" ]]; then
  temp="$(mktemp -d "$dir/build.XXXXXX")"
  swiftc -swift-version 5 -parse-as-library telegram-mac/pilot.swift -o "$temp/ParaTelegramTest"
  codesign --force --sign - --identifier app.para.tutor.telegram.test "$temp/ParaTelegramTest"
  mv "$temp/ParaTelegramTest" "$app"
  rmdir "$temp"
fi
codesign --verify --strict "$app"
