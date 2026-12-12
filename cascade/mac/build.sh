#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="$PWD/../balance/runs/mac"
app="$out/Shattered Skies.app"
mkdir -p "$out/cache" "$out/Skies.iconset" "$app/Contents/MacOS" "$app/Contents/Resources"
swiftc -swift-version 5 -target arm64-apple-macos13.0 -module-cache-path "$out/cache" -O main.swift -o "$app/Contents/MacOS/ShatteredSkies"
swift -module-cache-path "$out/cache" icon.swift "$out/Skies.iconset"
iconutil -c icns "$out/Skies.iconset" -o "$app/Contents/Resources/Skies.icns"
cp Info.plist "$app/Contents/"
cp ../Kingdoms.html "$app/Contents/Resources/"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "$app"
