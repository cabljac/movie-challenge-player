#!/usr/bin/env bash
# Full gate: static checks and unit tests, release APK, tablet emulator, Maestro flows.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

step() { printf '\n######## %s\n' "$1"; }

step "pnpm check"
pnpm check

step "release APK"
bash scripts/build-release.sh

step "tablet emulator"
bash scripts/tablet-emulator.sh

step "Maestro flows"
bash scripts/e2e.sh

step "verify passed"
