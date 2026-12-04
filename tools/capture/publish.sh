#!/bin/sh
# Converts captures in out/ for the website: PNG → WebP, WebM → MP4 (H.264) + a WebP poster.
# Usage (from the repo root): tools/capture/publish.sh public/shots [raw folder, default tools/capture/out]
set -e
DEST="${1:?destination folder, e.g. public/shots}"; OUT="${2:-$(dirname "$0")/out}"
mkdir -p "$DEST"
for f in "$OUT"/*.png; do
  n=$(basename "$f" .png); case "$n" in t-*|_*) continue;; esac
  cwebp -quiet -q 84 -m 6 "$f" -o "$DEST/$n.webp"
done
# The second of each video that best shows what it is about, used as its poster.
poster_at() { case "$1" in dev-agents) echo 4.6;; int-coach) echo 12.8;; share-airdrop-closed) echo 2.6;; *) echo 0;; esac; }
for f in "$OUT"/*.webm; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .webm)
  ffmpeg -loglevel error -y -i "$f" -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart -an "$DEST/$n.mp4"
  ffmpeg -loglevel error -y -ss "$(poster_at "$n")" -i "$DEST/$n.mp4" -frames:v 1 "$OUT/_poster-$n.png"
  cwebp -quiet -q 84 "$OUT/_poster-$n.png" -o "$DEST/$n.webp"
done
du -sh "$DEST"
