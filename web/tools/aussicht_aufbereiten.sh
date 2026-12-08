#!/bin/zsh
# Teil A2: Ausschnitte der vier gemalten Jahreszeiten als WebP (2048 und 1024 px breit). Werte = CROPS (A1) in web/src/aussicht-photo.js.
# Jedes Gemälde (3612 × 1742) wird mit Lanczos auf den Rechenrahmen 7795 × 3761 skaliert und dann geschnitten.
# Aufruf: web/tools/aussicht_aufbereiten.sh [Quellordner]   (Standard: ~/Documents/Websites/BP-Solutions/Website-Next/Aussicht/neu)
# Danach die Hilfskarten neu erzeugen: web/tools/aussicht_tiefe.py (siehe dort).
set -euo pipefail
SRC=${1:-"$HOME/Documents/Websites/BP-Solutions/Website-Next/Aussicht/neu"}
OUT="$(cd "$(dirname "$0")/.." && pwd)/public/aussicht"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
typeset -A CROP=(links "3508:3761:1169:0" rechts "3508:3761:3048:0")
typeset -A FILE=(fruehling achensee_fruehling_variante.png sommer achensee_sommer.png herbst achensee_herbst.png winter achensee_winter_korrigiert.png)
for file in ${(v)FILE}; do [[ -f "$SRC/$file" ]] || { echo "Quelle fehlt: $SRC/$file" >&2; exit 1; }; done   # erst prüfen, dann löschen
rm -f "$OUT"/{sommer,herbst,winter}_*.webp "$OUT"/tiefe_{links,rechts}.webp   # alte Foto-Ausschnitte und gemeinsame Karten entfallen
for season file in ${(kv)FILE}; do
  for side crop in ${(kv)CROP}; do
    for size in 2048 1024; do
      ffmpeg -loglevel error -y -i "$SRC/$file" -vf "scale=7795:3761:flags=lanczos,crop=$crop,scale=$size:-2:flags=lanczos" "$TMP/$season-$side-$size.png"
      cwebp -quiet -q 68 -m 6 "$TMP/$season-$side-$size.png" -o "$OUT/${season}_${side}_${size}.webp"
    done
  done
done
ls -la "$OUT"
