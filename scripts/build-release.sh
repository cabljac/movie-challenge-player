#!/usr/bin/env bash
# Builds a signed, self-contained release APK into dist/. No EAS, no Metro.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
PROPS="${MOVIE_PLAYER_SIGNING:-$HOME/.config/movie-challenge-player/signing.properties}"
if [[ ! -f "$PROPS" ]]; then
  echo "error: no signing credentials at $PROPS. Run: pnpm setup:signing" >&2
  exit 1
fi

VERSION="$(node -p "require('./app.json').expo.version")"
OUT="dist/movie-challenge-player-$VERSION.apk"

echo "==> expo prebuild"
CI=1 pnpm exec expo prebuild --platform android --clean

echo "==> gradle assembleRelease"
(cd android && ./gradlew assembleRelease --console=plain)

APK="android/app/build/outputs/apk/release/app-release.apk"
APKSIGNER="$(ls -d "$ANDROID_HOME"/build-tools/*/apksigner | sort -V | tail -1)"

echo "==> checks"
LISTING="$(unzip -l "$APK")"
if ! grep -q 'assets/index.android.bundle' <<<"$LISTING"; then
  echo "error: $APK has no bundled JS" >&2
  exit 1
fi
CERT="$("$APKSIGNER" verify --print-certs "$APK")"
if grep -q 'CN=Android Debug' <<<"$CERT"; then
  echo "error: $APK is signed with the debug key" >&2
  exit 1
fi

mkdir -p dist
cp "$APK" "$OUT"
echo "==> $OUT"
