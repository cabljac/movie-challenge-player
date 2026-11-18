#!/usr/bin/env bash
# Creates the release keystore and its credentials file outside the repo. Safe to re-run.
set -euo pipefail

DIR="${MOVIE_PLAYER_SIGNING_DIR:-$HOME/.config/movie-challenge-player}"
PROPS="${MOVIE_PLAYER_SIGNING:-$DIR/signing.properties}"
KEYSTORE="$DIR/release.jks"
ALIAS="movie-challenge-player"

if [[ -f "$PROPS" ]]; then
  echo "Signing already set up: $PROPS"
  exit 0
fi
if [[ -f "$KEYSTORE" ]]; then
  echo "error: $KEYSTORE exists but $PROPS is missing." >&2
  echo "Restore the properties file from your backup. Do not delete the keystore:" >&2
  echo "installed copies of the app can only be updated with the same key." >&2
  exit 1
fi
command -v keytool >/dev/null || { echo "error: keytool not found (install a JDK)" >&2; exit 1; }

umask 077
mkdir -p "$DIR"
PASSWORD="$(openssl rand -base64 48 | tr -d '/+=\n' | cut -c1-32)"
export PASSWORD

# PKCS12 keystores use one password for the store and the key.
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore "$KEYSTORE" \
  -alias "$ALIAS" \
  -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=Movie Challenge Player (Unofficial)" \
  -storepass:env PASSWORD -keypass:env PASSWORD >/dev/null

cat >"$PROPS" <<EOF
storeFile=$KEYSTORE
storePassword=$PASSWORD
keyAlias=$ALIAS
keyPassword=$PASSWORD
EOF
chmod 600 "$KEYSTORE" "$PROPS"

echo "Created $KEYSTORE"
echo "Created $PROPS"
echo "Back up both files somewhere safe. Losing them means the app can't be updated in place."
