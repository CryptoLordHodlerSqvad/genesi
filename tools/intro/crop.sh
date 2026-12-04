#!/bin/sh
# Ritaglia la stessa zona (w:h:x:y) da più istanti del film e li affianca in una PNG, per guardare i dettagli a piena risoluzione.
# Uso: tools/intro/crop.sh uscita.png w:h:x:y t1 t2 ...
set -e
out=$1; box=$2; shift 2
d=$(mktemp -d)
node "$(dirname "$0")/make-intro.js" --stills "$(echo "$@" | tr ' ' ,)" "$d" >/dev/null
set -- "$d"/*.png; n=$#; args=""; f=""
i=0; for p in "$@"; do args="$args -i $p"; f="$f[$i]crop=$box[c$i];"; i=$((i+1)); done
j=0; s=""; while [ $j -lt $n ]; do s="$s[c$j]"; j=$((j+1)); done
ffmpeg -loglevel error -y $args -filter_complex "$f${s}hstack=$n" "$out" 2>/dev/null || ffmpeg -loglevel error -y $args -filter_complex "${f%;}" -map "[c0]" "$out"
rm -rf "$d"; echo "$out"
