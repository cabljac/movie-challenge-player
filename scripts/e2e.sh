#!/usr/bin/env bash
# Installs the release APK on the tablet emulator and runs every Maestro flow.
# Usage: scripts/e2e.sh [flow.yaml ...]  (defaults to all flows in .maestro/)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
SERIAL="emulator-${TABLET_PORT:-5580}"
APP_ID="$(node -p "require('./app.json').expo.android.package")"
VERSION="$(node -p "require('./app.json').expo.version")"
APK="dist/movie-challenge-player-$VERSION.apk"
CLIP="dist/e2e/mcp-test-clip.mp4"
REMOTE_CLIP="/sdcard/Download/mcp-test-clip.mp4"

[[ -f "$APK" ]] || { echo "error: $APK not found. Run: pnpm build:apk" >&2; exit 1; }
command -v maestro >/dev/null || { echo "error: maestro not found" >&2; exit 1; }
"$ADB" devices | grep -q "^$SERIAL[[:space:]]*device" ||
  { echo "error: $SERIAL is not running. Run: pnpm emulator:tablet" >&2; exit 1; }

if [[ ! -f "$CLIP" ]]; then
  command -v ffmpeg >/dev/null || { echo "error: ffmpeg is needed to make the test clip" >&2; exit 1; }
  mkdir -p "$(dirname "$CLIP")"
  ffmpeg -y -loglevel error \
    -f lavfi -i testsrc=size=640x360:rate=30:duration=3 \
    -f lavfi -i sine=frequency=440:duration=3 \
    -c:v libx264 -pix_fmt yuv420p -profile:v baseline -c:a aac -shortest \
    -movflags +faststart "$CLIP"
fi

echo "==> pushing test clip"
"$ADB" -s "$SERIAL" push "$CLIP" "$REMOTE_CLIP" >/dev/null
"$ADB" -s "$SERIAL" shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE \
  -d "file://$REMOTE_CLIP" >/dev/null

echo "==> installing $APK"
# A debug build signed with another key blocks an in-place install.
"$ADB" -s "$SERIAL" uninstall "$APP_ID" >/dev/null 2>&1 || true
"$ADB" -s "$SERIAL" install "$APK"

echo "==> maestro"
FLOWS=("$@")
[[ ${#FLOWS[@]} -gt 0 ]] || FLOWS=(.maestro/*.yaml)
# Split by the soft-keyboard tag here rather than with Maestro's tag filters,
# which are skipped for a single file and error when a pass matches nothing.
MAIN=()
KEYBOARD=()
for flow in "${FLOWS[@]}"; do
  if grep -q -- '- soft-keyboard' "$flow"; then KEYBOARD+=("$flow"); else MAIN+=("$flow"); fi
done
run_maestro() {
  local name="$1"
  shift
  maestro --device "$SERIAL" test \
    --format junit --output "dist/e2e/report-$name.xml" \
    --test-output-dir "dist/e2e/output-$name" \
    "$@"
}
set_soft_keyboard() {
  "$ADB" -s "$SERIAL" shell settings put secure show_ime_with_hard_keyboard "$1"
}
# Most flows run with the soft keyboard hidden so it can't cover elements by chance;
# soft-keyboard flows check the layout with it shown.
trap 'set_soft_keyboard 0' EXIT
if [[ ${#MAIN[@]} -gt 0 ]]; then
  set_soft_keyboard 0
  run_maestro main "${MAIN[@]}"
fi
if [[ ${#KEYBOARD[@]} -gt 0 ]]; then
  set_soft_keyboard 1
  run_maestro keyboard "${KEYBOARD[@]}"
fi
