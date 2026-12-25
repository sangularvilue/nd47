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

## 3 · Editor, refit and mobile bake

Open /character.html on the local server. The last edit is stored in browser storage. Save JSON for portable recipes. Choose a cut to initialize the sliders and then tune individual values. Drag the preview to orbit and scroll to zoom. Direct sun adds a linear 18% gray card. The film option is a WebGL preview. Use the Cycles exporter for the film render.

```sh
node tools/character/browser-test.cjs /workspace/scratch/review
node tools/character/crowd.mjs /workspace/scratch/crowd
node tools/character/audit.mjs > /workspace/scratch/audit.json
node --test tools/character/test.mjs
```

The browser test checks new copies, edits, undo, a preset, file round-trip, rejection of a malformed import, playback and 390 px layout. Node tests include the world-space ball trajectory at frames 4–7 of each stance with the documented root speed. The scene uses in-place motion. Add the parent translation for travel. The reach test checks the wrist joint in scaled rig space before sole-height correction. Neither test guarantees finger contact or all-phase foot locking.

A corrective gathers the hem above flexed thighs. Against the same top-resolution meshes, total seated outer triangles crossed across the five tested pairs dropped from 348 to 86 on Reed and 398 to 94 on Ellis. Remaining intersections include the tee with the jacket and the hand with the cuff. Body warnings are a separate proximity heuristic against MakeHuman samples. They can include folds, hidden material and divergent body surfaces. Sit and reach are diagnostic poses. Seated motion still needs a simulated drape. The long hair guide field was revised after the phone test exposed holes over the crown.

For mobile, fetch each prebuilt .vat as an ArrayBuffer and call `crowd(buffer, placements)` from src/character/crowd.mjs. Each placement supplies x, y, z, yaw in radians and phase in cycles. Add .mesh to the scene, invoke .seek(absoluteSeconds), then .dispose(). This playback path needs only Three. The editor bakes on demand. The standalone CLI accepts saved recipe paths after the output directory. Never ship the full editor to a mobile crowd client.

## 4 · Motion review and correction

The original Cycles cache from 16a492b contained seven bilateral blinks. Closed consonants showed up to 2.36 mm of signed vertical overlap between ICT landmarks 62 and 66. `tools/character/measure.py TAKE` reads the exported vertex samples, including after coarticulation. The new baker retains the same linear landmark measurement for decimated faces. The auto solver uses it to correct mouthClose without overriding authored keys. The test suite now checks all ten /b/, /m/ and /p/ centres on all three source identities. A scan of the first low-sample take showed a soft, waxy finish and an overly dark lash band. Subsequent adjustments include a curved iris, reduced lash opacity, moderated skin chroma, a collar tuck and fixed yaw for all three sun tests.

## 5 · Baseline evidence

The first [Cycles test](evidence/cart.mp4) is all 402 frames at 24 fps from 16a492b. The [walk comparison](evidence/walk.mp4), [fixed stride](evidence/tiers.jpg) and [pose sweep](evidence/poses.jpg) are from d11d12d. Each walk plays eight frames per tier in order, first Reed and then Ellis, without restarting the stride on mesh changes. On the first talking test, the head sways while the eyes drift. Blinks register but appear heavy. The mouth interior loses detail, the hair has a hard band and the neck has an open gap at the shirt. These are failures of the film target.

At b7881c7 the [second cache](evidence/measure-v2.json) gave 0–0.05 mm signed vertical gap at all ten bilabial centres, compared with [the first](evidence/measure-v1.json). This samples two vertices and does not measure the side seal. [High sample frame](evidence/portrait.png) and [three skin tones](evidence/light.jpg). The gray square is a lit 18% diffuse card. The direct key still brings out the nose and chin. Hair reads as a continuous shell across the crown.

[Initial Cloud crowd timing](evidence/bench.json) at 640 × 360 on Chromium SwiftShader, two virtual CPUs on AMD EPYC 9V74, 60 synchronized frames after eight warm-ups. Median frame times of 132, 362 and 574 ms at 48, 192 and 384 walkers miss interactive rates. [192 walkers](evidence/crowd.png). Test and reproduction commands follow below.

## 6 · Neck attachment, gaze and distance

The [bilabial excerpt](evidence/corrected.mp4) uses the b7881c7 rig, frames 72–179 inclusive. At 3.21 and 4.21 s in the original recording the lips meet. The blink around 5.04 s looks too dark. That version's cylinder-shaped neck followed the cranium down inside the collar. The next rig uses the moving thoracic frame for the lower scan, adjusts neck length, blends toward the skull under the jaw and sizes the base with the shoulders. The pupils sit closer to the resting eyelid opening. Gaze now counter-rotates as the skull moves. The first revision exposed bright patches on the crown. A shared vertex mask now tints the scalp behind the strands. The film cache carries that mask and accepts a fourth path argument for custom tracks.

For a fixed distant camera, import distant(renderer, vatBuffer, placements) from src/character/distant.mjs. This returns the same API as crowd(). It renders 16 phases × 8 headings once per identity into a 768 × 704 atlas. Sampling is discrete, lighting is baked and a high overhead camera will expose the flat cards. The cost is higher texture memory and loading work in exchange for two triangles per instance. Both paths are selectable in Crowd.
