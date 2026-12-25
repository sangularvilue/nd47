#!/bin/bash
# WORK=<empty cache folder> [KIT=<commit of wip/pair>] [SITE=<checkout of the campus, e.g. git worktree add ../site e63c479>] bash tools/facerig/setup.sh
# Lays out what people.html needs: $WORK/root = clothes, bodies, motion of the kit commit plus this branch's wear.js; $WORK/site = the campus stage (sky, film, ground).
set -e; : "${WORK:?}" "${SITE:?}"; KIT=${KIT:-e942ffd}; R=$(cd "$(dirname "$0")/../.." && pwd); mkdir -p "$WORK/root"
git -C "$R" archive "$KIT" src assets/kit assets/motion2 assets/pair assets/clothing | tar x -C "$WORK/root"
mkdir -p "$WORK/root/src/people2/face"; cp "$R/src/people2/wear.js" "$WORK/root/src/people2/"; cp "$R/src/people2/face/core.js" "$WORK/root/src/people2/face/"; ln -sfn "$(cd "$SITE" && pwd)" "$WORK/site"; echo "ready: $WORK"
