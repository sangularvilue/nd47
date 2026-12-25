# Character framework · adoption notes

Base `sangularvilue/nd47` · `claude/gallant-hypatia-a6haej` at `f43dd6ceef421263a87d3457924f6f788ff21e8e`. Separate worktree on `codex/character-framework`. Keep campus and film entry points under Claude's control.

## 1 · Source recovery

The pinned tree ships two dressed bodies, a 53-joint palette, four drapes and the original ICT skin atlas. The in-game head in people2/head.js uses Rocketbox. The new path restores ICT topology for acting. people2/wardrobe.js expects ward_* and hair_styles files absent here. For this slice, preserve one complete tee, varsity jacket, jeans and trainers set from people2/man.bin.gz, including the distinct sleeve slot 7. No interchangeability with the unavailable wardrobe packs is assumed. Reuse the existing 100STYLE animation, the XPBD drapes and the MakeHuman bind skeleton. tools/people/motion.mjs and clips.mjs target a different rig. Do not feed Rocketbox palette indices to this one.

The generated assets are included. To rebuild from the repository root with Python 3.12, NumPy, SciPy, meshoptimizer 0.2.30a0, pocketsphinx 5.0.4 and ffmpeg, use the following tested invocations with your local paths. Use clean source checkouts because ICT's loader writes character-cache.npz in the source directory.

```sh
# ICT-VGL/ICT-FaceKit da5f95a607f5e6b37755b38d3385d7f2853732e5
# makehumancommunity/mpfb2 30c159e4632ce72a6c0c6ec9650987cf432608cc
OPENBLAS_NUM_THREADS=1 python tools/character/bake.py /workspace/ict /workspace/mpfb
python tools/character/align.py
```

Verified the recovered base against bodyfit.py (eye level 1.65513 m, shoulder span 0.38600 m). The narration is 16.745 s, 156 aligned intervals including silence. [Credits and changes](../../assets/character/NOTICE.md). The reader supplied audio only. Facial motion must be evaluated as an estimate.

## 2 · Animated slice

`src/character/recipe.mjs` defines JSON v1 and 30 editable parameter presets. `performance.mjs` validates sparse time tracks, with authored values winning over the estimated performance. `nd47.mjs` is the opt-in Three adapter. From an existing scene, await `character(recipe, 'studio')`, add its root to a placement group, call `seek(seconds, 'Walk')` with your absolute clock and call `dispose()` on removal. Root scale and ground offset are owned by the rig. Keep world placement on the parent. Use the same clock for switches. Walk is in place.

Use Node 24 and three 0.170.0. `node --test tools/character/test.mjs` passes recipe, performance, mesh, phase and wrist checks. `python -m http.server 4173 --bind 127.0.0.1` serves /character.html. With Chromium, Playwright and three available to Node, `node tools/character/export.cjs /workspace/scratch/take 24` exported all 402 frames. Optional third argument is a saved recipe path. Blender 4.3.2 CPU reads the cache. This Cloud build lacks OpenImageDenoise, so denoising is a separate operation.

Web review found a packed roughness channel misread as normal Z, a missing garment color attribute, a floating scalp edge and a neck gap. Corrected normal decoding, bound the attribute, sampled scalp radii and extended the scanned neck. The first Cycles review still showed stiff hair and gaze. Keep the film pass experimental.
