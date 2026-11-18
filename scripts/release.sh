#!/usr/bin/env bash
# Builds, verifies and publishes a GitHub Release with the signed APK.
# Usage: pnpm release [--yes]   (--yes skips the confirmation; SKIP_E2E=1 skips the emulator flows)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

YES=0
[[ "${1:-}" == "--yes" ]] && YES=1

die() {
  echo "error: $*" >&2
  exit 1
}

command -v gh >/dev/null || die "gh (GitHub CLI) not found"
git remote get-url origin >/dev/null 2>&1 || die "no 'origin' remote. Create the GitHub repo first."
[[ "$(git branch --show-current)" == "main" ]] || die "release from main"
[[ -z "$(git status --porcelain)" ]] || die "working tree is not clean"

VERSION="$(node -p "require('./app.json').expo.version")"
VERSION_CODE="$(node -p "require('./app.json').expo.android.versionCode")"
TAG="v$VERSION"
APK="dist/movie-challenge-player-$VERSION.apk"

git fetch --tags origin >/dev/null 2>&1 || true
git rev-parse -q --verify "refs/tags/$TAG" >/dev/null && die "$TAG already exists. Bump expo.version in app.json."

# Android refuses an update whose versionCode is not higher than the installed one.
PREV_TAG="$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || true)"
if [[ -n "$PREV_TAG" ]]; then
  PREV_CODE="$(git show "$PREV_TAG:app.json" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).expo.android.versionCode")"
  ((VERSION_CODE > PREV_CODE)) || die "android.versionCode ($VERSION_CODE) must be higher than $PREV_TAG's ($PREV_CODE)"
fi

NOTES="$(awk -v v="$VERSION" '
  $0 ~ "^## \\[" v "\\]" { found = 1; next }
  found && /^## / { exit }
  found { print }
' CHANGELOG.md)"
[[ -n "${NOTES//[[:space:]]/}" ]] || die "CHANGELOG.md has no '## [$VERSION]' section"

# Build and test tools (emulator, adb, Maestro) read stdin; keep them off the confirmation.
if [[ "${SKIP_E2E:-0}" == "1" ]]; then
  pnpm check </dev/null
  pnpm build:apk </dev/null
else
  pnpm verify </dev/null
fi

(cd dist && shasum -a 256 "$(basename "$APK")" >"$(basename "$APK").sha256")

REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"
echo
echo "Ready to publish $TAG (versionCode $VERSION_CODE) to $REPO:"
echo "  $APK"
echo "  $APK.sha256"
if ((!YES)); then
  answer=""
  read -r -p "Push the tag and create the GitHub Release? [y/N] " answer </dev/tty || true
  [[ "$answer" == "y" || "$answer" == "Y" ]] || die "cancelled"
fi

git tag -a "$TAG" -m "Release $TAG"
git push origin main "$TAG"
gh release create "$TAG" "$APK" "$APK.sha256" --title "$TAG" --notes "$NOTES"
echo "==> https://github.com/$REPO/releases/tag/$TAG"
