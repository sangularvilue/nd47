# Character framework · adoption notes

Base `sangularvilue/nd47` · `claude/gallant-hypatia-a6haej` at `f43dd6ceef421263a87d3457924f6f788ff21e8e`. Separate worktree on `codex/character-framework`. Keep campus and film entry points under Claude's control.

## Start here

[Celia and Imani · Highlights, crown and skin](sheen.html) · [Crown study](sheen.html#loft) · §§162–165

[Imani and Celia · Face-framing locks](layers.html) · §§160–161

[Imani · Lash movement](lashes.html) · [Blink comparison](evidence/fan.mp4) · §§158–159

[Imani · A change of gaze](listener.html) · [Side-by-side video](evidence/listener.mp4) · §§155–157

[Imani · Skin in motion](strain.html) · [Clip](evidence/strain.mp4) · §§153–154

[Soren, three versions](evidence/late.jpg) · [Imani, skin only](evidence/weathering-transfer.jpg) · [Open the saved study](../../character.html?take=flow&variant=soren-late&actor=Soren&frame=135&edit=weathering&warmth=100&diction=100&attention=100&inflection=100&warning=100&response=100&settle=100&recovery=100) · §§151–152

[Interactive mouth-corner review](corners.html) · [Matched renders](evidence/corners.jpg) · §§149–150

[Actor smile motion](evidence/restraint.mp4) · [Two faces](evidence/restraint.jpg) · [Face controls](../../character.html?take=flow&actor=Soren&frame=135&edit=restraint&restraint=100&lipFullness=100&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100&settle=100&recovery=100) · §§147–148

[Two portraits](evidence/portraits.jpg) · [Hair comparisons](evidence/bundle.jpg) · [Isolated correction](evidence/relaxed.jpg) · §§142–146

[TH comparison](evidence/tongue.mp4) · [Open the Flow control](../../character.html?take=flow&actor=Reed&frame=106&lipFullness=100&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100&settle=100&recovery=100&tongue=100) · §§140–141

[Mouth motion study](evidence/oral.mp4) · [Three dental treatments](evidence/oral-grade.jpg) · §§138–139

[Reed lip profile](evidence/profile.jpg) · [Imani transfer](evidence/transfer.jpg) · [Edit the profile](../../character.html?take=flow&actor=Reed&frame=135&edit=lipFullness&lipFullness=100&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100&settle=100&recovery=100) · §§136–137

[Speech around mouth](evidence/tension.jpg) · [Try on Reed](../../character.html?take=flow&actor=Reed&edit=speechTension&speechTension=100&frame=135&warmth=100&attention=100&diction=100&inflection=100&warning=100&response=100&settle=100&recovery=100) · §§134–135

[Reed’s full reading](cast.html?reading=glance#reading) · [Compare reopening timings](cast.html#glance) · §§131–133

- [Lid follow in motion](cast.html#settle) · [Paired clip](evidence/settle.mp4) · See §§129–130.

- [Matched eye crops and iris editor](cast.html#limbus) · See §§127–128.

- [Neck motion and editor](cast.html#nape) · [Matched frames](evidence/nape.jpg) · See §§125–126.

- [Brow and cheek motion](cast.html?reading=response#reading) · [Before and after](evidence/response-pair.mp4) · See §§123–124.

- [Concern reading with sound](cast.html?reading=warning#reading) · [Upper lid comparison](cast.html#lid-lift) · See §§120–122 for commands and limitations.

- [Unlabeled age study](age-study.html) · [Ten life-stage portraits](evidence/ages.png) · [Edit Soren](../../character.html?take=ages&actor=Soren) · [Same identity in motion](evidence/age-motion.mp4). See section 66.

- [Ten actors on one performance](cast.html) · [Edit the cast](../../character.html?take=audition) · [Film portraits](evidence/cast.png) · [WebGL video](evidence/cast-motion.mp4). See sections 63–65.

- Compare [the latest smile](evidence/measured-comparison.mp4) or [edit frame 115](../../character.html?take=measured&frame=115). See section 62 for the current performance.
- Watch [Settled](evidence/settled.mp4), then compare [hair and lighting](evidence/tousled-comparison.mp4) and [the eyes](evidence/settled-comparison.mp4) separately. The newer version is on the left. [Frame 132](evidence/settled-round.png) shows the return after a blink. Serve /docs/character/review.html to step through the clip or open /character.html?take=settled&frame=132 to edit the pose. Sections 16–19 cover capture, 54–58 cover the latest film studies and section 8 covers packaging.
- To adopt the actor, keep src/character, assets/character, the existing src/people2/outfit.js and the three man_c, man_n and man_d WebP maps. ND47 already imports the same Three r170. No campus script, extras spawner or original asset was edited.
- For a crowd-only build ship the matching VAT files with crowd.mjs and optionally distant.mjs. The crowd client has no dependency on ICT face streams, expressions or speech. Re-bake edited recipes on the build machine.
- Keep the Cycles pass in review. The latest render still fails the live-action requirement. [Asset and performance contract](CONTRACT.md) · [Latest Cloud benchmark](evidence/combed-atlas.json) · [Fit diagnostics](evidence/arm-fit.json).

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

## 7 · Transfer and timing

The sample [reach](../../assets/character/reach.json) can be loaded from Performance & export. Switch back with Narration. Both wrists accept keyed three-dimensional targets, with smooth interpolation between keys. The default authored reach holds a world-size point for 0.6 seconds. Tested on both sides, all three presets and all four LODs, with less than 20 mm wrist-centre error in rig space at the three hold samples. Extreme targets clamp to the reach of the arm. The shirt and fingers can still cross.

The exporter writes animated clothing and the face at the same sample times. Optional cloth.py performs a bounded position-based secondary solve on the lower varsity panels. It uses the pre-simulated drape as the moving guide, welds coincident UV splits and pins shared vertices. It leaves the sleeve, shirt and trousers on the guide. At 24 fps it took four substeps. Reed's maximum offset measured 3.565 mm for the reach and 8.166 mm for one stride. [Cycles gesture sample](evidence/gesture.png). There is no general self-collision, layer separation or new sewing pattern generation. Inspect intersections with audit.mjs before adopting any shape.

[Desktop](evidence/editor.png) and [390 px layout](evidence/phone.png) passed the packaged browser test including gesture import, switching back to the narration and switching both crowd paths. The latter screenshot also shows the gameplay neck polygon edges, hair cards and missing tooth detail at portrait distance. Reserve gameplay for wider shots.

### Renderer budgets at 33d9f71

Recorded in one session on an AMD EPYC 9V74 Cloud VM with a two-CPU quota, 8 GiB RAM, Chromium 156, ANGLE SwiftShader and software WebGL 2. Times include rendering and synchronous 1-pixel readback. Eight warm-up frames precede each run. Initialization, offline bake, file transfer and model building are excluded. JS heap snapshots are for the whole test page. Geometry and texture bytes below estimate buffer payload, excluding the framebuffer, allocator overhead, driver caches, program code, decoded source images and CPU-side rig storage. Timing on a phone and full VRAM use remain unknown.

[Single Reed](evidence/tiers.json), 480 × 480, body camera 5.45 m away, yaw −0.18 radians, vertical FOV 28°, neutral tone mapper, exposure 1, forced walk evaluation on 16 advancing samples. Frame costs include the ground. Update rates below apply during normal playback. Asset sizes sum the compressed face, garment and required atlas files, excluding the optional speech audio, utility lookup of face2 for narration and the shared runtime.

| Level | Triangles | Normal Hz | Atlas width | Groom | Source KiB | Approx. buffer MiB | p50 / p95 ms |
|---|---:|---:|---:|---|---:|---:|---:|
| Film WebGL preview | 201,457 | 24 | 1536 | up to 8,000 guides | 3,969 | 47.25 | 286 / 582 |
| Interactive | 67,140 | 60 | 1536 | up to 3,400 ribbons | 1,861 | 41.28 | 113 / 178 |
| Gameplay | 15,771 | 30 | 512 | up to 530 ribbons | 361 | 2.76 | 51 / 67 |
| Mobile authoring | 1,100 | 12 | none | silhouette mesh | 95 | 0.043 | 14 / 45 |

Film uses full facial topology, lashes, oral geometry and detailed drapes. Interactive reduces the face and omits lashes. Both use tangent normals. Gameplay drops the normal and cloth textures, teeth and tongue. Mobile drops expression deltas and the iris assemblies. The mobile editor still evaluates the skeleton. Shipping crowd playback uses 16 baked poses per 4/3 s stride, 125,810 bytes per preset, with phase in cycles. UV surface details follow the same chart through textured tiers. They are omitted at distance. No tier crossfade has been implemented.

[Animated mesh measurements](evidence/mesh.json) and [card measurements](evidence/atlas.json) use the same camera at (0, 6, 16.875) m looking at (0, 0.82, −5.9), 640 × 360, 28° vertical FOV, 60 timed draws. Rows are 1.24 m apart, 16 walkers per row. Three batches plus the ground yield four draw calls. Mesh times vary noticeably between runs. Re-run both on target devices before setting a population cap.

| Walkers | Mesh p50 / p95 ms | Cards p50 / p95 ms | Mesh / cards buffer bytes |
|---:|---:|---:|---:|
| 48 | 94 / 173 | 23.9 / 55.9 | 413,418 / 12,979,812 |
| 192 | 279.6 / 381 | 28 / 66.6 | 423,210 / 12,989,604 |
| 384 | 512.9 / 1231.4 | 45.3 / 69.9 | 436,266 / 13,002,660 |

At 192 walkers [cards](evidence/atlas.png) reduce 210,818 triangles in the [mesh version](evidence/mesh.png) to 386. The projected feet and legs are coarser. View-angle quantization and phase stepping remain visible. Neither this nor Chrome's narrow viewport test certifies mobile performance.

## 8 · Reproduce and review

Use the [interchange contract](CONTRACT.md) and [review page](review.html). Serve HTML over HTTP. A clean environment needs Node 24, Three 0.170.0 and Playwright 1.62.1 for the tests. Point CHROMIUM at a system browser with WebGL 2 and H.264 support. Python 3.12 with NumPy and Pillow and Blender 4.3.2 are sufficient for the existing cache path. The optional separate denoiser uses oidn 0.2.1. Install packages in a scratch directory or an ancestor of the checkout. These commands start in the repository root. Use fresh output directories so a shorter take does not inherit old frames.

```sh
w=/workspace/scratch
node tools/character/package.cjs /workspace/studio --review
python -m http.server 3000 --bind 127.0.0.1 --directory /workspace/studio
# Separate shell
w=/workspace/scratch
export STUDIO_URL=http://127.0.0.1:3000/
node --test tools/character/test.mjs
node tools/character/browser-test.cjs "$w/review2"
node tools/character/review-test.cjs
node tools/character/review.cjs "$w/neck-final" neck
node tools/character/review.cjs "$w/light" skin
node tools/character/review.cjs "$w/render" frames
node tools/character/review.cjs "$w/atlas" atlas
node tools/character/review.cjs "$w/meshes" bench
node tools/character/review.cjs "$w/profile" tiers
node tools/character/audit.mjs > "$w/audit-final.json"
node tools/character/crowd.mjs "$w/crowd"
node tools/character/export.cjs "$w/gesture" 24 - assets/character/reach.json
node tools/character/export.cjs "$w/stride" 24 - - Walk
python tools/character/cloth.py "$w/gesture"
python tools/character/cloth.py "$w/stride"
blender -b -t 1 --python-exit-code 1 -P tools/character/cycles.py -- "$w/gesture" "$w/garment2" 512 12 24 25 1 body cloth
python tools/character/denoise.py "$w/garment2" "$w/gc"
ffmpeg -loglevel error -framerate 12 -i "$w/render/walk%03d.png" -c:v libx264 -crf 15 -pix_fmt yuv420p -movflags +faststart "$w/walk.mp4"
```

The [early neck and eye clip](evidence/neck.mp4) uses the 33d9f71 actor and Blender path, frames 72 through 263. Reproduce the video at 33d9f71. The same commands on the latest revision render the newer hair and seam changes. The new [contact sheet](evidence/neck-grid.jpg) and package tests use 2aaa05f. The film cache was measured again on all 402 samples. [Measurements](evidence/measure-v3.json) show 15.12 mm maximum opening and up to 0.04 mm centre overlap on the closed consonants. Camera offset is (0.145, 0.012, 0.922) m with an 82 mm lens and AgX. The revised clip took 363 seconds for 192 CPU renders while other tasks were running. Blender reported a 274 MiB peak. The long first take took 534 seconds for 402 frames at 320 × 320, 5 samples, with a 272 MiB peak. Timings exclude OIDN and encoding.

```sh
node tools/character/export.cjs "$w/take4" 24
python tools/character/measure.py "$w/take4"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/take4" "$w/neck-film" 352 6 72 264 1
python tools/character/denoise.py "$w/neck-film" "$w/neck-clean"
ffmpeg -loglevel error -framerate 24 -start_number 72 -i "$w/neck-film/%04d.png" \
  -framerate 24 -start_number 72 -i "$w/neck-clean/%04d.png" -ss 3 -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v]blend=all_expr=0.15*A+0.85*B' -t 8 -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac -movflags +faststart "$w/neck.mp4"
```

Use 512 18 91 92 1 for [the revised still](evidence/neck.png), then denoise. To reproduce the earlier portrait at b7881c7 use 768 72 91 92 1 and blend 40% raw with 60% denoised. For the intermediate mouth-only movie use 352 6 72 180 1, 16% raw and 4.5 seconds. For the full first narration use 16a492b, 320 5 0 402 1 and the denoised sequence alone starting at frame zero with the whole Ogg. The original camera offset was (0.095, 0.018, 0.895) m. The older export tool takes a recipe only. Serve that revision on port 4173 using its own character.html, leaving STUDIO_URL unset.

### Comparison and engineering judgment

```sh
d=docs/character/evidence
sh tools/character/compare.sh "$d/cart.mp4" "$d/neck.mp4" "$w/comparison.mp4"
montage "$w/neck-final"/{front,side,turn}0.png "$w/neck-final"/{front,side,turn}1.png "$w/neck-final"/{front,side,turn}2.png -tile 3x3 -geometry 320x320+1+1 -background '#17191e' -quality 93 "$w/neck-grid.jpg"
```

The comparison encodes both pictures in one stream because independent HTML video elements drifted on the test server. It pairs frames 72–263 of the original with 0–191 of the revision and retains the latter's audio. The camera moved slightly and the render settings differ. Use this to assess the combined change. Isolate individual variables in separate tests.

At comparison time 0.21 s the lips meet on “befell,” then visibly open again. Both M closures in “month of May” read in motion. The lid closures at about 2.04 and 5.96 s are prompt, but the dark lash band and the repetitive reopening still look mechanical. Jaw travel is smaller and the eyes wander less. Asymmetry in the cheeks and brows is faint. The jaw, lips and throat lack convincing muscle response. The face, groom and acting are still visibly synthetic. The lower neck no longer swivels with the head. All three mobile presets held their lowest 24 mm of neck within 0.1 mm through a 0.64 radian controlled yaw sweep. This checks attachment, not anatomical realism.

Future validation needs consented time-synchronized facial and voice capture, a calibrated skin and dental reference, proper lid and corneal occlusion, authored groom guides and a higher-sample temporal test. The procedural cut list consists of 30 starting parameter sets on one generator. Brow and stubble controls change the atlas. They do not generate separate hair systems. Qualify additional clothing packs and body extremes with a layer solver, add prop and heel constraints, and run the same scene on a named physical phone before adopting mobile budgets.

## 9 · Film surface follow-up

[Before](evidence/detail.png) and [after](evidence/groom.png) use the same actor, frame 91, camera, lighting, resolution and sampling. The first still used the clip setup. Removing the short hair proxy alone left a bright arc on the scalp. The latest still uses the root mask to attenuate specular reflections under hair and branches a finer neighbouring strand from each guide. Source vertex IDs in the face cache allow the film renderer to share positions and normals while preserving distinct UV corners at the neck. The raw face position streams compared byte-for-byte equal. The motion clips were rendered before this surface pass. The still does not establish temporal stability.

```sh
node tools/character/export.cjs "$w/take5" 24
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/take5" "$w/groom-final" 896 80 91 92 1
python tools/character/denoise.py "$w/groom-final" "$w/groom-final-clean"
ffmpeg -loglevel error -i "$w/groom-final/0091.png" -i "$w/groom-final-clean/0091.png" \
  -filter_complex '[0][1]blend=all_expr=0.3*A+0.7*B' "$w/groom.png"
```

The new silhouette check runs with `python tools/character/silhouette.py "$w/profile"` after the tiers capture. On Reed at 0.375 s the mask intersection over union with the film preview was 0.9973 interactive, 0.9790 gameplay and 0.9462 mobile. The [report](evidence/silhouette.json) also shows a 21.13 / 255 mean absolute channel difference on the overlapping mobile pixels. It excludes the two rows at the ground horizon. This one-pose test cannot establish identity recognition, hair fidelity in motion or equality of the card view.

The latest 896 px frame took 97.3 seconds on two CPU threads and Blender reported a 445 MiB peak. The hard stripe across the crown breaks up into highlights on the strands. The previous sharp V-shaped discontinuity under the chin is gone. Individual root spacing, iris and eyelid contact, rigid jacket collar and the stubble texture still identify it as a render. The eight Node tests, packaged editor interaction test, full image decode and synchronized comparison playback test are the smoke suite for handoff.

## 10 · Speech and eye contact

**The live-action quality gate remains open.** Start with the updated film review below. The 896 px shot and comparison above are historical tests. Claude can adopt the schema-compatible delivery cues, new face binaries and face materials together without touching the campus. Replace both face0 and face1 and ship pigment.png for the browser. The offline path additionally uses relief.png. Existing character JSON requires no migration. Existing performances without delivery cues have a steady default eyeline, with explicit channels still taking priority. Re-export old film caches before using the new Cycles script.

The earlier layer oscillated the head and brows independently of the speech. The new reading has 33 authored beats, six blinks with separate lids and a 25 Hz energy envelope derived from the licensed voice. The delivery data are portable. The close-up still lacks a synchronized physical performance. The imported ICT tear line moves with the eyelids. Globe placement and pupil convergence were adjusted on the reference actor. The film mesh seats the upper lid against an interpolated lower rim at the same horizontal coordinate. A downcast look also lowers the upper lids.

The high-resolution brow region of the detail transfer produced a second eyebrow below the first. Excluding that region removed it. Brows, stubble and upper and lower lashes now use face-bound tapered curves in Cycles. Overlapping transparent lash strips caused a solid black bar at peak blink. The film adapter discards those triangles. Cycles now uses the packed roughness field, separate skin relief, a small fabric bump, garment subdivision and optional HDR lighting. Root motion is still rigid for scalp strands. Secondary facial hair follows the posed face. The signed gap between different landmarks on a curved lid can be negative even if the surfaces meet cleanly in projection.

### Rebuild from licensed sources

The default proof uses the checked-in derivatives. To regenerate them, see the [license notes](../../assets/character/NOTICE.md). The original scan geometry is excluded. The source maps are checksum-checked by detail.py. Keep the full-size maps and lighting outside the repository.

```sh
w=/workspace/hero
base=https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/LeePerrySmith
mkdir -p "$w"
for file in Map-COL.jpg Infinite-Level_02_Disp_NoSmoothUV-4096.jpg; do
  curl -fsSL "$base/$file" -o "$w/$file"
done
OPENBLAS_NUM_THREADS=1 python tools/character/detail.py "$w"
python tools/character/align.py
OPENBLAS_NUM_THREADS=1 python tools/character/bake.py /workspace/ict /workspace/mpfb
curl -fsSL https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/artist_workshop_2k.hdr -o "$w/room.hdr"
echo "09e871a2f2bb34395a6c21c9bea78b0e5d9cd3abff4d6da47c547da373342159  $w/room.hdr" | sha256sum -c -
```

### Geometry checks and export

Use the packages in sections 1 and 8 plus OpenEXR 3.4.4 and opencolorio 2.4.2 for the multilayer film resolve. Set OCIO to Blender’s colormanagement/config.ocio outside the default Debian installation. The development server below serves the packaged distribution, with the Three module present locally.

```sh
node --test tools/character/test.mjs
node tools/character/package.cjs "$w/studio" --review
python -m http.server 4141 --directory "$w/studio" --bind 127.0.0.1
# In another shell in the worktree
w=/workspace/hero
export STUDIO_URL=http://127.0.0.1:4141/
node tools/character/export.cjs "$w/final" 24
python tools/character/measure.py "$w/final" --visibility
```

For Reed, [the uncorrected rim](evidence/aperture-before.json) exposed up to 21.44 mm² of the right globe. [The fitted rim](evidence/aperture-after.json) showed no visible globe pixels at six bilateral closure samples. The check uses a frontal orthographic depth buffer in the head frame, with a 0.2 mm grid and opaque skin. Eyelashes, waterlines, refraction, camera angle and transition timing are outside that test. An open reference at frame zero exposes more than 160 mm² per eye. The centre lip gap at the ten B, P and M midpoints is −0.01 to 0.00 mm. The flanking landmark pairs still report up to 0.45 mm of vertical separation. These are diagnostic samples. They cannot establish a convincing seal or performance.

## 11 · Workshop and studio review

The actor, recipe, cues, caches and lighting code for this pass are from [4621a6b](https://github.com/sangularvilue/nd47/commit/4621a6b4d95babb77c2ba26db7e5870db82eb9e8). The filmed actor is Reed wearing the regular varsity layers and the side part. Review [the new motion test](evidence/delivery.mp4), [window-lit portrait](evidence/location.png) and [neutral control](evidence/control.png). The reading is licensed. There is no synchronized reference of the performer’s face.

### Reproduction

Start after exporting the 24 fps take in section 10. Render index 50 through 235 inclusive, using fresh output directories. The delivered test used sparse retakes for the changed facial samples. The two cache exports matched byte for byte on the scene metadata, matrices, garment positions and textures. Only the facial samples changed. For a retake, set CHARACTER_FRAMES to a comma-separated list of original frame numbers and keep the same range. A new full render does not require this variable. The following is the equivalent full sequence with the final cache. Omit location for studio lighting.

```sh
export CHARACTER_HDR="$w/room.hdr"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/final" "$w/location" 384 5 50 236 1 location passes
python tools/character/resolve.py "$w/location" "$w/movie" .045
ffmpeg -loglevel error -framerate 24 -start_number 50 -i "$w/movie/%04d.png" \
  -ss 2.083333333 -i assets/character/cart.ogg -t 7.75 -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -c:a aac -movflags +faststart "$w/delivery.mp4"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/final" "$w/hero" 800 48 91 92 1 location passes
python tools/character/resolve.py "$w/hero" "$w/hero-graded" .09
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/final" "$w/neutral-final" 640 32 91 92 1 passes
python tools/character/resolve.py "$w/neutral-final" "$w/studio-graded" .09
```

The location camera is 95 mm at f/6.3, offset (0.335, 0.045, 0.841) m in Y-up coordinates. The eye target is independent of the lens. The studio uses the earlier 82 mm lens and four lights. Frame 91 samples the same point in the recording as the older stills. The head pose and sampling settings changed, so these frames cannot isolate a single shader change. Multilayer EXR retains depth, normals and albedo. resolve.py applies Blender’s AgX Medium High Contrast view, then runs the external OIDN filter with albedo and normal guidance. It keeps 4.5% of the original samples in motion and 9% in the stills. Filtering is per frame. This is a CPU motion review at low samples, with no temporal denoising or motion blur.

## 12 · Collar seam and browser review

Frame 91 in studio light showed two small dark gaps where the collar meets the shoulders. The asset has 8,574 cached positions but only 7,396 distinct positions at export. UV splits made the smoothing operation shrink each side independently. The Cycles adapter now welds positions within one micrometre before subdivision without modifying the browser cache or texture corners. Compare [before](evidence/control.png) with [after](evidence/collar.png) at 640 px and 32 samples. Use the neutral-final command above at 4621a6b for the first, and the same command with the current script and a new output directory for the second. **The original delivery.mp4 and location.png predate this seam change.** Inspect the collar on animated layers and alternate builds before using it in a production shot. A rigid high collar still stands away from the neck.

WebGL now reserves a 1024 px directional shadow map for close studio and film previews. This reduces light leaking inside the nostrils and mouth. The crowd and body views stay on the prior lighting path. The [browser lighting grid](evidence/portrait-light.jpg) uses the same three presets, two lights and camera placement at 3.79 s, 480 px captures, exposure 1 and vertical field of view 28°. Shadows in direct sun remain strong. The portraits show that the eyes, card edges and skin highlights still need work.

The [three-actor check](evidence/contact.json) samples the film meshes through the browser adapter. The first test rounded the beginning of the lead lid’s hold to the nearest frame. It sampled frame 360 with the right eye still descending. Use the middle of the common 9–26 ms hold and the nearest 24 Hz frame for both eyes. Keep the independent per-frame minimum search in measure.py to detect missing closures. At the six shared holds per actor the signed two-pair averages ranged from −0.64 to +0.16 mm across the three actors. The ten bilabial centre samples per actor stayed within 0.031 mm. These landmark checks are distinct from the opaque projection test, which only covers Reed.

```sh
node tools/character/package.cjs "$w/studio" --review
export STUDIO_URL=http://127.0.0.1:4141/
node tools/character/browser-test.cjs "$w/check"
node tools/character/review.cjs "$w/portrait" skin
montage "$w/portrait"/{soft0,soft1,soft2,sun0,sun1,sun2}.png -tile 3x2 -geometry 360x360+1+1 -background '#17191e' -quality 95 "$w/portrait-light.jpg"
node tools/character/review-test.cjs
```

## 13 · Playback review

**Reject this take for live action.** The downward look and blink read clearly. On the return to the listener, the pupils look fixed and the eye highlights look glassy. The cheeks barely respond while the lower jaw opens. The corners of the mouth and tongue do too little to sell the changing consonants. The hairline is very regular and the high collar stays rigid. These problems are visible even with the workshop lighting. The source recording only tells us what the reader said and when. The facial performance is an estimate. An authorized synchronized recording with a clear view of the eyes, lips and throat would let us check the acting against a performer.

[Delivery](evidence/delivery.mp4) and [captions](evidence/delivery.vtt) cover 186 frames at 24 fps from 4621a6b. The [collar check](evidence/collar.png) and browser lighting update are from bc1b5c4. The browser test played both takes, loaded four English cues, paused at source frames 55, 77, 111, 123 and 127, and checked a 390 px viewport. Python’s basic static server reported no seekable range for the MP4 in Chromium, so the page now loads the 499 KB clip into a local blob for seeking. Run the package and review commands in section 12. The final file decoded without errors. Cross-correlation of 124,000 mono samples at 16 kHz peaked at zero lag against the source starting at 50/24 s. This checks the audio edit only.

Keep this review isolated from the campus. Prioritize matching eye geometry, the teeth and mouth interior to reference, then jaw, cheek and neck deformation throughout a phrase. Repeat the side-by-side review using the same light, lens and performance. Keep the collar fix in the next motion render.

## 14 · Tongue isolation and facial response

A mesh inspection found that the ICT material called M_GumsTongue covers the gums, palate and tongue in a single connected surface. The old lift moved both gums and the palate by up to 6 mm while the teeth stayed put. Constrain the correction to the anterior tongue using the source indices in [the contract](CONTRACT.md). The cheek and mouth corners now move together on spread vowels. Lower resting upper lids follow brow emphasis and the Cycles eyes use a single wet reflection. The iris is darker with a softer edge, the upper lashes are thicker and emission in the mouth is lower.

The [three-identity browser check](evidence/articulation.json) stores liftMm in the order upper gum, lower gum, palate, upper tooth, lower tooth and tongue tip. The landmarks are 14227, 14846, 15306, 18067, 20349 and 16758. At frame 91 the test toggles the lift between zero and one with the same jaw position. The first five are stationary, and the tip rises 5.86 to 6.00 mm. The Node tests also check every vertex outside the binding on all four LODs. For a separate full-cache check, compare Reed's face.bin with the export from 4621a6b using the original indices in scene.json. In the 402 frames the upper and lower tooth landmarks and the tongue tip match the old positions. At frame 91 the gums and palate are now 6 mm lower. This corrects an internal rigging error, with only a subtle effect on the rendered mouth. Tongue contact is still approximate.

Run the package, browser test and 24 Hz export from sections 10 and 12 with a fresh directory. The 13 Node tests and packaged Chromium editor check passed. Re-evaluate the poses on new identities or after changing topology.

## 15 · Matched phrase review

[Retake](evidence/phrase.mp4) at b956989 covers frames 68 through 127 at 24 fps, starting at 2.8333 s. [Frame 91](evidence/response.png) uses the same lens and lighting at 640 px with 20 samples. The review page pairs it with the 4621a6b take. Six buttons pause the players at the same source frame. Chromium checks both the requested time and the decoded media timestamp reported by the compositor, caption loading, play and pause, and a 390 px layout. The [Reed cache](evidence/response.json) still has zero visible globe samples at six peak blinks using the frontal test. The upper lids cover more of the eye at rest. The cheeks respond subtly and the shoulder holes are closed. The stare and neck remain conspicuous, and the jacket and throat have too little independent motion. This 2.5 s excerpt tests a specific change. Keep the longer take for judging sustained acting.

Use the server from section 10 and the workshop HDR from section 11.

```sh
export STUDIO_URL=http://127.0.0.1:4141/ CHARACTER_HDR="$w/room.hdr"
node tools/character/export.cjs "$w/recheck" 24
python tools/character/measure.py "$w/recheck" --visibility
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/recheck" "$w/response" 640 20 91 92 1 location passes
python tools/character/resolve.py "$w/response" "$w/response-clean" .07
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/recheck" "$w/phrase" 384 5 68 128 1 location passes
python tools/character/resolve.py "$w/phrase" "$w/phrase-clean" .045
ffmpeg -loglevel error -framerate 24 -start_number 68 -i "$w/phrase-clean/%04d.png" -ss 2.833333333 -i assets/character/cart.ogg -t 2.5 -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -movflags +faststart "$w/phrase.mp4"
node tools/character/review-test.cjs
```

## 16 · Neck, shoulders and short hair

The Proportions tab lets the artist change neck length and width. Loading a previous v1 character fills both with zero. The new Reed preset offsets the skull pivot by −13 mm and sets neck width to +14. The side contour blends more gradually into the shoulders. The front of the throat has a small jaw-driven contour. Breathing and torso turns are hand-keyed on the supplied recording. Use the contract for dimensions. Re-bake crowd files after recipe or groom edits.

[Posture measurements](evidence/posture.json) compare b956989 and the updated 402-frame cache. The highest 20 mm of the shirt were entirely static. Now the centroid travels 3.32 mm vertically. On the jacket the vertical range increased from 0.28 to 3.34 mm. These are motion ranges, with no inference about realism. [First collar trial](evidence/lift.png) and [revised part](evidence/acting.png) show frame 91 at 512 px, 14 samples and the same lighting. Straight short locks now arch and settle toward the scalp. Brows and facial hair retain their skin attachments. A damped estimate from 42 prior samples moves the guide tips rather than constant oscillation. Peak offset during this reading was 0.35 mm, less than a pixel at delivery resolution. Do not use the speech clip as proof of a physically simulated groom.

```sh
python tools/character/align.py
node --test tools/character/test.mjs
node tools/character/package.cjs "$w/studio" --review
export STUDIO_URL=http://127.0.0.1:4141/ CHARACTER_HDR="$w/room.hdr"
node tools/character/export.cjs "$w/acting" 24
python tools/character/posture.py "$w/recheck" "$w/acting"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/acting" "$w/acting-still" 512 14 91 92 1 location passes
python tools/character/resolve.py "$w/acting-still" "$w/acting-clean" .07
```

To reproduce lift.png, use this revision with groom.mjs, nd47.mjs and export.cjs from 3822424 in a disposable copy. In that copy also replace hair.move(state?.hairOffset) with hair.move(t) in face.mjs. The static guide positions remain unchanged by the web preview animation. Use a fresh export directory before rendering. The film groom uses shape keys when the new optional offsets are present. Test the new clip before adopting this change. Sixteen unit tests passed, including recipe migration, planted feet, keyed gaze, deterministic seeking and tip attachment.

## 17 · Import and compare an authorized performance

Performance & export loads numeric capture CSV and human.v1 JSON. Save tracks serializes the portable clip. Choose media attaches a local file, with an offset in seconds. The editor follows the media clock and redraws at the precise paused time. On the Cloud CPU, video could advance between the last drawn frame and pause. A first test also raced the end of the clip while waiting for a second browser click. The test now issues the pause click at the next eligible media time update and compares the paused actor clock with the reference timestamp. A bad CSV must leave the active clip intact. Source timecode, supported channel aliases, skipped channels and limitations are in [the contract](CONTRACT.md).

Run the two CLI commands at the end of the contract on its three-row fixture. At 24 Hz the export produced three samples, including when the first timecode was over 13 hours. The exporter tolerates the small floating-point error from subtracting a long absolute timecode. The packaged reference test converted and reloaded a 60-row synthetic CSV, rejected repeated timestamps, sought both ways at 24 Hz and checked playback with 0.25 s of lead-in. [Editor screenshot](evidence/reference.png) shows a synthetic jaw ramp and our own earlier Cycles movie. This is a clock and UI test. No reference face was captured. Ingest only recordings cleared for the intended use.

```sh
node --test tools/character/test.mjs
node tools/character/package.cjs "$w/studio" --review
STUDIO_URL=http://127.0.0.1:4141/ node tools/character/reference-test.cjs "$w/clock2"
```

## 18 · Projected lip contact

The early centre measurement missed a lateral opening on the M in “May”. The workshop projection exposed up to 1.125 pixels of teeth in the 384 px image, even with the centre closed. The film rig now lifts the lower lip separately on both sides during automatic seals. The contact is bounded and disabled for authored jaw or mouth closure. Compare [before](evidence/contact-before.json) and [after](evidence/contact-after.json). Six of the ten B, P or M midpoints had a nonzero projected tooth area before the change. No interior samples remain at those ten times for Reed. The widest opening, frame 302, retains 522 projected pixels of mouth interior. At the tested closures the lips slightly overlap. The algorithm allows compression and has no dental or soft tissue contact model.

```sh
python tools/character/measure.py "$w/acting" --visibility --workshop
node tools/character/package.cjs "$w/studio" --review
STUDIO_URL=http://127.0.0.1:4141/ node tools/character/export.cjs "$w/sealed" 24
python tools/character/measure.py "$w/sealed" --visibility --workshop
node --test tools/character/test.mjs
```

The first export is from d37eb2a. The second uses this lip correction. The new test reconstructs the 95 mm workshop camera, samples the mouth at 4 × 4 subpixels per pixel and compares opaque skin, cavity, gums, tongue and teeth using projected reciprocal depth. It excludes lens blur, hairs, lighting and transparency. It only measures the selected sample times from this camera. Check the neighbouring frames and alternate angles by eye. The Node suite has 18 passing tests. Use the site package including lips.mjs. Older front ends that copy modules by hand also need capture.mjs.

## 19 · Current film review and integration boundary

Use 31bd7a2 for the new actor and 4621a6b for the earlier camera test. The latest shot is the licensed LibriSpeech excerpt with estimated phonemes and authored acting on Reed. The comparison puts the new render on the left and delivery.mp4 on the right. Both start at source frame 50, use the 95 mm workshop camera and end at 235 inclusive. The lens, exposure, output size, samples and recording are the same. Framing follows the initial eye position of each take, so pixels do not register exactly after a body edit. The shoulder motion, grooming, mouth and eye changes are combined. Use the intermediate tests above to isolate individual issues.

### Adoption notes for Claude

- Adopt the complete character module directory, the matching asset directory and the four existing ND47 inputs described at the top. The browser editor, new tests and review are independent entry points. The campus and film entry points remain untouched.
- Regenerate character caches and baked walks after any recipe change. Old JSON is supported. Do not mix old face streams with the new lid and lip corrections. The film assembly needs the original ICT source vertex indices. A different topology needs new landmarks and binding weights.
- The browser tests exercise the editor, tier switches, two crowd modes, local reference playback and the comparison page. The unit tests cover the rig, contact, timing, offsets and import validation. Performance results in section 7 are CPU-rendered Cloud baselines from an earlier revision. They are not a new benchmark of this build or measurements from a phone.
- The current production limits include garment intersections in deep flexion, one outfit family, limited long-hair collision handling, a stepped distant walk, and missing fine details at distance. No blind live-action comparison or synchronized capture of the reader exists. Keep close-up film approval open. The next useful reference is a rights-cleared recording with matching facial weights, synchronized sound, a neutral start, and the eyes, mouth, throat and shoulders clearly visible. Import is ready to test with that data. The current eyes, dental surfaces, skin response and hairstyle also need reference-based refinement.

### Full render

Use fresh output directories with the release checkout, the environment file in section 10 and the packaged server on port 4141. Render the following from the repository root. The earlier take is already included for comparison.

```sh
export STUDIO_URL=http://127.0.0.1:4141/ CHARACTER_HDR="$w/room.hdr"
node tools/character/export.cjs "$w/sealed" 24
python tools/character/measure.py "$w/sealed" --visibility --workshop
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/sealed" "$w/reading" 384 5 50 236 1 location passes
python tools/character/resolve.py "$w/reading" "$w/reading-clean" .045
ffmpeg -loglevel error -framerate 24 -start_number 50 -i "$w/reading-clean/%04d.png" \
  -ss 2.083333333 -i assets/character/cart.ogg -t 7.75 -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -c:a aac -movflags +faststart "$w/reading.mp4"
sh tools/character/compare.sh --workshop "$w/reading.mp4" docs/character/evidence/delivery.mp4 "$w/together.mp4"
python tools/character/verify_movie.py
node tools/character/review-test.cjs
```

The verification script reads the checked-in movies. For a candidate export copy the two movies into docs/character/evidence in a disposable worktree first. The shipped edit was produced by reusing matching frames from d37eb2a after a byte comparison of scene.json, the textures, the clothing cache and all frame positions. Only the face vertices in 17 frames within the excerpt differed. Retake frames 76–78, 100–102, 108–112, 184–185 and 210–213 retained their original sample numbers. The commands above render the equivalent full sequence from the corrected cache.

On the Cloud CPU (AMD EPYC 9V74, two vCPUs, Blender 4.3.2), the 186 Cycles frames at 384 × 384 and five samples per pixel took a median 3.73 s per frame and a 95th percentile of 7.60 s. The 17 replacement frames took a median 6.87 s per frame while sharing the same CPU. Other tests were active. These timings come from the Blender FRAME log entries and exclude cache export, external denoising and encoding. They are not estimates of real-time performance.

Frame 111 shows the lips meeting on the M in “May”. The shirt opening stays connected in the inspected views, and the shoulders now rise and settle. The collar still resembles a stiff ring around the throat. The crown loses individual strand definition at this resolution, and fine skin detail softens under the low-sample denoiser. Retain the 512 px image for checking directional hair flow. The mouth and the gaze remain visibly synthetic.

[Encoded movie checks](evidence/encoded.json) passed for both 186-frame takes and the comparison. The verifier compared both panels with every corresponding source frame after downsampling. Correlation against the licensed recording at 16 kHz peaked at zero sample lag for all three audio tracks. This checks the edit only. Chromium confirmed both decoded frame timestamps at all eight cues, English captions and a 390 px page layout. The packaged editor and the reference import test also passed. Keep the film shot in review. The gaze stays too steady after the first glance and the cheeks move too little in relation to the jaw for this to read as live action.

## 20 · Native groom comparison

[Reference at 6c0b5af](evidence/hair-before.png) and [new groom](evidence/hair-locks.png) use the same posed cache from section 19, frame 106. Set CHARACTER_HDR as in section 19 and render with each revision.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/sealed" "$w/matched" 768 18 106 107 1 location passes
python tools/character/resolve.py "$w/matched" "$w/matched" .045
```

The film renderer now binds native Cycles hair to the 7,520 original browser guides with a deterministic seed. Five tapered children per guide gather into locks according to root and tip proximity and inherit the cached spring motion. Blender 4.3.2 on this CPU took 41.2 seconds for the new frame and 41.7 seconds for the old one including first-frame setup. The outline is much cleaner and the side part is easier to read. Fine strands still blend into broad strokes. The optional window light is a separate test, excluded here. The two images use the same original wardrobe and performance.

## 21 · Crew neck contact and garment shading

[Frame 106 with knit](evidence/neckline.png) uses the optional window setup and the previous performance. [Neckline results](evidence/neckline.json) record the signed radial clearance of the inner fold. [Full outfit audit](evidence/fit.json) still flags layer intersections. Keep production approval open.

Rebake all three outfits with section 1. The asset now carries man.bin.gz's original detail scale and the last two K channels for the rib and trim. Use the matching nd47, rig, face and exporter modules together. In both renderers, the first detail tile is now sampled from the bottom left of the source and the trim from the top right. The rest normal and crevice maps are static. Cycles also uses knit weights and chart-aligned ribs. The extra tee neck chart has no original drape normal. The stand rolls in above the shoulder and the lower neck blends into the moving band. The mobile garment has too few points on this rim for interpolation, so the sparse tier keeps the analytic neck.

```sh
node --test tools/character/test.mjs
node tools/character/audit.mjs > "$w/refit.json"
# Set STUDIO_URL to the served character studio as in section 19
node tools/character/neckline.cjs > "$w/neckline.json"
node tools/character/export.cjs "$w/ease" 24
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/ease" "$w/fit" 680 12 106 107 1 window passes
python tools/character/resolve.py "$w/fit" "$w/fit" .045
```

All 19 tests passed. On three presets with eight samples each, all 1,344 rays hit skin at the inner edge. Separation ranged from 2.6 to 11.2 mm. The intermediate fit had up to 4.6 mm penetration. Measurements exclude subdivision, areas below the fold and inter-frame extrema. The 36-pose garment audit retains 1,021 tee/varsity crossed triangles summed across all checks. That total matches the prior audit. These contacts include hidden surfaces. The remaining pale point at the bottom of the ribbing merits a closer look.

## 22 · Voice and gaze

[Eight cues](evidence/voice-cues.png) from the licensed speech at source frames 85, 111, 115, 124, 131, 135, 155 and 194 in reading order. [Eye and mouth audit](evidence/voice-metrics.json) still finds no projected interior at the ten sampled bilabial centres. All 21 unit tests passed. The delivery now shapes the upper lip, cheeks and jaw independently, moves through diphthongs and anticipates W. There is a second glance at the pause after May. Focus offsets are authored against this reading, not recorded data. The smile on May is quite pronounced. The eyes still look glassy and the teeth have uniform edges. The new hair holds a part but lacks strand separation in highlights. Keep live-action approval open.

Run align.py from section 1, then use the setup and voice export from section 19. For the cue frames use the following commands.

```sh
node tools/character/export.cjs "$w/voice" 24
python tools/character/measure.py "$w/voice" --visibility --workshop
CHARACTER_FRAMES=85,111,115,124,131,135,155,194 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/voice" "$w/voice-frame" 448 6 50 236 1 window passes
python tools/character/resolve.py "$w/voice-frame" "$w/voice-frame" .065
ffmpeg -loglevel error -pattern_type glob -i "$w/voice-frame/*.png" -vf "scale=322:322,tile=4x2" -frames:v 1 "$w/cues.png"
```

## 23 · ND47 second generation and Pal

Merged Opus's 359afaf into the isolated branch at 4a3f2c3. See [handoff/astra.md](../../handoff/astra.md) for the pinned asset revisions. The optional nd47-kit adapter evaluates the same human.v1 speech controls as the editor against the newer face rig. Pal's seed, MHR build and garment choices are a renderer integration profile. The varsity editor does not load this profile. The live campus remains untouched. The full face missed the CPU target in the first staging test, so the 3.5 m view uses the 12-control head baked from the same face. Use --portrait to compare the full one.

Run from the repository root on Node 24 with Three 0.170.0, Playwright and Chromium. Serve this worktree on port 4173. The kit audit reads the local compressed assets and writes a 120 Hz shot-specific correction cache. Rebuild it after edits to the body, shoes, terrain or path.

```sh
node --test tools/character/test.mjs
node tools/character/kit-audit.mjs "$w/plants.json" > "$w/pal-feet.json"
cmp "$w/plants.json" assets/character/pal-plants.json
node tools/character/quad.cjs "$w/quad"
```

[Contact report](evidence/pal-feet.json) for eleven seconds of st_a → say_a → start → pal. The audit decodes the near shoe folds and bone palette on CPU for 2,370 indexed corners at 240 Hz. Slide measures horizontal excursion from the first contact of each continuously grounded vertex (clearance ≤4 mm). Worst slide fell from 147.3 to 10.8 mm, penetration from 20.3 to 1.3 mm. One foot stays in contact. These results cover bare terrain at the specified coordinates. Other surface overlays, shade locations, lower triangle lists, and unseen frames remain unverified. The largest single-axis correction is 57.9 mm, so check the ankles during push-off. A patch of denim was visible through the hoodie at the pocket during the original isolated walk. Keep cloth approval open.

## 24 · Reed speaking in window light

[Current video](evidence/window.mp4) · [Side by side with reading](evidence/window-comparison.mp4) · [Decoded checks](evidence/encoded.json) · [Review with captions](review.html)

Render inputs at 7c6a18a. The cache is the 24 fps voice export in section 22, with the HDR and Python environment in section 19. These are source frames 50 through 235 inclusive. The comparison changes lighting and performance together. The controlled hair-only comparison is in section 20. Execute the following in a fresh output directory.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/voice" "$w/window-movie" 384 5 50 236 1 window passes
python tools/character/resolve.py "$w/window-movie" "$w/window-movie" .06
ffmpeg -loglevel error -framerate 24 -start_number 50 -i "$w/window-movie/%04d.png" \
  -ss 2.083333333 -i assets/character/cart.ogg -t 7.75 -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -c:a aac -movflags +faststart "$w/window.mp4"
sh tools/character/compare.sh --workshop "$w/window.mp4" docs/character/evidence/reading.mp4 "$w/window-comparison.mp4"
# After copying both new videos into docs/character/evidence
python tools/character/verify_movie.py
STUDIO_URL=http://127.0.0.1:4173/ node tools/character/review-test.cjs
```

Both comparisons passed the full decode, audio trim and panel alignment tests. The new take measured zero lag against the trimmed source at 16 kHz. The packaged page passed playback, eight frame cue seeks in both streams, caption loading and 390 px layout in Chromium. I see more cheek movement and a clearer part than in reading.mp4. The crown still looks soft, the collar has a rigid line, and the stare, teeth and exaggerated smile on “May” break the illusion. Licensed audio with estimated articulation and authored acting cannot establish reference-performance fidelity. This is a 384 px, five-sample development render. Live-action approval stays open.

## 25 · Hoodie overlap

The kit's moving hoodie and jeans share up to 24 fold weights per piece and four joints per vertex. A layer allowance moves the compressed waistband inward by up to 14 mm and eases the outer panel by up to 9 mm. The same garment chart and fold maps drive all three index lists. Existing varsity contact and Pal plant reports reproduce byte for byte after extracting the shared triangle test.

```sh
node --test tools/character/test.mjs tools/character/kit-test.mjs
node tools/character/kit-audit.mjs --cloth --unfitted > "$w/before.json"
node tools/character/kit-audit.mjs --cloth > "$w/after.json"
node tools/character/audit.mjs > "$w/varsity.json"
cmp "$w/varsity.json" docs/character/evidence/fit.json
```

| Near hoodie triangles crossed, summed over 45 poses | [Before](evidence/pal-unfitted.json) | [After](evidence/pal-layers.json) |
| --- | ---: | ---: |
| Jeans against torso panel | 521 | 0 |
| Jeans against all hoodie parts in range | 3360 | 2539 |
| Skin against torso panel | 1371 | 1303 |
| Skin against all hoodie parts in range | 4688 | 4620 |

The CPU audit samples the shot at 4 Hz from 0 through 11 seconds in the 0.64–1.20 m height band in root space. Each record gives time, active motion, counts and the bounds of the crossed hoodie faces for the jeans test. Pockets, hidden wrists and internal surfaces count too. Some sleeve and skin intersections remain extensive. This test cannot certify visibility, continuity between samples, or contact on other builds. The four adapter tests cover left and right expressions, captured closure on the light head, every sample of the reading, absolute shot seeks and plant interpolation. The light adapter now respects recorded mouthClose when there is no automatic seal.

## 26 · Portrait surfaces and shared camera tests

[Eye and enamel lighting study](evidence/optics.png) uses the 7c6a18a voice cache from section 22. [Second frame with optical axis compensation and new facial colour](evidence/eye-trial.png) uses a fresh export after changes to the face and groom. Both use frame 85, 608 px, 16 samples, the same lens, camera position, DOF and lighting. The second has a more direct eyeline, but the eyelid tint is too strong. The teeth still have regular edges and the hair reads soft on the crown. This experiment is separate from the video in section 24.

The portrait switch leaves the eyelid collision surface intact. Custom cap normals use an 8.1 mm corneal radius. The pupil direction includes an estimate for the angle between the visual and optical axes. Connected tooth components receive a stable root-to-tip gradient and individual tints. The enamel and tear surfaces are approximations. The portrait and workshop projection tests now take their camera constants directly from the film configuration. [Measurements](evidence/portrait-metrics.json) on all 402 frames include ten selected closures with no visible interior in either view, open-mouth controls of 704.5 and 630.94 pixels at frame 114, and no exposed iris at the six sampled blink minima. [Three-body fit](evidence/portrait-neck.json) returned 1,344 hits, 2.6 to 10.3 mm clearance.

```sh
node tools/character/export.cjs "$w/study" 24
node tools/character/neckline.cjs
python tools/character/measure.py "$w/study" --visibility --portrait --workshop
CHARACTER_FRAMES=85,115,124 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/study" "$w/observed" 608 16 50 236 1 portrait passes
python tools/character/resolve.py "$w/observed" "$w/observed" .08
```

## 27 · Kit heads and shadows

Merged Opus's b4bea66 at ac78c31. Only the framework worktree changed. The kit referenced a removed second head mesh and supplied a dummy one-row pose to the head shader. A single instanced head now shares live per-actor rows with its depth material at all three body levels. The static wardrobe path retains its separate baked rows. The head-only shader also required an array sampler for the unused hat path. Its missing binding caused WebGL to drop the colour pass while still drawing head shadows. Dynamic textures stay live during memory collection. Kit draw and triangle counters now include both casts and the heads.

The garment depth material now uses the same position, shape count and sway as the visible pass. It can omit the normal deltas as they no longer affect depth. Tested with Opus's unmodified shadowfit.js at 224 pixels across 2.8 metres, Chromium with SwiftShader. Six headed figures per level (0, 1, 2) gave rounded IoU 0.999, 0.996, 1.000, 0.988, 0.993 and 1.000 at each level. The small remaining differences appear around head cards. This checks one pose per figure. It does not evaluate every animated frame or the separate Pal face.

```sh
# Playwright Chromium and the pinned stage imports must be available.
for level in 0 1 2; do
  HEADS=1 LOD=$level node tools/shadowfit.cjs "$w/kit-$level" kit
done
# Same three runs with a stricter per-person threshold and WebGL error checks
node tools/character/shadow-test.cjs "$w/strict"
```

The Cloud runs used system Chromium and local copies of Three 0.170.0, postprocessing 6.36.4, n8ao 1.9.4 and meshoptimizer 1.2.0 mapped through the test's CDN option. The stock runner exits successfully at 0.95. The framework wrapper requires 0.98.

## 28 · Moving lid fold and hair variation

[Open](evidence/portrait-open.png) · [vowel](evidence/portrait-vowel.png) · [blink](evidence/portrait-blink.png) · [contact measurements](evidence/portrait-contact.json)

The full resolution face now has a local fold above each eye in ICT UV space. It unfolds on blink and stays outside both contact edges. Shifted upper lash roots to the front of the lid, softened eyelid and lip saturation and added a seeded per-lock pigment attribute to the five children per guide. The crown still lacks strand separation. The lids and mouth seal on the [sampled geometry](evidence/portrait-contact.json), which cannot judge acting. Tests passed for 26 cases. Use the Python setup from section 19.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/export.cjs "$w/fresh" 24
python tools/character/measure.py "$w/fresh" --visibility --portrait --workshop
CHARACTER_FRAMES=85,115,124 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/fresh" "$w/folded" 512 12 50 236 1 portrait passes
python tools/character/resolve.py "$w/folded" "$w/folded" .08
```

The new speech.py runner fingerprints cache, HDR, render source and sample settings. It checks dimensions when resuming EXRs and rejects untracked passes. Keep a new output directory for a new input digest. The film is still an independent fixture with licensed audio and estimated facial movement.

## 29 · Pocket retarget and a collar regression on Pal

The original trouser-pocket poses pass through the closed front of the hoodie. The shot now uses a shoulder adjustment on both sides, easing between the right and left arm over the start. This is a shot-specific tradeoff. The hand rests outside the pocket. It can look suspended in the air, especially when Pal begins to walk. The imported source clips are intact. The adjustment preserves shoulder pivots, lengths and finger pose. Only seek calls with shotTime on this hoodie and jeans use it. There is no general cloth simulation in this adjustment.

[24 fps layer checks](evidence/pal-outerwear.json) · [24 fps neck checks](evidence/pal-collar.json) · [Standing before the neck correction](evidence/pal-before-collar.jpg) · [Six headed actors per shadow level](evidence/shadow-overlap.json)

- In 265 samples over 11 seconds, the near triangles in the 0.64–1.20 m band showed zero denim against hoodie crossings and zero hand through torso crossings. All 241 coincident panel joins held, with zero measured separation. An earlier fit appeared to pass after pulling seams apart. It was rejected.
- There are still 441 sleeve against trunk triangle hits over 59 poses, starting at 6.667 s and reaching 19 hits at 10.208 s. Some involve the underarm seam. All 22,620 skin against hoodie hits were on the distal 18% of a sleeve. This includes intended closed wrist joins. This is a region classification, not a visibility test. Inspect the cuffs and hands on the walk. Test additional views before accepting.
- The light face bake includes clavicles. It bypasses the full face fitFace shader. Pal's neck now follows the MHR neck joint progressively below the jaw. Covered geometry draws inward toward the neck axis under the hoodie. This affects both light levels and their shadow geometry.
- The front orthographic check samples skin and hoodie depth at 2 mm pitch in a 400 mm square. It measures the second-largest connected patch of visible skin. On 265 frames each for light head with near body and far head with far body, maxima fell from 2,168 and 1,900 mm² to zero. This test covers the base mesh at the animated mount. It excludes hair, facial morph offsets, perspective and the full head. It cannot rule out a connected leak, a seam crack smaller than the grid or a problem at another angle.
- The 28 tests include checks for stable collar placement on seek and rigid shoulder rotations. The stricter headed shadow runner also passed at all three levels. The [first](evidence/shadow-0.jpg), [second](evidence/shadow-1.jpg) and [third](evidence/shadow-2.jpg) levels show the stock six-person scene.

```sh
node --test tools/character/{test,kit-test}.mjs
CLOTH_HZ=24 node tools/character/kit-audit.mjs --cloth > "$w/outerwear.json"
COLLAR_HZ=24 node tools/character/kit-audit.mjs --collar > "$w/collar.json"
# Section 25 used only the waistband adjustment
node tools/character/kit-audit.mjs --cloth --waist-only
# Serve this worktree on 127.0.0.1 port 4173 for the isolated camera test
node tools/character/quad.cjs "$w/seat" --grove --hd
```

## 30 · Blind first impressions

[Viewing room](screening.html) is an operator tool. No human responses have been collected. The automation uses two renders to exercise the file inputs and then discards its responses. Results from the author, developer or someone who has seen these comparisons are unsuitable for a blind first impression.

1. Obtain a licensed live-action control with consent for the study. Match the speech, audio conditions, framing, duration (7.75 seconds), delivery, exposure, encode, 24 fps and 384 × 384 resolution. A matched performance is preferable. Validate sound and source provenance before loading either file. The page checks dimensions, duration and distinct bytes. It cannot authenticate a camera recording.
2. Before recruiting, specify the independent viewer population, number of trials, allowed difference from the live control, how to treat playback faults and the confidence analysis. Keep the screen, sound level, player size and viewing distance consistent. Neither a single fooled respondent nor an underpowered difference test establishes equivalence.
3. With the viewer absent, prepare the render and control at /docs/character/screening.html over localhost or HTTPS. Only show the neutral play screen. Run once per consenting viewer, with no hints or coaching. Random assignment gives each viewer one clip. Skipping or leaving the tab cancels the trial. Record technical failures separately. The viewer chooses an origin and confidence, then can describe what they noticed without providing personal details.
4. After the response, save its JSON locally. Reload and prepare a fresh trial for a different viewer. Keep private comments out of source control. The scorer groups by assigned stimulus, checks both file digests and rejects duplicate trials. It reports the fraction judged filmed and Wilson intervals within each group. It cannot verify unique participants. These intervals alone do not establish equivalence.

```sh
node tools/character/screening-test.cjs
python tools/character/screening-score.py "$render" "$live" "$responses"/*.json
```

Cloud Chromium passed the local download, interruption, duplicate-file and 390 px width checks. The scoring logic passed synthetic empty-arm, all-success, all-failure, duplicate and mismatched-source cases. A matching live control and independent viewers remain outstanding.

## 31 · Pal camera review

[Standing](pal/stand.jpg) · [Speaking](pal/speak.jpg) · [Tree shade](pal/shade.jpg) · [Starting](pal/start.jpg) · [Turn](pal/turn.jpg) · [Pass](pal/walk.jpg) · [Stride](pal/stride.jpg) · [8 m](pal/eight.jpg) · [25 m](pal/medium.jpg) · [80 m](pal/far.jpg)

These links now show the same cameras after the section 33 repair. The original images at 78277ce and the figures below cover the 09d7ccd integration before the axis change. Chromium on Cloud, two vCPUs and SwiftShader, 1920 × 1080, vertical FOV 50°, God Quad camera and survey terrain, two surveyed trees, one shadow pass. The isolated stage omits the campus geometry and crowd. A real campus run previously exceeded the browser timeout and approached the 8 GB memory limit. Its 1,237-call baseline is not comparable to the 13 calls here.

- [Renderer totals and resource log](pal/loaded.json). Standing and speech add 12 draws and 96,266 triangles. The light head uses 6 draws in colour and 6 in shadow. The 8 m character contributes 36,930 triangles. The original distant version contributes 8,704 and has a serious opening on the front of the hoodie at 25 m. The 80 m character still draws when the CPU sleeps. No shader or asset errors in these runs.
- [Five isolated timing runs and pass-by](pal/cpu.json). Median updates were 0.074, 0.070, 0.029 and below timer resolution in milliseconds at 3.5, 8, 25 and 80 m. The same test concurrent with Cycles was 0.537, 0.434, 0.063 and below timer resolution. These are per-update times for batches of 60. The CPU rerun uses a 960 × 540 bare stage after rendering. No physical GPU timing.
- [Full face](pal/full.jpg) at 8.4 s raises total draws by 28 and triangles by 202,864 over [empty](pal/empty.jpg). [Light face](pal/light.jpg) on the same frame adds 12 and 96,266 instead. The original per-mesh instrumentation counted each multi-material group as the whole mesh. Use the renderer totals in loaded.json for walk, and cpu.json for corrected group counts. The optional third argument to seek, allowFullFace, can keep the light head throughout for a budgeted shot.
- The resource log includes 14,676,449 encoded bytes in the listed asset directories. It includes 102,102 bytes for face2 from the shared clip loader. CPU pose palette 29,029,152 bytes, fold payload 2,850,816 bytes, estimated light heads 3,263,717 bytes. These exclude the full rig, GPU copies, programs, textures outside that subset and browser overhead.

```sh
node tools/character/quad.cjs "$w/seat" --grove --hd
node tools/character/quad.cjs "$w/quiet" --timing
```

Do not ship this candidate. Besides the sleeve and wrist issues in section 29, the walk still holds the free hand unnaturally, the light head has limited articulation, and the shade pass looks grainy.

## 32 · Reed, portrait take

[Speech](evidence/portrait.mp4) · [New take on left, window take on right](evidence/portrait-comparison.mp4) · [Encoding checks](evidence/encoded.json)

Source af1b4e0. Same 186 samples of Reed on frames 50–235 at 24 fps, 384 × 384, five Cycles samples per pixel and 6% retained raw signal. Licensed LibriSpeech, estimated articulation and authored acting. Run in the section 19 environment, with CHARACTER_HDR set to the same workshop. See sections 26 and 28 for fixed camera studies. The two clips use different camera angles.

```sh
node tools/character/export.cjs "$w/fresh" 24
python tools/character/speech.py "$w/fresh" "$w/production" --look portrait --samples 5 --reference docs/character/evidence/window.mp4
python tools/character/verify_movie.py
node tools/character/review-test.cjs
```

Input fingerprint 2af72a5e686d5e9a9443cfd87ae03e6897b39b3d8d91c1d294c347a6aefd90da. The encoded speech aligns at zero samples lag (correlation 0.999765). In motion the gaze returns after the opening pause and the closures in “month of May” are visible. The upper lids crowd the pupils, the lips repeat similar vowel shapes, the crown blends into one soft mass and the ribbed crew neck is still too regular. Reject for live action. The sync check only verifies the mux. No reference face or blind viewer verdict.

## 33 · Distant panel repair and refreshed cameras

[Before at 25 m](pal/before-panel.jpg) · [After](pal/medium.jpg) · [Same crop at 4×](pal/panel.png) · [Measurements](pal/panels.json)

09b0b91 on 504fc24. The hoodie had two internal border loops on the last index buffer. The adapter fills them with two front and six back triangles using existing vertex indices. The fix leaves the hem, neck, cuffs, UVs, weights, material and fold rows intact. The test loads the production garment, checks opposite edge winding and verifies idempotence. The 25 and 80 m character totals are now 8,720 including shadows. The background triangles vary with camera position, so compare the per-character counts. This run returned an empty resource timing list. Retain the earlier byte counts from section 31.

```sh
node --test tools/character/kit-test.mjs
node tools/character/kit-audit.mjs --axis
node tools/character/kit-audit.mjs | cmp - docs/character/evidence/pal-feet.json
COLLAR_HZ=24 node tools/character/kit-audit.mjs --collar | cmp - docs/character/evidence/pal-collar.json
node tools/character/quad.cjs "$w/panels" --grove --hd
```

All 2,641 root samples are at hall coordinates b = 268.42–273.60 m. The axis displacement ends at 118 m and the beds in mainplants.js are by the hall. Feet and collar reports matched. Stills linked from section 31 are the new run. The constraints on campus integration remain.

## 34 · Pitch and expression study

[Top row from 0c6bb6f, bottom row with relative pitch cues](evidence/inflection.png) · [Projected and local contacts](evidence/inflection-contact.json) · [Optional performance](evidence/inflected.json)

The optional 25 Hz channel measures pitch in 195 of 419 windows (median 141.4 Hz). See CONTRACT.md. Explicit controls override the response. The reading remains compatible without it. The four frames are a downward glance, “fell”, “Queen” and “called”. The downward look improved. The lip shapes in the last three poses still look similar. No change to portrait.mp4. Ten measured consonant centres and six blinks passed the geometry checks. The speech wrapper now accepts this channel only if the remainder of the licensed clip is unchanged. Verified both exports, a malformed pitch array and a changed phone list. All 30 Node tests passed.

```sh
python tools/character/inflection.py assets/character/cart.json assets/character/cart.ogg "$w/inflected.json"
node tools/character/export.cjs "$w/inflection" 24 - "$w/inflected.json"
python tools/character/measure.py "$w/inflection" --visibility --portrait
CHARACTER_FRAMES=55,85,134,155 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/inflection" "$w/inflect-stills" 384 5 50 236 1 portrait passes
python tools/character/resolve.py "$w/inflect-stills" "$w/inflect-stills" .06
```

## 35 · Growth stages

The Build tab now provides Adult, Age 5, Age 9 and Age 13. Compare [the four studio renders at fixed camera distances](evidence/growth.png) with [measurements in millimetres](evidence/growth.json). The growth stages have different head, cheek, jaw, leg and arm proportions. The collar and shoulders move with the joints. The same varsity outfit, identity, cut and floor reference appear in each column. The heights in the labels are recipe settings. The measured sole-to-crown estimate excludes hair and depends on the stance. The forehead and chin measurements are mesh estimates. These are art-directed presets without anthropometric validation.

The first test of age five measured up to 27.6 mm of rear shirt penetration. Moved the pivot of skull growth toward the cervical joint and started the blend into the nape earlier. A subsequent facial change let the jaw adjustment move the nape again by 1 mm at 2.63 s. Restricted the chin correction to the face. [Final varsity collar audit](evidence/growth-neck.json) found 1.9 to 5.2 mm clearance over 1,344 rays, 56 each in 24 poses. This checks the neckline only. The sourced standing pose, hairline and eye surrounds still look mature. No replacement of ND47's live actors.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/neckline.cjs --growth > "$w/growth-neck.json"
node tools/character/growth.cjs "$w/growth"
```

The browser test exercises all three stages, undo, save, reset and reimport. The Node test checks legacy migration, range endpoints and the limb ratios, phase-compatible motion, stance and reach across the four mesh tiers. The built-in reach demo uses a lower shelf for a smaller actor. Authored world targets stay fixed and clamp at the physical reach limit. The timed left-wrist demonstration was authored for adults.

## 36 · Recital controls and speech motion

In the editor, open Performance & export and choose **Pitch take**. Playback starts from frame 50 once you press Play. Enable sound to hear the licensed audio. Change character and tier to inspect transfer. Save tracks includes the 25 Hz pitch channel. Narration restores the original cues. The source remains cart.json, with the small pitch array derived from the same voice.

[Six initial poses](evidence/recital-poses.png) · [Earlier portrait motion](evidence/portrait-cadence.json) · [First recital motion](evidence/onset-cadence.json) · [Revised motion](evidence/recital-cadence.json) · [Revised contact checks](evidence/release-contact.json)

Compared to 0c6bb6f, the 8f77393 study changes lock bend and colour, key and rim lights, f-stop, the pitch response and vowel and stop shapes. Its camera stays fixed. The initial performance had a 10.72 mm lip opening change in one 24 fps step on “May”. The jaw attenuation and the contact solver compounded the release curve. The new pitch take compensates both while retaining the hold at the phoneme centre. Centre gaps at frames 111–114 are −0.06, 0.58, 6.48, 13.26 mm. The largest step in the new 186-frame shot is now 7.38 mm at frame 210. Flank span grows from 18.74 to 27.08 mm over the W to vowel transition at 132–134. The measurements describe deformation in local head space. They cannot establish human likeness or agreement with a captured face.

```sh
python tools/character/inflection.py assets/character/cart.json assets/character/cart.ogg "$w/cart-pitch.json" --channel
node tools/character/export.cjs "$w/release" 24 - docs/character/evidence/inflected.json
python tools/character/measure.py "$w/release" --visibility --portrait
python tools/character/cadence.py "$w/release"
node --test tools/character/{test,kit-test}.mjs
node tools/character/recital-test.cjs
python tools/character/test_reuse.py
```

Passed 33 Node tests, 3 Python tests and a Chromium round trip including playback, a saved performance transferred to Ellis, and checking that unrelated tracks have no narration. The renderer can reuse a previous output with a separate cache when only the posed face data changed. Use the same Blender build. The wrapper verifies the prior input fingerprint, scene data including every matrix, texture bytes, garment bytes and per-frame face bytes. No automatic cross-version guarantee for Blender. An independent test against the real caches found 173 identical frames out of 186. Changing the recipe failed reuse as intended.

## 37 · Decoded recital comparison

[Reed, frames 50–235](evidence/recital.mp4) · [Revised left, portrait right](evidence/recital-comparison.mp4) · [Frame 134](evidence/recital-vowel.png) · [Encode checks](evidence/encoded.json)

Source 5ac4ab940676bfac19434c2bc25859f31ae978fc, input fingerprint ce11b951e3baaf18e7d6a512413d85048bb6dc2c702291296bc5923094756f28. Use the renderer environment from section 32 and a fresh scratch directory $w. The proof reused 173 exact matches from the 8f77393 recital cache and rendered frames 78–79, 102–104, 112–114, 185–187 and 214–215 again. A clean rebuild can render all 186.

```sh
export CHARACTER_HDR=/workspace/hero/room.hdr PYTHONPATH=/workspace/deps OPENBLAS_NUM_THREADS=1
node tools/character/export.cjs "$w/release" 24 - docs/character/evidence/inflected.json
python tools/character/speech.py "$w/release" "$w/revised" --look recital --samples 5 --grain .085 --reference docs/character/evidence/portrait.mp4
python tools/character/verify_movie.py
node tools/character/review-test.cjs
```

384 square at 24 fps, 7.75 s, licensed LibriSpeech with inferred cues. All 13 requested cues landed on the requested decoded frames in both players. Measured audio lag 0 samples, normalized correlation 0.999765. The graph reports signed vertical and depth offsets in skull-local mm. At frame 108 on “of”, the upper marker sits 2.41 mm lower and 6.84 mm forward of the lower marker. Vertical overlap alone is insufficient evidence of penetration.

The release of “May” looks less abrupt. The lips gather then spread around “Queen”, revealing the upper teeth. Blink and gaze changes read at speed. Similar repeated jaw arcs, muted cheeks, dim catchlights, broad dark hair highlights and the regular collar still give away the render. No paired facial capture or blind live-action result.

## 38 · Seat the neck and refit varsity.v1

[Refitted frame 134](evidence/draped-vowel.png) · [Dense fit report](evidence/draped-fit.json) · [Adult neck](evidence/crew-adults.json) · [Growth stages](evidence/crew-youth.json)

Adopt outfit0.bin.gz, pigment.png, relief.png, rig.mjs and face.mjs together. Regenerate posed caches for the new tee indices. Existing recipes and performances are unchanged. The collar has less height, a slight asymmetric pull, a folded facing over the missing front wedges and a wider jacket opening. New skin texture extends under the jaw. The rig now bounds the lower neck inside the garment, rolls the undershirt hem over the leg, allows space for the jeans and seats the back armhole. Film and studio gain 87 vertices and 168 triangles, 1,254 compressed bytes. The simplified tiers use the same refit field without the extra panel. No kit or campus change.

The previous garment in 22b953a had 1,021 tee/jacket, 344 denim/tee and 20 denim/jacket crossed outer triangles in the 36-sample test. The revised garment had zero for those three pairs over both 36 and 108 samples. Dense mode measures stand, reach, sit, turn and 32 samples of the 4/3 s walk per actor. The 108 rows still contain 900 hand/sleeve and 822 sleeve/denim crossings. Inspect cuff and wrist boundaries and arms near the hips next. Body proximity warnings are separate. Extreme recipes, intermediate poses and simplified charts are unqualified.

Across the 24 adult and 24 growth poses the test found zero lower-neck crossings against the tee or varsity. All 2,688 top rays hit. Clearances were 3.2–11.0 mm for Reed, Ellis and Lane and 2.0–5.5 mm at ages 5, 9 and 13. A failed trial exposed the neck below the band even with no detected collision. The original band in tools/people2/crown.py sits separately from the tee. A camera test now checks both sides after subdivision. The trial with no facing left 216, 214 and 220 pixels exposed at frames 85, 111 and 134. Adding the facing closed all three at the fixed 384-square camera. This does not verify the entire neckline from every angle.

```sh
export PYTHONPATH=/workspace/deps OPENBLAS_NUM_THREADS=1 CHARACTER_HDR=/workspace/hero/room.hdr
python tools/character/bake.py /workspace/ict /workspace/mpfb --outfit0
python tools/character/detail.py /workspace/hero
node --test tools/character/{test,kit-test}.mjs
node tools/character/neckline.cjs
node tools/character/neckline.cjs --growth
node tools/character/audit.mjs --dense --check-torso
node tools/character/audit.mjs --regions
node tools/character/export.cjs "$w/cache" 24 - docs/character/evidence/inflected.json
CHARACTER_FRAMES=85,111,134 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/cache" "$w/crew" 384 1 50 236 1 recital coverage
CHARACTER_FRAMES=85,111,134 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/cache" "$w/still" 384 5 50 236 1 recital passes
python tools/character/resolve.py "$w/still" "$w/still" .085
```

The cache exporter and neckline tool use the editor import map with direct actor imports to keep a WebGL loop off the render CPU. Keep the normal browser tests as an independent editor check. The seam regression test verifies the direction of shared edges and matching skin weights. 34 Node tests and 3 speech-cache tests passed.

## 39 · Expression intensity

[Saved 85% performance](evidence/phrased.json) · [Contact study](evidence/interview-contact.json) · [Cadence](evidence/interview-cadence.json)

In Performance & export choose Pitch take, then drag Expression intensity. Changes apply at the playhead without rebuilding the actor or restarting audio. A delayed energy window gives the cheeks more time to relax than the lips. A pitch change leads one brow, a small sideways shift follows the jaw and the corners pull unequally. Importing a track can still override each control. The slider is an artistic gain, with no physical calibration. Use 0% to restore the previous take.

```sh
node tools/character/recital-test.cjs
node --test tools/character/{test,kit-test}.mjs
node tools/character/export.cjs "$w/phrased/cache" 24 - docs/character/evidence/phrased.json
python tools/character/measure.py "$w/phrased/cache" --visibility --portrait
python tools/character/cadence.py "$w/phrased/cache"
```

35 tests passed. Chromium played the voice and changed intensity at the paused frame, saved and reopened the performance on Ellis, and returned to 0% on a fresh pitch take. Across the full 402-frame Reed cache all ten sampled M/B/P centres hid the oral cavity and all six blink centres hid the eye. Median eye gaps moved to 6.58 and 7.01 mm. The peak change in lip opening during the shot rose from 7.38 mm to 7.87 mm at frame 210. More expressive motion can also make a quick release more obvious. Test in motion. There is still no captured face to compare against.

## 40 · Separate projected strand colour from specular noise

[Refitted recital lighting](evidence/draped-hero.png) · [Interview light and strand pass](evidence/interview-look.png)

Both are frame 134 at 768 × 768 using the original inflected take without the new gain. Use the cache from section 38. The first uses 16 samples and the second uses 20, so this is a look study. The interview variant raises the key, reduces fill, adjusts the eye light and aperture, adds a lip coating driven by the face chart and varies growth within locks. A Cycles Strand pass carries per-lock tint, per-fibre pigment variation and lens-filtered coverage. resolve.py restores local contrast from this pass after OIDN. It skips the adjustment on earlier EXRs. No painted screen-space overlay. The upper sweep resolves more hairs but has a broad highlight on the right and the facial pose still looks synthetic.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/cache" "$w/draped-hero" 768 16 134 135 1 recital passes
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/cache" "$w/hairpass" 768 20 134 135 1 interview passes
python tools/character/resolve.py "$w/draped-hero" "$w/draped-hero" .065
python tools/character/resolve.py "$w/hairpass" "$w/hairpass" .065
python tools/character/test_strands.py
python tools/character/test_reuse.py
```

Three strand tests check a flat tint, the coverage boundary and opposite image edges. Three speech tests check licensed timing and cache reuse. The new motion render uses section 39 at 85% with interview lighting. Check its encoded results separately from these stills.

## 41 · Free arms and cuff fit

[Studio poses](evidence/wrists.png) · [Final six-pair audit](evidence/arm-fit.json)

The high collar study exposed the next problem at the wrist. The first solution used a 19% cuff expansion and looked too flared. Refit the cuff by 9.5% in the plane perpendicular to the forearm. Fit two common denim reference points at every tier to estimate hip width. Apply a soft minimum distance to the unpinned wrist, rotating the chain about the shoulder while retaining elbow flexion and the walk timing. During sitting lift the forward forearm away from the lap. Pass authored targets directly to the existing two-bone solver.

All 108 film-mesh samples reported zero crossed outer triangles for tee/jacket, denim/jacket, denim/tee, hand/sleeve, sleeve/denim and hand/denim, down from the residual sleeve crossings in section 38. Body proximity warnings remain. This only covers six pairs on three default builds, with 32 walk samples per stride. It excludes self-contact, untested pairs, finer time steps, unusual edits and the optional spring simulation. The chair and held prop are absent in this pose study. The boxy jacket silhouette still needs a tailoring pass. Rebuild baked walk buffers for the new arm swing. No changes to the campus renderer. Interview was already rendering on 4401ecf before this free-arm adjustment.

```sh
node tools/character/audit.mjs --dense --check > "$w/arm-fit.json"
node tools/character/arm-study.cjs "$w/wrists.png"
node --test tools/character/{test,kit-test}.mjs
```

36 tests passed including wrist and elbow position agreement within 0.001 mm across the three outfit meshes. The contact tests still cover explicit wrist placement and planted feet.

## 42 · Stabilize the strand pass

Use `--stable-hair` with the interview camera and a complete sequence of Cycles passes. strand_motion.py follows only the projected pigment adjustment from section 40. It uses the lens model and the head matrix to transfer foreground samples one frame each way, rejecting weak coverage, strong changes and depth jumps. It keeps the current frame at exposed edges. Lighting, the face, the background and the original curve motion are unchanged. The approximation is most suitable for the short, fairly rigid side part. Long moving locks will need per-fibre motion vectors. Requires SciPy in addition to the resolve dependencies.

```sh
PYTHONPATH=/workspace/deps OPENBLAS_NUM_THREADS=1 python -m unittest discover tools/character -p 'test_*.py'
python tools/character/strand_motion.py "$w/phrased/cache" "$w/interview/passes" --stop 145
```

Nine Python tests passed, including a synthetic camera round trip, first/last sample isolation and unchanged gain at missing coverage and depth discontinuities. On frames 50 through 144 the median mean absolute change of the tracked gain dropped from 0.03535 to 0.01721. Median within-frame standard deviation dropped from 0.04444 to 0.03235. This is a tradeoff with contrast in the individual fibres. The statistic omits the underlying path tracer and any encoding effects. Keep looking for glints and shimmer at speed.

## 43 · Interview playback

[Interview](evidence/interview.mp4) · [Interview left, Recital right](evidence/interview-comparison.mp4) · [Smile at frame 115](evidence/interview-smile.png) · [Tracked detail](evidence/strand-stability.json) · [Decoded checks](evidence/encoded.json)

Pose cache and Cycles scene from 4401ecf3d312625787ceb18a294ff695f1fd2d13, before the wrist adjustment. Export from that revision for identical inputs. Resolve and encode with 743d2bf. Fingerprint bb0cbf559e3604e87d709f448a2074f87648e8477da26f714ee9172e889d89b7. Use the environment in section 38 and serve the applicable worktree. The 768-square still uses 20 samples and single-frame detail. Its 384-square movie counterpart has five samples, temporal strand correction and H.264 compression.

```sh
node tools/character/export.cjs "$w/phrased/cache" 24 - docs/character/evidence/phrased.json
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/phrased/cache" "$w/smile" 768 20 115 116 1 interview passes
python tools/character/resolve.py "$w/smile" "$w/smile" .065
python tools/character/speech.py "$w/phrased/cache" "$w/interview" --look interview --samples 5 --grain .075 --stable-hair --reference docs/character/evidence/recital.mp4
python tools/character/strand_motion.py "$w/phrased/cache" "$w/interview/passes"
python tools/character/cadence.py "$w/phrased/cache"
python tools/character/verify_movie.py
node tools/character/review-test.cjs
```

Both 7.75 s movies use the same recorded audio. Zero measured audio lag, correlation 0.999765. The mean absolute change of the tracked strand correction, median over 185 adjacent pairs, fell from 0.03445 to 0.01656. At 24 fps the cheeks lift 9.04 mm in Interview and 5.35 mm in Recital at the vowel of “May”. Select Cheek lift or Brow lift in the pause controls for the mean vertical displacement of a pair of ICT vertices from frame zero. This is a deformation measurement. No matched facial footage was available.

All 14 cue jumps passed in Chromium, along with switching metrics and viewing the comparison. The silhouette and coverage of the crew neck improved. The smile drops during the M before “May”, then returns abruptly. Frames 209–210 also snap shut on “them”. The tooth row, black oral cavity, gaze and broad highlight above the temple remain visible cues of a render. The high-resolution still exceeded memory when two Blender scenes ran together on this machine. Rendering it separately succeeded.

## 44 · Sustain cheek lift across a lip closure

Use the same licensed audio, estimated pitches and 85% acting control as Interview. Blend a cheek hold under the closed M, B or P. Begin the seal as much as 35 ms earlier at full intensity. The old curve remains available at zero intensity. A held cheek does not force the mouth corners apart. The retake uses the original Interview body rig so only the face changes in the comparison.

[Pose checks](evidence/expression-contact.json) · [Displacements](evidence/expression-cadence.json)

At frame 111 in “May” the mean cheek lift is 4.80 mm, up from 3.12 mm. The centre gap is still −0.06 mm. Between 209 and 210 in “them”, the gap changes by 4.28 mm, down from 7.87 mm. Peak gap change over the shot is 6.40 mm. At all ten sampled bilabials in the long source there is no visible oral geometry at the test camera. The projected check excludes the teeth, tongue and cavity at these instants only. Some vertical measurements become negative during a lip roll because the two vertices cross in height at different depths.

Serve 4401ecf with just src/character/performance.mjs from this milestone overlaid and the same assets as section 43. Use its URL for STUDIO_URL. Use the section 38 Python environment and a fresh output path. For a clean render the reuse flag is optional.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/export.cjs "$w/eased/cache" 24 - docs/character/evidence/phrased.json
python tools/character/measure.py "$w/eased/cache" --visibility --portrait
python tools/character/cadence.py "$w/eased/cache"
python tools/character/speech.py "$w/eased/cache" "$w/hold" --look interview --samples 5 --grain .075 --stable-hair --reference docs/character/evidence/interview.mp4 --reuse "$w/phrased/cache" "$w/interview"
```

All 37 JS tests passed. The comparison uses the original shot lighting and groom. The broad hair reflection at the temple is still conspicuous.

## 45 · Expression screening and pupil tracking

[Expression](evidence/expression.mp4) · [Expression left, Interview right](evidence/expression-comparison.mp4) · [Review controls](review.html) · [Rendered indices](evidence/expression-render.json) · [Gaze](evidence/expression-gaze.json) · [Hair stability](evidence/expression-stability.json)

Reproduce with 6726db6 as described in section 44. The 31 changed samples went through Cycles. The remaining 155 matched the Interview inputs and were copied before resolving the complete shot. Store the two resulting interview movies under the Expression names. The comparison tracks the same sound to zero lag at 16 kHz. The reviewer has 15 tested cue points including cheek lift at 111 and closure at 209. All six comparisons use the same licensed recording. This performance remains estimated.

```sh
OPENBLAS_NUM_THREADS=1 python tools/character/eye_motion.py "$w/eased/cache" "$w/hold/passes"
python tools/character/strand_motion.py "$w/eased/cache" "$w/hold/passes"
python -m unittest discover tools/character -p 'test_*.py'
node tools/character/review-test.cjs
```

12 Python tests passed. Three complete blinks hide both irises at 66–67, 123–124 and 228–229. Both pupils are at least 75% exposed in 174 of 186 samples. Relative to the projected globe centre, the mean of the two pupil positions moves by more than one pixel in only six of 170 adjacent visible pairs. The median step is 0.019 px at 384 square. The median discrepancy between the darkest patch and predicted centre is 0.76 px. This cannot verify such small movements visually. The camera angle uses the same 0.049 rad visual axis compensation as the rig. Shadows, tears and lashes can all bias the image readings. The lip corners still relax too far before the smile. Continue checking the captured-image result as well as the solver.

## 46 · Resolve individual strands from the film groom

[First 896 px frame](evidence/tuft-study.png)

Start from section 44’s eased cache. The new optional combed look generates seven hairs per guide with individual lengths, rotating local tangent axes and tapered radii, producing 52,640 curves from Reed’s 7,520 editable guides. Keep the Interview camera and light rig. Widen the cuticle reflection. Retain the exact curve positions, tints and radii in curves.npz. The CPU pass projects the posed curves and their animated tip offsets, evaluates cardinal splines, depth-tests each subpixel and removes broad pigment variations that Cycles already shaded. Gate this detail by the corresponding through-lens Cycles coverage. Lighting, occlusion by other objects and broad reflections still depend on the Cycles samples. The detail approximation is pinhole and intended for this short cut and locked camera. Inspect fine edges for excess crispness.

```sh
g++ -std=c++17 -O3 -shared -fPIC tools/character/filaments.cpp -o "$w/filaments.so"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/eased/cache" "$w/combed" 896 24 115 116 1 combed passes
python tools/character/filaments.py "$w/eased/cache" "$w/combed" "$w/filaments.so" --ss 6 --grain .05 --strength 1.25
```

The first study applies the 1.25 multiplier after the gain clamp. The command above clamps the final multiplier, so a few extreme highlights differ. The ear-side reflection breaks into finer lines, but some roots emerge together in a sharp point at the part. The separate high-contrast trial at 2.25 was excessively sharp and was discarded.

## 47 · Feather the part

[Updated still at frame 115](evidence/combed-smile.png)

The group of bulbs at the centre of the part looked like a single point in section 46. Derive a circular boundary from the posed guide roots in the bind frame. Within the outer 0.078 radians of scalp, progressively separate the bulbs and grow a mixture of short fine hairs and longer ones. This follows the editable hairline. The crown stays unchanged. At the same camera and lighting the hard point is reduced. This is still an orderly, highly combed style and the eyelids, uniform teeth and stiff cloth remain visible. Use the same cache and section 46 build. Render into a fresh directory.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/eased/cache" "$w/feather" 896 24 115 116 1 combed passes
python tools/character/filaments.py "$w/eased/cache" "$w/feather" "$w/filaments.so" --ss 6 --grain .05 --strength .89
OPENBLAS_NUM_THREADS=1 python -m unittest discover tools/character -p 'test_*.py'
```

All 17 Python checks passed, including projected depth order, taper, deterministic growth, boundary continuity, invalid data at the native interface and no added detail outside Cycles coverage. The native checks use g++ with C++17.

## 48 · Browser hair and mobile scalp coverage

[Before](evidence/groom-browser-before.png) · [After](evidence/groom-browser.png) · [Original rays](evidence/crown-before.json) · [New rays](evidence/crown.json)

These are enlarged WebGL previews with the same camera and time. The first column previews film guides in the browser. Cycles uses the strand renderer in sections 46 and 47. The last column deliberately brings a distant model close enough to spot missing coverage. The mobile face only has 51 points.

Project the cut onto an angular shell. Place the outer surface beyond the local scalp and check the actual intervening triangles at bind time. Share vertex indices on the final seam and apex so the colour and normals meet. Let long hair fall behind the sides and keep the hairline rooted. For the three higher previews, transport each ribbon's width across the strand as the direction changes. These edits leave the original guide centre lines intact. Re-export motion caches after changing browser geometry. Rebuild the baked crowd data for the new 109-vertex, 198-triangle mobile hair mesh. The three walk buffers are now 122,558 bytes each.

```sh
node tools/character/groom-study.cjs "$w/groom-browser.png"
node tools/character/scalp.mjs
node tools/character/crowd.mjs "$w/comb-baked"
node --test tools/character/{test,kit-test}.mjs
```

38 JS tests passed. To reproduce the baseline run the same two new study scripts against 1d4707b. The scalp script samples three identities, 30 default hair presets and all 16 walk poses from the distant bake. At 14,880 crown rays the number of actor/cut pairs with a missed ray or penetration fell from 86 to zero. Minimum sampled clearance 1.50 mm. The rays use crown vertices above the specified plane and the farthest hair hit. The test does not measure ear or forehead coverage, self-intersection, inter-frame motion, or edits outside the presets. A small notch on Reed's right in the image, loss of curl detail at distance and aliasing on the game ribbons remain. The earlier crowd frame times need remeasurement after rebaking. No changes to the live campus.

## 49 · Keep the corners lifted through “May”

[Before](evidence/combed-cadence.json) · [After](evidence/smile-cadence.json) · [Projected closures](evidence/smile-contact.json)

Section 44 kept the cheeks active but the lateral mouth still relaxed into a frown. Retain a proportion of left and right smile beneath bilabial compression. Leave jawOpen, automatic seal and authored controls alone. This is inferred from the existing smile cue at the saved expression intensity. It does not estimate a recorded actor's facial weights.

Use the same 4401ecf export setup as section 44, now overlaying src/character/performance.mjs from this milestone. Leave all other actor code and the camera unchanged. Set STUDIO_URL to this isolated worktree. The comparison against the previous eased cache changed only 18 of the 186 facial samples. The film still uses the earlier body rig. The browser package includes the more recent wrist and hair fixes.

```sh
node tools/character/export.cjs "$w/corners" 24 - docs/character/evidence/phrased.json
python tools/character/measure.py "$w/corners" --visibility --portrait
python tools/character/cadence.py "$w/eased"
python tools/character/cadence.py "$w/corners"
node --test tools/character/{test,kit-test}.mjs
```

Track the height of the two lateral landmarks 6185 and 5680 relative to frame zero. At frame 111 the average lift increases from 0.36 mm to 2.57 mm. The largest frame-to-frame change at 106–115 falls from 2.15 mm to 1.10 mm. Lip gap at 111 stays at −0.06 mm. All ten projected bilabial probes still hide the oral interior. All 38 JS tests passed including zero intensity, keyed overrides, reproducible seeks and lip closure. Check the motion as well as the measurements.

## 50 · Calibrate the depth used for tracking

[Controlled depth render](evidence/portrait-depth.json)

The first motion measurement reported worse correlation after reprojection than with no motion compensation. Inspecting the projected strands showed a discrepancy of about 0.1 m. A two-metre card rendered with camera clip starts of 0.1 m and 0.3 m gave respective median axial depths of 1.90006 m and 1.70005 m in the Cycles denoising pass. Correct the ray length from the lens to the near plane before tracking. Off-axis rays need the corresponding angle factor. After correction the 95th percentile axial error was under 1.2 mm at both clip settings. The camera uses Blender's default 0.1 m near plane for the portrait.

```sh
blender -b -t 1 --python-exit-code 1 -P tools/character/check_depth.py -- "$w/depth"
python tools/character/check_depth.py "$w/depth"
python -m unittest discover tools/character -p 'test_*.py'
```

18 Python tests passed. This change affects the diagnostic and any future runs of the optional Interview temporal filter. For byte comparisons to the earlier work use the commits recorded with the original studies. The Combed and Smile finishing pass projects the actual 3D curves independently on every posed frame. It does not use denoising depth for its pigment computation.

## 51 · Paired replay and projection cache

Use a persistent working directory on a volume with about 1.5 GB available. A Cloud restart removed a partial render under /dev/shm. The reconstructed Combed cache had the same input fingerprint as the original. The script below serves the archived body and the two recorded facial drivers on temporary loopback ports without checking out another branch. It needs a clone containing the history for 4401ecf, 6726db6 and a4455af, the section 38 environment, g++, and the existing shared assets. Set CHARACTER_HDR to the workshop HDR file.

```sh
python tools/character/talking_study.py "$w/pair" --prepare-only
python tools/character/talking_study.py "$w/pair"
```

The preparation run produced byte-identical scene.json, outfit.bin and face.bin to both separately exported takes in sections 44 and 49. It checked all non-facial inputs, 168 shared samples and 18 changed samples. The full driver wraps the same two speech.py commands. The movies in this branch use the separately invoked commands. Re-running the tool reuses complete inputs and verified EXRs and re-encodes the clips. Keep the output directories separate from the working tree.

Each composited frame rechecks the through-lens hair coverage. It can read the expensive pinhole raster from a prior shot when all the camera-space positions, radii, tints, sampling inputs and raster library match. The reusable part excludes the occluders, grain, lighting and colour transform. The frame 53 check returned exactly the same gains and final PNG pixels from a cache hit and a clean resolve. The one-sample timing was 1.28 s for the calculation and 0.09 s for reuse during a concurrent render. This is a spot check on this Cloud machine. All 19 Python tests passed.

## 52 · Editor integration checks

[Current editor](evidence/editor-groom.png) · [390 px viewport](evidence/editor-groom-phone.png)

The browser test waited for an obsolete total of 210,818 triangles after switching to the mesh crowd. A fresh bake confirms 886 vertices and 1,080 triangles for each of the three actors after removing 18 collapsed triangles at the crown. The test now waits for the mode change before asserting 207,362 triangles with the floor and 192 actors. No additional draw calls were introduced.

```sh
node tools/character/browser-test.cjs "$w/browser"
node tools/character/recital-test.cjs
node tools/character/crowd.mjs "$w/bake"
```

The controls, malformed input handling, recipe round trip, playback, mesh and atlas switches, narrow layout, pitch export and reload, performance transfer to Ellis and external clip isolation passed under Chromium. The close-up WebGL preview has a coarser hairline than the film version. These are functional tests. Use the isolated benchmark for timing.

## 53 · Screen the paired renders and remeasure the crowd

[Combed](evidence/combed.mp4) · [Combed versus Expression](evidence/combed-comparison.mp4) · [Smile](evidence/smile.mp4) · [Smile versus Combed](evidence/smile-comparison.mp4) · [Mouth at 109, 111 and 113](evidence/smile-corners.png)

The two cuts isolate different edits. Compare Combed against Expression for hair and Smile against Combed for the corners of the mouth. The new take is on the left in each clip. The 186 frames cover 50–235 at 24 fps, 384 × 384 with five Cycles samples per pixel. The camera, light and speech match. The still slider compares frame 115 at 896 px and 24 samples with the earlier Interview render at 768 px and 20 samples. Use the movies for equal sampling. The [licensed narration](../../assets/character/NOTICE.md) by Anders Lankford supplies only the sound. Articulation is estimated and expression is authored.

For the original exports use the body at 4401ecf and the performance module from 6726db6 for Combed and a4455af for Smile. Both use the groom at 1d4707b. The browser has subsequent wrist and geometry fixes. Use the replay driver from 76843b0 or the tree at e9ee7ba. The following commands expand section 51 for separate runs. Use a fresh persistent directory for $w, Blender 4.3.2 CPU and the section 38 dependencies. Serve the repository on port 4173 for the browser tests.

```sh
export OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps CHARACTER_HDR=/workspace/hero/room.hdr
python tools/character/talking_study.py "$w/pair" --prepare-only
g++ -std=c++17 -O3 -Wall -Wextra -shared -fPIC tools/character/filaments.cpp -o "$w/curves.so"
python tools/character/speech.py "$w/pair/combed" "$w/first" --look combed --samples 5 --grain .075 --filaments "$w/curves.so" --reference docs/character/evidence/expression.mp4
python tools/character/speech.py "$w/pair/smile" "$w/second" --look combed --samples 5 --grain .075 --filaments "$w/curves.so" --reuse "$w/pair/combed" "$w/first" --reference "$w/first/combed.mp4"
python tools/character/hair_quality.py "$w/pair/combed" "$w/first/passes" docs/character/evidence/combed.mp4 docs/character/evidence/expression.mp4
node tools/character/review.cjs "$w/rebake" atlas
node tools/character/review-test.cjs
python tools/character/verify_movie.py
```

The two speech invocations write combed.mp4 into separate directories. Section 51 renames the second output and its comparison to smile.mp4 and smile-comparison.mp4. For this run the final comparison was made after both parallel jobs finished with the same operation as the reference option.

```sh
sh tools/character/compare.sh --workshop docs/character/evidence/smile.mp4 docs/character/evidence/combed.mp4 docs/character/evidence/smile-comparison.mp4
```

[First render](evidence/combed-render.json) · [Retake](evidence/smile-render.json) · [Decoded checks](evidence/encoded.json) · [Tracked detail](evidence/combed-quality.json)

- The retake reused 168 EXRs. Only frames 102–105, 107–114 and 182–187 changed in both raw EXR and finished PNG. There were 128 projection cache hits. Both new films had zero sample offset against the source audio and 0.999765 correlation. This measures audio encoding alignment only. The review checks passed on the checkout and the packaged studio, including the still slider, comparison seeks, subtitles and narrow viewport.
- Over 185 adjacent pairs, the median tracked correlation of high-frequency detail inside the hair rose from 0.1563 to 0.6458. The spatial standard deviation rose from 3.1703 to 5.9403 gray levels. Mean absolute tracked change also rose from 2.4114 to 3.2683. Shimmer remains a risk. Median coverage was 1,933 pixels per pair with a minimum of 1,219.
- In motion the hair has readable strands but the temple still forms a very even mass. The smile survives lip closure better. The shift into the grin, unfocused eyes, evenly bright teeth, flat mouth interior and stiff collar still read as CG. This fails the live-action requirement. There is no paired reference facial performance for an accuracy judgment.

[Rebaked crowd](evidence/combed-crowd.png) · [Timings](evidence/combed-atlas.json) at e9ee7ba. Chromium 156 and SwiftShader on two Cloud vCPUs, AMD EPYC 9V74, 640 × 360, 28° vertical, exposure 1. Measured 60 synchronized samples per count after warmup with the film renderer idle. The 192-person atlas drew 386 triangles in four draws and reported 12,989,604 bytes of buffers and textures. These timings apply to software rendering. A physical phone still needs profiling.

| Walkers | Median ms | 95th percentile ms |
| ---: | ---: | ---: |
| 48 | 21.3 | 53.7 |
| 192 | 29.3 | 64.5 |
| 384 | 62.8 | 77.5 |

## 54 · Larger locks, lashes, teeth and fabric

[Smile at 115](evidence/tousled-smile.png) · [Blink at 123](evidence/tousled-blink.png) · [Rounded vowel at 132](evidence/tousled-round.png)

Use the Smile cache from section 51. The optional Tousled film look keeps the same character, part, guide bulbs, recipe, speech and head transforms. Form larger locks by grouping nearby roots, midpoints and tips. Reject opposing directions. Pull across each guide, vary the lift per group, retain the fade and use the same curves and taper for Cycles and subpixel pigment. The browser still previews the original guide field. The larger lift, detailed lashes and enamel are currently film refinements.

The upper and lower lashes use the original 12 animated ICT strips. A total of 336 tapered fibres follow those rows. Their shaft lengths are measured once. Replacing the temporary lash curves leaves the seeded brow and facial hair unchanged. The dedicated hair shader softens the speckles on the lower rim. A few remain. This binding requires the full ICT topology. The dental shader assumes the 32 disconnected adult crowns. Only six upper crowns receive geometric wear, with a 1.05 mm limit. The lower row keeps the jaw animation. The visible tooth area at frame 115 fell from 369.125 to 349.625 px² in the 384 px projection, with the same total mouth opening. All ten tested lip closures still hide the interior.

The narrower key, broad rim and f/8 focus change the lighting and depth of field. The lens, pose timing and exposure stay fixed. Finer ribs and yarn variation use the existing garment UVs. The blue jacket still stands away from the throat. The eyes appear fixed following the blink. This study changes multiple aspects of the shot. Refer to section 53 for the earlier isolated comparison.

```sh
export OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps CHARACTER_HDR=/workspace/hero/room.hdr
export SMILE_CACHE="$w/pair/smile"
python -m unittest discover tools/character -p 'test_*.py'
CHARACTER_FRAMES=115,123,132 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$SMILE_CACHE" "$w/tousled-stills" 704 12 50 236 1 tousled passes
python tools/character/filaments.py "$SMILE_CACHE" "$w/tousled-stills" "$w/curves.so" --ss 6 --grain .05 --strength .89
```

The supplied 704 px stills use the section 49 export, equivalent to the section 51 replay. All 29 Python checks passed, including the real-cache closure test. Without SMILE_CACHE that test is skipped.

## 55 · Direct a glance at the playhead

[Six timed eye keys](evidence/settled.json) · [First gameplay test](evidence/gaze-editor-before.png) · [Performance contract](CONTRACT.md)

Open Performance & export, choose Pitch take, and expand Gaze & eyelids. Pause and move a slider to set a key. Set key anchors a neutral or interpolated value. Use the arrows, Remove and Undo gaze to refine the motion. Save tracks transfers this to another actor. Save JSON stores the actor separately. Loading tracks replaces the eye edit history. The default narration remains unchanged. The controls appear for a loaded delivery or Pitch take, and explicit imported channels override the corrections.

The first study softens the eyes as they return to the lens after the blink over “May”. Load settled.json to reproduce it. The preset adds six keys, beginning and ending at zero. The initial undershoot is 1.8° horizontally and 0.8° vertically. At 132 the left eye widening weight falls from 0.161 to 0.034. The change fades out by 138. These are authored choices. No additional performance was recorded. The low-detail gameplay test also exposed a separate problem in the tee below the neck.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/gaze-test.cjs "$w/gaze.png"
SMILE_CACHE="$w/pair/smile" OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps python -m unittest discover tools/character -p 'test_*.py'
```

40 JS tests and 30 Python tests passed. The Chromium test exercised insertion, removal, undo, previous and next, track reload, a round trip using Ellis and narrow viewport layout. An export of the section 51 body with this revision of performance.mjs and settled.json matched all but ten frames of the original Smile cache. The comparison checks head vertices and iris and sclera matrices. A rotation alone invalidates a frame even if the facial vertex stream is unchanged. All other transforms, material inputs and outfit poses still have to match.

## 56 · Keep the crew neck continuous in gameplay

[Before](evidence/gaze-editor-before.png) · [After](evidence/gaze-editor.png) · [Band only](evidence/game-crew-only.json) · [Completed clearance audit](evidence/game-neck.json)

Both screenshots deliberately bring the gameplay level close to the lens at frame 133. The old simplifier had left ten of 57 samples at the inside lip, with no facing under the folded front. The new gameplay version keeps the four most important profile rows at every second position around the source ring and carries the facing from section 38 down over the front. This closed the visible skin wedges below the tee. The game forehead, lashes and iris margins still look angular at this distance.

Testing just the tee found gaps of up to 22.7 mm on Ellis. Retaining the skin only below 139 mm from the eye line still left 22.4 mm. Keep the surface below 108 mm where the contact solver starts and lock the matching boundary of the upper mesh during simplification. The first attribute-based reduction experiment failed in the Python binding. The adopted path uses the regular meshoptimizer simplify function with border locks. It preserves the neck triangles by source ID. The added detail costs 251 shirt and 2,162 skin triangles in gameplay. At frame 133 the viewport reports 20,486 total versus 18,073 before. The compressed streams grew by 131,102 bytes together. A further 950 upper-face triangles did little for the angular shading and were dropped. The mobile, film and studio streams stay unchanged.

Use both face2.bin.gz and outfit1.bin.gz for the revised game preview. Rebuild the pair with section 1 dependencies. The editor and neckline checks use the port 4173 server.

```sh
OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps python tools/character/bake.py /workspace/ict /workspace/mpfb --game
node tools/character/neckline.cjs --game
node tools/character/gaze-test.cjs "$w/gaze-after.png"
node --test tools/character/{test,kit-test}.mjs
```

All 42 JS tests passed. The gaze controls, transfer to Ellis and narrower layout passed again after the bake. For three adults in eight posed samples each, all 672 rays hit the neck with 3.2–10.9 mm clearance. No tee or varsity intersections with the sampled neck triangles. Other parts of the outfit and in-between frames are outside this audit.

## 57 · Open a film pose in the editor

[Interactive preview of source frame 132](evidence/film-editor.png) · [Open this pose](../../character.html?take=settled&frame=132)

The Settled preset composes the original narration, pitch and focus data with the phrasing and six eye keys in assets/character/cart-film.json. Ship this file with the editor. The query accepts source frames 50 through 235 at 24 fps and defaults to 133. It leaves the character recipe alone so the same direction can be tried on Ellis or Lane. Use Save tracks to keep an adjustment before reselecting the preset. The WebGL preview has different shading, lashes, hair and fabric from the offline render.

With the editor served at 127.0.0.1 port 4173, run `node tools/character/film-test.cjs "$w/film-editor.png"`. Chromium opened 132 at 5.5 s with 85% phrasing and 70% lid softening. Editing added a seventh key. Reselecting the preset restored the original six-key track, checked against the complete exported performance, and moved to 133.

## 58 · Replay the lighting change and the gaze retake separately

[Settled](evidence/settled.mp4) · [Eye comparison](evidence/settled-comparison.mp4) · [Frame 132 detail](evidence/settled-compare.png) · [Tousled](evidence/tousled.mp4) · [Hair and lighting comparison](evidence/tousled-comparison.mp4) · [Review page](review.html)

Both comparisons put the newer take on the left. Tousled retains the Smile motion while changing the groom, lashes, enamel, fabric, lighting, aperture and retained raw signal. This comparison cannot attribute any change in the hair to the groom alone. Settled keeps that look and adjusts gaze, lids and brows through the return from the blink. Use the quarter-speed loop, then pause and use the single-frame controls. The editor link opens the selected frame in WebGL. The illustrated performance uses the licensed Anders Lankford reading credited in [NOTICE](../../assets/character/NOTICE.md). The actor's face and movement are synthetic. There is no synchronized facial recording.

Body and outfit at 4401ecf, facial driver at a4455af for Tousled and 78e048e for Settled, render sources at a639c8b, film preset at 3beb933. Keep the Git history available. Use the environment and HDR from sections 38 and 51. The excerpt uses frames 50–235 inclusive at 24 fps, or 7.75 seconds. Each movie is a square 384 px CPU Cycles study at five samples per pixel. The separate 704 px stills use twelve samples. Allow 2 GB of scratch space. Use an empty directory when switching studies.

```sh
export OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps CHARACTER_HDR=/workspace/hero/room.hdr
python tools/character/talking_study.py "$w/study" --gaze --prepare-only
python tools/character/talking_study.py "$w/study" --gaze
```

The second command wraps the separate movie runs below and names the revised output settled.mp4. The delivered retake started after the first EXRs completed. Its comparison ran separately with `sh tools/character/compare.sh --workshop` when both MP4s were ready. To reproduce with separate commands, run just the preparation step above and use these paths.

```sh
g++ -std=c++17 -O3 -Wall -Wextra -shared -fPIC tools/character/filaments.cpp -o "$w/curves.so"
python tools/character/speech.py "$w/study/tousled" "$w/base" --look tousled --samples 5 --grain .06 --filaments "$w/curves.so" --reference docs/character/evidence/smile.mp4
python tools/character/speech.py "$w/study/settled" "$w/revised" --look tousled --samples 5 --grain .06 --filaments "$w/curves.so" --reuse "$w/study/tousled" "$w/base" --reference "$w/base/tousled.mp4"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/study/settled" "$w/return" 704 12 132 133 1 tousled passes
python tools/character/filaments.py "$w/study/settled" "$w/return" "$w/curves.so" --ss 6 --grain .05 --strength .89
python tools/character/hair_quality.py "$w/study/tousled" "$w/base/passes" docs/character/evidence/tousled.mp4 docs/character/evidence/smile.mp4
python tools/character/eye_motion.py "$w/study/tousled" "$w/base/passes"
python tools/character/eye_motion.py "$w/study/settled" "$w/revised/passes"
SMILE_CACHE="$w/study/tousled" python -m unittest discover tools/character -p 'test_*.py'
python tools/character/verify_movie.py
node tools/character/review-test.cjs
```

[Geometry and audio report for Tousled](evidence/tousled-render.json) · [Settled render log](evidence/settled-render.json) · [Changed frames before compression](evidence/settled-retakes.json) · [Decoded media checks](evidence/encoded.json) · [Tracked hair](evidence/tousled-quality.json) · [Initial eyes](evidence/tousled-eyes.json) · [Revised eyes](evidence/settled-eyes.json)

The preparation command reproduced the scene, pose streams and textures for both takes byte for byte. Only frames 128–137 differ in either EXR or resolved PNG. The encoded pairs pass all ten audio and panel checks. All 31 Python tests passed. Chromium verified the quarter-speed loop, the step from 131 to 132 against the decoded timestamp, the editor link and the narrow layout. Use a server at 127.0.0.1 port 4173.

Tracked high-frequency change in the hair fell from 3.24 to 3.04 on an 8-bit scale over 185 pairs, with spatial contrast dropping from 6.03 to 5.82. This does not establish greater realism. The three blinks still hide both irises for two frames each. Both takes have only six visible pupil steps over one pixel. The new lids soften the return, but the eyes hold too long, the upper lip looks airbrushed, the hair mass looks sculpted and the collar stands away from the throat. The film still fails the live-action requirement.

## 59 · Loose side part

[Optional still](evidence/loose-round.png) · [New on left, same pose on right](evidence/loose-compare.png) · [Reed recipe](evidence/loose.json)

In Hair, choose Loose side part or raise Loose wisps. The optional v1 field wisps defaults to zero. Five cubic brush strokes in head-local millimetres redirect 35 of Reed's 7,520 film guides without moving the roots. The interactive and gameplay versions sample fewer guides. The crowd envelope stays identical. Changing the preset label alone has no effect. The editor's film guides agreed with the independent still input within 1e-7 m. All 43 JS tests passed. Sparse wisps break up into speckles at twelve samples. Keep this optional until checked in motion.

The comparison uses section 58's Settled cache with just the guide paths changed. To repeat, copy the prepared settled directory to a new folder, run the command below, then substitute that folder for the input to the still commands in section 58. Use a fresh output directory.

```sh
cp -R "$w/study/settled" "$w/loose"
node --input-type=module - "$w/loose/scene.json" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
import { fringe } from './src/character/fringe.mjs';
const path = process.argv[2], scene = JSON.parse(readFileSync(path));
fringe(scene.guides, { ...scene.recipe, wisps: 100 });
writeFileSync(path, JSON.stringify(scene));
JS
node --test tools/character/{test,kit-test}.mjs
```

## 60 · Procedural skin detail at fixed identity

[Three crops](evidence/skin-compare.png) · [Before](evidence/skin-before.png) · [Revised](evidence/skin-refined.png) · [Higher detail](evidence/skin-strong.png) · [Recipe](evidence/skin-detail.json) · [Export comparison](evidence/skin-proof.json)

[Ediz Ege Mercan's Nobody](https://lab.edizegemercan.com/play/nobody/?lang=en) describes a WebGPU face with age controls and thousands of fine creases and spots measured from generated portraits. I found no explicit reuse license or documented export of a compatible speech rig on the supplied page. The useful idea was to model regional skin detail procedurally. No code, media or measurements were taken from that project.

2e8da0f generates coverage on the original ICT UV chart. Fine furrows beneath and beside the eyes, on the forehead and across the lips share one field for pigment and normal variation. Gameplay receives the color contribution. Mobile stays unchanged. The first experiment left pencil-like marks from the nose to the mouth. I dropped them and varied the spacing and strength across the forehead. The change at the default 32 is subtle. 90 increases detail only. It does not model a ninety-year-old person. Surface lines remain static in UV space, with no response to muscle compression. The upper lip still looks too smooth. The 7.75 s movie predates this experiment.

The previous blush opacity also controlled the second cheek's freckles. Reset opacity before drawing each side and use separate repeatable sequences. Older recipes with freckles can therefore look different. At gameplay resolution Chromium detected changes on both cheeks on each of the three presets even with zero makeup. Increasing the density preserved earlier marks. The fold field repeated exactly, changed the lip normals and left the adjacent chart untouched. All 43 JS checks passed.

Use the root editor server at port 4173 and section 58's environment and curve library. Export the before cache from 433ff75 or the earlier working tree with the original skin and default side part. For the supplied before cache the optional wisps field was absent. The comparison treats that as zero. Serve 2e8da0f or later for the other exports. The verifier checks all three complete pose streams, normalized scenes, guides and non-skin textures, allowing changes to age detail and requiring different color and normal maps.

```sh
node tools/character/export.cjs "$w/old" 24 - docs/character/evidence/settled.json
# Switch the server to the skin revision here.
node tools/character/export.cjs "$w/refined" 24 - docs/character/evidence/settled.json
node tools/character/export.cjs "$w/strong" 24 docs/character/evidence/skin-detail.json docs/character/evidence/settled.json
node tools/character/skin-proof.cjs "$w/old" "$w/refined" "$w/strong"
for shot in old refined strong; do
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/$shot" "$w/$shot/out" 704 12 132 133 1 tousled passes
  python tools/character/filaments.py "$w/$shot" "$w/$shot/out" "$w/curves.so" --ss 6 --grain .05 --strength .89
done
node tools/character/skin-test.cjs
node tools/character/film-test.cjs
node --test tools/character/{test,kit-test}.mjs
node tools/character/review-test.cjs
```

## 61 · Fit the jacket over the crew in motion

[Matched fit comparison](evidence/collar-compare.png) · [Full frame](evidence/collar-round.png) · [One second at 24 fps](evidence/collar.mp4) · [Current left and Settled right](evidence/collar-comparison.mp4) · [Panel and audio checks](evidence/collar-encoded.json)

At b12f6c7 the side panels turn inward and downward. The approach to the nape and placket stays open. The new 704 px still at 132 uses the same revised skin, shot, character, light and sampling as skin-refined.png. The dark gap at the sides is narrower. A dark wedge remains behind the neck. The neck contour is still too smooth and the front seam still looks uneven. The movie pairs frames 110–133 at 384 square with the corresponding section 58 frames. It includes the skin update, unlike the still comparison which isolates fit. The spoken excerpt cuts off during “Queen”. Use Settled for the longer performance.

A fixed 11.5 mm inward allowance caused the jacket to cross the tee on Ellis and on tailored Reed. Allow 7–11.5 mm according to shoulder width, with less travel for tailored garments. Preserve the same field for seam duplicates. Move the skin closer to the inner lip. At 7.21 seconds the original loose correction gave Ellis a 12.3 mm maximum gap. Return some of the stretch to the crew inside the loose opening. These refinements leave Reed's regular fit unchanged from the first test render. No stored wardrobe assets or campus entry points changed.

At the collar, 81 sampled combinations per tier had no jacket to shirt crossings. See [film](evidence/collar-layers-film.json) and [gameplay](evidence/collar-layers-game.json). For three adult characters in all three fits, the neck audit measured 1.8–11.2 mm over 6,048 rays with no sampled skin intersections. [Film](evidence/collar-film.json) · [Game](evidence/collar-game.json) · [Growth](evidence/collar-growth.json) · [All 24 excerpt poses](evidence/collar-excerpt.json). The latter two studies measured 1.2–5.3 mm and 1.8–7.3 mm respectively. The tests cover the collar and neck region. They do not establish full garment clearance or continuously simulated cloth.

Serve the worktree on 4173. Retain 3e5850e in Git for the layer comparison. Use the section 58 HDR, Python environment and compiled rasterizer. The tested render used the section 60 export procedure with the saved Settled track. Use a fresh passes directory for each edit.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/layers.cjs
node tools/character/layers.cjs --game
node tools/character/neckline.cjs --fits
node tools/character/neckline.cjs --fits --game
node tools/character/neckline.cjs --growth
node tools/character/neckline.cjs --excerpt
node tools/character/export.cjs "$w/roll" 24 - docs/character/evidence/settled.json
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/roll" "$w/roll/out" 704 12 132 133 1 tousled passes
python tools/character/filaments.py "$w/roll" "$w/roll/out" "$w/curves.so" --ss 6 --grain .05 --strength .89
sh tools/character/collar-study.sh "$w/roll" "$w/roll/clip" "$w/curves.so"
cp "$w"/roll/clip/collar*.mp4 docs/character/evidence/
python tools/character/collar-check.py
node tools/character/review-test.cjs
```

43 JS tests passed. The initial comparison encoder wrote 24 pictures with a reported duration of 23/24 s. Explicit 24 fps and a 48 kHz AAC track passed the checks. The maximum per-frame mean 8-bit luma errors were 0.637 and 0.902. Correlation with the licensed excerpt was 0.999936. Review playback and phone layout passed on the working tree and the self-contained build.

## 62 · The smile on “May”

[One-second comparison](evidence/measured-comparison.mp4) · [Revised excerpt](evidence/measured.mp4) · [Frame 115](evidence/measured-115.png) · [Full performance](evidence/measured.json) · [Edit the pose](../../character.html?take=measured&frame=115) · [Geometry](evidence/measured-mouth.json) · [Encoding](evidence/measured-encoded.json)

8101456 adds Smile restraint under Performance & export for pitch-directed clips. Setting it to zero recovers the earlier track. The film button still loads Settled. The new link starts at frame 115 with both expression intensity and restraint at 85%. The local setting belongs to Save tracks. Changing the character keeps the acting. No effect on unedited takes or on the campus.

The open vowel previously drove a broad grin. The first trial reduced projected tooth area from 349.625 to 266 square pixels but made the corners dip as the jaw fell. The largest change in the mean height of the two corners went from 1.104 to 1.401 mm per frame. The adopted version supports the corners in proportion to jaw opening and lateral spread. The peak step is now 0.721 mm and peak tooth area is 301.5625 square pixels. The central gap peaks one frame before dental exposure at 12.367 mm versus 13.105 mm. Both versions close at 110 and 111. These are geometry measurements using the film cache and enamel correction. They cannot measure acting quality.

The left panel shows the revised delivery, with all other inputs matched to section 61. Both panels use the same estimated facial timing and the same licensed narration. The comparison runs from frame 110 to 133 inclusive at 24 fps. The performance JSON covers the whole 16.745 s recording. Geometry over all 402 samples shows 95th percentile corner steps of 1.129 mm versus 1.181 mm. All ten sampled bilabial midpoints hide the interior in both exports. The 7.75 s Settled movie predates this change.

Use the section 58 environment and curve library. Serve the checkout on 4173. Use the regular Reed cache from section 61 or export it again as below. Render into fresh folders. The one-second film uses 384 px and five samples. The still is a separate 768 px render at sixteen samples.

```sh
node --test tools/character/{test,kit-test}.mjs
node tools/character/film-test.cjs
node tools/character/export.cjs "$w/roll" 24 - docs/character/evidence/settled.json
node tools/character/export.cjs "$w/brace" 24 - docs/character/evidence/measured.json
python tools/character/restraint_check.py "$w/roll" "$w/brace"
sh tools/character/collar-study.sh "$w/brace" "$w/brace/clip" "$w/curves.so" measured
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/brace" "$w/brace/out" 768 16 115 116 1 tousled passes
python tools/character/filaments.py "$w/brace" "$w/brace/out" "$w/curves.so" --ss 6 --grain .05 --strength .89
cp "$w"/brace/clip/measured*.mp4 docs/character/evidence/
cp "$w/brace/out/0115.png" docs/character/evidence/measured-115.png
python tools/character/collar-check.py --measured
node tools/character/review-test.cjs
```

In frames 114–119 the revised mouth widens less and releases the smile earlier. The blink and rounded vowel still match. At 768 px the lower lip has a soft, uniform edge, the upper teeth read as a bright row and the cheeks barely crease beside the raised corners. The swept hair still rises as a single mass above the right temple in the image. This remains visibly CG.

Both encoded soundtracks correlate at 0.999936 with the trimmed source. All 44 JavaScript tests passed. The film controls passed their browser test. The repository and packaged review pages passed playback, caption, cue, comparison and phone layout checks. The studio archive passed unzip verification.

## 63 · Ten identities on one performance

The [audition recipes](../../assets/character/audition.json) share the same wardrobe and [16.745 s reading](../../assets/character/audition-track.json). Open [the audition](../../character.html?take=audition) to switch actors at the current time. Choose Save JSON to keep a particular edit. The audition skips the normal autosave to protect the existing local character. The same identities are available under Face in the regular editor. Keep the four face streams, identities.mjs, recipe.mjs and lids.mjs together. The original arrays were verified byte-for-byte after adding seven new independent samples of the ICT basis. The ten actors are synthetic. Wardrobe changes are deferred.

The eyes on Ellis originally sat roughly 2 mm below the neutral lid midpoint. [Before and after](evidence/socket-ellis.png) shows the neutral fit correction in the film pose, left to right. The socket adjustment is interpolated in identity strength, with Reed at 80% as the reference. The same calibration serves lower tiers. All twenty eyes on the full-resolution neutral meshes now measure within 0.5 mm of their lid midpoint. This check does not test convergence or the perceived direction of a glance.

The new cheek response deforms a cheek pad and a shallow nasolabial groove on the three denser meshes. The mobile mesh lacks samples in this region. The Piecey side part preset directs groups of near neighbours through the same field on the head, and the Lock separation control leaves the follicles fixed. Older recipes default to zero for both controls. The new take includes asymmetrical brow cues, a small release of the squint on “May,” a downward glance and a return to the listener. The performance is hand-directed on top of estimated timing from the licensed narration, without facial capture.

[Reed and Ellis](evidence/audition.mp4) · [Reed](evidence/reed-audition.png) · [Ellis](evidence/ellis-audition.png) · [Transfer measurements](evidence/cast-audit.json). The Cycles clip spans frames 110–133, one second at 24 fps. The portraits use frame 115 at 768 px and 16 samples. Both actors close their lips and blink at the same time. The smile still looks held and the teeth unnaturally even. Ellis has too much sheen on the cheeks. Reed's swept locks still form regular ridges along the lit edge.

Across 50 source frames per actor, the 100 bilabial midpoint gaps were −0.398 to −0.043 mm at the centre, with a maximum positive flank gap of 0.051 mm. The worst of 120 central blink measurements stayed below 34% of the smaller adjacent open gap. Relative to the moving collar and the opening frame, the largest base displacement was 0.035 mm and maximum front throat motion ranged from 1.793 to 4.768 mm across actors. Head rotation relative to the collar changed by up to 3.13 degrees. This is a small speaking movement. Test larger turns before inferring full articulation quality. Landmark checks do not establish realism or exclude visible intersections elsewhere.

Use the server on 4173 and section 58's Cycles environment. The optional first command regenerates the face packs from the licensed source. Keep the .npz cache outside the repository.

```sh
OPENBLAS_NUM_THREADS=1 PYTHONPATH=/workspace/deps python tools/character/bake.py /workspace/ict /workspace/mpfb --face
node tools/character/direct-reading.mjs
node --test tools/character/{test,kit-test,cheeks-test,socket-test}.mjs
node tools/character/socket-test.mjs --report
node tools/character/cast-audit.cjs >docs/character/evidence/cast-audit.json
sh tools/character/audition.sh "$w/cast" "$w/curves.so"
sh tools/character/audition-motion.sh "$w/cast" "$w/curves.so"
```

## 64 · Casting review

0ac0687 is the source of the [ten portraits](evidence/cast.png) and [synchronized ten-person preview](evidence/cast-motion.mp4). The Cycles sheet uses source frame 115 with a fixed 95 mm setup centred at each actor's eye height. The browser video uses frames 50, 52, …, 234 at 12 fps for 7.75 seconds. All ten actors deliberately share every blink, word and glance. The video was captured offline. It does not measure real-time throughput or show film-level motion. [Editor sequence](evidence/cast-editor.mp4) uses ten screenshots at one playhead position, including an undo. [Encoded video checks](evidence/cast-encoded.json) cover all 930 browser images and both 24-frame film portraits, comparing each tile to its source and both audio tracks to the licensed voice. [Eye measurements](evidence/cast-sight.json) use geometric visibility without lashes or lens blur.

The faces are distinct. At 2.58–2.67 seconds several mouths open abruptly on “May”. The onset of rounding at 3.58–3.67 seconds looks similarly abrupt on Lane and Mina. Check higher-rate renders before changing the delivery. The interactive cuts on Celia and Imani are speckled. Amara's visible iris areas differ by 52.81 square pixels despite good vertical centring. The neutral fit test does not detect protrusion. There has been no human viewer study and the result remains visibly synthetic.

Use the server on port 4173 with section 58's environment and section 63's full film caches. Run the film and browser jobs sequentially on an 8 GB instance. The contact sheet uses two-sample exports with the original rest pose and the pose at 115. Save the MP4s and cast.png under docs/character/evidence before testing the review.

```sh
sh tools/character/cast-sheet.sh "$w/ten" "$w/curves.so"
sh tools/character/cast-motion.sh "$w/ensemble"
python tools/character/cast-sight.py "$w/ten"
python tools/character/cast-check.py "$w/cast" "$w/ensemble"
node tools/character/audition-test.cjs "$w/demo"
ffmpeg -framerate 2/3 -i "$w/demo/%d.png" -vf fps=24 -c:v libx264 -threads 2 -pix_fmt yuv420p -crf 17 -movflags +faststart "$w/cast-editor.mp4"
node tools/character/cast-phone.cjs
node tools/character/cast-page.cjs
node tools/character/review-test.cjs
node tools/character/package.cjs "$w/character-studio" --review
```

52 tests passed. The phone test opened Amara at frame 111 at 390 CSS pixels. The cast page passed at 375 and 1280 pixels and the original review players passed. The portable archive was unzipped for integrity testing and its study assets were compared with the live server.

## 65 · Orbital depth transfer

[Depth comparison](evidence/cast-depth.png) · [Amara](evidence/depth-3.json) · [Tomas](evidence/depth-9.json) · [Current ten-person review](cast.html). Use commit 592cf63 for the original media in section 64. The current sheet and video replace the Amara and Tomas tiles. All other inputs and actor tiles are unchanged.

The old eyeballs intersected the exterior of the lids. The new per-identity Z correction interpolates back to zero with the neutral identity. At audition strength the +X and −X sides move back 1.85 and 1.50 mm for Amara, 1.15 and 0.80 mm for Tomas. No vertical, rotational, material or timing changes. At frame 115 Amara's projected visible iris areas changed from 190.56 and 137.75 to 117.31 and 124.06 square pixels. The photo comparison shows less white below the iris and a less startled expression. Tomas's eye opening is now narrower. Review the lower lid crease and both corners in oblique views before extending this fit to production.

The overlap test projects the front of each sphere onto front-facing skin in head coordinates on a 0.08 mm grid. In a central band extending 8 mm each way, overlap fell by more than 84% in every eye at both frames 0 and 115. Residual corner overlap remains. This is a proxy for visibility and does not measure watertightness. The sight report uses the actual camera and an independent iris depth test. The 53 JS tests pass. Neither protocol substitutes for human perception.

Run cast-sheet.sh from 592cf63 for the before caches and again from this revision for after. Use matched sources on the server for each export. For an existing matching motion cache, select only the two changed actors. For a fresh build omit both names.

```sh
python tools/character/globe-fit.py "$w/before/3" "$w/ten/3"
python tools/character/globe-fit.py "$w/before/9" "$w/ten/9"
python tools/character/cast-sight.py "$w/ten"
sh tools/character/cast-motion.sh "$w/ensemble" Amara Tomas
python tools/character/cast-check.py "$w/cast" "$w/ensemble"
```

Verified both encoded studies against the original images and audio. The revised WebGL movie matches all 930 source tiles with worst mean absolute RGB error 1.432 on a 0–255 scale. The film comparison covers another 48 tiles. Reviewed browser samples 32, 37 and 42 for smile, blink and reopening. Both eyes appear to close and reopen, with some bright lid edges during closure. The long hair and the highlights in Tomas's short cut remain speckled. Both review pages and the ZIP integrity check passed. The phone layout is a Chromium viewport test on the Cloud CPU.

## 66 · Age range and facial ageing

Based on 54e23bf. [Recipes](../../assets/character/ages.json) · [Cast study](cast.html#ages) · [Landmark checks](evidence/age-audit.json) · [Encoding](evidence/age-encoded.json). The original ten adult recipes remain available. The new age range uses Reed, Mina and Amara at growth stages 5, 9 and 13, then seven adult shapes with increasing maturity. Growth presets are estimates. The expression, wardrobe, voice and camera setup are shared. The original adult reader supplies timing for all ages. No one recorded a child performance.

The optional maturity field controls cheek descent, temple volume, lower eyelid pads, the furrow running from the side of the nose to the corner of the mouth, jaw contour, pigmentation, fine creases and skin roughness. Zero retains the adult baseline. The surface is copied before ageing to avoid contaminating the next actor. The growth correction eases the compression of the nose and lower face and brings the neck transition forward. The age-specific deformations leave the mouth contacts and lid rims unchanged on the scan. The coarsest mesh resolves only broad changes.

The [three-stage video](evidence/age-motion.mp4) samples frames 80 through 151 at 24 fps, with the same head identity and hair preset. The older adult also uses more gray, a hairline edit and higher age detail. The [Soren comparison](evidence/age-soren.png) isolates maturity at zero and one, with every other control unchanged. Use the ages sheet for the second image and the original audition at index 5 for the first. All film portraits are 448 px, eight Cycles samples, frame 115. The moving triptych uses the interactive renderer at 320 px per head. It shows three seconds of speech and was rendered offline.

Use section 58's renderer setup and the root server on 4173. Run the studies sequentially on memory-constrained systems.

```sh
node tools/character/age-cast.mjs
node --test tools/character/{test,kit-test,cheeks-test,socket-test,aging-test}.mjs
node tools/character/ages-ui.cjs
node tools/character/cast-audit.cjs --ages
sh tools/character/cast-sheet.sh "$w/ages" "$w/curves.so" ages
python tools/character/cast-sight.py "$w/ages" --ages
sh tools/character/age-motion.sh "$w/age-motion"
python tools/character/cast-check.py --ages "$w/age-motion"
cp "$w/ages/cast.png" docs/character/evidence/ages.png
cp "$w/age-motion/reed.mp4" docs/character/evidence/age-motion.mp4
ffmpeg -i "$w/ten/5.png" -i "$w/ages/9.png" -filter_complex hstack -frames:v 1 docs/character/evidence/age-soren.png
node tools/character/age-study-test.cjs
node tools/character/cast-page.cjs
```

All 58 Node tests and the editor check passed. Sampling 50 time points per head gave 100 M/B/P centre contacts with signed gaps of −0.398 to −0.043 mm. At the sampled blink peaks the largest lid gap was 33.9% of the smaller adjacent open measurement. Maximum displacement at the neck base was 0.035 mm. Peak throat travel ranged from 1.489 to 4.768 mm across the cast. All 216 tiles in the encoded video were checked against the source frames. Worst frame mean absolute RGB error was 1.4053 on a 0–255 scale and audio correlation was 0.99997.

Visual review failed for age readability and photorealism. In an informal unlabeled check of six images, a Sol model read Reed as a teenager, Mina as a late teen or young adult and Amara as a young adult. Soren read as 30s–40s. There are no human results yet. The [randomized study](age-study.html) runs locally and saves answers only on request. The automated test discards its simulated responses.

At frames 88, 115, 123 and 137 the same smile, blink and reopening transfer, but the youngest Reed still has an angular jaw and a deep fold under the chin. Check skull proportions, jaw width, dental scale and the under-chin transition in profile before another surface pass. Reducing the pigment in the nose and brow folds helped Soren. Forehead lines still look drawn. Gray strands sparkle and long hair hangs in rigid sections. Bright teeth against a dark mouth exaggerate the repeated smile. Keep this work in the studio.

## 67 · Facial ageing with hair held constant

The 5e16895 studies in §66 show the earlier implementation. [New comparison](cast.html#fixed) · [Cycles pairs](evidence/age-fixed.png) · [WebGL speech](evidence/age-fixed.mp4). Each row uses a single adult audition recipe. Only maturity changes between columns. The separate age slider, hair pigmentation, hairline, brows, stubble and performance stay fixed. The three film pairs use frame 115, 448 px, eight samples, with the original audition as the left column. The sheet builder checks the source frames, clip and recipes. Reed speaks at strengths 0, 0.5 and 1 across three seconds of WebGL frames at 24 fps. The original adult baseline frames were reused.

The first pass left the adult face nearly unchanged. The revised morph moves the brow pad and nose tip, redistributes tissue from the middle cheek toward the lower jaw, thins the exposed lips and adds volume below the chin. All coordinates are relative to the source scan. The cavity and the contact margins are protected. A steep early brow displacement reversed triangles on the film mesh. Widening the falloff and tapering around the lip seal fixed that failure. The tests now compare triangle normals at half and full strength with the unposed source at all four resolutions. They also check minimum nose, chin and jowl travel on the three denser meshes. This does not establish collision freedom in every expression.

Use the §58 renderer setup and the original ten portraits under "$w/ten". Run the render jobs sequentially. Two simultaneous Cycles jobs and a WebGL capture exhausted memory on the Cloud machine.

```sh
node --test tools/character/{test,kit-test,cheeks-test,socket-test,aging-test}.mjs
node tools/character/cast-audit.cjs --mature
sh tools/character/cast-sheet.sh "$w/fixed" "$w/curves.so" fixed "$w/ten"
sh tools/character/age-motion.sh "$w/fixed/motion" --fixed-hair
python tools/character/cast-check.py --ages "$w/fixed/motion"
cp "$w/fixed/fixed.png" docs/character/evidence/age-fixed.png
cp "$w/fixed/motion/reed.mp4" docs/character/evidence/age-fixed.mp4
node tools/character/cast-page.cjs
```

All 58 tests passed. At full maturity on [all ten adults](mature-audit.json), the 100 M/B/P centre samples ranged from −0.398 to −0.043 mm. The worst blink ratio was 33.9% of the smaller adjacent open measurement. All 216 WebGL tiles passed the encoding check with peak mean absolute RGB error 1.4112 and audio correlation 0.99997. The checkout and packaged review pages passed playback and layout checks. The ZIP passed its integrity check.

At frames 88, 115, 123 and 137 the new brow and lip shapes are visible through the blink and smile. Reed and Soren still read closer to middle age than elderly. The brow gives Reed and Imani a worried expression at full strength. Separate resting brow volume from the action of drawing the brows together. The cheeks and teeth still look synthetic. No human age or realism scores were collected.

## 68 · Resting brow, skin reflectance and browser close-ups

Based on 997b48f. [Reed](evidence/brow-reed.png) shows the new opening pose on the left, §67 frame 115 in the middle and the revised frame 115 on the right. All three have the same hair, full facial ageing, lens and lights. The old brow had a fixed furrow between the eyes and an overhanging ridge. The revised brow has a lighter rest shape and a separate response to left and right contraction and lift. The new comparison includes both geometry and material changes. The synchronized [studio frame](evidence/brow-browser.png) shows Reed, Imani and Soren at 115 with the same strength. This is a browser capture, 384 px per head, zoom 0.8.

[Contract](CONTRACT.md) describes the new map. Rebuilding with the three licensed source maps twice gave the same reflectance bytes. Existing pigment and displacement maps stayed byte-identical. In WebGL the top two tiers use a physical skin material and a view-dependent window reflection. Enamel attenuates at the sides and toward the back of the dental arch. The low tiers retain their simpler eyes and mouth materials. Gray bundles use a mix of neighboring strand colors to reduce white flashes. The browser comparison script temporarily disables reflectance variation and verifies that the original image returns after restoring it. The three poses still look synthetic. The rigid hairline, under-eye ledges and parallel lines below the mouth are particularly visible.

Run the §58 setup and serve the checkout on 4173. The CPU render is resumable by running the same speech.py command with unchanged inputs. Use separate work directories between revisions.

```sh
node --test tools/character/{test,kit-test,cheeks-test,socket-test,aging-test,brow-test,enamel-test}.mjs
node tools/character/reflectance.cjs "$w/web"
montage "$w/web"/{Reed,Imani,Soren}-after.png -tile 3x1 -geometry +0+0 "$w/browser.png"
sh tools/character/mature-reading.sh "$w" "$w/curves.so"
SMILE_CACHE="$w/reading" python -m unittest discover tools/character -p 'test_*.py'
python tools/character/measure.py "$w/reading" --portrait --visibility
node tools/character/export.cjs "$w/brow" 24 "$w/actor.json" assets/character/audition-track.json Talk 115
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/brow" "$w/brow/out" 448 8 0 2 1 tousled passes
python tools/character/filaments.py "$w/brow" "$w/brow/out" "$w/curves.so" --ss 6 --grain .05 --strength .89
montage "$w/brow/out/0000.png" "$w/fixed/0.png" "$w/brow/out/0001.png" -tile 3x1 -geometry +0+0 "$w/brow-reed.png"
```

The 66 JS and 32 Python tests passed, including the optional dental test on the revised 402-frame cache. [Projected geometry](evidence/brow-geometry.json) showed zero exposed mouth interior at all ten sampled bilabial midpoints. The film check uses the same licensed narration, estimated timing and authored controls. No new performance capture or human evaluation.

## 69 · Sustained close-up and mouth retakes

The [reading](cast.html#reading) uses the facial rig and scan maps from b7f8101. It is a 7.75-second Cycles study at 384 × 384 and five samples per pixel, occupying source frames 50 through 235. Use §68 at that revision to reproduce the film. The editor accepts `?take=mature&actor=Reed&frame=123` and loads all ten adults from the audition with maturity at 1. The review page seeks to individual source frames, links to the editor and offers half speed. The separate randomized screening still needs a matched, licensed live-action control and actual participants.

After the film export, paired vertical grooves below the mouth showed up particularly clearly as the cheek lifted on “May”. The [retakes](evidence/brow-corners.png) move the depression outward, spread the tissue descent and ease the inward roll of the lips. Top row is the film, bottom row is the updated rig at source frames 83, 115 and 155. The editor uses the new contour. The 1.75 mm peak adjustment spared all 14 tested lid and lip contact points, as well as the teeth. The original and revised hair guide positions agree within 10 nanometres. The retakes soften the vertical mark under the smile. The stiff upper lip at frame 83 remains a problem.

Use the original §68 export for "$w/reading" and "$w/actor.json" and the updated branch for the following steps. A comma-separated export list keeps the opening frame for camera placement. The Cycles indices 1, 2 and 3 now correspond to source frames 83, 115 and 155.

```sh
node tools/character/export.cjs "$w/corners" 24 "$w/actor.json" assets/character/audition-track.json Talk 83,115,155
python tools/character/check-corners.py "$w/reading" "$w/corners"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$w/corners" "$w/corners/out" 384 5 1 4 1 tousled passes
python tools/character/filaments.py "$w/corners" "$w/corners/out" "$w/curves.so" --ss 7 --grain .05 --strength 1.15
montage "$w/film/passes"/{0083,0115,0155}.png "$w/corners/out"/{0001,0002,0003}.png -tile 3x2 -geometry +0+0 "$w/corners.png"
python tools/character/eye_motion.py "$w/reading" "$w/film/passes"
node tools/character/mature-ui.cjs
node tools/character/cast-page.cjs
```

[Encoding report](evidence/brow-encoded.json) · [Eye visibility](evidence/brow-eyes.json) · [Retake measurements](evidence/brow-corners.json). Audio correlation was 0.999765 with zero measured sample offset. The pinhole visibility test found both iris caps completely hidden at 66–67, 123–124 and 228–229. Both pupils were at least 75% exposed on 175 of 186 frames. The median lens angle during that subset was 1.53 degrees. This is a geometry and image check. It cannot establish natural eye contact.

The revised full cache repeated the §68 mouth and eyelid report byte for byte. All 66 JS tests passed again. The 384 px close-up is visibly CG. The head has a rigid outline, the smile arrives abruptly and the eyes lack convincing wet reflections. The lids close, but the movement lacks the subtle variation of a captured performance. Assess these next against authorized reference motion. The browser preview has less coherent hair and lighting than the film. Keep this work out of the live campus.

During verification, the local server did not support accurate seeks for a plain media URL. The review now fetches the small clip as a Blob. Frame stepping, jump controls, half speed, editor links, phone layout, the actor switch at frame 123, both packaged pages and ZIP integrity passed. The image and video files in the served studio and ZIP were compared against the branch.

## 70 · Quieter delivery and jaw release

[Compare the two seconds around “May”](cast.html#quiet). Source frames 96–143, 24 fps, 384 px per side. Left is the decoded b7f8101 reading. Right includes the later mouth geometry, weaker diffuse crease overlay, broader key and a new delivery. The camera and voice match. This comparison changes several variables. Use the geometry audit below to isolate the performance on the current rig.

The [quiet track](../../assets/character/quiet-track.json) covers the full licensed recording. Try character.html?take=quiet&actor=Reed&frame=115 and switch actors. Keep absolute jawOpen for imported capture. Use jawOffset to correct a local vowel without disabling automatic seals. The baked cheek and mouth keys take precedence over procedural expression controls. The source is still an estimated performance.

Run with the same HDR, Blender, Python environment and compiled filaments library as section 69, with the checkout served on localhost port 4173.

```sh
node tools/character/quiet-reading.mjs
node tools/character/mature-ui.cjs --quiet
node tools/character/cast-audit.cjs --mature --quiet
FILAMENTS_LIB=/workspace/hero/finish/filaments.so bash tools/character/quiet-proof.sh /dev/shm/quiet-proof
python tools/character/jaw-audit.py /dev/shm/quiet-proof/{audition,quiet}
node tools/character/cast-page.cjs
```

[Local movement](evidence/quiet-motion.json) compares the cf3ec68 rig with both deliveries. Largest per-frame corner displacement fell from 9.68 to 3.93 mm on the left and 8.93 to 3.35 on the right. The lower tooth centroid moved 1.91 mm into frame 113, down from 3.24. Both cameras show full lip coverage at 110–111. A small lateral leak remains at 109 and release begins at 112. The [encoded check](evidence/quiet-encoded.json) checks frame correspondence and voice alignment. The final export changed only slots 17–23 of the first quiet render, verified against the vertex caches, so those seven frames were rerendered. The script renders every slot from scratch.

The new take reads less like a forced smile but can look apprehensive. The eyes still feel fixed, the brows look sparse and the hair has a broad synthetic sheen. No viewer acceptance result. Keep the two-second shot separate from the earlier 7.75-second film.

## 71 · Performance blend and denser brows

The two-second proof uses 2ca0e95. The [704 px comparison](evidence/quiet-brows.jpg) uses that version on the left and 5dc1e29 on the right. To reproduce, use the quiet export from §70, change Cycles arguments to `704 16 0 1 1 tousled passes` and resolve the EXR with the same filaments settings. The extra brow layer is film-only. It follows the same UV root chart, brow density and graying controls. The gray material uses the last valid slot.

The [cast audit](evidence/quiet-audit.json) covers ten actors at fifty sampled frames each. The largest signed central gap at the sampled seals was −0.039 mm. The browser test switches Reed to Imani at frame 123, holds a 37% delivery mix and checks the saved performance. Use Performance & export → Quieter delivery. Moving to zero restores the original generated speech with the same gaze and neck curves. Returning to 100% restores the quieter take. Neither setting changes voice timing. The slider is offered on the quiet track. Run `node --test tools/character/test.mjs` and `node tools/character/mature-ui.cjs --quiet`.

## 72 · Ten actors, four matching film poses

[Open the synchronized portrait selector](cast.html#ensemble). Pick one frame for all ten, then open a portrait to edit that recipe at the same instant. Stills are 448 px Cycles renders, 8 samples each. The four columns are opening pose, M closure, vowel and blink. All use maturity 1 to stress the same rig. These are not ten guesses at chronological age.

Use f25aa90 for the rig and the browser server, with the §70 dependencies. Run the check from this review commit. The first caches predate the slider and use its identical 100% setting.

```sh
FILAMENTS_LIB=/workspace/hero/finish/filaments.so bash tools/character/quiet-cast.sh /dev/shm/quiet-cast
python tools/character/check-quiet-cast.py /dev/shm/quiet-cast
node tools/character/cast-page.cjs
```

The [image check](evidence/quiet-images.json) compares every decoded tile to the original render, and checks recipe, frame numbers and track. The automated page check exercises the four offsets and all forty edit links. Soren still reads young, Imani and Celia have a short crown and hanging sheet of hair, and the face texture leaves stubble even at zero. These frames preserve that baseline.

## 73 · Updated film and browser portraits

[Review four pairs](cast.html#retakes). The first row of each sheet uses §72. The second uses the revised rig. Set the same source frames on Imani, Celia, Mina or Soren. Compare the [WebGL captures](evidence/quiet-web.jpg) at 0 and 115. The film-only upper eyelid fold relaxes during closure. All eye-bearing tiers now converge at 0.90 m with an optical offset of 0.018 rad. Exported optics let the eye audit distinguish earlier takes. The shared skin chart suppresses dark embedded hairs when beard is below 17. Fine stubble is still visible above the lip.

Use separate output folders, with the old export from §72 under $old, then run the following from the revised checkout. Set CHARACTER_HDR and PYTHONPATH as above. Build the native library on an executable filesystem.

```sh
g++ -O3 -shared -fPIC -std=c++17 tools/character/filaments.cpp -o /tmp/curves.so
FILAMENTS_LIB=/tmp/curves.so bash tools/character/quiet-cast.sh "$new" 4 5 6 8
for i in 4 5 6 8; do
  montage "$old/$i/out"/000{0,1,2,3}.png "$new/$i/out"/000{0,1,2,3}.png -tile 4x2 -geometry +0+0 -quality 94 "$new/pair-$i.jpg"
done
python tools/character/guide-audit.py "$old/8" "$new/8" "$old/6" "$new/6"
node tools/character/quiet-web.cjs "$new/web" Celia Imani
node tools/character/cast-page.cjs
```

The long hair guides now sweep down from the crown and curl along the fall. This doubles ribbon segments for qualifying cuts on animated tiers. [Measurements](evidence/quiet-guides.json) use the exported curves. Imani’s median length rose from 66 to 362 mm. Three samples still tripped the approximate scalp flag. Celia’s median rose from 54 to 273 mm, with zero flagged samples. The test uses local planes, not collision certification. The first Imani pass showed an exposed proxy through the part. Hiding that proxy in Cycles removed the patch. The browser keeps thinner fill at the part. The curves still look too uniformly combed and shiny. Soren's upper lids change subtly and his age remains ambiguous.

For the retakes, the quiet curves used their original 100% mix and the study exports preceded the addition of the optics metadata. The latest WebGL ribbon width and part fill adjustments leave the Cycles guides unchanged. The scanline rasterizer matched two complete cached Imani projection fields exactly. The final conservative bounds and diagonal regression test passed in the 33-test Python suite. The 78-test JS run included the new skin, lid and hair tests. Neither suite evaluates photorealism.

## 74. Match the interactive camera and revisit the long hair

Start at [Celia in the varied cast](../../character.html?take=quiet&cast=ages&actor=Celia&frame=115) or [Reed in the older cast](../../character.html?take=quiet&actor=Reed&frame=115). The 95 mm button uses the film angle and a softer key. Front restores the head-on view. Soft light and direct sun remain separate. The interactive camera approximates the film framing on square canvases. The environment, shadow filtering and material models differ.

[Studio portraits](evidence/quiet-web.jpg) show Celia above Imani at 0 and 115 with maximum maturity. The browser now shades the swept locks as fibres, hides the proxy for full curls at density 60 and above, and samples 24 segments on those studio curls. Film exports retain their guide samples. Sparse styles still use the proxy. The first browser test without the proxy exposed sharp corners at the crown. Increasing sampling and reducing width helped. The centre part remains rigid, the shadow pass uses the original ribbon planes and the hairstyle can still read as a wig. The shader wraps direct diffuse light more on the red channel. The clean shave adds a chart-local colour correction to the stubble filter, preserving the lip region. Reed at beard 17 is outside that correction.

With the checkout served on localhost port 4173, run the following at the repository root.

```sh
node tools/character/quiet-web.cjs "$out" Reed Celia Imani
montage "$out"/{6,8}/{0,115}.jpg -tile 2x2 -geometry +0+0 -quality 94 "$out/web.jpg"
node tools/character/mature-ui.cjs
node tools/character/mature-ui.cjs --quiet
node tools/character/cast-phone.cjs "$out/phone.png"
node --test --test-concurrency=1 tools/character/*test*.mjs
```

The camera, light and retained-frame checks passed in Chromium for the two adult takes. The alternate age list uses ages.json and the same quiet track. Switching casts loads fresh recipes, so save individual changes first. Film validation at a4b62b7 accepts only the exact quiet performance or earlier approved takes. The adjustable blend in the editor supports export for review.

## 75 · Transfer the quieter take to the growth study

[All ten](evidence/quiet-range.jpg) at frame 115 use the 95 mm studio lens and the original age-study ordering. The first three use the younger growth presets. The remaining seven use continuous adult facial ageing. [Before and after](evidence/quiet-growth.jpg) holds pose and camera fixed. The top row is 961cfc0. I rejected a stronger cheek expansion that created a hard ridge below the eyes. The bottom row reduces contrast from the adult scan, changes the chin and cheek silhouette, and moves the lower face and both dental arches together. Age still reads poorly, particularly on Reed. The shared atlas, eyelid shape and hairlines remain conspicuous.

```sh
node tools/character/quiet-web.cjs "$out" --ages
montage "$out"/{0..9}/115.jpg -tile 5x2 -geometry +0+0 -quality 93 "$out/range.jpg"
montage "$old"/{0,1,2}/115.jpg "$out"/{0,1,2}/115.jpg -tile 3x2 -geometry +0+0 -quality 94 "$out/growth.jpg"
node tools/character/cast-audit.cjs --ages --quiet > "$out/audit.json"
node tools/character/mature-ui.cjs --quiet
node --test --test-concurrency=1 tools/character/*test*.mjs
```

The final capture reused the unchanged adult frames and refreshed Reed, Mina and Amara by appending their names to the capture command. [Geometry checks](evidence/quiet-age-audit.json) passed for ten presets, six blink samples and ten closures each. Lip centre overlap spans 0.039–0.418 mm at the sampled consonants. The vowel opens 9.317–10.759 mm. Maximum throat displacement in collar space varies from 1.660 to 4.232 mm with at most 0.026 mm at the base. These checks do not rule out visible interpenetration. The UI check transferred Imani at frame 123 with 37% articulation to the age study, keeping the camera and delivery. 77 JavaScript tests passed in the command above.

## 76 · Two sustained readings and an isolated vowel test

[Watch both takes at matching frames](cast.html#reading) or [open the quieter film](evidence/quiet-reading.mp4). Frame 50 through 235 inclusive, 384 × 384, 24 fps, five Cycles samples. This is an inspection render with licensed narration by Anders Lankford, estimated timing and authored motion. There is no facial capture or likeness of the speaker. [Credits](../../assets/character/NOTICE.md). The new export used 247e71c with the validator from a4b62b7. The earlier export is from b7f8101 (§§68–69). Camera position and audio clock agree, but lighting, skin, brows and lid geometry also changed. The comparison cannot isolate facial motion alone.

Serve the checkout on port 4173. Set CHARACTER_HDR and the Python dependencies as in §69. Use a new directory on a volume with space for EXR and hair passes. The scripts collect the commands run here, with the generated shared object and recipe stored inside the work directory. BROW_CACHE is optional and must point to the full previous export for the geometric comparison.

```sh
export OPENBLAS_NUM_THREADS=1
BROW_CACHE="$previous" bash tools/character/reading-proof.sh "$work"
bash tools/character/vowel-proof.sh "$work"
SMILE_CACHE="$previous" python -m unittest discover tools/character -p 'test_*.py'
node tools/character/cast-page.cjs
```

[Full motion report](evidence/quiet-reading-motion.json) measures the same source vertices on 186 frames. Maximum corner travel per frame fell from 9.68 to 3.93 mm on the left and from 8.93 to 3.35 mm on the right. The centre gap at the /m/ in May remains −0.063 mm. The jaw still snaps open on “befell” as the mouth changes from nearly closed to a dark oval. [Six-frame experiment](evidence/quiet-vowel.jpg) shows the published take on top. The alternate below shifts the peak one frame later. The largest adjacent change in vertical separation of source 5533 and 5517 drops from 6.42 to 3.52 mm across frames 82–87, with a 0.53 mm opening at 82 instead of 0.16 mm overlap. Upper incisors are more visible. Lower-lip contact with the teeth is unresolved. This separate experiment bakes lower lip motion at 48 Hz, preserves the original integer-frame values outside the window, and is excluded from the licensed film validator.

The [codec check](evidence/quiet-reading.json) found zero sample lag with correlation 0.999765. The [eye check](evidence/quiet-eyes.json) estimates both irises hidden at frames 66, 67, 123, 228 and 229. Visible dark-centre median error is 0.82 pixels. The largest projected pupil step is 2.06 pixels at 54. The pinhole projection does not judge convincing attention. [Nine samples](evidence/quiet-poses.jpg) show a stiff brow and upper lip, consistently rounded hair mass and a dark mouth interior. The gaze sometimes looks inward, skin still looks waxy, and there is little sense of age in Reed's face. This fails the live-action requirement. No human screening result is available.

## 77 · Optical axis and visible eye measurement

The far pupil in Reed’s 95 mm shot appeared too far inward even though the visual axis tracked the lens. The iris now uses an irregular collarette, radial fibre groups and a softer outer ring, with the same pigment recipe and 0.406 normalized pupil radius. The optical angle changed from 0.018 to 0.074 radians on both sides. The intended look direction and 0.9 m convergence target stay fixed. This is an artistic calibration on Reed. Other actors and camera angles still need viewer evaluation. The Cycles eye light is larger and brighter, so the comparison also changes illumination.

The new seat.py measures projected pupil displacement from the lid polygon centroid and optionally reads the Eye pass to measure coverage of the rendered eye. Positive offsets point toward the nose. Angles refer to the visual axis. Closed apertures have no usable centroid. Frame numbers refer to the original performance even for sparse exports. See the next section for the two render stages and evidence.

## 78 · Upper lid shading and paired retakes

[Watch the blink](cast.html#focus), [inspect the full portrait](evidence/quiet-eye.png) and [compare the three stages](evidence/quiet-eye-view.png). Original on top, gaze/iris/eye light in the middle, added diffuse lid shading below. The 24-frame [motion study](evidence/quiet-eye.mp4) at 512 px uses the middle version. It is the same quiet performance at frames 110–133 with the licensed voice (credits in assets/character/NOTICE.md). The 7.75 second film remains the earlier take. The studio and the final 768 px frame use the additional shading. Both calculate upper-lid distance in posed head space and filter the diffuse eye without darkening the wet reflection. Studio uses the adjacent reduced ring. [Reed, Soren and Imani](evidence/quiet-eye-web.jpg) show it on WebGL.

Save the current tools/character/eye-proof.sh outside the repo. Run these commands from the corresponding revision served at 4173, sharing the same absolute work directory. Use the Python environment, HDR and compiler from §§69 and 76. The script collects the commands used. The published old frame used the existing full cache and index 52 in place of the equivalent sparse slot 1.

```sh
# a5127f9
bash "$script" "$work" old
# 8b27a88
bash "$script" "$work" focus
# This revision
bash "$script" "$work" shade
node --test --test-concurrency=1 tools/character/*test*.mjs
SMILE_CACHE="$previous" python -m unittest discover tools/character -p 'test_*.py'
node tools/character/cast-audit.cjs --ages --quiet
node tools/character/cast-page.cjs
```

At frame 83 the screen-left offset fell from +3.44 to +2.46 pixels in the 384 px projection. Screen-right moved from +0.31 to −0.68. [Original](evidence/quiet-eye-original.json) and [revised](evidence/quiet-eye-focus.json) record both signed measurements. [Rendered coverage](evidence/quiet-eye-visible.json) drops from 54.7 and 1.1 square pixels at 122 to zero in both eyes at 123. The new crop reads less inward, but the sclera still appears flat and the lower rim too evenly pink. The 79 JS and 37 Python checks cover numerical and mechanical behaviour. There has been no human realism screening.

## 79 · Lip surface and skin contrast

[Earlier frame](evidence/quiet-skin-before.png) and [revised frame](evidence/quiet-skin-after.png) use 768 px, 16 samples, frame 52, the same 95 mm camera, Reed at maturity 1 with stubble 17, and the quiet take. The earlier film renderer and character are from 4f42e2c. [Checks](evidence/quiet-skin-check.json) found exact matches in face and garment vertices, head and object transforms, guide curves, hair offsets and performance on all eight exported poses. The change in the two atlas maps stays in the mouth region. The Cycles material and resolve affect all exposed skin.

The original furrows and glossy coat fell mostly inside the open mouth. The new grooves follow the upper and lower vermilion. Use Skin → Lip texture to vary their strength. The face UV pattern stays fixed through the motion. Wrinkles outside the mouth retain their previous random stream. Cycles additionally reduces subsurface weight from 0.39 to 0.31 and scale from 1.85 to 1.32 mm in the tousled look. Resolve recovers some detail from the visible pigment and relief passes. The cap on gain is −11.5% to +9.5%. Do not compare shots rendered with a different light as a material test.

Use the environment from §76 with the chosen revision served on 4173. For the old run, copy the latest skin-reading.sh and browser.cjs to a temporary checkout of 4f42e2c so the same software canvas switch is available. The original comparison used the previous packaged editor at port 3000 with STUDIO_URL and the film tools from that revision. Use separate output directories.

```sh
# First run on 4f42e2c with the two helper files above
bash tools/character/skin-reading.sh "$old" still
# Switch both checkout and local server to this branch
bash tools/character/skin-reading.sh "$new" still
python tools/character/skin-compare.py "$old/still" "$new/still" "$old/still-passes/0001.png" "$new/still-passes/0001.png"
bash tools/character/skin-reading.sh "$new" motion
node --test --test-concurrency=1 tools/character/*test*.mjs
SMILE_CACHE="$previous" python -m unittest discover tools/character -p 'test_*.py'
CHARACTER_CPU_CANVAS=1 node tools/character/lip-ui.cjs
CHARACTER_CPU_CANVAS=1 node tools/character/skin-test.cjs
```

Use CHARACTER_CPU_CANVAS=1 for comparable film bakes. Cloud Chromium spent over two minutes on accelerated atlas work without producing the first texture, then the page closed. The paired software-canvas exports took about 38 and 41 seconds while sharing the CPU. Accelerated and software rasterization can quantize differently. The extra detail makes the stubble conspicuous, especially beneath the lower lip. High-pass contrast includes both detail and noise. At this scale neither the numerical checks nor the more visible pores establish realism.

81 JS and 40 Python tests passed. The browser skin test found no lip changes outside the mask. The editor saved Reed at 97 and restored 60 via Undo, still on frame 115. After adding the slider, a fresh export at the default reproduced surface8 and surface9 byte for byte and the full comparison JSON matched.

## 80 · Head sheet and Humanoit review

[Avetis Zakharyan’s Humanoit](https://github.com/azakhary/humanoit/tree/b802c2a8429c640fa871c23e3491e76a5778f9f4) offers a useful character sheet export. We implemented the workflow independently with ND47’s existing actor, lens and renderer. No upstream code, assets, executables or service dependencies were added. This was a source review. [Licensing](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/LICENSES.md) covers original code and three named maps under MIT. Models, DNA and speech packages have separate terms.

* The [speech decoder](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/scripts/speech/metahuman.py) needs local MetaHuman models and a matching face map. Importing absolute jaw or closure curves into our player also overrides automatic lip seals. Keep the current contact tests for any future adapter.
* [Directional optical depth](https://github.com/azakhary/humanoit/blob/b802c2a8429c640fa871c23e3491e76a5778f9f4/src/hair-studio/locks/optics.js) is promising for dense WebGL curls. Cycles already traces the individual fibres. Applying a second baked shadow there risks darkening overlaps twice.
* In Face or Body, choose Performance & export → Save head sheet. Playback pauses. Four square WebGL views use the same time, 28° vertical field, 0.865 m radius and soft light. Angles are camera azimuths. Head turns in the take remain visible. Each export uses the active tier. Crowd is excluded.

Run `CHARACTER_CPU_CANVAS=1 node tools/character/head-sheet.cjs /tmp/Reed.png` against port 4173. [Reed at frame 115](evidence/quiet-sheet.png) passed the download, four distinct panels, dimensions, time, recipe, viewport and camera-state checks. The side view exposes a smooth jaw-to-throat junction. Dark patches remain in the rear groom. This sheet uses the interactive renderer.

## 81 · Surface motion review

[Drag the comparison](cast.html#surface) or [play the one-second retake](evidence/quiet-skin.mp4). Film changes in f89a2f0, §79 motion command, source frames 110–133, 512 square with 10 Cycles samples. ffprobe reports 24 H.264 frames and 1.000 seconds each of video and AAC. The first two frames show closed lips. The vowel opens by the sixth. The lids cover the eyes on frames 13–14, then reopen. Stubble is prominent under the mouth. The eyes and cheeks still have limited response to the vowel. The [longer quiet take](evidence/quiet-reading.mp4) predates these material changes. Neither take is tracked acting.

Repeat the sheet test with `CHARACTER_CPU_CANVAS=1 node tools/character/head-sheet.cjs /tmp/Imani.png Imani`. [Imani](evidence/quiet-sheet-imani.png) passed the same assertions at frame 115. The repeated spacing and width of the long curls are particularly visible in profile. Her crown exposes the underlying red-brown shell. Prioritize the spacing, part and coverage before tuning highlights.

`node tools/character/cast-page.cjs` and `node tools/character/age-study-test.cjs` passed on the checkout. Rebuilt with `node tools/character/package.cjs "$out" --review` after adding Imani. Verified ZIP integrity, compared quiet assets and editor modules byte for byte with the archive and server, then reran cast-page.cjs with STUDIO_URL=http://127.0.0.1:3000/. All eight videos played and the slider responded to keyboard and pointer input.

## 82 · Long curls on two heads

Baseline dd9c1ad. The previous guide field split Imani’s rear crown in two, exposing the tinted scalp in the WebGL rear view. Long curls now sweep back near the midline and vary pitch, onset, radius and lift across the scalp. The part has a small irregular edge. The existing Lock separation slider groups hanging hair as well as short combed cuts. No extra triangles or recipe fields. The film path consumes the same root and guide arrays as before.

Run the following from the checkout served on port 4173 with §76 film dependencies. Use separate output directories. To regenerate the earlier comparison, use the same script against dd9c1ad. The original earlier pass used the matching packaged editor on port 3000 with STUDIO_URL and its film tools from the checkout. The WebGL baseline is the §80–81 Imani export.

```sh
node --test tools/character/curls-test.mjs
bash tools/character/curl-study.sh "$new"
node tools/character/curl-compare.mjs "$old" "$new"
python tools/character/guide-audit.py "$old/8" "$new/8" "$old/6" "$new/6"
```

The new test counts distinct descending guides crossing a 40 mm wide central strip behind local Z −150 mm at heights 20 to 90 mm in 10 mm increments. The second measurement unwraps the tangent in the horizontal plane down the hanging section and reports the 10th, 50th and 90th percentiles of angular change per metre of drop. These measure concentration and variation. They cannot certify visible coverage or natural movement.

All 82 JS tests passed with `node --test --test-concurrency=1 tools/character/*test*.mjs`. On the canonical head the 90 mm plane went from 2 to 54 crossings for Imani and 0 to 53 for Celia. The fitted head has different coordinates. See the paired exports below for those measurements. The first trial improved the rear view while leaving a deep split and symmetrical front arches. The second reduced that lift and varied the part and peak location.

## 83 · Browser highlights and paired film review

The former WebGL shader shaded hanging ribbons with a light fixed in camera space. It now weights the fibre response by the active directional lights, widens the lobe and reduces the white specular response. Increasing the projected half width from 54% to 74% of the modeled ribbon width reduces gaps. The changes only affect the dense curtain shader. They leave the Cycles strand paths alone. This remains a strip approximation without directional strand self-shadowing.

`CHARACTER_CPU_CANVAS=1 node tools/character/curl-light.cjs` exercised a hemisphere alone, a moving directional key and the original key position in Chromium. Of 16,384 red-channel samples, 6,416 were lit with the hemisphere alone. Moving the key changed 6,130. Returning it changed zero against the first key position. This checks rendering and repeatability, not accuracy.

[Compare the four Cycles frames and the WebGL sheets](cast.html#curls). Film groom 1a9477a, shader 8a1bc98, earlier version dd9c1ad. The 512 px Cycles stills use 10 samples and frame 115 of the same quiet performance with maturity at 1. [Fitted heads](evidence/quiet-curl-check.json) list earlier then revised for each actor. Both runs matched every root, face and garment buffer, recipe, clip, hair offset and object transform at exported frames 0 and 115.

| Actor | Roots | Crossings at 90 mm | Median length, mm | Approximate scalp flags |
|---|---:|---:|---:|---:|
| Imani | 7,280 | 5 → 65 | 362.45 → 342.99 | 3 → 0 |
| Celia | 6,960 | 0 → 48 | 272.78 → 263.54 | 0 → 0 |

The strand paths are shorter with the same length setting. The recipe length is a styling input in cm, not a measured arclength constraint. See [guide audit](evidence/quiet-curl-clearance.json) in actor order, earlier then revised. The audit checks the nearest triangle plane after the first two path samples and misses intersections between samples. No viewer study or sustained motion evaluation of these curls yet.

The WebGL head sheet test passed on Imani. The wide exposed rear patch is reduced. Gaps, straight ribbon edges and bright streaks remain, especially around the crown and lower ends. Both film portraits still read as computer generated. Celia has broad parallel highlights and a stiff hairline. Imani retains paired temple arches even after the lift reduction. The eye and cheek poses in this study are unchanged.

`node tools/character/cast-page.cjs` decoded all six comparison images and passed on both port 4173 and the packaged review on port 3000. The age-study test, archive integrity and byte comparisons against the editor modules and quiet evidence passed.

## 84 · Story reading and editable word accents

Baseline 4ae8be8. This is a new human.v1 performance on the same authorized Anders Lankford recording. Phone timing is estimated. There is no recorded facial motion. The take incorporates the §76 “befell” jaw and lower lip experiment. Keys at 48 Hz shift the brows ahead of the vowel, delay compression of the cheeks on “May,” ease the left lower lid at “Guinevere,” lift the opposite brow on “knights” and release the frown before the blink after “warning.” These are acting choices. The eyes keep the earlier fixation and blink times. The delivery does not change absolute jaw or mouth closure ownership.

Serve the checkout on 4173 and use the §76 environment. The scripts need Python dependencies, the room HDR and the licensed face pack. BROW_CACHE is optional. It points at the *quiet* full export in this comparison. The new validator only accepts the exact checked-in story curves and original phone, transcript, time and voice values for this take.

```sh
export OPENBLAS_NUM_THREADS=1 CHARACTER_CPU_CANVAS=1
node tools/character/vowel-retake.mjs "$work/vowel.json"
node tools/character/story-reading.mjs "$work/vowel.json"
node --test tools/character/story-test.mjs
node tools/character/cast-audit.cjs --story --mature > "$work/audit.json"
READING_TAKE=story BROW_CACHE="$previous" bash tools/character/reading-proof.sh "$work/run" > "$work/film.log" 2>&1
```

The two story tests passed. They regenerate the asset, compare every 24 Hz sample of the automatic seals, tongue, gaze, neck and blink controls and verify that each expression adjustment stays inside its own time window. At 100% the curves match the checked-in take exactly. The isolated vowel proof previously excluded from the film validator still has no separate authorization as an arbitrary track file.

Completed inspection render inputs are cached in /dev/shm/acting. If the Blender process is interrupted, first check the existing log and running processes. Resume with the same environment and the same reading-proof.sh command followed by --resume. The render fingerprint rejects incompatible passes. Prior quiet export /dev/shm/may/speech. The new take is an inspection render at 384 px and five samples per frame.

## 85 · Editable story performance

[Open the word controls](../../character.html?take=story&actor=Reed&frame=80). Choose an actor and select a word to pause there. Each slider scales its brow, cheek and lid edits between the quieter curves at 0% and the authored ones at 100%, up to 150%. These controls leave the revised vowel motion in place. Restore accents returns all five to 100%. Save tracks bakes ordinary keyed controls, which replay without a mixer. Reimporting the resulting JSON restores the performance, without reconstructing the five sliders. The age-range link carries the selected frame and strengths. No wardrobe changes.

```sh
CHARACTER_CPU_CANVAS=1 node tools/character/story-ui.cjs /tmp/story.png
python tools/character/story-geometry.py "$previous" "$work/run/speech"
```

The UI check passed the frame jump, live edit, age-range link, download contents and reset. [Ten adult transfers](evidence/story-cast.json) sampled ten stop midpoints and six blinks per actor on the 16.745 s track. Maximum positive side gap across these stops was 0.047 mm. Center gaps were all ≤ 0. The largest center gap at the vowel across the ten was 10.741 mm and the smallest was 9.299 mm. These are local measurements, independent of image quality. [Reed comparison](evidence/story-geometry.json) uses the complete quiet and story bakes. The maximum center gap change per frame over 82–87 fell from 6.4184 to 3.5186 mm. Signed center, left and right gaps at 111 held at −0.0633, −0.125 and −0.125 mm. Peak brow displacement relative to the earlier delivery was 1.466 mm at 168 among the seven sampled frames. The skin bands measure the combined effect of all changed controls.

84 JS and 40 Python tests passed, including strict take identification. The older quiet film and the new take share the voice, poses and camera clock. The new render also includes later iris, lid and skin work. Only the export comparison isolates the local changes in the face. In the first six finished frames at 82–87 the upper teeth are visible earlier. Lower-lip contact with the teeth still needs visual work. The gaze sometimes looks inward.

## 86 · [Story in motion](cast.html#reading)

The §84 run completed at 8ca078b. [186 frames](evidence/story-reading.mp4) · [selected poses](evidence/story-poses.jpg) · [encode](evidence/story-reading.json) · [eye audit](evidence/story-eyes.json) · [motion](evidence/story-reading-motion.json). Audio correlation 0.999765 at lag zero verifies the recording survived encoding. It says nothing about the accuracy of the inferred phones. Over the full shot the largest center lip step is now 5.4421 mm at 183. The eye audit finds both pupils at least 75% exposed on 175 frames, with median dark-center error 0.61 px. Sample review shows closure and reopening around “May” and a blink near the end. The eyes still look fixed, the mouth interior goes dark and the temple light pulses on 134–135 even in the PNG sequence. This remains visibly synthetic. There has been no independent viewer test.

Run CHARACTER_CPU_CANVAS=1 node tools/character/cast-page.cjs against the 4173 checkout or set STUDIO_URL to the packaged server. Both passed including switching the three takes at a shared frame. The age-study-test.cjs check and review archive integrity check passed. Claude can adopt the three-way player with the story evidence directory entries and the §85 editor files. Other actors have geometry checks only for this delivery.

## 87 · Temporal hair lighting test

Starting at 778c41e with the §84 passes, run `bash tools/character/hair-light-proof.sh "$work/run" "$work/result"` in the same environment. [Inspection movie](evidence/story-light.mp4) · [temple at 132–137, original above](evidence/story-light.png) · [metrics](evidence/story-light.json). Compare around 3.5 seconds. The broad bright patches are less distracting. The hair still looks sculpted.

This optional finishing pass reprojects four neighbors using the head transform and Cycles depth. It limits corrections to well covered strands and rejects depth changes. Median tracked broad luminance change across 185 pairs fell from 4.795 to 1.489 code values. High-frequency standard deviation went from 5.862 to 5.866. These PNG measurements reward temporal averaging and cannot establish natural glints or individual strand fidelity. Watch for muted highlights on fast turns or hair moving independently. The film keeps the 186 frames and decoded audio SHA-256 of the original. The player retains the original as its default for comparisons. The full Python discovery run passed 41 tests with one skip, including two new checks for isolated frames, occlusion and detail preservation.

## 88 · Isolated “gave” study

One additional model review flagged dark oral interiors at 168–174 and 192–196 and a snap near 206. Run `CHARACTER_CPU_CANVAS=1 bash tools/character/fricative-proof.sh "$work/run"` after §84 with the same environment. [Original above, alternate below](evidence/story-fricative.png). Each row spans source frames 203–208. The fresh sparse export includes a camera reference at index zero. The alternate changes jaw opening and lower-lip lift inside 202–209, with all 48 Hz seal samples unchanged. The head-local vertical gaps between 5533 and 5517 in mm were 7.880, 9.784, 5.315, 1.195, 0.418, 4.030 and became 6.921, 7.970, 6.081, 3.093, 2.031, 4.173. Peak step dropped from 4.469 to 2.988 mm. Upper teeth stay visible through 206. Frame 207 still pulls down at the corners and front-to-back contact with the teeth is uncertain. Leave this out of the movie and canonical take pending a contact test. Next inspect incisor clearance against the lower lip, not just vertical separation between the lips.

## 89 · Upper incisors on “gave” (9dfbfc2)

[Quarter speed, original left](evidence/story-incisor.mp4) · [six frames, original above](evidence/story-incisor.png) · [Reed clearances](evidence/story-incisor-clearance.json) · [ten adult faces](evidence/story-incisor-cast.json).

The original lower lip appears to close against the upper lip. At 207 the mesh actually places the lower rim near the front of the incisors and above their cutting edges. The §88 jaw change alone still leaves both tips about 2.1 mm below the surface at their projected locations. The new human.v1 incisorContact channel (0–1) seats the inner rim relative to the posed crown, then checks the surface beneath both tips. It acts only on face0 in the film tier. The experimental track adds one curve to Story. Neither the published readings nor any old capture acquires a new gesture by default. Claude can adopt the three modules together and supply the channel explicitly. Other tiers retain their previous mouth shapes.

Use the §84 environment with the original reading, and §88 for the third set of geometry measurements. The memory-limited Cloud run used separate export, render and audit steps after two concurrent browser audits and Blender exhausted memory. Keep them serial.

```sh
node --test --test-concurrency=1 tools/character/*test*.mjs
bash tools/character/incisor-proof.sh "$work/run"
node tools/character/incisor-audit.cjs "$work/run/incisor.json" > "$work/cast.json"
python tools/character/incisor-clearance.py "$work/run/speech" "$work/run/fricative" "$work/run/incisor"
```

87 JS tests passed. Both measurements project vertically through source vertices 18074 and 18150 onto five rings of lower-lip triangles. Signed clearance is the tip height minus the highest surface at the same X and Z. Negative values flag possible overlap. This samples two tips and does not establish collision-free dentition. At 207 the independent Python bake check and browser face rig agree on 0.313 and 0.290 mm. The added flank correction for other identities did not engage on Reed’s contact frames. In the comparison the teeth remain visible at 206–207. The corners still pull down, and the partly open mouth looks stiff. The four-second silent loop repeats six poses at quarter speed. It cannot establish natural timing.

The ten-face audit uses the mature audition and nearest 24 Hz samples to the eight estimated F/V midpoints. Seven events gave 140 tip samples spanning −5.573 to −0.666 mm before and 0.050 to 0.582 mm after. At 108 the anticipated M closure suppresses the correction. All 20 tip samples remain negative there. Next inspect the transition from “of” to “May” in profile and reshape the inner rim independently of the outer seal. Check the whole lower lip against the crown through the transition before promoting this channel to a default.

## 90 · “Of May” transition (c50dbc7)

[With licensed audio](evidence/story-release-context.mp4) · [Quarter speed](evidence/story-release.mp4) · [Mesh section](evidence/story-release.svg) · [Nine frames](evidence/story-release.png)

Original on the left in both movies and above in the stills. The normal-speed comparison spans source frames 88–129 at 24 Hz and uses a nine-frame Cycles retake at 105–113 on the right. Outside that range the sides share the original source. Decoded audio had zero sample lag and correlation 0.9984 against the source at 44.1 kHz. Phone timing is estimated. The silent loop repeats the nine-frame comparison three times. These are local inspections. The default Story movie is unchanged.

For Claude, adopt performance.mjs, face.mjs and lips.mjs together. The optional delivery.releaseFricatives boolean adjusts the overlap of adjacent F/V and M/B/P gestures with a gap up to 15 ms. It preserves absolute jawOpen and mouthClose imports. Use the generated incisorContact track as well for the full-resolution inner-rim constraint. Other tiers share the timing only. The check uses mature audition recipes. Use the §84 environment and completed Story directory, with local service on 4173. Run serially.

```sh
bash tools/character/release-proof.sh "$work/run"
bash tools/character/release-check.sh "$work/run"
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character -p 'test_*.py'
```

[Original](evidence/story-release-original-oral.json) and [revised](evidence/story-release-exit-oral.json) face rig data contain one row for each of 17 half-frame steps on each of ten actors. Each row records triangle pairs crossing, signed center lip gap, lower rim Y and lower rim Z in head-local mm. The check uses both upper central incisor components and seven rings of skin triangles around the lower lip, testing segment intersections in both directions. Across the same 170 samples, poses with intersections fell from 100 to zero. This does not check continuous time, coplanar contact, every tooth or lip-on-lip compression. [Reed export](evidence/story-release-exit-profile.json) independently reproduces the integer-frame results. The cross section is at X = +2.5 mm. 89 JS tests passed. Python passed 43 with one skip.

The original V disappears into a tight frown. The revision shows the teeth until 108 and retains the M closure at 111. The lips still compress through one another slightly in the section at 110. Reed's lower rim advances 7.7 mm between 108 and 109. Review that speed and the lower-lip volume in oblique views before broad adoption. No viewer study or new sustained performance is claimed.

## 91 · Full Flow performance and eye editing (7e92557)

Use the §84 environment, the complete Story bake at "$work/run" and the local checkout server on 4173. Flow is a distinct portable JSON take. It smooths mouthRollLower at 48 Hz, uses explicit incisorContact curves and times the return to the M closure independently. The film rig extends the clearance check to the shoulders of F/V gestures. Only face0 has the dental patch. The other tiers sample the new performance without that constraint. A brief authored glance and slight lid descent span frames 154–166, just before “knights.” The neck, blink events, cheek accents, recording, text and phone clock are inherited from Story.

```sh
node tools/character/flow-track.mjs "$work/check-flow.json"
cmp "$work/check-flow.json" assets/character/flow-track.json
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character -p 'test_*.py'
READING_TAKE=flow node tools/character/story-ui.cjs "$work/flow-browser.png"
node tools/character/story-ui.cjs
bash tools/character/flow-proof.sh "$work/run" "$work/flow-rebuild"
python tools/character/flow-motion.py "$work/run/speech" "$work/flow-rebuild/speech"
node tools/character/reading-motion.cjs assets/character/flow-track.json > "$work/travel.json"
python tools/character/cast-travel.py "$work/travel.json"
```

The UI checks passed on both tracks, including the live 4° horizontal correction, undo, saved 3° adjustment, word accents and cast links. Absolute gaze tracks used to override edits in the eye panel. The new optional delivery.eyeAdjustments layer runs after absolute channels. See CONTRACT.md. The original eyeKeys are still used by procedural takes. Keep flow-track.json with quiet-track.json and the existing mixer. Launch character.html?take=flow&actor=Reed&frame=159. WebGL opens at film resolution with its own materials. The Cycles take is an offline inspection render. JS passed all 92 tests. Python passed 43 and skipped one.

## 92 · Flow review and delivery

[Watch Flow](evidence/flow-reading.mp4) or [switch among four readings](cast.html#reading). Reed, frames 50–235 inclusive, 384 square, 24 fps, 7.75 s. Licensed speech drives the clock. Facial acting and glance are authored with estimated phone timings. [Render record](evidence/flow-reading.json) and [poses](evidence/flow-poses.jpg). For the incremental build, 119 identical frames came from Story and 67 were rendered for Flow, including 18 retraced after extending clearance. The §91 rebuild writes light/story-light.mp4 under the new output directory.

[Lower lip](evidence/flow-lips.png) and [geometry](evidence/flow-motion.json). For Reed the two central upper incisors intersected the tested lower lip patch in 16 Story frames and zero Flow frames at 24 Hz. Peak sagittal step fell from 6.823 to 5.724 mm. [Ten actors](evidence/flow-cast.json) measures 3D travel only. Soren still moves 7.281 mm in one frame at 110. Check that transition before broadening this fix. [Eyes](evidence/flow-eyes.json) and [glance](evidence/flow-glance.png). Both irises disappear in five frames. The encoded glance around 4.5 s reads as a short look to screen right, with little change in cheek tension. The same narrow band of teeth recurs across sounds and the mouth interior is very dark. [Hair stability](evidence/flow-light.json) measures temporal changes. The face still reads as digital. No blinded live-action evaluation or captured facial reference yet.

With the §91 server running, run CHARACTER_CPU_CANVAS=1 node tools/character/cast-page.cjs and node tools/character/age-study-test.cjs. Build with node tools/character/package.cjs "$work/studio" --review and serve the output on 3000. Repeat the first test with STUDIO_URL=http://127.0.0.1:3000/ and CHARACTER_CPU_CANVAS=1. Both cast checks and the age study passed. Verified the ZIP integrity and compared the served and archived Flow files byte for byte with this checkout.

## 93 · Soren releases the V (5922521)

[Compare five poses](cast.html#releaseStudy) · [Raw Cycles crops](evidence/soren-release.png) · [Ten-actor region check](evidence/soren-release.json). Original above, revised below, 108 through 110 in half-frame steps. Soren has more than 5 mm of exposed upper incisor at this angle in head space. The old solver held the rim low while it retracted, then pushed it to closure in a single 48 Hz sample. The solver now uses the upper rim to measure exposure and advances the lower rim by up to 2.5 mm during release. The estimated lead starts 40 ms before the stop. It is confined to adjacent F/V into B/M/P on tracks with the release option and incisor contacts. The film mesh drives both the editor and Cycles. No identity names enter the solver. The old speech and performance JSON stay unchanged.

Use the §91 environment and two local servers, with the 797c7d8 studio at 3000 and the current checkout at 4173. Keep Blender and Chromium sequential on this 8 GiB machine. The first overlapping run exhausted memory. Pass the §84 Story speech cache as argument two. The script collects the individual export, render and audit commands used here. In this run the baseline oral cache came from §91. Verify both servers before replacing the baseline distribution.

```sh
export BEFORE=http://127.0.0.1:3000/character.html
export STUDIO_URL=http://127.0.0.1:4173/character.html
bash tools/character/soren-proof.sh "$work/soren-study" "$work/run/speech"
node tools/character/reading-motion.cjs assets/character/flow-track.json >"$work/current-motion.json"
python tools/character/cast-travel.py "$work/current-motion.json"
node --test --test-concurrency=1 tools/character/*test*.mjs
node tools/character/cast-page.cjs
```

All 94 JS tests passed. At 48 Hz the peak step of vertex 5517 over frames 105–113 went from 6.477 to 3.906 mm for Soren. Only samples 108.5 and 109 changed. The other nine oral caches matched byte for byte. Zero central-incisor patch crossings across 170 sampled poses. All ten M gaps at 111 stayed within 0.2 mm. This checks a single transition. The raw 12-sample crops have visible noise and omit the final skin, hair and lens processing.

At 24 Hz the Soren peak in “of May” fell from 7.281 to 4.632 mm. The largest remaining step in his full reading is 6.911 mm at frame 79. The middle crop shows earlier coverage of the teeth but the corners still look stiff. The cast page includes a five-position slider. Local and packaged Playwright checks passed, including the mobile layout. ZIP integrity and byte comparisons passed. The Reed movie and its historical flow-cast.json remain at the §92 revision.

## 94 · Smile on “Queen Guinevere” (5fdbac5)

[Watch the reading](evidence/warmth-reading.mp4) · [Compare Flow above Smile](evidence/warmth.png) · [Edit at 136](../../character.html?take=flow&warmth=100&actor=Reed&frame=136). This is a direction choice for a fictional reader recalling a familiar name. The left mouth corner leads, with delayed lift in the cheeks and lower lids. Lip rounding and incisor contact limit the smile on W and V. The Flow editor defaults to zero added smile. Set Smile from 0 to 150%, seek with its button or return to the original with Restore accents. The selected value travels with the age-range link. Save tracks bakes ordinary 48 Hz human.v1 curves including the other five accent controls. The saved result plays independently of the editor. An imported baked take does not retain separate mixer controls.

Use the §91 environment, the complete Flow proof at "$work/flow" and a new output name. Run these sequentially on the 8 GiB machine. Keep at least 350 MiB free for temporary passes. The script uses the Flow head transforms for temporal hair filtering after checking them against each sparse pose. The source frames are 50–235. The 29 replacements cover 125–153. All other frames reuse the Flow render passes. The licensed audio stream is copied unchanged.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
bash tools/character/warmth-proof.sh "$work/flow" "$work/warm" "$work/run/reed.json" "$work/run/quiet.so"
node tools/character/warmth-audit.cjs "$work/warm.json" >"$work/warmth-motion.json"
bash tools/character/warmth-cast.sh "$work/warm" "$work/run/quiet.so"
READING_TAKE=flow node tools/character/story-ui.cjs
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character -p 'test_*.py'
node tools/character/cast-page.cjs
```

The delivered clip is warm/take/light/story-light.mp4. The sheet warm/warmth.png compares four pairs. During this run the sparse export, Blender and filament commands ran individually before the script resumed at the assembly step. The head and collision check ran separately. [Reed’s dental check](evidence/warmth-contact.json) found no central upper incisor crossings of the sampled lower lip patch on these 29 poses. [Ten-actor check](evidence/warmth-motion.json) compares 6 pairs per person. At 136 the left mouth corner moved up 4.56–4.67 mm across the cast and the right 3.70–3.79 mm relative to Flow, measured in scaled local coordinates. The entire face buffer matched Flow at both boundaries, 124 and 154. This does not establish natural acting or speech synchronization. A separate Sol review preferred the lower row for warmth but flagged how little the gaze, head and brows respond. This is an automated still review. Human evaluation remains outstanding.

[Three actors at matched times](evidence/warmth-cast.png) shows Reed, Imani and Soren at 124, 136 and 154 before temporal hair filtering. The middle pose reads differently on Soren. His left central lid gap goes from 7.34 to 5.91 mm while Imani goes from 9.32 to 7.89 mm. Each lidGapMm pair is [Flow, Smile] at the same instant. It measures local opening at the upper lid centre rather than projected pupil coverage. Check projected pupil visibility before changing the cue. Imani’s hair part also looks sharp and rigid. Full motion evidence here is limited to Reed.

JS passed all 95 tests. A comparison at the curve boundary initially failed on a 1.1e-16 interpolation difference. The test now allows 1e-12 for sampled values outside the cue. Authored keys and full face buffers at both endpoints still use exact comparisons. Python passed 43 with one skip. Flow editor checks covered interaction with another accent, gaze editing, the cast link, saved tracks and reset. Both audio streams produced the same FFmpeg packet hash.
Local and packaged cast checks passed, including switching between all five synced readings and opening the corresponding editor settings. Verified ZIP integrity and compared served and archived Smile evidence and editor modules byte for byte.

## 95 · Looking back to the listener (9e26cd3)

[Reed in motion](evidence/attention-reading.mp4) · [Smile left, Look back right](evidence/attention-comparison.mp4) · [Matched poses](evidence/attention.jpg) · [Adjust the dip](../../character.html?take=flow&actor=Reed&frame=128&warmth=100&attention=100). The actor glances down during the existing blink. His head begins to follow two frames later. The eyes return while the head is still moving, then the actor lifts one brow more than the other. I chose this direction to see if the earlier smile could read as recollection. The voice is still the same licensed reading. The gesture is authored.

Smile and Look back are independent 0–150% controls. Set both to 100% to match this film. The original Flow has both at zero. The mixer rebuilds the overlays on each word edit so that proportions do not depend on editing order. Save tracks exports the curves, including head, lids and gaze. The eye editor adds its corrections last. Imported baked curves need no mixer at playback. Use the age-range link to keep the settings at the current frame. The live campus is unchanged.

Use the §91 checkout server, Python dependencies and CHARACTER_HDR. The first two directories below are the full §91 Flow proof and sparse §94 Smile proof. Keep their calibration frames and original passes. The new work directory should not exist yet. Run Blender separately from other large jobs on this Cloud host.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
bash tools/character/attention-proof.sh "$work/flow" "$work/warm" "$work/attention" "$work/run/reed.json" "$work/run/quiet.so"
node --test --test-concurrency=1 tools/character/*test*.mjs
READING_TAKE=flow node tools/character/story-ui.cjs
python -m unittest discover -s tools/character -p 'test_*.py'
node tools/character/cast-page.cjs
```

This run used the export, Cycles and filament commands separately, then resumed with --resume as argument six. The film is attention/take/light/story-light.mp4. The side-by-side file is attention/comparison.mp4. Use the original input directories for further retakes. The generated take/speech/scene.json only contains the matrices used by hair_light.py. Its head transforms follow the sparse retake for frames 121–161 and the full take elsewhere. The extra frames cover the hair simulation’s 42-step history at 90 Hz. The camera, speech timing and word controls are shared. The five pairs in attention.jpg are frames 126, 128, 131, 136 and 143 before the temporal hair filter.

[Eye measurements](evidence/attention-eyes.json) · [Assembly](evidence/attention-assembly.json). On frame 128 Reed’s average gaze deviation from the lens rises from 7.43° in Smile to 13.18° in Look back. Both eyes return within 2° on frame 132, 167 ms later. The head continues turning from −1.33° yaw to +1.59° by frame 136. Both pupils remain at least 75% visible on 28 of the 29 sampled frames per take. These estimates use posed geometry. They cannot establish perceived eye contact. No central incisor intersections with the tested lip patches were detected in the 41 replacement frames. The last hair sample matched Flow within 4e−15 m. The other 145 frames reuse Flow. Both 24 fps movies run 7.75 seconds and retain the identical compressed Smile audio stream.

The finished comparison shows the clearest change near 3.27 seconds. An independent agent reviewing unlabeled poses slightly preferred the second reading for its glance and return. The upper face still feels stiff, the cheeks look waxy and the mouth lacks convincing soft tissue movement. No human viewer test yet. Test a higher resolution crop of the eyelid margins, cornea and cheek highlights in matched lighting before adding more gestures.

96 JavaScript checks passed. Python passed 43 with one skip. Flow editing and the cast page passed browser tests. The packaged cast page also passed. The ZIP passed integrity checks and its changed assets matched the checkout and the preview byte for byte.

## 96 · Eye surfaces and upper lashes (c0f0da9)

[Matched crops](evidence/sclera-pair.png) · [Guided film resolve](evidence/sclera-film.png) · [Browser sample](evidence/sclera-web.jpg) · [Lash measurements](evidence/sclera-check.json)

At 136 in Look back, the original §95 pose is on top, the new one below. Both use a fixed 768 × 384 sensor crop of a 1920 square render at 24 samples with the same display-space OIDN pass. Face and garment buffers at that instant, the recipe and frame transforms matched exactly across exports. The separate EXR study adds the existing normal and albedo guides, skin detail and 5% raw signal. Compare like processing when assessing the material change. The browser sample shows age-study Reed, Imani and Soren at 115 on Quiet. These are different recipes and a different take from the paired film still. §95 movies still use the previous surfaces.

Use §91 dependencies and checkout server. Set CHARACTER_HDR to the same room environment. Run Blender in isolation on this Cloud host. A render alongside the JS tests hit the memory limit. The serialized retry succeeded.

```sh
bash tools/character/sclera-proof.sh "$work/eye-study"
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character -p 'test_*.py'
```

The run used the individual commands in the script. For the original use the §95 attention cache, the §95 renderer with only the eyes crop from c0f0da9, indices 16 17 1 and the same 1920 24 tousled eyes arguments. Denoise the PNG with denoise.py. Stack its 0016.png with eye-study/clean/0003.png vertically. Use eye-study/resolved/0003.png for the standalone film crop.

Film and studio now use paired 512 square sRGB multiplier maps. Both eyes use local XY in a 30.46 mm square to register vessels to the same rotating surface as the iris. The maps are deterministic and shared across identities. The browser caches two source canvases and gives each actor its own disposable textures. No extra maps on gameplay or mobile. Keep the Cycles base tint when multiplying the new texture. In film the upper shafts curl progressively away from the lid. The check verifies both exported UV sets and maps, plus segment lengths on closure, downward glance and return. Median upper tip displacement along head Y was −2.536, +1.151 and +1.530 mm respectively.

Results at c0f0da9. 98 JS tests passed, 43 Python tests passed and one skipped. The three browser portraits completed. An independent agent slightly favored the original crop. I can see more upper lash tips and the guided resolve preserves finer cheek relief, though the change to the sclera is subtle. Iris streaks repeat and lower lashes appear in regular groups. This is inconclusive for realism. No human test. Reproduce the above at c0f0da9 to retain that iris and lash set.

## 97 · Paired irises (e88ad5e)

[Same lighting and guided resolve](evidence/iris97.png) · [Three browser portraits](evidence/iris97-web.jpg)

Top is §96. Bottom is e88ad5e. Run §96 in each revision with distinct work directories. Stack the two resolved/0003.png files with ImageMagick convert -append. I ran the export, checker, EXR render, resolve and browser commands individually for this revision. The optional plain PNG render was omitted. In both exports scene.json, face.bin and outfit.bin matched byte for byte. Only the two iris PNGs changed among the source textures. Their hashes were identical to one another in §96 and unique in §97. The lash geometry is generated during Cycles rendering.

Studio and film derive each pattern from the recipe identity and eye side. The age slider, name and iris color leave that seed alone. The test checks 20 seeds across the ten identities and a fixed central pupil. The iris has a less saturated pigment and a softer edge. Gameplay keeps one shared iris per actor and the cheaper mobile representation is unchanged. In film the lower lashes have more variation in length, angle and thickness. The follicles are unchanged.

I see a slight reduction in the regularity of the lower lashes. An independent agent marginally preferred the lower row for the less vivid green. The same dark rim, clustered glints and glassy stare remain obvious. Neither still comparison establishes live action or a change in perceived eye contact. No updated movie or human screening in §96–97. Next test a corneal surface with a separate iris plane and inspect pupil foreshortening and reflection through motion. Keep the existing pose, lens and lighting for comparison.

99 JS tests passed. Python passed 43 with one skip. Reed, Imani and Soren rendered in WebGL. ZIP integrity passed. Both sets of evidence and all three changed browser modules matched the checkout in the ZIP and on the preview server.

## 98 · Corneal refraction (5c3fe17)

[Compare the stills](evidence/chamber.png) · [Watch the blink and glance](cast.html#chamber) · [Measurements](evidence/chamber.json)

The upper crop uses §97. The lower one uses the optional Cycles chamber flag with tousled. Reed’s eyelid contact shell retains its original shape. Its optical normals use an 8.1 mm radius. Rays cross a single 1.336 interface to a pigment plane 2.85 mm behind the apex. An open sclera surrounds it. Snell’s law maps the frontal pupil back to the original size. The shell passes shadow rays directly to avoid noisy caustics. This is an approximation. The browser and previous readings remain unchanged.

Run `bash tools/character/chamber-proof.sh "$work/chamber"` with the §96 setup and a new work directory. For this run I used the individual commands, reusing §97 frame 136 and its cache for the 1920 sensor stills. Motion used §95’s 41-frame cache with §97 meshes and maps. I verified the recipe and matching frame matrices, face and garment buffers at 0, 123, 128 and 136 before rendering indices 1–24. Keep the large jobs serial. The stills use 24 samples. Motion uses eight and a 960 px sensor. Both use the same AgX look and guided resolve with 5% raw signal. The silent movie plays 121–144 at 24 fps, then repeats at one-third speed.

On 20 well-exposed poses the median error between the dark patch and the projected original cap centre fell from 1.48 to 1.08 px. The change in the four brightest pixels near that centre rose at the 95th percentile from 13.5 to 62.56 display levels. It reached 84 in the chamber. The measures include lashes, moving lids and sampling noise. They do not establish perceived gaze. An agent preferred the refracted still. The motion has intermittently weak or sparkling highlights. Keep this mode experimental. Python passed 48 with one skip. No human screening or new sustained speech film.

## 99 · Sampling the reflection separately (b1c2796)

[Three readings of the same blink](cast.html#chamber) · [Silent movie](evidence/paired.mp4) · [Coated and two-pass measurements](evidence/paired.json) · [Earlier two-row movie](evidence/chamber.mp4)

The top row uses the §97 coated iris. The middle uses §98 glass. The bottom samples reflection and transmission in separate renders. Both use the same 8 samples per pixel, camera and shutter, so this costs 16 camera samples in total. Fresnel weighting is applied once per lobe. The reflection pass uses black camera-facing surfaces elsewhere, while secondary rays can still see the scene. Eyelids and lashes occlude the glint. The resolve checks the reflected energy against the visible eye pass and adds the two linear images before AgX and denoising. It requires matching poses and camera sampling. The new mode disables adaptive sampling for paired renders to preserve coverage.

Run `bash tools/character/reflection-proof.sh "$work/chamber"` after §98. I ran the two Blender commands on the same §98 motion cache and invoked reflection-review.sh directly with those PNG and EXR directories. Keep the reflection and transmission inputs separate. Frame 1 is source 121, frame 24 is 144. The reflection layer was black at 123 and 124. The two rows in the high resolution still remain §97 and §98.

| 24 cropped frames | Peak brightness step, p95 / max | Dark centre error, median / p95 | Cloud render loop |
|---|---|---|---|
| Coated | 13.50 / 16.50 | 1.48 / 4.04 px | 169 s |
| Glass | 62.56 / 84.00 | 1.08 / 2.00 px | 158 s |
| Paired | 17.81 / 20.25 | 1.34 / 4.65 px | 90 + 206 s |

These wall times sum the logged Cycles frame loops on two Cloud CPU threads, excluding setup and resolve. Runs occurred at different times with variable load. Brightness uses the mean of four bright pixels in display space on a 0–255 scale. The dark patch can shift beneath a moving glint and cannot establish true gaze. An agent narrowly preferred the bottom row in three unlabeled poses. Paired reflections were steadier than the single glass pass but the original coat remains competitive at lower cost. Keep both chamber options experimental. Prioritize the upper lid, lower lid and cheek deformation together in a full face view. No change to the browser renderer, campus or sustained film.

Python passed 50 with one skip. ZIP integrity and byte comparisons passed for the cast page, evidence and served copies. Packaged Playwright checks passed for the 384 × 576 replay, 768 × 768 still, player controls, ten cast links and narrow layout.

## 100 · Smile around eyes (9ba1fc9)

[Adjust Reed at 136](../../character.html?take=flow&actor=Reed&frame=136&warmth=100&attention=100&edit=eyeSmile) · [Compare in motion](cast.html#orbit) · [Paired frames](evidence/orbit.jpg) · [Age-cast audit](evidence/orbit.json)

The Face slider eyeSmile scales an extra response around the eye on the film and studio meshes. It leaves the original cheek and mouth controls alone. It reads the left and right cheek raiser, cheek squint and smile curves separately. The upper cheek bunches under the lower lid, the tissue above the upper crease descends, and the outer corner compresses. Closure fades the additional displacement. The UV chart fixes these regions to the same skin across actors. No changes to contact landmarks, vocal timing, shader or light. Game and mobile keep the underlying performance. The new recipe field spans 0–100. Missing values resolve to zero. I started the two cast lists at each actor’s existing cheekDetail value. Both fields can then change independently. Moving the slider reuses the head and body rig.

Use §96 dependencies, the checkout server on 4173 and the same HDR. Keep Blender separate from the browser audits on this CPU host. The following script uses fresh exports and requires a new path.

```sh
bash tools/character/orbit-proof.sh "$work/orbit"
node --test --test-concurrency=1 tools/character/*test*.mjs
node tools/character/cast-page.cjs
```

This run used the individual commands. The enabled Reed cache came from the first wiring of the response to cheekDetail at 95 before it became a separate field. For the zero response control I substituted the first 25 head poses of the §95 cache, including frame zero for calibration, under the exact same new textures and camera. Both renders use coated eyes, the same 384 px lens framing, five samples and filament settings. Frames 121–144 play at 24 fps with the licensed Anders Lankford voice, followed by a silent replay at one-third speed. The estimated facial cues and added smile remain authored. The clip is a one-second diagnostic. The sustained movie remains §95.

The real editor at 9ba1fc9 changed Reed, Imani and Soren in place and restored the original coordinates exactly with Undo. Reed’s download kept cheekDetail when eyeSmile went to zero. At 136 both editor states match the corresponding Cycles input vertex for vertex. At 123 the two Cycles images match byte for byte. The separate geometry audit uses ages.json (including child Reed, distinct from the adult in the movie). Across ten actors × two tiers × six frames, no previously oriented skin triangle reversed or collapsed relative to baseline, positions stayed finite and a forced bilateral blink removed the extra response exactly. This does not test self-intersections.

At movie size the response is hard to spot. Reed’s cheeks and mouth still look posed together. The control is usable but this does not demonstrate natural acting. The saved WebGL portraits predate §101. Running the same script on the newer checkout uses strand lashes instead.

## 101 · WebGL film lashes (b479787)

[Compare the blink](cast.html#lashes) · [Guide agreement](evidence/lash-parity.json)

Run `bash tools/character/lash-proof.sh "$work/orbit"` after §100 with the same server. Here I ran the component commands with the original enabled cache at /workspace/orbit100, the attention track and /workspace/lash101 as the screenshot directory. The generator writes assets/character/lash-guides.json from the film attachments. The browser loads it and lashes.mjs only on the film mesh. Bind once at time zero, keep segment lengths and move 336 tapered line strips with the head. Hiding the previous material keeps the export indices stable. Other tiers retain their existing geometry.

The Python and JS paths agreed to within 7.46e-9 metres per coordinate over 50,400 points in 25 poses on Reed. This tests the paths, not shading. The matched WebGL views at 123, 128 and 136 show the broad dark bands disappearing on closure and reopening. Lower lashes are too regular, and a single pixel line has camera-dependent thickness. Cycles already used the guides. Its image is unchanged by this patch. No human viewer evaluation yet.

All 105 JavaScript tests passed. The packaged cast page passed Playwright playback, image decoding, response switching, cast links and narrow layout checks. ZIP integrity and byte comparisons against the served files passed for all changed runtime and review files.

## 102 · A jaw lead on “Queen” (810d2d2)

[Watch Reed](cast.html?reading=diction#reading) · [Compare one second and its silent slow replay](cast.html#diction) · [Edit the vowel](../../character.html?take=flow&warmth=100&attention=100&diction=100&eyeSmile=0&actor=Reed&frame=134) · [Ten adults](evidence/diction.json) · [Retake checks](evidence/diction-assembly.json)

Use Upper lip under Story accents on the Flow reading. At zero the original track is recovered, including the original number of sparse jaw keys. At 100 the jaw starts to open ahead of the upper lip, with a smaller second lip movement and a slightly later release on the right. The mixer rebuilds this layer after Smile and word edits because Smile also drives the upper lip. Save tracks bakes the result into ordinary human.v1 channels. The optional eyeSmile=0 URL parameter matches the eye settings from §95. Actor recipes remain unchanged on disk. No changes to campus or automatic lip sync.

A stronger test with nose movement bared the teeth and pinched the nose. I discarded it after still review, including a second agent's review. The next attempt edited only existing keys. The actual Flow jaw curve has 38 keys and ends before “Queen”, so there was no jaw motion added. The editor test caught this. The new layer appends twelve keys on the 48 Hz timebase with neutral endpoints. The tests now check sampled jaw angle control values and a downloaded key by time. Those values are normalized controls, not degrees.

Use the §95 attention directory with original EXR passes and light/frames, the checkout server on 4173, the same HDR and §96 dependencies. Keep the renderer separate from tests on this 8 GiB host. The assembly checks the actor, transforms, hair motion, outfit coordinates, frame indices, changed face poses and Reed’s sampled central incisor patch. It recomputes temporal hair lighting within two frames of each replacement. On this host I ran the component commands with /workspace/diction102/film and /dev/shm/acting/show102 as separate scratch locations.

```sh
bash tools/character/diction-proof.sh "$work/attention" "$work/diction"
node --test --test-concurrency=1 tools/character/*test*.mjs
READING_TAKE=flow node tools/character/story-ui.cjs
node tools/character/cast-page.cjs
```

The audition cast audit compares 24 times per person. At frame 134 Reed’s vertical lip gap changes from 5.6465 to 8.6408 mm. At 135 the change in upper lip height relative to the incisor tips ranges from 1.36 to 1.39 mm across ten adults. The exposure number is a vertical landmark offset. It does not measure visible enamel in the camera image. The dialogue remains the licensed reading by Anders Lankford. The performance timings are estimated. All 106 JavaScript tests passed.

The new reading replaces frames 131–138 and 140–142. Both movies run 186 frames over 7.75 seconds at 24 fps. The AAC payload hashes match. No sampled central incisor crossings on the 24 Reed poses. The live editor passed seek, slider edits, switching cast links, track download including the 134 jaw key, and reset. The packaged review passed all take switches, playback and phone layout. ZIP integrity passed and 11 updated files matched the served copies.

The revised opening is clearer in the three matched poses. A separate agent reviewing those and the twelve decoded consecutive mouth crops slightly preferred the new sequence. The teeth still form an even strip and the upper lip and cheeks linger while the jaw moves. This does not establish convincing timing or live-action quality. Human evaluation remains open.

## 103 · Enamel shade (4817085)

[WebGL at frame 135](evidence/dental-web.png) · [Four matched Cycles poses](evidence/dental.jpg) · [Edit shade](../../character.html?take=flow&actor=Reed&frame=135&warmth=100&attention=100&diction=100&eyeSmile=0&dentalShade=100&edit=dentalShade)

The optional Face control dentalShade runs from 0 to 100. Zero reproduces the earlier look. Film and Studio WebGL recompute the individual teeth in the existing colour buffer. Tousled Cycles reads the same saved value. It uses its own material and worn edge profile. The relative change in linear RGB uses the same crown order and coefficients. A thinner edge gets less yellow than the thicker enamel near the gum. Central incisors darken less than canines. The control is an artistic adjustment. There is no clinical shade calibration. Lower tiers and eyelid, skin and lip positions are unchanged.

The 4817085 browser study compared 100 and 0, retained the same head, checked identical positions, saved the edited recipe and matched the first screenshot exactly after Undo. The WebGL pair shows zero on the left. Cycles uses identical exported geometry with only the recipe field changed. Zero is on top. The effect is easiest to see in the side teeth. Shading by itself did little to change the shape of the smile.

## 104 · Round incisor corners (a83cdf9)

[Motion and stills](cast.html#crowns) · [Edit Reed](../../character.html?take=flow&actor=Reed&frame=135&warmth=100&attention=100&diction=100&eyeSmile=0&dentalShade=100&crownRound=100&edit=crownRound) · [Film checks](evidence/incisors.json)

The second Face control crownRound trims the four upper incisor corners toward the gum, more strongly toward the outside of each crown. The mask comes from the welded dental arch and local tooth dimensions on the Film and Studio meshes. Apply it after lip contact on each new pose. The exporter bakes the same offset into the shared head geometry. Avoid applying it twice in a renderer. Both new fields default to zero for existing characters. The sliders are independent and edits reuse the existing rig. No campus changes.

Use §102’s sparse export with its original voice and calibration, the checkout server on 4173, §96 dependencies and the same HDR. On the CPU host keep the large Cycles renders separate from browser and test jobs.

```sh
bash tools/character/dental-proof.sh "$work/diction/film" "$work/shade"
bash tools/character/crown-proof.sh "$work/diction/film" "$work/shade" "$work/round"
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character
node tools/character/cast-page.cjs
```

I ran the component commands with /workspace/diction102/film, /dev/shm/acting/teeth103 and /workspace/crown104. The actual exported poses are frame 0 and 121–144. Only upward displacement on enamel was observed. At the maximum setting 94 distinct source vertices moved by up to 0.7771 mm locally. Minimum triangle normal dot products relative to the original were 0.968 before and 0.981 after the existing film wear correction. Neither central tip (18074 and 18150) moved. There was no detected intersection of the sampled central crowns and lower lip patch in the 24 speaking poses. The audit does not rule out other collisions.

[Cast results](evidence/incisors-cast.json) cover film and studio on the ten adult audition recipes, at frames 123, 133, 135, 137, 141 and 144. Reset recovered the starting positions exactly in all 120 cases. Full head geometry on Reed at 135 matched the exported coordinates, including the seated neck. The maximum trim at 100 varies by mesh. Film moved 94 source vertices by up to 0.77–0.79 mm in actor scale, while Studio moved 12 by up to 1.24–1.27 mm. The coarse silhouette needs a matched profile before treating these as visually interchangeable at close range.

[Playback](evidence/incisors.mp4) · [Without noise reduction](evidence/incisors-raw.mp4) · [Three rows](evidence/incisors.jpg). Each side has 24 distinct Cycles exposures from frames 121–144 on the §102 clock. The first second uses the licensed audio followed by a silent threefold replay. The mouth crop is 216 × 144 per side at eight samples. The optional beauty-only OIDN step processes each side and frame independently, retaining 9% of the noisy signal. This softens the interior and small edges. The unfiltered 24-sample stills show the original, then the maximum shade, then both settings at maximum. A separate agent reviewing frame 135 marginally preferred the third row. The dark interior and strip of teeth remain apparent. The shot does not pass the realism target. The latest sustained reading remains §102.

110 JavaScript tests passed. Python passed 51 with one optional cache test skipped. The packaged review passed image decode, playback, take switching, cast links and phone layout checks. The ZIP passed integrity checks and 17 changed files matched the served copies. To recover storage, I compared scratch/take5/face.bin byte for byte with the decompressed take4 archive, linked the same lossless archive under take5 and added the checksum to the existing recovery manifest. With 113 MiB available, use `bash /workspace/scratch/restore-faces-100.sh take5` to materialize the original.

## 105 · Matching the dental controls between meshes

[New results](evidence/arch-cast.json) · [Previous results](evidence/incisors-cast.json)

The earlier coarse mesh lost the tips and widest points used to estimate each crown. Studio now evaluates each retained vertex against measurements from the intact Film asset. Enamel shade and corner offset match exactly for all 451 retained tooth source IDs at shades 0, 50 and 100. The old Film colour and trim arrays matched the new ones at all three values when sorted by vertex. Repeating the §104 cast audit matched peak trim to four decimal places in mm for every actor and time on both tiers, including 0.7771 mm for Reed. This checks the samples and peak displacement. The triangles and silhouettes between samples still differ.

Ship src/character/dental-arch.mjs with enamel.mjs. Use the existing checkout server and §104 cache.

```sh
node tools/character/dental-arch.mjs | cmp - src/character/dental-arch.mjs
node --test tools/character/{dental,enamel}-test.mjs
node tools/character/crown-cast.cjs "$work/round/cache"
```

## 106 · Eye emphasis on “knights” (f633738)

[7.75-second performance](cast.html?reading=inflection#reading) · [Threefold replay](cast.html#inflection) · [Matched frames](evidence/inflection.jpg) · [Geometry](evidence/inflection.json) · [Edit at 165](../../character.html?take=flow&actor=Reed&frame=165&warmth=100&attention=100&diction=100&inflection=100&eyeSmile=0)

The new Flow slider opens the upper lids as the glance returns, raises the brows with a slight lead on the actor’s left, then raises the cheeks and narrows the lids on the vowel. It uses the original gaze, head and voice. The layer is keyed to this specific recording and bakes into human.v1 tracks. Keep the default at zero. The review uses 100%. The exported performance curves matched the editor mixer exactly.

Use the §96 dependencies, server on 4173, CHARACTER_HDR, and the three completed studies with passes and source caches. Use separate fresh directories for retakes. These commands expect §91 Flow, §95 attention and §102 diction respectively.

```sh
bash tools/character/inflection-proof.sh "$work/flow" "$work/attention" "$work/diction" "$work/inflection"
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character
READING_TAKE=flow node tools/character/story-ui.cjs
node tools/character/cast-page.cjs
```

I ran the component commands and then --assemble. The new 21 five-sample Cycles exposures replace 161–181 of the 186-frame reading. retake.py shares the two-frame hair filter overlap with §102. All object transforms and hair offsets matched. The AAC payload hashes match. Same voice credit as §102. The 72-frame silent replay compares a second of speech. The stills put the §102 reading above the new one.

In head-local mm the left lid gap opens from 8.86 to 10.18 at frame 165 and narrows from 8.75 to 7.87 at 173. At frame 181 it is within 0.04 mm of baseline. Cheek shapes affect nearby soft tissue. The historical film also uses pre-correction mouth poses at 175–178. The largest central lip gap difference is 0.755 mm against the historical cache and 0.112 mm against the current rig with Eye emphasis off. No sampled central incisor crossings in the new 24 speaking poses. The comparison is useful for the upper face. Avoid attributing the entire lip difference to Eye emphasis.

An independent agent reviewing the five pairs found the recognition beat clearer but close to surprise, with too much simultaneous eye opening for the accompanying cheek movement. I see the same risk. This is still authored facial timing, with no human screening or live-action result established. To make room I consolidated byte-identical generated hair curve archives in the Cloud scratch studies. The original paths remain accessible through links. Use fresh output folders as the scripts do.

112 JavaScript tests passed. Python passed 51 with one optional cache check skipped. Playwright passed seek, edit, cast link, export and reset in the editor, then playback, take switching, ten links and narrow layout in the packaged review. ZIP integrity and 15 changed files matched the served copies.

## 107 · Three independent facial shape controls

Set contour=1 on a casting link to apply an editable preset to each identity. Saved recipes retain cheekVolume, chinDepth and noseWidth as signed controls. Omitted keys default to zero. Keep the age recipes and recipe.mjs in sync with face.mjs, contour.mjs, nd47.mjs and studio.mjs. The rest pose is copied on first edit, so a drag never accumulates error or rebakes the scalp. The 51-vertex mobile face retains only a few samples of the edit.

The four-pack displacement and recipe tests passed with node --test tools/character/contour-test.mjs. An initial WebGL test with node --test tools/character/contour-rig.mjs passed on Film and Studio. The ten-actor study at sample 165 revealed a fold beneath the youngest jaw in the original and sculpted versions. Check that separately before adopting.

## 108 · Growing necks and jaw folds

[Old placement above, adjusted below](evidence/contour-neck.jpg) · [Head-local depth samples in mm](evidence/contour-throat.json)

The four front neck rows on Reed folded upward at the end of the jaw. In face.mjs the growth stage now shifts the front of the neck blend toward the chin by up to 24 mm at its start and 16 mm at its end in scan coordinates. Adult weights and garment contact code stay unchanged. At frame 165 the four rows now descend to 115.9, 117.7, 121.5 and 126.6 mm below the eyes. Reed has the smallest spacing, 1.35 mm at frame 192. No reversed intervals on these rows over 186 frames for Reed, Mina and Amara. This limited test uses the full-resolution pack and body pose with mobile shading options. It does not establish clearance on the entire neck. Reed still has an abrupt shadow under the jaw and Amara has little separation from the neck.

Use the §106 baked take and serve the checkout on 4173. The before images use eb70fe0. The after images used --young-only. For both runs use CHARACTER_CPU_CANVAS=1.

```sh
node tools/character/throat.mjs "$work/inflection/take.json"
node tools/character/contour-web.cjs "$work/after" "$work/inflection/take.json" --young-only
montage "$work"/{before,after}/{Reed,Mina,Amara}.png -crop 244x168+70+164 -tile 3x2 -geometry +1+1 -background '#202529' -quality 97 "$work/contour-neck.jpg"
```

## 109 · Ten actors at the return glance (eb70fe0 + f7369db)

[Interactive comparison](cast.html#contour) · [WebGL originals](evidence/contour-base.jpg) · [WebGL edits](evidence/contour.jpg) · [Soren in Cycles](evidence/contour-Soren.jpg)

Use the §106 take, the §96 rendering environment, CHARACTER_HDR and a local server on port 4173. Run from the checkout root with a fresh output directory. On this two-CPU Cloud instance run the browser and Blender jobs sequentially.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
bash tools/character/contour-proof.sh "$work/shape" "$work/inflection/take.json"
bash tools/character/contour-film.sh "$work/shape" "$work/inflection/take.json" Soren
node --test --test-concurrency=1 tools/character/*test*.mjs
node --test tools/character/contour-rig.mjs
node tools/character/contour-ui.cjs
node tools/character/cast-page.cjs
```

I ran the browser and measurement components separately and used --assemble. The adults use eb70fe0 and the three young actors were rerendered at f7369db, which only changes the neck for those growth stages. Each pair uses a single WebGL head at 384 px and a held sample of the same 24 fps performance. Show original shapes toggles both the image and the recipe link. Lane passed signed editing, save and exact undo at 165 without rebuilding the head. All 114 JS tests passed and the separate browser test preserved the eyes and teeth in Film and Studio. The mobile pack only has 51 vertices, so identical offsets at retained vertices provide little close-up detail.

Soren uses two saved recipes, a 95 mm portrait setup and six samples per exposure. The edited row narrows his cheeks and widens the alae. His upper eyelids and midface still look too smooth to sell advanced age. The sharp gray hair, mottled beard and surprised stare are distracting. Independent agent review of the ten browser portraits also called out nearly identical glossy eyes and rounded mouth shapes. The next acting study should vary the response of each face to the same controls while keeping gaze targets, phoneme contacts and timing fixed. No new motion or human viewer judgment in this study. §106 remains the sustained performance reference.

Scratch space note for this Cloud instance only. The obsolete generated face.bin files in /dev/shm/acting/guard, /dev/shm/acting/run/speech, /dev/shm/may/speech and /dev/shm/brow/final were losslessly archived alongside their caches as face.bin.zst. Restore with zstd -d if needed. The active Flow and §106 caches remain available.

The release archive and the live page matched for all 14 refreshed files. Playwright passed both shape sets, all ten links, video playback and phone layout.

## 110 · Upper lid weight

[Compare the glance](cast.html#lid-weight) · [One second at one-third speed](evidence/lid-weight.mp4) · [Both takes on five frames](evidence/lid-weight.jpg) · [Ten-actor geometry](evidence/lid-weight.json)

In Face, Upper lid weight is a per-actor amount from 0 to 100. It uses each pack’s upper blink travel with a small forward arc, slight side variation, gaze following, and less weight when the cheek rises. The effect releases during closure. Existing v1 recipes default to zero. The track, eye rotation, and audio clock stay unchanged. The 51-vertex mobile mesh lacks a resolved eyelid.

Use the §106 take, 4173 server, §96 dependencies, HDR and fresh output directory. Run the audit and browser tests separately from Blender to fit the CPU machine’s memory.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
bash tools/character/lid-weight.sh "$work/weight" "$work/inflection/take.json"
node tools/character/lid-weight-audit.mjs "$work/inflection/take.json" > "$work/weight/lid-weight.json"
node --test --test-concurrency=1 tools/character/*test*.mjs
node tools/character/contour-ui.cjs --lids
node tools/character/cast-page.cjs
```

The audit used Film head geometry and contact solvers without textured eyeballs or hair strands. Over frames 50–235 on the ten age-study actors with contour presets, no changes to checked mouth vertices or the 60 closed eye samples at blink >= 0.98. No newly crossed margins at the upper central landmark. This samples one location per eye and does not establish full cornea clearance. The gap uses the interpolated lower rim at the same X with head and body scaling. At 165 Soren’s left gap changes from 9.80 to 7.44 mm at maximum and the right from 9.63 to 7.58 mm. 119 JS tests passed. Soren’s exported edit and undo passed at 165.

The muted 640 × 320 clip shows two 320 px Cycles views, five samples per frame, with filament processing. The source spans 156–179 at 24 fps. The three-second playback repeats exposures at one-third speed. Full strength softens the startled look but gives a sleepy squint. An independent agent preferred the open eye response of the original. No live-action judgment or sustained new take.

## 111 · Quarter-strength check (9998599)

[Compare three weights](evidence/lid-weight-quarter.jpg) · [Edit at 25%](../../character.html?take=flow&cast=ages&actor=Soren&contour=1&warmth=100&attention=100&diction=100&inflection=100&edit=lidWeight&lidWeight=25&frame=165)

Columns are 157, 165 and 173, rows are 0, 25 and 100. The intermediate weight softens the peak and preserves more of the brow and lid change than 100. Only these three frames were rendered for 25. Keep the default at zero and compare different responses across actors next. The painted-looking eyes, stubble, rigid hairline and overly smooth orbital area are still visible.

The full §110 script includes the quarter pass. I ran the two endpoints first, then added the intermediate exposures using the following command with the existing results.

```sh
bash tools/character/lid-weight.sh "$work/weight" "$work/inflection/take.json" --quarter
```

The final 13 refreshed entries matched the served site and ZIP. Deployment checks passed playback, ten actor links, both shape sets and mobile layout.

## 112 · Stubble on bearded actors

The two skin scans carry overlapping beard information. The second scan used to multiply its residual by 0.55 + beard / 45 across the lower face. On Soren this reached 2.28, emphasizing green patches and a dark outline around the lips. The new response fades dark embedded hair with the existing gray setting, moderates the gain and favours local brightness over donor colour. Facial fibres in Cycles now project from their posed skin triangle with a downward sweep and a seeded variation in direction. The dark hairs once embedded in the atlas remain separate from these physical strands. Existing recipes need no schema change. A previous trial at 83% silver lift looked too clean-shaven. This revision caps it at 47% on bearded adults.

Use face.mjs and shave.mjs together. studio.mjs also supports edit=beard on the Hair tab. The offline path needs fibers.py and whiskers.py. Historical bearded images require their original commit. Run the following tests from the checkout root.

```sh
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character
```

122 JavaScript tests passed. Python ran 54 tests with one optional check skipped. The synthetic triangle tests cover outward growth on the chin, side, and underside of the jaw. The tests do not guarantee clearance from adjacent skin triangles.

## 113 · Soren in motion and three WebGL pairs (5a242c0)

[Play the comparison](cast.html#stubble) · [Cycles](evidence/stubble-film.jpg) · [WebGL](evidence/stubble-web.jpg) · [Skin atlas](evidence/stubble.json) · [Motion](evidence/stubble-motion.json)

Start with the §106 take, a complete §110–111 output directory made at df6c9bf, the §96 environment with CHARACTER_HDR set and checkout served at 4173. Use a clean output path. The browser comparison reads the two original modules from git at df6c9bf.

```sh
bash tools/character/stubble-proof.sh "$work/stubble" "$work/inflection/take.json" "$work/weight"
python tools/character/stubble-motion.py "$work/weight" "$work/stubble"
node tools/character/stubble-ui.cjs
node tools/character/cast-page.cjs
```

I ran the components separately, using §110 --quarter for the three stills and stubble-proof.sh --motion-only followed by --assemble. The film proof uses two 320 px Cycles views, 95 mm lens, five samples, matched poses and identical exposure. The 96-frame muted clip uses zero lid weight and shows frames 156–179 at 24 fps followed by the same second at one-third speed. The stills use 25% weight. The old and new WebGL skin textures share one posed head per actor. In the side beard patches (absolute X offset 148–244, Y 550–735 in the 1536 px atlas) mean horizontal red-minus-green channel change on Soren fell from 1.99 to 0.81 digital levels. The zero-beard control on Imani was identical. Motion measurements are in 8-bit luma over the fixed jaw crop. Mean adjacent-frame changes fell from 6.40 to 5.58. This includes the lips and camera-relative motion. It cannot isolate flicker.

The green cast is much weaker, and the jaw retains a shadow. Fine strands are hard to distinguish at this resolution and Soren's lower face still looks soft. The original sustained reading predates this change. No claim of live-action quality.

The deployed editor opened Soren on Hair with stubble 78, gray 91 and lid weight 25 at 165. Playback, ten actor links and mobile layout passed. All 12 refreshed archive entries matched the served page.

## 114 · Portrait iris lighting and lower lid contact

Based on e306125. Adopt face.mjs, lids.mjs and iris.mjs together. For offline work include cycles.py and optics.py and regenerate the portrait cache. A new optics.irisSlope (58 per metre) drives the local iris lighting direction. Old caches without the field still use their original lighting and upper margin only. Gameplay uses the original atlas. Neither the recipe nor the performance contract changed.

The highlight follows the outward tear normal while diffuse pigment uses a shallow inward slope. This approximates a recessed iris without tracing refraction. The first slope-only crop still looked glassy. The revision also reduces radial contrast, attenuates pale pigment and samples the animated lower lid. Studio keeps different points on each side of its decimated rim. Both sides are covered by the regression. WebGL has no room environment, so the shader lifts the diffuse contribution of light pigment separately from the wet reflection. Inspect pale irises in squints, where the result can become too dark.

Tests on Cloud with §96 dependencies and PYTHONPATH set for OpenEXR

```sh
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character
```

124 JS passes, 54 Python passes and one skip. The two 24-frame export folders differ only in scene.json and the two iris textures. Face and outfit streams are byte identical. The maximum absolute change in ViewLayer.Eye.R across the two 12-sample renders was zero at each of frames 157, 165 and 173. This checks coverage only.

Cloud scratch storage note. Under /workspace/hero/look the generated scene.json files in ease, study, roll, voice, fresh, folds and inflection were losslessly compressed and verified to make room for this study. Run `zstd -d scene.json.zst` in the desired folder before reusing one of those caches.

## 115 · Soren under the same window (5cda8cc)

[Play](cast.html#iris-layer) · [Cycles crops](evidence/iris-layer.jpg) · [WebGL crops](evidence/iris-layer-web.jpg)

Use §96 dependencies, CHARACTER_HDR and the §106 take. Use §110 weight/0.json and §113 stubble/0/*.png. With the checkout served at 4173, export the control at e306125 before switching both the server and working tree to this revision. Browser tests load the baseline face module from git. Use fresh output folders.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node tools/character/export.cjs "$work/control" 24 "$work/weight/0.json" "$work/inflection/take.json" Talk "$(seq -s, 156 179)"
# Switch to the revision containing iris-proof.sh
bash tools/character/iris-proof.sh "$work/eyes" "$work/inflection/take.json" "$work/weight/0.json" "$work/control" "$work/stubble"
node tools/character/cast-page.cjs
```

I ran the render components separately and used --assemble. Controls are on the left. The 95 mm Cycles crops use a 1280 px sensor render, 12 samples and 5% raw grain. The two 320 px full shots use five samples, 6× filament supersampling and the same exposure. The silent video plays frames 156–179 once at 24 fps and once at one-third speed. The longer licensed reading predates this pass.

The pale iris has less of a spoke pattern and the lower edge sits in shadow. The difference is smaller in the full shot, especially during the squints. The open-eyed beat still looks startled, and the hair catches a hard bright rim. This remains a synthetic performance with estimated timing.

The browser study matched 24,845 Film and 5,829 Studio vertices and both eye transforms per tier before and after shading at frame 165. The final WebGL fill recovers some blue-gray but Studio loses most eyelash detail. The packaged page passed the ten-actor, playback and phone layout checks. All ten refreshed entries matched the served package.

## 116 · Temple recession

Based on afd78b2. Adopt groom.mjs, recipe.mjs, studio.mjs and the regenerated ages.json. The optional v1 field recession is a visual amount from 0 to 100 and defaults to zero. The centre of the hairline still follows the existing hairline offset. The two temple arcs have slightly different widths. The same scalp coordinates drive the root shadow, portrait guides, ribbons and distance shell. This is a separate character edit. No age or cut change implicitly increases recession. No new geometry inputs or Blender dependencies.

```sh
node tools/character/age-cast.mjs
node --test tools/character/recession-test.mjs
node --test --test-concurrency=1 tools/character/*test*.mjs
```

The Soren test exported §115 again with recession 90. Face and outfit binaries matched. Of 5,040 guides, 811 roots moved over 20 mm. The largest displacement was 42.12 mm. All roots within 0.09 radians of the front midline stayed fixed. These are Euclidean distances in head-local space. The control reshapes the existing guide distribution, so strands become more concentrated behind the receded edge. It does not model shedding or thinning.

All 128 JavaScript tests passed. The first run caught that the age study still lacked the explicit zero default. Regenerating with age-cast.mjs produced just that one new field per actor.

## 117 · One edit on three cuts (3252a04)

[Play Soren](cast.html#temples) · [Cycles](evidence/temples-film.jpg) · [Studio](evidence/temples-web.jpg)

Use the complete §115 directory, §106 take, §96 dependencies including CHARACTER_HDR, and a checkout server at 4173. I ran the components separately with the existing filament library, then --assemble. The zero case reuses the §115 corrected eye shot.

```sh
bash tools/character/temple-proof.sh "$work/temples" "$work/inflection/take.json" "$work/eyes"
python tools/character/temple-check.py "$work/eyes" "$work/temples"
node tools/character/temple-ui.cjs
node tools/character/cast-page.cjs
```

The 320 px Cycles pair uses the same lens, five samples, exposure and inflection take as §115. Recession 0 left and 90 right, upper lid weight 0. One silent second at 24 fps followed by a slow replay. The mean absolute luma difference in the original 24 PNG pairs was 12.77 levels in the fixed hair rectangle (80,30 to 240,110) and 0.038 in the face rectangle (100,135 to 225,230). This measures where the image changed. It does not judge realism.

The WebGL Studio sheet compares Niko, Ellis and Soren at 0, 45 and 90. Each view uses frame 165 at 384 px before cropping. At the highest value the right temple on Soren has a conspicuous strip of exposed scalp below the silvery shell, and Niko has a sharp part edge. The underlying root field and the browser shell need a softer transition. The Cycles trim changes the outline convincingly enough to see the edit but the crown still reflects a broad bright band. No new sustained speech pass.

On the port 3000 package the Hair link opened Soren at 165, the Home key moved recession from 90 to 0 and Undo restored 90 in the renderer and slider. All ten refreshed entries matched the archive and the served copies. Cast playback, links, image sizes and phone layout passed.

## 118 · Silver strand response

Based on a05c054. Cycles combed and tousled portraits now broaden the reflection as gray increases and reduce the pigment range between tufts. Use locks.py, silver.py and filaments.py together. The curve archive stores a pigment_gain scalar to partially restore contrast after the lighting pass. Old archives default to 1. The exported centre lines, radii, motion and performance do not change. This test reuses the §117 recession 90 cache.

The old silver ramp had a red channel of 0.57 before multiplying by tuft tint. 3,530 of 35,280 hairs had multipliers that could push a silver fibre beyond 1. This is an upper bound because each hair is independently assigned a pigment. The revised ramp and tint bring the count to zero on this actor. Darker pigment and other amounts of gray may behave differently. These are shader inputs, not clipped screen pixels.

The initial softer version showed less visible shimmer but looked too fuzzy. Measured over high-coverage hair pixels, median brightness went from 145 to 150, the 99th percentile from 210 to 193, and the mean tracked frame difference from 11.51 to 7.35. The final resolve restores part of the high-frequency variation. The lighting and motion remain unchanged between the two revised resolves.

Final measured mean tracked change was 9.68 digital levels compared with 11.51 at baseline. The 99th percentile was 204 instead of 210. Median brightness rose to 150. The check uses the revised Strand coverage above 80% for both images, rigid head reprojection and 25 mm depth agreement on 18,921 tracked samples across 23 transitions. The change includes actual lighting, Monte Carlo noise, hair movement and reprojection error. No human realism score is inferred.

I added the gain field to the working curves.npz after rendering and repeated the resolve. The value now comes from the same pigment_gain function in locks.py. The visible test uses the existing §117 clip and camera. Verified matching radii and all 35,280 paths. 56 Python passes and one skip.

## 119 · WebGL short silver hair and matched film study

[Play](cast.html#silver) · [Studio](evidence/silver-web.jpg) · [Cycles](evidence/silver-film.jpg) · [Measurements](evidence/silver.json) · [Rejected dark-coil trial](evidence/rejected-ellis-crop.jpg)

Use the §117 directory with 90.json, 90/scene.json and movie/ containing the original PNGs and curves.npz. Use the §96 environment with CHARACTER_HDR and the checkout on port 4173. The script combines the individual steps I tested using an existing filament library, then --assemble into a fresh output. The film implementation is 1c145a3. The WebGL trial and review page are in this commit.

```sh
bash tools/character/silver-proof.sh "$work/silver" "$work/temples" "$work/inflection/take.json"
node --test --test-concurrency=1 tools/character/*test*.mjs
python -m unittest discover -s tools/character
node tools/character/cast-page.cjs
```

The film clip pairs the §117 edited Soren on the left with the new render on the right. The same 24 frames, 95 mm lens, five samples and 320 px per side. First at normal speed, then at one-third speed. The 24-frame difference check reads the source PNGs and new EXR passes before encoding. The change is subtle at this scale. Some bright tips persist and the crown still grows too uniformly.

WebGL portrait hair in groom.mjs now uses signed strip widths and tangents to turn short silver bundles across the view direction. The scalp shell stays behind them with a filtered texture anchored to the head. Unlike the long curl path, it remains in the draw range. Lighting at grazing angles is reduced for silver hair. Added attributes cost 14 bytes per vertex on these portrait cuts, about 423 KiB for Soren in Studio. Gameplay and crowd layouts stay unchanged. The shader does not move the CPU vertices or exported guides.

The Studio sheet holds frame 165, sweeps camera yaw through −0.73, 0 and +0.73 radians and compares the default Three material with the revised one on the same 30,963 vertices. The first trial made thick spikes and another exposed bald patches. The remaining hard edge above the ear is especially clear in the right column. The rejected sheet shows Ellis in Film with the experimental shader applied regardless of gray. His dark curls lost separation. The final shader fades in from gray 35 to 80 and length 4 cm down to 2 cm. The thresholds are visual choices. Intermediate grays need a wider motion test. Existing readings have not been rerendered.

129 JavaScript passes. The archive matched all 11 refreshed entries at port 3000. The packaged page passed playback, cast navigation and phone layout. A rerun of silver-web.cjs against the served studio yielded a byte-identical JPEG. The proof script regenerates the EXRs required for silver-check.py. Only the resolved frames, curves and measurements were retained in Cloud scratch.

## 120 · Concern on “warning”

Based on 472053c. Adopt warning.mjs, story.mjs and studio.mjs together. In the Flow editor the new Concern button seeks to frame 217. Its slider is opt-in and goes from 0 to 150. The URL parameter is warning. The performance saves as ordinary human.v1 curves, with no separate player code. Order matters internally because both diction and concern append sparse jaw offsets. The mixer removes the later gesture before rebuilding an earlier one and reapplies it last.

The direction is a change in intention at the end of the reading. The eyes move first after “round”, the head follows, one brow tightens more than the other, and the jaw releases after “warning”. The timings are authored against the existing licensed voice. They are estimates. At 0 the tracks generated from all four previous expressions at 100 match the §106 archived tracks exactly.

```sh
node tools/character/warning-track.mjs "$work/before.json" 0
node tools/character/warning-track.mjs "$work/take.json"
node tools/character/warning-audit.mjs "$work/before.json" "$work/take.json"
node --test tools/character/warning-test.mjs
```

[Ten-actor aperture check](evidence/warning-cast.json). This uses the age study with contour edits, Film landmarks 5533 and 5517 and scaled local vertical distances. All ten retain their original central M gap within 0.001 mm at 211 and 212. At 217 the added vowel opening ranges from 4.756 to 5.970 mm. Negative gaps mean slight vertical overlap of the two reference points. This check does not measure the entire contact surface. The ten-actor study includes young versions. The film uses the adult audition Reed. One complete sparse export at 24 fps had zero incisor-to-lower-lip patch crossings at all 186 measured source frames. The first three unit tests passed.

The Cloud restart discarded previous /dev/shm working folders, including the old reading passes. The new proof script rebuilds a full take from tracked inputs. It needs the §96 dependencies, room HDR and local server. Only the original audio stream of the archived film is reused.

## 121 · Upper lid travel and lash attachment

[Compare the eye crops](evidence/lid-lift.jpg) · [Ten-actor geometry results](evidence/lid-lift.json). The Face panel now accepts −100 through 100 for Upper lid weight. Existing defaults and positive skin travel are unchanged. Negative values retract the upper rim, tapering off with downward gaze, widening and blink closure. The film mesh previously moved the skin while leaving the lash cards behind. Both signs now translate the six points of each upper lash column with the rim. This feeds both the browser groom and Cycles export. Lower lashes stay in place. Only full topology has the lash strips.

Reproduce using the §120 warning take and the §96 render environment. The second command requires a fresh output folder. The UI test uses the served checkout.

```sh
bash tools/character/warning-proof.sh "$work/warning"
bash tools/character/lid-lift.sh "$work/warning" "$work/lids"
CHARACTER_CPU_CANVAS=1 node tools/character/lid-lift-ui.cjs
node --test --test-concurrency=1 tools/character/*test.mjs
```

At 960 square with a fixed sensor crop and nine samples the left column is adult Reed at zero, the right at −100. Source frames 200, 217, 228 and 230 test opening, stress, closure and release. Compare the openness at 217 with the startled look at 200. Keep the current default. A separate 35% reduction in the lower orbital tint barely changed the pink margin. Dropped that experiment and used the original surface8 texture for both columns. The pink rim, smooth lid crease and weak visibility of individual upper lashes remain issues.

The age study checked two rims over 186 frames for each of ten actors. At −100 the maximum increase per actor was 1.214–1.515 mm. No central gap changed from open to crossed, no mouth region changed, and all 60 rim samples with blink at least 0.98 stayed identical. These are landmark tests. They do not establish skin contact everywhere. The editor held adult Reed on frame 217 during an edit from −50 to +25 and undo.

## 122 · Full Concern reading

[Watch with sound](evidence/warning-reading.mp4) · [Switch takes at the same frame](cast.html?reading=warning#reading) · [Closing phrase](evidence/warning.jpg) · [Contact report](evidence/warning-contact.json). Source 55b039c. Adult audition Reed, maturity 1, eyeSmile 95, original lid weight 0, all five Flow gestures at 100. Relative to §106 this includes the more recent eye, skin and hair work. To isolate Concern, hold these settings in the editor and move only that slider. The signed lid comparison in §121 is a separate test.

```sh
bash tools/character/warning-proof.sh "$work/warning"
READING_TAKE=flow CHARACTER_CPU_CANVAS=1 node tools/character/story-ui.cjs
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
```

The proof script consolidates the tested steps. Here Cycles rendered cache rows 139–186 first, then 1–138 with the same camera and five samples at 384 square. The filament resolve ran as rows finished. The script's --assemble step checked the geometry, filtered hair through adjacent frames in source order and muxed the previous licensed AAC track. The compressed audio packet hash matched. FFprobe counted 186 video frames, 24 fps, 7.75 seconds. No tested upper incisor crossed the lower lip patch. The two batches meet at source frames 187–188 without a visible jump in the adjacent stills.

I reviewed the audio and sampled motion. Reed glances up from the pause, smiles on Guinevere, closes his lips for “them” and rounds into “warning”. The eyes still hold too rigidly between glances and the forehead and cheeks barely respond to several changes in the mouth. The neck and collar still look separate. The performance timing is estimated from licensed speech. No matched facial recording or live-action equivalence assessment was available. The next useful test is a synchronized cheek and brow response on a fixed phrase, checked on multiple adults. Keep this as development footage.

All 133 JS tests passed in two groups, as did 56 Python tests with one skip. The served cast page passed switching at frame 220, the Concern deep link and edit link at 217, ten cast links and the 375-pixel layout. The Cloud studio and download ZIP matched the twelve refreshed entries.

## 123 · Brow and cheek timing on Warning

Additive, editable Flow control in warning.mjs, story.mjs and studio.mjs. It starts with an uneven brow lift on “and”, draws the brow down before “them”, then raises the cheek and opens the eyes on “warning”. Both sliders evaluate from the same clean curves after word edits. Setting the new slider to zero regenerated the §122 take byte for byte. The portable export uses existing human.v1 curves.

```sh
node tools/character/warning-track.mjs "$work/before.json" 100 0
node tools/character/warning-track.mjs "$work/after.json" 100 100
node tools/character/response-audit.mjs "$work/before.json" "$work/after.json"
node --test tools/character/warning-test.mjs
```

[Ten adult audition recipes](evidence/response-cast.json), each with the same maturity 1 override as the Flow viewer. Values are maximum local distances in the specified skin regions, scaled by head and body size. The first pass started cheek compression at 206, which displaced a lip point by 0.423 mm on Reed during the M. Delaying the compression until after 212 preserved all six examined lip vertices in all three axes at 211 and 212, plus both blink rims at 228, across all ten actors. Regional peaks ranged from 1.86 to 2.29 mm at the brow at 212 and 3.43 to 4.24 mm at the cheek at 221. These are distances from the Concern pose, not anatomy or acting accuracy scores. Four mixer tests passed.

## 124 · Paired film and browser review

[Side by side with sound](evidence/response-pair.mp4) · [7.75 seconds](evidence/response-reading.mp4) · [WebGL actors](evidence/response-web.jpg) · [Lighting](evidence/response-light.jpg) · [Review page](cast.html?reading=response#reading). Source 816d81d. Use the §96 setup, §122 original work folder with passes and §123 before/after tracks.

```sh
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
bash tools/character/response-proof.sh "$work/warning" "$work/response"
node tools/character/response-web.cjs "$work/web" "$work/before.json" "$work/after.json" --original
node tools/character/response-web.cjs "$work/light" "$work/before.json" "$work/after.json" --lighting
bash tools/character/response-review.sh "$work/warning" "$work/response" "$work/web" "$work/light"
READING_TAKE=flow node tools/character/story-ui.cjs
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
```

The first web capture ran directly on 816d81d. The --original switch pins its stage module for subsequent runs. The new browser-only soft portrait setting reduces the rim from 1.58 to 0.48 and increases hemisphere fill from 0.86 to 1.48. At the same pose the bright temple streak is less pronounced across all three actors. Amara's eye sockets still look too dark. The comparison uses the full facial ageing override on all three to match Flow. It does not test apparent age. Both takes had identical blink PNGs at 228 on each of the three actors in Chromium, and different PNGs at 200, 212, 217 and 221.

Reed’s Cycles proof checks the cache outside the revised range and regenerates source frames 194–226. All remaining passes come from §122. The assembly step applies the same temporal hair filter across the entire reading. In the fresh work folder warning-reading.mp4 and warning-contact.json become response-reading.mp4 and response-contact.json in evidence. The full reading has 186 frames and identical AAC packets to §122. The 48-frame pair trims and re-encodes that audio. No incisor crossing was detected in the tested lip patch.

In the side-by-side review the right-hand brow draws down before “them”. Cheek compression is clearest near 221 where it also causes a slight wince. Try an amount below 100 for a less emphatic performance. The forehead is still smooth under load. Face shading and the gap behind the neck still give away the render. Timing is estimated. No matched facial capture was used. The film remains below the live-action requirement.

The editor test passed slider adjustment, seeking, alternate cast URL propagation, download and reset. The served page passed the ten-way reading switch, image dimensions, cast links and phone layout. Sixteen updated files matched between the served copy and downloadable studio archive.

## 125 · Neck and crew contact

[Before and after on the Film mesh](evidence/nape-mesh.jpg) · [Signed clearance](evidence/nape.json). At frame 167 Ellis, Reed and Soren are shown from the side in WebGL with the hair hidden and plain materials for inspection. The left column uses a703abc. The right adds a posterior profile above the shirt opening. The first trial fixed the numerical gap but produced an angular hump. A longer transition made the neck too thick. The adopted profile eases from the base of the neck toward the back of the skull.

On Ellis, some vertices above the old blend were very close to the centre of the collar. The radial adjustment could only expand by 8 mm. Correct posterior depth in the torso frame first, with falloff across the nape and toward the skull. The front relief follows the relative rotation of the skull and responds to the jaw. Its strength varies with growth and the existing visual muscle and fat estimates. The extra relief tapers to zero within 8 mm of the local crew height. This does not imply zero change in each triangle interpolated across that height.

```sh
node tools/character/warning-track.mjs "$work/after.json" 100 100
node tools/character/neck-motion-audit.mjs "$work/after.json" --check
node tools/character/neck-motion-audit.mjs "$work/after.json" --growth --check
node tools/character/neck-motion-audit.mjs "$work/after.json" Ellis --check
node --test --test-concurrency=1 tools/character/*test.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/nape-view.cjs "$work/view" "$work/after.json"
montage "$work/view/"{Ellis,Reed,Soren}-0-{original,current}.png -tile 2x3 -geometry +1+1 -quality 96 "$work/nape-mesh.jpg"
```

The original baseline used the same measurement script with face.mjs from a703abc. Compare without --check to inspect earlier failures. From frames 50 through 235 Ellis had 2,916 of 10,416 samples exceeding the 12 mm limit with a peak of 23.724 mm. Now 0 exceed it, with 1.775–10.286 mm clearance and no misses or negative values. The other actors were sampled at six frames. The adult and age-study sets passed at all 3,360 measurements each. Measurements use horizontal rays from inside the rim, scaled to world millimetres. They cannot rule out every triangle intersection. All 136 JS tests passed.

## 126 · Rear neckline in motion

[Compare](evidence/nape.jpg) · [Replay](evidence/nape.mp4) · [Edit](cast.html#nape) · [Measurements](evidence/nape.json)

The top row uses a703abc and the bottom row uses c1d193d geometry. Frames 55, 167, 170 and 220 share a fixed rear camera, HDR and exposure. The script checks identical outfit buffers. A smaller strip of white lining shows behind Ellis, especially at frame 167. The outer jacket still lifts off the shirt. The neck looks smooth with a sharp crease toward the front. The turn is subtle. The silent replay shows frames 156–179 at 24 fps, then at one third speed. These low sample Cycles studies use the standard denoised resolve at 448 px for comparisons and 384 px for motion. They test shape and contact only.

Use the film environment and local export server from §125 and the preceding reading. Set CHARACTER_HDR to the same room HDR. Use a fresh output folder. Run the proof first to prepare the recipe and performance.

```sh
unset CHARACTER_FACE_MODULE
bash tools/character/nape-proof.sh "$work/nape"
bash tools/character/nape-motion.sh "$work/nape"
node tools/character/neck-motion-audit.mjs "$work/nape/take.json" --level=studio --check
node tools/character/neck-motion-audit.mjs "$work/nape/take.json" --level=game --check
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
STUDIO_URL=http://127.0.0.1:3000/character.html node tools/character/nape-ui.cjs "$work/editor.png"
```

Studio passed 3,360 samples and Game passed 1,680 across six poses on ten adults. The mobile mesh has only four matching rim vertices, too few for this check. The editor link sets angle=nape and edit=neckLength. Verified the saved width, width edit and undo at frame 167 with the rear view held. Front restores the normal portrait. The hosted copy and studio archive were verified against the same nine updated files.

## 127 · Iris boundary and sclera

Use face.mjs, iris.mjs and sclera.mjs together. The two portrait tiers now derive the conjunctival vessels from the same identity and side as the iris fibres. They stay on the rotating eye and remain fixed across pigment edits. The anterior globe atlas adds irregular curved branches and more colour toward the corners. The outer iris blends earlier into the cool border on the globe. Pupil aperture, optics, lid shade and performance curves are unchanged. The cheaper packs retain their old eye treatment. Regenerate portrait textures and re-export film caches. No saved recipe migration or campus changes.

The source canvas cache is bounded to four 512 px RGBA surfaces to allow two actors before eviction. Running the full JS suite passed 137 tests, including distinct vessel patterns for the twenty audition eyes and a check that the differences stay outside the iris. The vessel distribution is procedural. Its scale and contrast are artistic choices.

```sh
node --test --test-concurrency=1 tools/character/*test.mjs
```

## 128 · Matched eye crops

[Full resolution comparison](evidence/limbus.png) · [Editor link](cast.html#limbus). Compare b8c0e15 on the left with 0a81437 on the right. Reed, frames 199 and 220 of Flow with all six direction controls at 100. The second row has more lid coverage. Exported files differ only in the four eye textures. Render with the standard room HDR and a fixed 95 mm portrait camera, sampling a 640 × 320 crop of a 1600 px square frame in Cycles at 16 samples. The first parallel run exceeded Cloud memory. The script runs sequentially. Use a fresh folder and the usual export server on 4173.

```sh
bash tools/character/limbus-proof.sh "$work/eyes"
STUDIO_URL=http://127.0.0.1:3000/character.html node tools/character/limbus-ui.cjs
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
```

The iris boundary softens slightly, most clearly on the lit eye. Individual vessels are difficult to resolve after filtering. The wide pose still looks startled. This is a small material adjustment, with no evidence of better acting. The earlier motion studies retain their own textures. Next inspect upper lid coverage relative to the pupil during upward gaze and how the lid settles after a shift. Preserve the existing blink and contact tests.

The hosted editor test verified distinct left and right textures, unchanged sclera bytes during recolouring and exact texture recovery on undo at frame 199. The cast page and phone layout passed. Five updated files matched the hosted studio and ZIP.

## 129 · Lid follow on the final glance

Lid follow is a Flow direction control. Load warning.mjs, story.mjs and studio.mjs together. The default of zero reproduced the previous Response take byte for byte. At 100 a brief asymmetric lid dip overlaps the shift toward the listener. Both lids ease open as the gaze lands. As the head turns, the eyes rotate downward relative to the skull and the upper lids follow. These are hand-directed curves for this phrase. Saved takes bake into existing human.v1 blink and wide tracks. They do not change the globe, camera, neck, mouth or dialogue timing.

```sh
node tools/character/warning-track.mjs "$work/before.json" 100 100
node tools/character/warning-track.mjs "$work/after.json" 100 100 100
node tools/character/settle-audit.mjs "$work/before.json" "$work/after.json" >"$work/cast.json"
node --test tools/character/warning-test.mjs
```

Ten mature audition actors and both eyes at ten frames on the Film topology. Sample the upper rim midpoint and interpolate the lower rim at the same local horizontal coordinate. Scale by head size and body height. At 197 the signed vertical opening decreased by 0.898–1.426 mm. At 207 the decrease was 0.572–0.800 mm. Signed values near zero during the blink can be slightly negative where the rims overlap. The six sampled lip points at 211 and 212 and all sampled rim vertices at 228 matched exactly. The five mixer tests include reset, bounds, independence from edit order and zero changes outside the intended channels and times.

## 130 · Checking the glance in Cycles

[Motion](evidence/settle.mp4) · [Paired frames](evidence/settle.png) · [Measurements](evidence/settle.json) · [Editor](cast.html#settle). Source 496f136. Same portrait environment as §128. Use a new work directory for the script. Render sequentially on the Cloud CPU.

```sh
bash tools/character/settle-proof.sh "$work/glance"
STUDIO_URL=http://127.0.0.1:3000/character.html READING_TAKE=flow node tools/character/story-ui.cjs
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
node --test --test-concurrency=1 tools/character/*test.mjs
```

The silent film stacks the original over Lid follow at 100. Frames 193–224 at 24 fps then half speed. Each view is a 384 × 192 eye crop from a 960 px square sensor, five samples with OIDN. Same room HDR, camera, eye surfaces, head motion and gaze. The script verifies matching scene data except for the performance plus exact outfit and surface matches. Frames 193 and 214–224 reuse the same render after comparing the face cache. The headless audit and both render passes were run in stages, followed by --assemble.

Reed’s maximum visible pupil fraction and minimum both stayed at 1.0 on both eyes in both takes. This measurement uses pinhole geometry and excludes eyelashes and lens blur. At frame 197 visible iris cap areas including the pupil went from 817 and 759 to 703 and 685 pixels in mesh order. The opening glance looks less startled. The later widening as the head turns still looks abrupt. Five samples leave some grain and the crop cannot show how the mouth and eyes work together. This is a short acting study.

All 138 tests passed. Hosted Flow seek, edit, cast link, track export, reset and phone layout passed. The studio ZIP and hosted bytes matched. Disk space is tight. Keep render scratch in /dev/shm and use sequential Cycles processes. Seven identical comparison files are hard-linked between the two staging directories. The checkout and ZIP remain independent.

## 131 · Slower reopening after the glance

Experiment at 7af85d3, now available with Lid follow and Slower reopening at 100. The revised curve eases the release over 6.5 frames on the actor’s left and 6 frames on the right. The earlier version released both sides over 3 frames from 197.75. Default zero and existing baked exports are unchanged. The shipped controller preserves the earlier curve for old links. The matched original can be regenerated from 93a7984.

```sh
node --test tools/character/warning-test.mjs
node tools/character/warning-track.mjs "$work/original.json" 100 100 100
node tools/character/warning-track.mjs "$work/revised.json" 100 100 100 100
node tools/character/settle-audit.mjs "$work/original.json" "$work/revised.json" --recovery
```

All six mixer tests passed. The new audit compares the largest positive change between adjacent 24 fps samples from 196 through 207. The gap is measured at each upper lid midpoint against its corresponding lower rim at the same horizontal position. On Reed the peaks dropped from 0.509 to 0.235 mm per frame on his right and from 0.548 to 0.192 on his left. The same check on all ten mature audition actors showed more than a 50 percent reduction on every eye. This is a motion measurement without a captured reference. It does not establish naturalness.

## 132 · Separate duration from strength

A second model review of unlabeled rows preferred the earlier opening as the head lifted and found the slower one tired. Keep both. In Flow the existing Lid follow slider controls how far the lids drop. Slower reopening controls duration and is inactive until Lid follow is above zero. Select its label to seek to 200. Recovery at zero recreated the original §130 export byte for byte. Recovery at 100 reproduced §131 byte for byte. The intermediate curve is evaluated directly at each performance key. Existing saved tracks are untouched. Take story.mjs, warning.mjs and studio.mjs together.

## 133 · Reed in motion at 91df74c

[Full reading](evidence/glance-reading.mp4) · [Comparison](evidence/glance-pair.mp4) · [Matched crops](evidence/glance.jpg) · [Geometry](evidence/glance.json) · [Contact](evidence/glance-contact.json)

Use the §130 environment, checkout server and a fresh output directory. The script needs commit 93a7984 locally. This run used the stages separately with the original §130 cache and finished with --assemble. The script includes the fresh baseline path.

```sh
bash tools/character/glance-proof.sh "$work/glance"
node --test --test-concurrency=1 tools/character/*test.mjs
READING_TAKE=flow node tools/character/story-ui.cjs
STUDIO_URL=http://127.0.0.1:3000/ node tools/character/cast-page.cjs
```

Cycles CPU, 384 square, five samples, filament pass, 24 fps. Frames 50–235 give 7.75 seconds. The AAC stream matches inflection-reading.mp4. Facial timing is estimated against licensed speech. The comparison shows the original at left and longer recovery at right for frames 193–224, then repeats silently at half speed. Only 198–204 changed. We reused matched frames after checking the scene inputs. All 32 projected pupil checks retained full visibility under a pinhole model that excludes lashes and lens blur. The full reading had zero upper incisor crossings. Lip contact samples at 211 and 212 were unchanged.

The slower release is subtle and can read as fatigue. The cheeks look static around the thin dark mouth corners, the skin still looks artificial and the hair remains fuzzy. Prioritize the motion around the mouth next. This take falls short of live action.

139 Node tests passed. The editor passed seek, edit, save, cast switching and reset. The review page passed synchronized playback, ten cast links and phone layout. Nine packaged files matched the live server and ZIP. Some identical earlier comparison videos share hard links across the two staging directories to save disk. Replace those files atomically when updating a single copy.

## 134 · Speech around mouth

The optional Face control speechTension (0–100) adds a rest-space deformation to the existing cheek response. Stretch and dimpling pull each side outward, puckering draws it in and jaw opening hollows the lower cheek. Full autoSeal suppresses this contribution. The solver runs before lip and incisor seating. Existing recipes default to zero. The field is saved on the character and does not require a new performance channel. Keep it at zero for earlier comparisons.

Use the §130 portrait environment and loopback server. Generate the performance and run the geometry check with

```sh
node tools/character/warning-track.mjs "$work/clip.json" 100 100 100 100
node tools/character/tension-audit.mjs "$work/clip.json" >"$work/tension.json"
node --test tools/character/cheeks-test.mjs
```

[Ten actor results](evidence/tension.json) compare 0 and 100 using two independently posed Film meshes per mature audition actor. At source vertex 2376 beside the left corner, the additional horizontal motion ranged from 1.050 to 1.290 mm outward at 135 and 1.634 to 2.008 mm inward at 216. Six lip landmarks held exactly at all 12 sampled frames per character. The sealed poses at 211 and 212 had no added displacement at that vertex. This is an authored estimate. There is no motion capture target for the displacement. Unit tests exercise film, studio and game packs. The distant crowd has no separate speech test here.

## 135 · Corner comparison at 8342419

[Matched Cycles renders](evidence/tension.jpg). Top row zero, bottom row 100. From left to right, frames 119, 135, 211 and 216 on Reed with all eight Flow accents at full strength. The crops are from 384 square images at five samples. The comparison uses the same camera, lighting, textures and outfit. Frame 211 has identical exported face positions and a small residual render difference (normalized full-frame RMSE 0.000072).

```sh
bash tools/character/tension-proof.sh "$work/pair"
node tools/character/tension-ui.cjs
node --test --test-concurrency=1 tools/character/*test.mjs
```

Ran the render and final cache checks separately. All 142 tests passed after adding the zero default to both cast files. The editor held frame 135 through editing, saving and undo. Served files and studio ZIP verified.

An independent Sol review of unlabeled rows slightly preferred the original on the first two frames. The stronger stretch gives the lip outline a sharper edge. Keep this as an optional control. The comparison does not establish improved acting. Next examine how the lip edge rolls into the corner and how skin shading changes there before expanding the movement. The §133 movie predates this control.

## 136 · Lip profile and contact

Face → Lip fullness changes the profile of both lips in scan coordinates. The center and paired side pads move forward and away from the mouth opening. A smooth falloff protects the contact edge. The first prototype moved the lower flank landmarks about 0.06 mm. Increasing the guard to six chart pixels fixed that. The profile is a static character feature applied to each posed mesh before contact correction. It adds no speech timing or measured muscle behavior. Zero preserves the earlier shape.

```sh
node --test tools/character/profile-test.mjs
node tools/character/warning-track.mjs "$work/clip.json" 100 100 100 100
node tools/character/tension-audit.mjs "$work/clip.json" --profile >"$work/profile.json"
```

[Profile offsets on ten actors](evidence/profile.json). Vertex 5514 advanced 0.869–1.068 mm at maximum fullness. The six closure landmarks matched the unedited actors on 12 sampled poses each, including the M and the subsequent rounded sound. The four packs passed the shared vertex test. This does not establish that other lip vertices never intersect or that the distant baked representation exposes a facial control.

## 137 · Lip profile on camera at d4d02bb

[Reed](evidence/profile.jpg) · [Imani](evidence/transfer.jpg). Use the §130 environment and local studio server. Render on CPU with a fixed mouth crop. In both sheets the top row is zero and bottom row 100. Speech around mouth, Enamel shade and Crown rounding remain at zero. Reed uses frames 119, 135, 211 and 216 at 1280 square with 24 samples. Imani uses 135 and 216 at 960 with 16 samples. The output retains sampling noise.

```sh
bash tools/character/profile-proof.sh "$work/profile"
bash tools/character/profile-transfer.sh "$work/profile"
node tools/character/tension-ui.cjs --profile
node --test --test-concurrency=1 tools/character/*test.mjs
```

The Reed run used the matching §135 zero cache and executed the export, render, check and montage stages separately. The guards compare scene inputs including textures, skeleton transforms, outfit and timing. Only the head positions and fullness setting may vary. They check the six lip contact points and compare triangle normals on the posed meshes. The independent Sol reviewer saw only the first two unlabeled Reed columns and slightly preferred the fuller profile for its lower-lip highlights. The dark corners, level gray teeth and strong separation between incisors still draw attention. The closed pose and rounded sound show a fuller rim. These frames do not establish speech realism or the behavior of the change during transitions.

144 Node tests passed. The browser test held frame 135 through edit, save and undo. The initial test harness referenced a Node variable in browser scope and was fixed by passing both key and value into the page.

The widest audition mouth, Imani, retained the same expression with a more prominent lower highlight. The mouth corners still taper to dark points. For all five exported poses per actor, 1,490 affected triangles had positive normal dot products against their originals. The minima were 0.889 on Reed and 0.911 on Imani. The served editor, evidence and studio ZIP were checked against the checkout.

## 138 · Enamel scattering experiment

Append oral to the tousled Cycles options for an experimental look. The default remains unchanged. Keep dentition.py and cycles.py together. No character fields or browser defaults change. Reuse the existing dentalShade, crownRound and lipFullness settings.

The crown sides have painted occlusion as well as geometric shadowing. This experiment reduces the quadratic darkening coefficient from 0.18 to 0.02, widens subsurface transport in enamel and changes the wet reflection. The soft tissues use warmer indirect fill. The small constant emission is an approximation in the fixed portrait lighting. It may show through in deep shadow. Treat this as a lighting test. There is no measured enamel response or validation in other lighting.

```sh
python -m unittest discover -s tools/character -p 'test_dentition.py' -v
```

Five unit tests passed including identical wear offsets and preservation of the shade control. The optional recorded closure test needs the §51 Smile cache. On the first two-column Reed study an independent Sol review narrowly preferred the old shading. The new look can merge the outlines of adjacent incisors. Do not enable it by default.

## 139 · Matched enamel review at a3caf68

[Reed](evidence/oral-reed.jpg) · [Imani](evidence/oral-imani.jpg) · [Speech](evidence/oral.mp4) · [Motion samples](evidence/oral.jpg) · [Luma data](evidence/oral-measure.json)

Top original and bottom oral in the stills. Left original and right oral in the movie. The stills use §137's full lip profile with the original dental controls at zero, frames 135 and 216. Reed uses the mouth crop from 1280 square at 24 samples and Imani from 960 at 16. The movie uses the separate §104 Reed cache with both dental controls at 100 and the original lip shape. It plays 24 consecutive rendered frames at 24 fps, frames 121–144 with licensed Cart audio, followed by a silent threefold slow replay. Both sides use the same baked head geometry and the same shading parameters outside the mouth. OIDN runs independently per frame with 9% original signal retained. Each side is 216 × 144 from a 600 square sensor at eight samples.

Use the §130 portrait environment. Start with the §137 study folder and the §104 rounded crown cache. The local run used /workspace/crown104 and assembled separately rendered §137 inputs with --assemble.

```sh
bash tools/character/oral-proof.sh "$work/profile" "$work/oral"
bash tools/character/oral-motion.sh "$work/round" "$work/oral/motion"
cp "$work/oral/motion/motion.json" "$work/oral/motion.json"
python tools/character/oral-summary.py "$work/oral" >"$work/oral-measure.json"
python tools/character/talking_study.py "$work/pair" --prepare-only
SMILE_CACHE="$work/pair/smile" python -m unittest discover tools/character -p 'test_*.py'
node --test tools/character/{dental,enamel}-test.mjs
```

Rebuilt both §51 exports and verified 168 matched samples and 18 retakes. All 58 Python tests and 9 dental JS tests passed. The projected mask uses the original welded triangles, worn tips and pinhole portrait camera. It omits the outer pixel of the visible teeth. Raw display luma percentiles exclude frames with fewer than 30 retained pixels. These numbers are approximate in the presence of lens blur, subdivision and sampling noise. They measure tonal changes only. The lower tenth percentile on frame 135 rose from 37.74 to 44.98 for Reed and 57.99 to 64.68 for Imani on a 0–255 scale. Frame 216 showed a stronger lift in shadow. This does not establish a better match to live action.

The movie contains 96 encoded frames and four seconds of AAC audio. The 21 source exposures with enough visible enamel showed a median change in per-frame median luma of +5.64. At this scale the change is subtle. The teeth still form a regular row and a dark band is visible below them.

[Three treatments on Reed at 135](evidence/oral-grade.jpg) show a milder candidate above the original and the stronger oral look. A second blind model review narrowly favored the top over the middle. The milder treatment restores more lateral shadowing, varies the side teeth and reduces the emission and scattering. Reproduce with `bash tools/character/oral-grade.sh "$work/profile" "$work/oral"`. I ran those stages separately and verified that the isolated patch recreates the tested material file byte for byte. This single pose is insufficient to select a new default. Test the milder version through the complete speech phrase and inspect actual incisor contours and tongue visibility next. All six evidence files matched the live studio and its verified ZIP.

## 140 · TH and DH articulation

The Flow panel now has TH reach. Click the label to seek to frame 106 in “month”. The control adds a nonnegative tongueReach channel in the performance file. The old tongueLift still handles L, T, D and N. These sounds shared the same up-only gesture with TH and DH. The new controls are independent. Zero leaves the track absent. The exporter, saved performance and browser use the same curve. No campus edits.

```sh
node tools/character/warning-track.mjs "$work/clip.json" 100 100 100 100
node tools/character/tongue-track.mjs "$work/clip.json" "$work/reach.json"
node --test --test-concurrency=1 tools/character/*test.mjs
READING_TAKE=flow node tools/character/story-ui.cjs
```

The command bakes the estimated dental sounds at 120 samples per second within each gesture and refuses to overwrite an authored channel. The rig narrows the tongue tip and follows the gap between the posed central incisors. It releases as the lips seal. The tip anchor is chosen at bind time. Film and Studio retain the required anatomy. Game and mobile ignore this channel. Older players that reject unrecognized channels need the updated performance module before importing new tracks.

150 JS tests passed. The Flow browser test exercised seeking, blending, switching cast links, saving and resetting. The final collision adjustment changes the internal tongue mesh only. This is hand-authored timing against licensed speech. The lead and release times have no synchronized facial capture reference.

## 141 · Tongue contact and visibility at e528821

[Paired clip](evidence/tongue.mp4) · [Stills](evidence/tongue.jpg) · [Depth samples](evidence/tongue-depth.json) · [Cast results](evidence/tongue-cast.json)

Use §130 portrait dependencies, checkout server and a fresh directory. I ran the components in stages, including --motion and --assemble. The matrix command generates Film facial geometry in Node and tests the changed triangles at 25, 50, 75 and 100 percent. Its four checks were followed by a separate summary step. Python passed the 58 existing tests using the §51 Smile cache and both new contact tests separately.

```sh
bash tools/character/tongue-proof.sh "$work/tongue"
bash tools/character/tongue-matrix.sh "$work/tongue"
SMILE_CACHE="$work/pair/smile" python -m unittest discover tools/character -p 'test_*.py'
```

Reed at maximum lip fullness, eight Flow accents at 100, unchanged teeth, 1024 square sensor, 16 Cycles samples. Stills show original above reach for 105, 106 and 208. The clip shows original left and reach right. The nine source exposures from 102 through 110 isolate the end of “month” and its transition. The first 0.375 seconds use the licensed voice at 24 fps. A silent fivefold replay follows. Five unchanged poses share rendered images after input equality checks. This short study cannot establish realism in a sustained performance.

In the first prototype, frame 106 added 16 tongue and tooth triangle pairs on Reed. After narrowing the motion, aligning it with a stable tongue landmark and adjusting compression to the posed blade, the contact reports on 19 Film samples matched. Ten existing pairs remain in the posterior region of this source mesh. The audit compares ten adult actors at 21 frames carrying a nonzero cue per actor at each of four strengths. It found no new tooth intersections or reversed normals on moved tongue triangles. The smallest normal dot was 0.108. Maximum local advance across actors at full strength ranged from 10.19 to 12.75 mm. This is a sampled test. Arbitrary captures, other poses, soft tissue intersections and transitions between samples still need scrutiny.

At frame 106 the near edge of the projected tongue surface moved from 18.44 to 10.62 mm behind the lip midpoint. This measures the tenth percentile of camera depth on the visible tongue region at a 384 square pinhole projection. The area remained about 95 pixels. The independent blind reviewer noticed a faint pink sliver but had low confidence that it read as the tongue. The tip is still hidden behind the teeth in much of the shot. Revisit the timing of jaw opening against a real reference before increasing travel. Keep zero on existing takes.

Verified the 54-frame, 738 × 246 H.264 comparison and sampled all nine original exposures from the encode. The five updated browser modules and four evidence files matched the served preview and ZIP.

## 142 · Short hair lock formation

Append bundled to the tousled Cycles flags to gather neighbouring guide families after their individual waves. Requires comb.py, tufts.py, locks.py and cycles.py together. Existing shots retain their prior behavior. The film option reads the existing separation field. It bypasses recipes outside 3 to under 12 cm and tapers out between curl 20 and 45. On eligible cuts, folded child segments get a local midpoint correction after trimming. This also repairs pre-existing folds in short temple hairs. Each guide keeps seven children.

The first attempt introduced 144 new angles above 90 degrees on Reed. After correcting interior samples there were zero across 52,640 strands, with identical roots, thickness and pigment. A test caught movement along the guide from the scalp constraint. That constraint now works within the transverse plane. Run the following with §130 dependencies. The last command exports and renders both actors. To isolate Reed use the first iteration of the actor loop and run bundle-check.py with Reed as second argument.

```sh
python -m unittest discover tools/character -p test_tufts.py
bash tools/character/bundle-proof.sh "$work/locks"
```

The provisional uniform pull makes dark grooves by the temple. An independent Sol review of the first pre-correction Reed comparison preferred the original. Keep this experimental.

## 143 · Varied separation and motion audit

Each lock gets its own deterministic cohesion. Eighteen percent of guides receive a much weaker pull to break up the continuous ridges. On Reed this reduced average tip spacing from 8.885 to 8.090 mm, compared with 7.492 for the uniform pull. Measure the same seven child indices against their neighbours’ leaders on non-self guides longer than 30 mm. The most extreme arc-length correction is 11.42 mm, including the repair of folded segments. This method does not conserve individual fibre length.

The §142 proof script also checks all five exported hair offsets in frame order 0, 119, 135, 211 and 216. With the static correction alone, Reed has zero reversals at rest but 690 angles over 90° on frame 135, down from 3,128. A rest-only check cannot detect this. The §51 Smile cache was rebuilt and all 64 Python tests passed.

## 144 · Groom correction through motion

A new repair_bends flag in the optional Cycles archive selects the same post-motion correction in locks.py and filaments.py. Existing archives omit the flag and retain exact prior displacement. Keep these modules together with tufts.py. The correction uses local midpoint updates at folds, with a bounded iteration count. It preserves the strand endpoints and does not mutate the rest pose. The proof now fails on any remaining posed angle above 90° in either bundled actor. This test checks the control polygon. It cannot detect intersections between hairs or with skin.

```sh
python tools/character/talking_study.py "$work/pair" --prepare-only
SMILE_CACHE="$work/pair/smile" python -m unittest discover tools/character -p 'test_*.py'
bash tools/character/bundle-proof.sh "$work/locks"
python tools/character/bundle-check.py "$work/locks"
```

The Python suite passed all 65 tests. The two production archives had no reversals in the five poses, including frame 135 where the original had 3,128 on Reed and 1,817 on Soren. Re-run the pose audit after changing motion or trimming because the bounded solver has only been verified on these inputs.

## 145 · Isolate the correction from styling

Use tousled passes relaxed in Cycles to leave the artist’s original waves alone while repairing folded polygon segments after tip animation. It is mutually exclusive with bundled. The detail pass uses the same cache flag as §144. The two styling trials made the bright, repeated ridges on Reed’s outer sweep more obvious. For a production adoption test, try relaxed first.

```sh
bash tools/character/bundle-proof.sh "$work/locks"
python tools/character/bundle-check.py "$work/locks" Reed --variant relaxed
```

The second command requires identical rest positions and checks that the posed endpoints do not change. The relaxed Reed run at frame 135 repaired 3,128 bends across 2,264 of 52,640 strands. The static archive deliberately retains the original folds for this variant. Only the evaluated curves include the repair. No default change to the browser or film renderer.

## 146 · Side part under the same performance at 1b2208d

[Full portraits](evidence/portraits.jpg) · [Original and bundled](evidence/bundle.jpg) · [Reed styling trials](evidence/sweep.jpg) · [Reed original, relaxed, bundled](evidence/relaxed.jpg) · [Cast measurements](evidence/bundle.json) · [Isolated measurements](evidence/relaxed.json)

Use the §130 CPU environment, the local editor on port 4173, CHARACTER_HDR pointing at the same room HDR, and a fresh work directory. The proof was run in stages. Editing the shell script during the first run broke assembly after the last render, so the final version also supports a separate assembly step. The second command only requires completed caches and the rendered folders.

```sh
bash tools/character/bundle-proof.sh "$work/locks"
bash tools/character/bundle-proof.sh "$work/locks" --assemble
```

Frame 135 of the Warning track at 24 fps. Fixed 768-square Cycles camera, 12 samples, 6× filament resolve, grain .04. Both actors deliberately use maximum facial ageing and lip fullness to match §137. Soren keeps his own colour, density, hairline, grey percentage and face while borrowing the cut, length, part, fade, curl, volume, flow, wisps and separation from Reed. The images compare hair treatments, not chronological ages.

The earlier styling trials show original, uniform grouping at d2df85c and varied grouping at 96c5985 before the post-motion correction. Render Reed with each revision using the same proof settings and crop 438x233+207+20 with montage -tile 3x1 -geometry +1+1 -quality 98. A second blind Sol review ranked the original first, varied second and uniform last. The repeated ridges on the lit side still look sculpted. Grey highlights on Soren read as wires. The two portraits also show similar squints, smiles and tooth shapes. The existing sustained reading predates these changes. This is a still comparison with five geometry samples per actor.

At portrait size the relaxed correction looks nearly identical to the original. It is a geometric cleanup with no clear visual win. All 65 tests passed with the §51 cache. The final --assemble run passed, the six new files matched the preview server byte for byte, and the rebuilt studio ZIP passed its integrity test.

## 147 · Actor smile response

Two optional actor controls under Face. Actor smile restraint ranges from 0 to 100. Smile bias ranges from −100 to 100. Positive favours the actor's anatomical left by releasing the right, negative favours the right. Both default to zero in saved v1 recipes. The separate recording control edits delivery.restraint on the shared clip. The actor controls operate after sampling that clip, before face contact and cheek deformation. They affect playback of imported performances too. Keep them at zero for literal replay.

Releasing smile-linked upper lip, dimple, cheek and lid actions preserves the independent component of a vowel or squint. The mapping is an artistic approximation. Full autoSeal bypasses it and no new smile is generated at rest. The mouth, cheek and eye actions are adjusted together at Film, Studio and Game. The distant face pack has only 51 vertices and identity shapes, so it skips this evaluation. Its head and stride timing are unchanged.

```sh
node tools/character/warning-track.mjs "$work/clip.json" 100 100 100 100
node tools/character/restraint-audit.mjs "$work/clip.json" >"$work/restraint-cast.json"
node --test --test-concurrency=1 tools/character/*test.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/tension-ui.cjs --restraint
CHARACTER_CPU_CANVAS=1 node tools/character/tension-ui.cjs --bias
```

The first suite exposed two round-trip regressions in the age roster. ages.json now includes both defaults. A separate new test incorrectly assumed the mobile pack retained expressive shapes. It now verifies exact identity-only geometry at that tier. At frame 135 of Warning, full restraint lowered the sampled mouth corners by 3.992–6.455 mm across ten actors. The six lip contact landmarks matched at frames 211 and 212. The audit covers eleven speech samples per actor per setting. No changes to the campus or its film entry point.

[Cast and blink measurements](evidence/restraint-cast.json). The first pass left the blink channel alone but opened a gap up to 0.294 mm on previously closed left lids in Ellis and Imani at frame 123. The corrected response fades out cheek release as the lids descend. No measured central gap crossed from closed to open on the two blink samples. Maximum absolute change was 0.051 mm rounded up. Some original poses already have positive gaps, especially on the trailing right lid at 228. This is a regression check at the centre of each eye. It does not guarantee an airtight seal along the entire rim. Both editor tests passed, including live actor reuse and signed bias readout.

## 148 · Smile comparison at 8b6e9d1

[Clip](evidence/restraint.mp4) · [Matched crops](evidence/restraint.jpg) · [Full portraits](evidence/delivery-pair.jpg) · [Triangle diagnostics](evidence/restraint-turns.json)

Use the §146 locks directory and §130 CPU environment. I reused the original portrait caches and ran the steps separately. The two changed stills were rendered before the blink fix. The five static samples have blink weights below 0.3 on both sides, so that fix is inactive there. The movie uses the correction. A new expression sensor crop in cycles.py keeps both brows, eyes and the mouth together.

```sh
bash tools/character/restraint-proof.sh "$work/locks" "$work/delivery"
for a in Reed Soren; do
  python tools/character/restraint-check.py "$work/locks/$a" "$work/delivery/$a"
done
bash tools/character/restraint-motion.sh "$work/locks" "$work/motion"
python tools/character/restraint-check.py "$work/motion/cache0" "$work/motion/cache100" --report
```

Stills use §146 settings, frame 135, original on left and edited on right. Soren at 100 restraint above Reed at 10 with bias −95. Both pairs passed the still check, including identical poses on frame 211, unchanged animation matrices, outfit, groom inputs and textures. The nearer mouth corner releases on one side for Reed. Soren looks less like he is grinning through the line. An independent review still read Soren as middle-aged, with much of his age carried by hair. Both retain glassy eyes and regular teeth.

Motion compares Soren at zero on left and 100 on right. Source frames 120–143, 24 fps, 480-square Cycles sensor, four samples with denoising, 240 × 264 per view. First second with licensed speech then a silent half-speed repeat. Both views blink, then the restrained face opens its eyes wider and shows less enamel. Timing remains estimated. This brief, grainy crop cannot establish live-action quality.

The strict geometry check failed at 122. Use --report to enumerate the entire interval. Nineteen triangle normal differences over 90° across 11 frames between settings, one near the eye and 18 near the lip corners. Across successive frames the original had 100 such turns and restraint had 119. These include very small triangles and moving lids. A large normal change alone cannot establish inversion. Inspect source vertices around 6207 and 5674 before production adoption. Keep extreme settings experimental. The Node suite passed 156 tests after correcting blink support. Preview files matched the checkout, and the updated studio ZIP passed its integrity test.

## 149 · Optional Film lip corner support

The tiny inner lip folds moved inconsistently during §148. corners.mjs fits a local affine displacement on each side using the undeformed ICT scan. Support fades by edge distance, with a maximum blend of 90% at slider 100. It is independent of frame history, preserves translation and runs after lip and incisor contacts. Enable through Face → Lip corner support · Film. Face packs without this topology ignore the setting. The default is zero.

```sh
node --test --test-concurrency=1 tools/character/*test.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/tension-ui.cjs --support
```

All 158 Node tests passed. New tests cover rigid translation, separation of sides, linearity, slider bounds, deterministic seeking and reset. The browser test verifies in-place changes, saving, undo and URL overrides. A first four-ring fit removed all 128 events in the short test but introduced eight others on Amara and Imani. I widened the patch to six rings and compared tapers on the same 24-frame window. Treat that window as tuning data.

## 150 · Surface motion at d79a9e2

Use the §148 motion directory and §130 environment. Reuse the before renders when repeating only the fit. I ran the exports, checks and assembly separately, retaining the first before renders. Soren’s frames 130 and 139 use a 1440-square sensor with the mouth crop and ten samples in Cycles.

```sh
bash tools/character/support-proof.sh "$work/motion" "$work/support"
python tools/character/support-check.py "$work/motion" "$work/support"
bash tools/character/support-render.sh "$work/motion" "$work/support"
node tools/character/support-cast.mjs "$work/support/clip.json" >"$work/corners-short.json"
node tools/character/support-cast.mjs "$work/support/clip.json" --reading >"$work/corners-reading.json"
node tools/character/support-cast.mjs "$work/support/clip.json" --reading --plain >"$work/corners-plain.json"
STUDIO_URL=http://localhost:3000/character.html node tools/character/support-page.cjs
```

The Soren cache comparison matched animation matrices, surface textures and wardrobe. Across 638 triangles touching 276 affected vertices, frame-to-frame normal changes over 90° fell from 11 to zero on the original delivery and 29 to zero under full restraint. Differences over 90° between the two settings went from 18 to zero. Maximum local displacement was 0.649 mm. The earlier eye issue lies outside this patch.

The ten-actor audit samples the same Film facial geometry without the body renderer. It checks finite coordinates and exact retention of six central contact landmarks. Frames 120–143 with restraint had 128 turns before and zero after. Across all 186 samples per actor at frames 50–235, original smile went from 836 to 22 with 13 new turns and full restraint from 869 to 21 with 12 new turns. Max scaled displacement reached 1.313 mm. Full reading includes the tuning window. These are counts of triangle/frame events, not evidence of a visible inversion. The matched crops look nearly identical under sampling noise. No full-length retake was rendered. Review other clips and intermediate settings before adoption.

The interactive report uses all three measurements. The narrow viewport test passed at 375 px and the served files matched local copies. The studio ZIP passed its integrity test.

## 151 · Weathering in the shared skin chart

Skin weathering is a saved 0–100 control for adult recipes. Zero bypasses both new fields. The Game map averages the fine relief over each 3 × 3 footprint. Studio and Film share the full 1536 atlas and tangent slopes. The distance mesh has no skin atlas. Changing to a younger growth stage clears the control. No campus changes.

The furrows follow the ICT scan chart. Each has a narrow depression and broader asymmetric banks. Pigmentation combines seeded patches at different scales with local redness. These patterns are anchored by identity and UV, independent of the actor name, pose or amount. Depth does not respond to changing muscle tension yet. The first test had overly even forehead grooves and deep under-eye lines. A blind Sol review preferred the softer revision for naturalism but read it as middle-aged without the hair. This is a visual effect, not a chronological age estimate.

```sh
node --test --test-concurrency=1 tools/character/*test.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/weathering-ui.cjs
```

The browser test rebuilt Soren at frame 135, saved and undid the change, loaded a URL override and checked the younger actor bypass. The working volume filled during this pass. I removed only regenerable projection/*.npz intermediates in the old finish/tousled/passes cache. Existing EXRs, curve archives and all final media remain.

## 152 · Two fixed-camera skin studies at 3038bed

[Soren skin only](evidence/weathering.jpg) · [Three versions](evidence/late.jpg) · [Full experimental portrait](evidence/soren.jpg) · [Imani skin only](evidence/weathering-transfer.jpg)

Use the §130 CPU environment, local server on 4173 and §148 delivery directory. Use fresh output directories. The first Soren pair was generated before the Game-only normal averaging change. Film uses identical relief math.

```sh
CHARACTER_CPU_CANVAS=1 node tools/character/late-ui.cjs
bash tools/character/weathering-proof.sh "$work/delivery" "$work/weather"
python tools/character/weathering-check.py "$work/delivery/Soren" "$work/weather/Soren"
bash tools/character/late-proof.sh "$work/late"
bash tools/character/late-sheet.sh "$work/delivery" "$work/weather" "$work/late"
bash tools/character/weathering-transfer.sh "$work/transfer"
python tools/character/weathering-check.py "$work/transfer/cache0" "$work/transfer/cache100"
```

Cycles CPU, room HDR, AgX, Warning frame 135 at 24 fps. Soren uses 768 square, 12 samples and 6× filament resolve. Imani uses the expression crop of an 896 sensor, 16 samples and no extra filament pass. Grain .04 throughout. Compare within each row. For each skin-only pair the export guard checked samples 0, 119, 135, 211 and 216, matching scene, facial and wardrobe buffers, other maps and protected eye and lip patches. The full Node suite passed 162/162. Both browser checks passed, including exact saved recipe recovery. The served studio files and ZIP contents matched the staged changes.

Soren runs from the §148 control to weathering 100 to a combined study with reduced cheek volume, heavier lids, thinner lips, chin and nose changes, dental adjustments and lip corner support. Hair and performance stay fixed. One independent Sol read ignoring hair estimated 48, 52 and 55 respectively, preferred the middle face and flagged vertical chin streaks. Imani's second image has more visible lower lid folds but the forehead and glabella lines look traced. Neither comparison establishes convincing old age or natural acting. Only one frame per variant was rendered here. Check beard direction, lid contours and expression-driven fold depth before promoting a preset.

## 153 · Softer skin folds and film strain

The first §152 Imani render had continuous high-contrast tracks across the forehead. A broader lower bank now carries most of the shape, with a sharper valley that varies along each fold. The forehead and glabella receive less contrast. This changes the look of adult recipes with nonzero weathering in atlas tiers. Zero remains the default. A blind Sol review preferred the revision and noted the loss of fine age definition.

Set CHARACTER_STRAIN=1 on export.cjs to add a relaxedNormal image for the Film head when weathering is enabled. The normal texture on that material remains the full-depth endpoint. Both maps are tangent-space, linear data. They match outside the weathering field. The Cycles adapter blends them before normal conversion using a point attribute on the welded head. Older caches require no extra images and keep static shading.

The reference is the actual exported frame-zero head, which may already be expressive. Sum surface area of adjacent skin triangles per vertex, then divide by the corresponding reference sum. The blend weight is 0.64 + 0.36 tanh(11 × (1 − ratio)), smoothed twice through incident triangles. Points without skin faces keep the resting value. No previous sample is needed. This is a local area heuristic. It cannot tell shear from a rotation when area is unchanged. Pigment, cavity tint and gross anatomy remain static with respect to this effect. Browser playback still uses the fixed material.

```sh
node --test tools/character/weathering-test.mjs
python tools/character/strain-test.py
bash tools/character/strain-proof.sh "$work/transfer" "$work/pressure"
bash tools/character/strain-motion.sh "$work/moving"
```

Use §130 environment and the §152 Imani transfer directory from 87708a4. Run Blender jobs sequentially. Concurrent renders exceeded this machine's memory budget. The five-pose comparison matched all scene data, binary geometry and other maps after normalizing file numbering. The extra map matched the no-weathering head normals byte for byte. The test covers rigid motion, compression, stretch, degenerate triangles and deterministic random seeks. At samples 0, 119, 135, 211 and 216 median per-vertex blend ranges were 0.176 on the forehead, 0.331 on the lower lids and 0.381 at the mouth corners. These are shader weights. Visual impact requires separate inspection.

## 154 · Imani on “gave them warning” at 8aff452

[Switch between treatments and play the clip](strain.html) · [Motion](evidence/strain.mp4) · [Matched frame](evidence/strain.jpg)

The images show §152 weathering, revised fixed folds, then the revised Film shader with local compression. All use the same head, frame 135 and §152 render settings. The optional export flag was restricted to Film after the first still export. The motion export exercised that final path. The stills and motion used the commands in §153, with stages run individually. Copy the resolved 0002.png files from transfer/100, pressure/0 and pressure/1 to evidence/strain-{original,soft,posed}.png respectively. Copy pressure/strain.jpg and moving/strain.mp4 to evidence. Serve the checkout and run `node tools/character/strain-ui.cjs`.

Motion uses a 544 square sensor with expression crop, five samples, the room HDR and .04 grain. Output is 272 × 300. The excerpt begins during “gave” at 8.5 seconds. The lips meet around frame 211 during the estimated M in “them” and open into the next word. The eyes narrow late in the shot. The gaze looks fixed through the opening. Bright even enamel, the continuous pink lower lid edge and denoising on the brows remain distracting. This sample cannot establish sustained acting quality or isolate temporal improvements from the static treatment. Test dentalShade and meniscus opacity separately. No change to those settings in this comparison.

The 24 source frames play at 24 fps followed by a silent half-speed replay. ffprobe counted 72 frames and three seconds of H.264 and AAC. Silence detection starts at 0.992 s. Focused weathering, lid, lip and restraint tests passed 18/18.

The three-way comparison shows a softer forehead. The difference between the fixed and pose-driven versions is barely visible here. The 375 and 1280 px page checks passed on both the checkout and the served studio, including video playback into the replay. The updated ZIP passed integrity and file checks.

## 155 · Two isolated surface tests

[Enamel 0 and 70](evidence/imani-enamel.jpg) · [Tear strip opacity .28 and .16](evidence/imani-rim.jpg)

Repeat with the §153 pressure/cache1 folder, §130 environment and a fresh destination. The 1280 square sensor retains the 95 mm camera. Each Cycles pair uses frame 135 at 16 samples, the same room, AgX and .04 grain. Within each pair only the named setting changes. Use the script's teeth.jpg and lid.jpg for the two links respectively.

```sh
bash tools/character/rim-proof.sh "$work/pressure/cache1" "$work/rim"
python -m unittest discover -s tools/character -p test_dentition.py
```

The right incisors are warmer and slightly darker in the second treatment. The crowns still have unusually regular borders. The optional thinrim flag makes little difference to the continuous line under the eyes. Both treatments remain opt-in. The next speech comparison uses the unchanged original surfaces.

Portrait modes outside the tousled path used to ignore dentalShade. They now apply its relative attenuation to their own existing colour field without adding any crown trim. Old recipes at zero bypass this step. The four matched renders exercise the tousled path. Unit tests cover the alternate material through its Blender colour buffer interface, including monotonic shade, unchanged alpha and unused vertices, linear interpolation and unchanged geometry. Seven dental tests passed. The optional §51 Smile closure fixture was unavailable.

## 156 · Listener glance on Flow

The performance asset assets/character/listener.json holds eight frames of horizontal and vertical gaze offsets in radians and lid relaxation in [0,1]. Use listenerTake in src/character/listener.mjs before validating the clip. The studio reads it only with take=flow&gaze=listener. Eye controls remain editable in seconds. The layer leaves the original take intact and rejects a second layer on top of edited keys.

```sh
node --test tools/character/listener-test.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/listener-ui.cjs
python -m unittest discover -s tools/character -p test_eye_motion.py
python tools/character/strain-gaze.py "$work/moving"
bash tools/character/listener.sh "$work/moving" "$work/listener"
```

Start with §154 moving cache, PNGs and source clip. Same CPU environment and server. The initial render converted the frame keys inline. The script now shares the studio converter. The cache guard ran separately. Keep the projected sensor at 544 square for this shot. It uses the Cycles expression crop origin with integer border truncation.

Both Node tests passed, including a 48 Hz check that the underlying speech and head controls match. The ten age-study heads used Film vertices without textures or globes. Central lip gaps stayed within 0.05 mm between takes in local head space at frames 209, 211, 212, 214 and 217. The M at 211 and 212 stayed closed within that tolerance. This is a landmark test only. The editor test verified eight keys on Imani at frame 209 and checked removal and undo. Six eye measurement tests passed.

In the paired exports the teeth, head transform, body, maps and speech tracks matched. Do not assume that a brow or blink shape acts only on the upper face. The first guard found a small change on the tongue. The maximum point displacement below −40 mm in head space was 0.040 mm versus 1.29 mm overall. The check now distinguishes the socket, which shares the cavity material, from the lower face. All face positions matched again by frame 217.

## 157 · Matched Imani glance at d6e83f8

[Interactive comparison](listener.html) · [Movie](evidence/listener.mp4) · [Original measurement](evidence/hold-pupils.json) · [Alternate](evidence/listener-pupils.json)

Follow §156. I edited the shell script during a running render, which interrupted assembly after resolve. I checked that all 24 PNGs existed and ran the assembly stage separately. To reproduce from completed PNGs run the commands below. The script generates the film without changes to enamel or tear film.

```sh
bash tools/character/listener.sh "$work/moving" "$work/listener" --assemble
cp "$work/listener/listener.mp4" docs/character/evidence/
for ext in png json; do
  cp "$work/moving/pupils.$ext" "docs/character/evidence/hold-pupils.$ext"
  cp "$work/listener/pupils.$ext" "docs/character/evidence/listener-pupils.$ext"
done
node tools/character/listener-page.cjs
```

The first second is frames 204–227 with the same licensed speech on both sides, followed by one silent replay at half speed. Verified 72 frames at 544 × 300 with a three-second AAC track. The head-relative projected binocular pupil step peaked at 0.86 px in the original and 1.88 px in the alternate, with shifts over a pixel at 214 and 215. All 24 samples retained at least 75% geometric visibility of both pupils. The median distance between the predicted pupil and measured dark patch was 1.06 px and 0.98 px respectively. These are estimates at the actual sensor resolution. Highlights and lash shadows affect the dark patch. The larger glance is easier to see, but the eye surfaces still look glassy. The short excerpt cannot establish natural conversation or photorealism.

The local Python server ignored byte ranges, preventing the frame buttons from seeking. The page now loads the 886 kB video as a seekable blob over HTTP. All three seeks and replay passed at 375 and 1280 px on both checkout and staged page. The served assets and rebuilt ZIP were verified.

## 158 · Film lash fan and visible coverage

Use the §130 CPU environment and serve the checkout at 4173. The Film WebGL lines and Cycles curves share the same 336 attachments. The saved lashFan field ranges from 0 to 100 with a zero fallback. It lifts and lengthens upper lashes toward the centre and increases shaft width and lower length. The earlier guide arrays were verified unchanged. Studio, Game and Mobile retain their existing detail levels. The optional fan render flag forces full strength on old caches. Otherwise the tousled path reads the saved recipe.

```sh
node --test --test-concurrency=1 tools/character/{lashes,lid-weight,aging,profile,contour}-test.mjs
python -m unittest discover -s tools/character -p test_eyelids.py
python -m unittest discover -s tools/character -p test_strands.py
CHARACTER_CPU_CANVAS=1 node tools/character/fan-ui.cjs
bash tools/character/fan-proof.sh "$work/fan"
for x in 0 50 100; do
  python tools/character/lash-guides.py "$work/fan/cache" "$work/fan/guide$x.bin" --fan "$x"
  node tools/character/lash-parity.mjs "$work/fan/cache" "$work/fan/guide$x.bin" "$x"
done
```

The guide baker writes the neutral portable asset and endpoint factors. The fan argument affects only the sampled binary reference. Each setting compared 26,208 points across 13 poses with maximum coordinate error 7.46e-9 m or less. The first live test showed a stale WebGL vertex buffer after changing the guide evaluator. Copying updated positions into the bound buffer fixed it. The editor then passed URL load at 100, an in-place edit to 38, save and exact undo at the same frame. The focused tests passed 19 Node and 7 Python.

Cycles writes a Lash coverage pass with tousled passes. CHARACTER_LASH_DETAIL=1 uses contrast only where the renderer saw actual curves. It suppresses isolated hits and leaves dense interiors alone. Default resolve is unchanged. The alternate pane lighting and CHARACTER_LINEAR=1 HDR filter order are research switches only. The latter uses the pinned OIDN 1.4.3 C API. I tested both on frame 135 before the environment restart. The window reflection read darker and glassier to a blind Sol reviewer. Filtering before AgX did little for shaft visibility. Keep the original lighting and display resolve for this study.

Storage note · I compressed scene.json for the five historical scratch/take through scratch/take5 exports beside their already compressed face buffers. Each scene.json.zst decompressed byte-identically before removing the uncompressed copy. Restore a needed file with zstd -d in its folder. The Cloud restart cleared temporary shared-memory caches. The final proof was re-exported after restart.

## 159 · Matched Imani blink at 7ab0965

[Review and Studio link](lashes.html) · [Three stills](evidence/fan.png) · [Blink](evidence/fan.mp4) · [Coverage](evidence/fan-mask.png) · [Report](evidence/fan.json)

Use §158 and copy fan.png, fan-mask.png, fan.mp4 and fan.json from the proof directory to docs/character/evidence. I ran the export and renders separately on a pre-slider cache with the full-strength override, then used fan-proof.sh with --assemble and corrected the final video timestamps using its updated ffmpeg step. The old cache falls back to zero without the override.

The 1280 square sensor at frame 135 used 16 samples. From the top, the crops show baseline, full fan, then full fan with detail recovery. The blink uses 11 frames (119–129), the 960 sensor and eight samples. Top and bottom use the same full fan EXRs. Only the lower row uses the extra detail pass. The 384 square movie repeats three times at one-third speed, 99 encoded frames at 24 fps. Both eyes disappeared in the visible eye pass at 123 with a small sliver at 124. All pixel changes were confined to visible lash samples. The lower row can still look uneven. This crop cannot establish natural acting. Staged images, playback into the second blink, widths 375 and 1280, and package integrity passed.

## 160 · Long hair around the face

The optional v1 field `frontLayers` defaults to 0. The Layered waves preset sets it to 100. The slider redirects a stable subset of front guides on cuts over 20 cm. Length sets the drop, part biases density and curl controls the hanging arc. Existing loose wisps retain priority. Film exports the edited guides. Studio and Game draw thinner ribbons for these locks. Mobile keeps its coarse outline and triangle count. Moving this slider replaces the hair geometry on the existing mesh, preserving the attached head, textures, shader and traversal order. Changing presets resets the slider to the saved cut value.

Run from the worktree root with the existing Blender, Chromium, Three, Playwright, Python resolve dependencies and the same room HDR as §159 (SHA256 starts 09e871a2f2bb3439). Serve the checkout on loopback 4173. Use a fresh path on a volume with room for the exported frames.

```sh
node --test --test-concurrency=1 tools/character/{test,layers-test,curls-test}.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/layers-ui.cjs
CHARACTER_HDR=/workspace/hero/room.hdr bash tools/character/layers-proof.sh /dev/shm/layers
bash tools/character/layers-proof.sh /dev/shm/layers --assemble
```

The check compares all hair roots, pose matrices, offsets, face and outfit vertices and exported texture bytes at source frames 0, 119, 135, 211 and 216. It samples each changed guide after the first segment against a half-millimetre front projection of the skin. Smallest positive depth gaps were 5.15 mm for Imani (438 of 7,280 guides changed) and 9.31 mm for Celia (409 of 6,960). These distances are along the local depth axis. The check excludes empty pixels and embedded roots, and cannot certify a collision-free groom after Cycles adds child hairs or between samples.

The 53 tests in the combined run passed. The subsequent centre-part regression passed separately. Chromium loaded the slider at 100, changed it to 38, downloaded that recipe and undid the change. It checked the actor reference, frame 135 and the Z coordinate of every guide tip. The software-rendered browser is slow. This verifies state retention without asserting a real-time editing budget.

## 161 · Matching portraits for 8690708

[Compare both characters and open Studio](layers.html) · [Imani](evidence/layers-imani.jpg) · [Celia](evidence/layers-celia.jpg)

Frame 135 of the warning reading, 768 square, 12 samples, tousled Cycles passes, AgX, 6× filament sampling, .04 grain and visible-lash detail. Left is 0 and right is 100. Both use full lash fan. Imani has weathering at 100 and Celia at 0. The renderer used the same lighting and optics for each pair. §160 collects the commands into one script. I ran export, render and resolve in stages, then ran the assembly mode on those results. Imani's left image used the §159 frame 135 cache at slot 12 with the equivalent fan flag. I re-exported her control at the same five poses as the variant for geometry comparison. Copy the two layers-*.jpg files from the proof directory into docs/character/evidence.

The new locks interrupt the smooth arch at the temples. Imani's front curls echo each other, the crown is still too even and the part looks serrated. Celia's gold streaks are especially strong. Keep this as an optional edit. Revisit crown lift, pigment contrast and curl timing independently. The portraits also show similar smiles, conspicuous enamel and waxy skin. No new speech or photorealism claim follows from the hair comparison.

## 162 · Film pigment highlight control

The projected log-pigment field previously multiplied the entire display RGB value even in strong highlights. Optional `--shoulder` in filaments.py maps the peak channel m to m·g/(1−m+m·g), preserving channel ratios. Skin and lash gains stay independent. This is a display contrast adjustment, with no change to the physical curve shader. Filaments now accepts `--out` to keep the original frames. The same switch is available in speech.py with `--filaments` and recorded in its report. Defaults preserve existing resolves.

```sh
(cd tools/character && python -m unittest test_filaments test_hair_light test_motion test_silver)
python tools/character/speech.py --help
bash tools/character/sheen-proof.sh /dev/shm/layers /dev/shm/sheen
```

Use the §160 passes. I ran filaments per actor, followed by the last command with --assemble. Seventeen tests passed. I checked the speech CLI and did not render a new speech sequence. On the original lossless 768 px resolves, no pixel outside the Cycles Strand pass changed. At coverage over 95%, Celia went from 362 pixels with a channel at 255 to zero among 113,709. Imani went from 100 to zero among 132,499. The brightest waves also lose some fine contrast, especially on Imani. Check temporal stability before adopting it as the standard film treatment.

## 163 · Isolate relief contrast on the same EXRs

The film resolver now takes a separate multiplier for post-denoise relief contrast. Use `--skin-relief 0` with filaments.py or speech.py for the shader-only treatment. The default of 1 reproduces the earlier treatment. This option leaves the material bump, pigment term and lens coverage intact. The speech report records the setting. No editable skin data is lost.

```sh
(cd tools/character && python -m unittest test_skin test_filaments test_hair_light test_motion test_silver)
bash tools/character/relief-proof.sh /dev/shm/layers /dev/shm/sheen
```

The 21 unit tests passed. The CLI reproduced both exploratory zero-relief renders byte for byte. The cropped comparisons use the same softer hair highlights on both sides. Celia's chin is less grainy at zero. Imani loses some texture around the cheeks, and the hard edges of Celia's freckles stand out even more. Preserve the original default pending a moving test and further work on skin pigmentation.

## 164 · Crown variation for long waves

The v1 `crownBreak` control defaults to zero. Length above 21 cm and curl above 28 phase in the effect. It reaches full strength at 31 cm and curl 42. Studio replaces the groom geometry in place. Film receives the same edited curves, and Mobile applies a reduced displacement to the coarse shell before scalp clearance. No added triangles. The editor changes the number of front locks and the shape of the crown independently.

```sh
node --test --test-concurrency=1 tools/character/{layers-test,curls-test,test}.mjs
CHARACTER_CPU_CANVAS=1 node tools/character/layers-ui.cjs --crown
CHARACTER_HDR=/workspace/hero/room.hdr bash tools/character/loft-proof.sh /dev/shm/layers /dev/shm/sheen
```

58 Node tests passed and Chromium verified load, edit, saved value, exact sampled undo and preservation of actor identity and frame. Use the §160 and §162 outputs for the last command. I ran the export, Blender and filament commands individually followed by --assemble. The tests also caught a first draft in which the mobile shell did not change. After correction, all four tiers change shape without changing topology. Physical mobile performance was not retested.

An early experiment moved crest heights by follicle and changed the part assignment. It opened a gap through Imani's hair. I discarded that approach. The accepted deformation depends on where each point is in space. Nearby fibres stay together even if their roots are far apart. It preserves guide roots and tips and fades toward the scalp. The largest connected region of low strand coverage enclosed by hair in the top 240 rows measured 697 px in the original, 1,487 in the rejected test and 296 after the revision. This diagnostic uses a 25% coverage threshold and includes natural gaps. It cannot certify collision clearance.

## 165 · Paired review at 7620488

[Highlights](sheen.html) · [Crown](sheen.html#loft) · [Skin](sheen.html#relief) · [Rejected gap experiment](evidence/loft-gap.webp) · [Counts](evidence/sheen.json)

Use §§160 and 162–164, then copy the six paired WebPs and sheen.json to docs/character/evidence. Frame 135, 768 px square per source, 12 Cycles samples, the room HDR, 6× pigment sampling, .04 grain, AgX. The rejected experiment is an archived crop from the same lighting setup and is excluded from the regeneration scripts. The shoulder pairs use f866c2f and the skin comparisons use 2feecd1. The crown pairs use the guide paths in 7620488. The two crown settings retained byte-identical face and outfit buffers, textures, pose transforms, offsets, all follicles and tips. Imani moved 2,669 guides over 0.1 mm with peak displacement 11.89 mm. Celia moved 2,470 with peak displacement 12.09 mm. Celia's largest enclosed low-coverage area went from 174 to 56 pixels.

I ran `node tools/character/sheen-page.cjs` against the checkout and again with STUDIO_URL=http://127.0.0.1:3000/ against the packaged preview. Chromium decoded both actors in every mode at 390 and 1366 px, with matching frame and actor links. These are viewport checks only. No mobile hardware measurements or new animated tests here.

The softer highlights help Celia most. The new crown breaks up the smooth outline, but at 100 the right-hand crest on Celia has a pronounced ridge. Imani retains a dark serrated part. The hair still moves in large sections, and the faces still show similar tension around the mouth and eyes. Before another extended render, compare pigment edges and lid posture in motion and use individual reactions on the shared speech track.
