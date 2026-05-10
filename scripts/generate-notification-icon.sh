#!/usr/bin/env bash
# Generate Android notification icon density variants from a single master.
# Master: resources/notification-icon.png (white silhouette on transparent BG)
# Output: android/app/src/main/res/drawable-*/ic_stat_notification.png
#
# Run AFTER `bunx cap add android`. Re-run any time the master changes.

set -euo pipefail

SRC="resources/notification-icon.png"
RES="android/app/src/main/res"

if [ ! -f "$SRC" ]; then
  echo "Missing $SRC" >&2
  exit 1
fi
if [ ! -d "$RES" ]; then
  echo "Missing $RES — run 'bunx cap add android' first." >&2
  exit 1
fi

# Android status-bar icon densities (px)
declare -A SIZES=(
  [mdpi]=24
  [hdpi]=36
  [xhdpi]=48
  [xxhdpi]=72
  [xxxhdpi]=96
)

for density in "${!SIZES[@]}"; do
  size="${SIZES[$density]}"
  out_dir="$RES/drawable-$density"
  mkdir -p "$out_dir"
  magick "$SRC" -resize "${size}x${size}" \
    -background none -gravity center -extent "${size}x${size}" \
    "$out_dir/ic_stat_notification.png"
  echo "  → $out_dir/ic_stat_notification.png (${size}px)"
done

echo "Done. Reference in your push payload as 'ic_stat_notification'."