#!/usr/bin/env bash
# Controlli della web app (PWA): build, poi Playwright in Chromium e WebKit con profilo iPhone,
# servita da una sottocartella come su GitHub Pages. Uso: webapp/verify.sh [cartella screenshot]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-${VERIFY_OUT:-/tmp/genesi-verify}/webapp}"
for f in "$ROOT"/webapp/*.js "$ROOT"/webapp/src/*.js; do node --check "$f"; done
node "$ROOT/webapp/build.js" --out "$OUT/public"
cd "$ROOT/tools/pw"
for browser in chromium webkit; do
  node pwa.js "$browser" "$OUT" | tee "$OUT/pwa-$browser.txt"
  grep -q "^$browser: PWA OK" "$OUT/pwa-$browser.txt"
done
