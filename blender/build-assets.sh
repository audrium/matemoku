#!/usr/bin/env bash
# Render the fox animations + logo in Blender and convert them into web assets in public/.
# Requires: blender, ffmpeg (libwebp), imagemagick.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf blender/out/fox blender/out/logo
blender -b --factory-startup -P blender/render.py -- "$@" >/dev/null
mkdir -p public/fox
for dir in blender/out/fox/*/; do
  name=$(basename "$dir")
  ffmpeg -loglevel error -y -framerate 24 -i "$dir/frame_%03d.png" -vf scale=320:320 \
    -c:v libwebp_anim -pix_fmt yuva420p -quality 80 -loop 0 "public/fox/$name.webp"
done
if [ -f blender/out/logo/logo.png ]; then
  convert blender/out/logo/logo.png -trim +repage -resize 900x public/logo.png
  for size in 192 512; do
    convert blender/out/logo/head.png -trim +repage -resize $((size*15/16))x$((size*15/16)) \
      -gravity center -background none -extent ${size}x${size} public/icon-$size.png
  done
  convert public/icon-192.png -resize 48x48 public/favicon.png
fi
ls -la public public/fox
