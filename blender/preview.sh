#!/usr/bin/env bash
# Render one frame per pose and tile them into blender/out/sheet-$(date +%s).png for a quick look.
set -e
cd "$(dirname "$0")/.."
rm -rf blender/out/fox
PREVIEW=1 blender -b --factory-startup -P blender/render.py -- "$@" >/dev/null 2>&1
montage blender/out/fox/*/frame_*.png -tile x1 -geometry 384x384+0+0 -background "#ccddee" blender/out/sheet-$(date +%s).png
