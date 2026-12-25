#!/bin/bash
# kit.sh   puts the garments into assets/kit that the scenes of src/extras/motion2.js were filmed with (assets/kit is not in this branch): men from commit 02fe02e of wip/pair, women (rig, skin, neck, sweater, jeans, sneaker) from kit_woman/ here. Do not commit assets/kit from here.
cd "$(dirname "$0")/../../.." && mkdir -p assets/kit && for f in $(git ls-tree -r --name-only 02fe02e assets/kit | grep kit_man_); do git show "02fe02e:$f" > "$f"; done; cp tools/people2/motion/kit_woman/* assets/kit/
