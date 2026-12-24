#!/bin/bash
# The long render in pieces: pieces.sh <out> [shot,shot|all]   (SIZE, SUB, SS, QL ... as for film.cjs)
# Every piece is one job of PIECE seconds behind $QUEUE (a wrapper that waits for the machine), so other work gets its turn in between.
# Finished frames stay on disk and are skipped. Kill it at any time and start it again; it stops by itself when a piece fails or brings no new frame.
here=$(dirname "$(readlink -f "$0")"); out=$1; which=${2:-all}; PIECE=${PIECE:-1800}; count() { find "$out" -name '*.jpg' 2>/dev/null | wc -l; }
while true; do
  n=$(count); LIMIT=$((PIECE - 120)) RT=$PIECE $QUEUE node "$here/film.cjs" "$out" "$which"; s=$?
  if [ $s = 0 ]; then echo "all frames done: $(count)"; exit 0; fi
  if [ $s != 3 ] && [ $s != 124 ] || [ "$(count)" = "$n" ]; then echo "stopped: exit $s, $(count) frames"; exit 1; fi
  sleep ${PAUSE:-10}
done
