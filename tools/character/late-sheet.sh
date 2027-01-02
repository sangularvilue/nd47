#!/usr/bin/env bash
set -euo pipefail
base=${1:?section 148 delivery}
weather=${2:?weathering-proof directory}
late=${3:?late-proof directory}
montage "$base/Soren-out/0002.png" "$weather/out/0002.png" "$late/out/0002.png" \
  -crop 455x540+183+107 -tile 3x1 -geometry +1+1 -quality 96 "$late/late.jpg"
convert "$late/out/0002.png" -quality 97 "$late/soren.jpg"
