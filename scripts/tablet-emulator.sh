#!/usr/bin/env bash
# Creates (once) and boots a Pixel Tablet emulator as emulator-$TABLET_PORT, then waits
# until Android is ready. HEADLESS=1 runs it without a window.
set -euo pipefail

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
AVD="${TABLET_AVD:-Movie_Player_Tablet_API_34}"
PORT="${TABLET_PORT:-5580}"
SERIAL="emulator-$PORT"
# The release APK ships ARM ABIs only, so an x86_64 emulator can't install it.
if [[ "$(uname -m)" != "arm64" ]]; then
  echo "error: E2E needs an Apple Silicon (arm64) Mac to run an ARM emulator." >&2
  exit 1
fi
ARCH="arm64-v8a"
IMAGE="system-images;android-34;google_apis;$ARCH"
ADB="$ANDROID_HOME/platform-tools/adb"
EMULATOR="$ANDROID_HOME/emulator/emulator"
AVDMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
AVD_HOME="${ANDROID_AVD_HOME:-$HOME/.android/avd}"

if ! "$EMULATOR" -list-avds | grep -qx "$AVD"; then
  if [[ ! -d "$ANDROID_HOME/system-images/android-34/google_apis/$ARCH" ]]; then
    echo "==> installing $IMAGE"
    yes | "$SDKMANAGER" "$IMAGE" >/dev/null
  fi
  echo "==> creating AVD $AVD"
  echo no | "$AVDMANAGER" create avd --name "$AVD" --package "$IMAGE" --device pixel_tablet >/dev/null
  # With a hardware keyboard and show_ime_with_hard_keyboard=0 (set after boot), the
  # soft keyboard stays hidden; on a tablet it would cover the PIN modal buttons.
  CONFIG="$AVD_HOME/$AVD.avd/config.ini"
  awk -F= -v OFS== '
    BEGIN { set["hw.keyboard"] = "yes"; set["hw.ramSize"] = "4096M"; set["disk.dataPartition.size"] = "6G" }
    $1 in set { print $1, set[$1]; done[$1] = 1; next }
    { print }
    END { for (k in set) if (!(k in done)) print k, set[k] }
  ' "$CONFIG" >"$CONFIG.tmp"
  mv "$CONFIG.tmp" "$CONFIG"
fi

if ! "$ADB" devices | grep -q "^$SERIAL[[:space:]]"; then
  echo "==> booting $AVD on $SERIAL"
  ARGS=(-avd "$AVD" -port "$PORT" -no-snapshot-save -no-boot-anim -no-audio)
  [[ "${HEADLESS:-0}" == "1" ]] && ARGS+=(-no-window)
  nohup "$EMULATOR" "${ARGS[@]}" >"${TMPDIR:-/tmp}/$AVD.log" 2>&1 &
fi

echo "==> waiting for $SERIAL to boot"
"$ADB" -s "$SERIAL" wait-for-device
for _ in $(seq 1 180); do
  if [[ "$("$ADB" -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]]; then
    for scale in window_animation_scale transition_animation_scale animator_duration_scale; do
      "$ADB" -s "$SERIAL" shell settings put global "$scale" 0
    done
    "$ADB" -s "$SERIAL" shell settings put secure show_ime_with_hard_keyboard 0
    echo "==> $SERIAL ready"
    exit 0
  fi
  sleep 2
done
echo "error: $SERIAL did not finish booting in 6 minutes" >&2
exit 1
