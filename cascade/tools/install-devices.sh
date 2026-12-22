#!/bin/bash
# Build the native apps from the committed game and install them on test
# devices, checking that each one holds this exact build afterwards.
#   ANDROID_DEVICES="<adb address> ..." IPAD_IDS="<device id> ..." IOS_TEAM=<team id> tools/install-devices.sh
# Leave a list empty to skip those devices. MAC=0 skips this Mac.
# It never installs on an Android device where someone used the game in the
# last ten minutes, and never replaces the Mac app while it is open.
# Run it after the release (npm run release) so every device matches the web.
set -u
cd "$(dirname "$0")/../.."
A=${ADB:-$HOME/Library/Android/sdk/platform-tools/adb}
T=$(mktemp -d)
sum() { shasum | cut -c1-40; }
WANT=$(sum < cascade/Kingdoms.html)
droid() {
	$A devices | grep -q "^$1[[:space:]]*device$" || $A connect "$1" > /dev/null 2>&1
	local P IDLE D
	P=$($A -s "$1" shell dumpsys power 2> /dev/null | tr -d '\r')
	[ -n "$P" ] || { echo "FAIL $1 unreachable"; return; }
	IDLE=$(echo "$P" | grep -m1 -o 'lastUserActivityTime=.*([0-9]* ms ago' | grep -o '[0-9]* ms' | cut -d' ' -f1)
	if $A -s "$1" shell dumpsys activity activities | grep -m1 ResumedActivity | grep -q 'studio.roama.cascades/' &&
		echo "$P" | grep -q 'mWakefulness=Awake' && [ "${IDLE:-0}" -lt 600000 ]; then
		echo "SKIP $1: someone is playing"
		return
	fi
	$A -s "$1" install -r cascade/tv/Cascades.apk > "$T/$2.log" 2>&1
	D=$(mktemp -d)
	$A -s "$1" pull "$($A -s "$1" shell pm path studio.roama.cascades | sed 's/package://' | tr -d '\r')" "$D/a.apk" > /dev/null 2>&1
	if [ "$(unzip -p "$D/a.apk" assets/kingdoms.html | sum)" = "$WANT" ]; then echo "OK $1 holds this build"; else echo "FAIL $1"; tail -2 "$T/$2.log"; fi
	rm -rf "$D"
}
if [ -n "${ANDROID_DEVICES:-}" ]; then
	bash cascade/tv/build.sh > /dev/null 2> "$T/apk.log"
	[ "$(unzip -p cascade/tv/Cascades.apk assets/kingdoms.html | sum)" = "$WANT" ] || { echo "STOP: the APK holds another build"; tail -4 "$T/apk.log"; exit 1; }
	i=0
	for d in $ANDROID_DEVICES; do droid "$d" "android$((i++))" & done
	wait
fi
if [ "${MAC:-1}" != 0 ]; then
	bash cascade/mac/build.sh > /dev/null 2> "$T/mac.log"
	N="cascade/balance/runs/mac/Shattered Skies.app" M="/Applications/Shattered Skies.app"
	if pgrep -f "$M" > /dev/null; then
		echo "SKIP mac: the game is open"
	elif [ "$(sum < "$N/Contents/Resources/Kingdoms.html")" = "$WANT" ]; then
		rm -rf "$M" && ditto "$N" "$M" && codesign --verify --strict "$M" && echo "OK mac holds this build"
	else echo "FAIL mac bundle holds another build"; fi
fi
if [ -n "${IPAD_IDS:-}" ]; then
	(cd cascade/ipad && xcodebuild -jobs 2 -project Skies.xcodeproj -scheme Skies -configuration Release \
		-destination 'generic/platform=iOS' -derivedDataPath "$T/ipad" ${IOS_TEAM:+DEVELOPMENT_TEAM=$IOS_TEAM} \
		-allowProvisioningUpdates build > "$T/ipad.log" 2>&1)
	I="$T/ipad/Build/Products/Release-iphoneos/Skies.app"
	[ "$(sum < "$I/Kingdoms.html")" = "$WANT" ] || { echo "FAIL ipad build (log in $T/ipad.log)"; exit 1; }
	# An iPad can't be read back, so a finished install is the best check.
	for u in $IPAD_IDS; do
		for try in 1 2; do
			xcrun devicectl device install app --device "$u" "$I" > "$T/$u.log" 2>&1 && { echo "OK ipad $u accepted the install"; break; }
			[ $try = 2 ] && { echo "FAIL ipad $u"; tail -3 "$T/$u.log"; }
		done
	done
fi
echo "Logs in $T"
