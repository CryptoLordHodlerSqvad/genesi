#!/usr/bin/env bash
# Build APK senza Gradle: aapt2 + javac + d8 + zipalign + apksigner
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK:-/root/android-sdk}"
BT="$SDK/build-tools/36.1.0"
JAR="$SDK/platforms/android-36/android.jar"
OUT="$ROOT/build"
rm -rf "$OUT"; mkdir -p "$OUT/res" "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/assets"

cp -r "$ROOT/web/." "$OUT/assets/"
"$BT/aapt2" compile --dir "$ROOT/android/res" -o "$OUT/res/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest "$ROOT/android/AndroidManifest.xml" \
  --java "$OUT/gen" -A "$OUT/assets" --min-sdk-version 24 --target-sdk-version 36 "$OUT/res/res.zip"
javac -nowarn --release 8 -classpath "$JAR" -d "$OUT/classes" \
  $(find "$ROOT/android/src" "$OUT/gen" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -j "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

KS="$ROOT/android/genesi.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias genesi -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass genesi123 -keypass genesi123 -dname "CN=Genesi, O=Genesi, C=IT" >/dev/null 2>&1
fi
mkdir -p "$ROOT/dist"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:genesi123 --key-pass pass:genesi123 \
  --out "$ROOT/dist/Genesi.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify "$ROOT/dist/Genesi.apk" && ls -la "$ROOT/dist/Genesi.apk"
