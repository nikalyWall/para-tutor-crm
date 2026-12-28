#!/bin/zsh
set -eu
cd "${0:A:h}/.."
app="$HOME/Applications/ParaTelegram.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
swiftc -swift-version 5 telegram-mac/main.swift -o "$app/Contents/MacOS/ParaTelegram"
cat >"$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Пара Telegram</string>
<key>CFBundleIdentifier</key><string>app.para.tutor.telegram</string>
<key>CFBundleExecutable</key><string>ParaTelegram</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
</dict></plist>
PLIST
codesign --force --sign - "$app"
codesign --verify --strict "$app"
"$app/Contents/MacOS/ParaTelegram" --self-test
