#!/usr/bin/env bash
# Volle Auflösung und Webfassung. Beides lokal, nicht ins Git.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=$(ls -t renders/*.mp4 | head -1)
mkdir -p ausgabe
cp "$SRC" ausgabe/rechnung-roentgen-demo.mp4
ffmpeg -loglevel error -y -i "$SRC" -vf "scale=1280:-2" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart ausgabe/rechnung-roentgen-demo-web.mp4
POSTER=16.2
if [[ -f assets/stimme/poster-sekunde.txt ]]; then POSTER=$(cat assets/stimme/poster-sekunde.txt); fi
ffmpeg -loglevel error -y -ss "$POSTER" -i "$SRC" -frames:v 1 -vf "scale=1280:-2" -q:v 4 ausgabe/rechnung-roentgen-demo-poster.jpg
ls -la ausgabe
