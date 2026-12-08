#!/bin/zsh
# Teil B: phasenrichtige LoFi-Schleifen aus den eigenen Tracks (Quellordner wird nur gelesen).
# Ausschnitt ab Block 2 (nach der Einblendung), Länge = loop s. Die letzte Sekunde ist eine Überblendung: das Stück
# direkt vor dem Anfang blendet ein, das Ende blendet aus. So bleibt der erste Schlag voll und die Wiederholung nahtlos
# (eine Überblendung am Anfang würde den ersten Schlag wegblenden und an der Naht einen Pegeleinbruch machen).
# Längen wie BEATS_TRACKS in web/src/beats-logic.js.
# Aufruf: web/tools/lofi_schleifen.sh <quellordner>
set -euo pipefail
SRC="${1:?Quellordner mit den eigenen Tracks angeben}"
OUT="${0:A:h}/../public/lofi"
mkdir -p "$OUT"
X=1   # Überblendung in s
# Nr BPM Länge Quelle
TRACKS=(
  "1 72 280 01_Night_72bpm_10Hz-Alpha.mp3"
  "2 80 300 02_Study_80bpm_14Hz-Beta.mp3"
  "3 70 288 03_Rain_70bpm_6Hz-Theta.mp3"
  "4 84 320 04_DeepWork_84bpm_12Hz-Alpha.mp3"
)
for row in "${TRACKS[@]}"; do
  read -r N BPM L FILE <<< "$row"
  S=$(python3 -c "print(2*16*60/$BPM)")   # Beginn: zweite Blockgrenze
  ffmpeg -hide_banner -loglevel error -y -i "$SRC/$FILE" -filter_complex \
    "[0:a]atrim=start=$((S - X)):duration=$((L + X)),asetpts=PTS-STARTPTS,asplit=3[a][b][c];\
[a]atrim=0:${X},asetpts=PTS-STARTPTS,afade=t=in:d=${X}[head];\
[b]atrim=$L:$((L + X)),asetpts=PTS-STARTPTS,afade=t=out:d=${X}[tail];\
[head][tail]amix=inputs=2:normalize=0[seam];\
[c]atrim=$X:$L,asetpts=PTS-STARTPTS[body];\
[body][seam]concat=n=2:v=0:a=1[o]" \
    -map "[o]" -ac 2 -c:a aac -b:a 128k -movflags +faststart "$OUT/lofi-$N.m4a"
  echo "ok: lofi-$N.m4a ($L s ab $S s)"
done
