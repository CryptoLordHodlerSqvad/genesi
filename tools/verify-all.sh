#!/usr/bin/env bash
# Esegue tutti i controlli di GENESI in sequenza e si ferma al primo che fallisce.
# Uso: tools/verify-all.sh [--apk]   (con --apk ricompila e collauda i file estratti dall'APK)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${VERIFY_OUT:-/tmp/genesi-verify}"
mkdir -p "$OUT"
PORT=${VERIFY_PORT:-8799}
step() { printf '\n== %s\n' "$1"; }

step "sintassi JS"
for f in "$ROOT"/web/js/*.js; do node -e "new Function(require('fs').readFileSync('$f','utf8'))"; done; echo ok

step "codice morto"
node "$ROOT/tools/deadcode.js"

step "compatibilità WebView vecchie"
node "$ROOT/tools/compat-lint.js"

step "compatibilità salvataggi tra versioni"
node "$ROOT/tools/save-compat.js"

if [ -f "$ROOT/tools/check-codex.js" ]; then step "testi didattici"; node "$ROOT/tools/check-codex.js"; fi

step "fuzzer logica (60 partite)"
node "$ROOT/tools/fuzz.js" 60 4242

step "ecosistema predatori-prede (ere 6-11, 5 minuti simulati)"
node "$ROOT/tools/ecosystem.js" 300 1 | tail -1
step "evoluzione visibile: storia dei tratti, tinta media"
node "$ROOT/tools/evolution.js" | tail -1
step "stabilità con fotogrammi lenti (molecole)"
node "$ROOT/tools/stability.js" | tail -1
step "scene calme: atomi in catena, affollamento degli organismi"
node "$ROOT/tools/calm.js" | tail -1
step "mondi procedurali: seme, esplorazione, sonno e risveglio"
node "$ROOT/tools/world.js" | tail -1

step "bilanciamento (giocatore attivo)"
node "$ROOT/tools/balance.js" 3 1.3 | tail -2

URL_DIR="$ROOT/web"
if [ "${1:-}" = "--apk" ]; then
  step "build APK"
  "$ROOT/build.sh" | tail -1
  URL_DIR="$OUT/apk/assets"
  mkdir -p "$OUT/apk"
  (cd "$OUT/apk" && unzip -q -o "$ROOT/dist/Genesi.apk" 'assets/*')
fi

step "test in browser (Playwright) su $URL_DIR"
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$URL_DIR" >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 1
cd "$ROOT/tools/pw"
URL="http://127.0.0.1:$PORT/index.html"
node test.js "$OUT" "$URL" | tail -2 | tee "$OUT/test.txt"; grep -q "ERRORS: none" "$OUT/test.txt"
node play.js "file://$URL_DIR/index.html" "$OUT" 90 | tail -3 | tee "$OUT/play.txt"; grep -q "ERRORS: none" "$OUT/play.txt"
for seed in 7 99; do node monkey.js "file://$URL_DIR/index.html" 180 $seed | tee "$OUT/monkey$seed.txt"; grep -q "PROBLEMI: nessuno" "$OUT/monkey$seed.txt"; grep -q "ERRORI JS: nessuno" "$OUT/monkey$seed.txt"; done
node forms.js | tail -1
for t in view.js inspect.js pastera.js pick.js intro.js camera.js music.js; do [ -f "$t" ] && { node "$t" "$URL" "$OUT"; }; done
step "web app (PWA): Chromium e WebKit, profilo iPhone"
"$ROOT/webapp/verify.sh" "$OUT/webapp"
printf '\nTUTTI I CONTROLLI SUPERATI\n'
