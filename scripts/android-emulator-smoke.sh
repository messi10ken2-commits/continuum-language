#!/usr/bin/env bash
set -euo pipefail
# This is a disposable emulator for offline local-shell testing only.
# It is not eligible for developer account device verification.
if [[ ! -c /dev/kvm ]]; then
  echo "::warning::No KVM on this runner; Android emulator startup was not tested."
  exit 0
fi
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  if command -v setfacl >/dev/null && sudo -n true 2>/dev/null; then
    sudo setfacl -m "u:$(id -un):rw" /dev/kvm
  else
    echo "::warning::No KVM access; Android emulator startup was not tested."
    exit 0
  fi
fi
sdk="${ANDROID_HOME:?Android SDK required}"
manager="$(command -v sdkmanager || find "$sdk/cmdline-tools" -type f -name sdkmanager -print -quit)"
avdmanager="$(dirname "$manager")/avdmanager"
image='system-images;android-36;google_apis;x86_64'
"$manager" --sdk_root="$sdk" platform-tools emulator "$image"
export ADB="$sdk/platform-tools/adb"
export ANDROID_AVD_HOME="${RUNNER_TEMP:-/tmp}/continuum-review-avd"
mkdir -p "$ANDROID_AVD_HOME"
printf 'no\n' | "$avdmanager" create avd -n continuum-review -k "$image" -f
"$sdk/emulator/emulator" -avd continuum-review -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -camera-back none -camera-front none >"${RUNNER_TEMP:-/tmp}/continuum-emulator.log" 2>&1 &
emulator_pid=$!
trap 'kill "$emulator_pid" 2>/dev/null || true' EXIT
timeout 240 "$ADB" wait-for-device
for attempt in $(seq 1 120); do
  if [[ "$("$ADB" shell getprop sys.boot_completed | tr -d '\r')" == "1" ]]; then break; fi
  kill -0 "$emulator_pid"
  sleep 2
done
test "$("$ADB" shell getprop sys.boot_completed | tr -d '\r')" = "1"
"$ADB" shell input keyevent 82
"$ADB" install android/app/build/outputs/apk/debug/app-debug.apk
"$ADB" shell am start -W -n com.continuum.language/.MainActivity
# Wait for the WebView process before connecting CDP.
for attempt in $(seq 1 20); do
  if "$ADB" shell pidof -s com.continuum.language >/dev/null 2>&1; then break; fi
  sleep 1
done
node scripts/android-emulator-smoke.mjs
"$ADB" shell am force-stop com.continuum.language
echo 'Android emulator offline-shell smoke passed; no account or purchase interaction performed.'
