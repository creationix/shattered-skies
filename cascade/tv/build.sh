#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
bt=$sdk/build-tools/36.0.0
platform=$sdk/platforms/android-35/android.jar
root=$PWD
tmp=$(mktemp -d)
mkdir -p "$tmp/assets" "$tmp/classes"
cp ../Kingdoms.html "$tmp/assets/kingdoms.html"
cp ../Cascades.html "$tmp/assets/index.html"
cd "$tmp"
"$bt/aapt2" compile --dir "$root/res" -o res.zip
"$bt/aapt2" link -o raw.apk -I "$platform" --manifest "$root/AndroidManifest.xml" -A assets res.zip
javac --release 11 -classpath "$platform" -d classes "$root/Main.java"
"$bt/d8" --lib "$platform" --min-api 26 --output . classes/studio/roama/cascades/*.class
zip -q raw.apk classes.dex
"$bt/zipalign" -f 4 raw.apk aligned.apk
mkdir -p "$root/../../android"
key=${SKIES_KEY:-"$root/../../android/local.jks"}
# Only use the local preview key for development.
if [[ -f "$root/../../android/preview-pass.txt" && -z "${SKIES_KEY_PASS:-}" ]]; then
  IFS= read -r SKIES_KEY_PASS < "$root/../../android/preview-pass.txt"
fi
export SKIES_KEY_PASS=${SKIES_KEY_PASS:-android}
if [[ ! -f "$key" ]];then
keytool -genkeypair -alias local -keystore "$key" -storepass:env SKIES_KEY_PASS -keypass:env SKIES_KEY_PASS -dname "CN=Local graphics spike" -keyalg RSA -validity 3650
fi
"$bt/apksigner" sign --ks "$key" --ks-pass env:SKIES_KEY_PASS --out "$root/Cascades.apk" aligned.apk
"$bt/apksigner" verify "$root/Cascades.apk"
