#!/usr/bin/env bash
# Android App Bundle per Google Play: dist/Genesi.aab, firmato con la chiave di caricamento.
# Riusa la compilazione di build.sh (risorse, classi, dex), poi: aapt2 link --proto-format,
# modulo base in zip, bundletool build-bundle, firma con jarsigner.
# Chiave: android/upload.keystore (alias "upload"); password solo in android/upload-key.txt.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK:-/root/android-sdk}"
BT="$SDK/build-tools/36.1.0"
JAR="$SDK/platforms/android-36/android.jar"
BUNDLETOOL="${BUNDLETOOL:-$SDK/bundletool/bundletool-all-1.18.3.jar}"
KS="$ROOT/android/upload.keystore"
PW="$ROOT/android/upload-key.txt"
OUT="$ROOT/build"
AAB="$ROOT/dist/Genesi.aab"
[ -f "$KS" ] && [ -f "$PW" ] || { echo "manca $KS o $PW" >&2; exit 1; }

"$ROOT/build.sh" >/dev/null

rm -rf "$OUT/proto.apk" "$OUT/base" "$OUT/base.zip" "$AAB"
"$BT/aapt2" link --proto-format -o "$OUT/proto.apk" -I "$JAR" --manifest "$ROOT/android/AndroidManifest.xml" \
  -A "$OUT/assets" --min-sdk-version 24 --target-sdk-version 36 "$OUT/res/res.zip"

# Struttura del modulo: manifest/, dex/, res/, assets/, resources.pb
mkdir -p "$OUT/base/manifest" "$OUT/base/dex"
(cd "$OUT/base" && unzip -q "$OUT/proto.apk")
mv "$OUT/base/AndroidManifest.xml" "$OUT/base/manifest/"
cp "$OUT/dex/classes.dex" "$OUT/base/dex/"
(cd "$OUT/base" && zip -q -r -D "$OUT/base.zip" .)

java -jar "$BUNDLETOOL" build-bundle --modules="$OUT/base.zip" --output="$AAB"
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$KS" \
  -storepass:file "$PW" -keypass:file "$PW" "$AAB" upload >/dev/null
jarsigner -verify "$AAB" | grep -q "jar verified" && echo "firma ok"
java -jar "$BUNDLETOOL" validate --bundle="$AAB" >/dev/null
ls -la "$AAB"
