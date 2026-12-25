# Motion: handoff (branch wip/motion2, commit see end)
"Measured" = by me, with the tool named. Everything else is marked as a guess. Not run on the campus: only on tools/stage.html (software browser).

## State
WORKS (stage): pal walk (13 s loop, no step repeated), walk_* loops, st_a-f / say_a-c / ha_a-c, rigged face on a kit body (wear.js), hair solver (sway.js) on long hair and ponytail.
EXPERIMENTAL: src/people2/index.js createCharacters() (one door for bodies, clothes, faces, hair; used only by ?scene=sway; frozen, Astra decides); sway for garments (format agreed, never run); swayLag for middle distance (never drawn); start/stop.
BROKEN near the camera: turn_l, turn_r (feet slide, below). Do not show nearer than about 15 m (guess).

## Files
- tools/people2/motion_src.mjs (1: captures to joint places and turns), motion_fit.py (2: solve onto the body), motion_pack.py (3: check and pack), motion_cloth.py (cloth inside body per clip)
- tools/people2/motion/: solve.sh, merge.py, roll.py, feet.py, bod.py (body preview), film.cjs (stage film), sway_test.mjs, tile.py (contact sheet), kit.sh, in/ (all solver inputs, 5.3 MB), kit_woman/ (1.3 MB)
- src/people2/motion.js (addMotion, makeMover, mixStances), attend.js (gaze and nods of groups for old heads), wear.js (rigged face on a body), sway.js, patch.js, index.js; src/extras/motion2.js (stage scenes)
- assets/motion2/move_man.bin.gz 4.49 MB / move_woman.bin.gz 4.48 MB: 43 clips, 4690 / 4645 frames
- mine is newer: wear.js here (parameter laugh, import from ./patch.js) wins over the copy on wip/facerig. SWAY values in src/people2/face/chains.js were retuned here: this branch wins.

## Sources
- Microsoft Rocketbox, MIT, https://github.com/microsoft/Microsoft-Rocketbox . Files: https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Animations/all_animations_max_motextr_<xy|static|xyz>/<m|f>_<name>.max.fbx with xy = walks, static = standing, xyz = turns (curl; about 1.3 MB each; then FBX2glTF, npm package fbx2gltf).
- Which capture is which clip: table LOOPS in motion_src.mjs. walk_neutral = m walk_neutral_02 / f _01; walk_calm = m _01 / f _03; walk_easy = m _03 / f _02; stroll, brisk, slow = walk_stroll_01, walk_fast_01, walk_slow_01; talk_a-d = gestic_talk_neutral_01, _02, relaxed_01, excited_01; start, stop = walk_start, walk_stop; turn_l, turn_r = turn_left_90, turn_right_90.
- pal is composed: man .62 walk_calm + .20 walk_cool_01 + .18 walk_slow_02; woman .40 walk_calm + .18 walk_slow_02 + .27 walk_neutral + .15 walk_cool_01; seeds 5 and 11, 11 strides, slow drift between them. So "the capture" for pal is that mixture.
- st_*, say_*, ha_* are NOT captures: hands and weight set by us (STAND, SAY, HOLD in motion_fit.py) on captured sway. walk_pockets, _phone, _cup, _carry: captured legs, arms set by us.
- 100STYLE (CC BY 4.0, https://zenodo.org/records/8127870): used by other crowd clips, by none of these 43.
- Skeleton: MHR, Meta, Apache 2.0, https://github.com/facebookresearch/MHR . Only rig.npz is needed here (4.5 MB, in the asset zips mhr-assets-v1-common / -lod1 of its release; ours came with version 1, unpacked in the scratchpad at ward_work/mhr_look/a/x).

## Formats
- Pack: uint32 length, JSON header {frames, bones, move:{clip:{o first frame, n, fps, speed m/s, loop, go, yaw}}, buf}, then Int16 arrays: q (quaternion, delta coded over frames), t (0.1 mm), feet (0.5 mm). Matrices are 3x4 per bone, rest pose to posed, metres, y up, facing +z. 127 bones (kit rig of 02fe02e).
- Person: {clip, t, from, tFrom, fade 0..1 in 0.5 s, x, y, z up, h}. In kit coordinates h = 0 looks to -y (world +z).
- Clips of one letter (st_a, say_a, ha_a) stand on the same feet and fade into each other. Letters: a jeans pocket, b arms folded, c cup, d phone, e hand on hip, f both hands in pockets (man: hoodie pouch, needs a hoodie; woman: jeans).

## Rebuild ONE clip: pal, man (tried with exactly these files)
  bash tools/people2/motion/solve.sh man 360 <folder with rig.npz> <work> only=pal        # 54 s, one thread, writes <work>/walk_man.npz
  cp <work>/walk_man.npz <work>/fit_man.npz; python3 -I tools/people2/motion_pack.py <work> <work> man; python3 -I tools/people2/motion/roll.py <work> fit
  Result: sink 3.0 mm, slide 10.5 mm, hip roll 4.3 deg. The shipped one came from the full solve (500 steps): 2.5, 8.4, 4.7.
- All clips: the same without only= and with 500 steps, about 12 min per sex; peak memory not measured. merge.py A B O puts re-solved clips of B into A; then motion_pack.py <work> assets/motion2 <sex>.
- The full solutions fit_<sex>.npz (32 MB each) are only in the scratchpad (m2/w); the line above makes them again.
- in/src_* is the output of motion_src.mjs; in/mhr_*, shoes_* are cut from mhr_fit.py and kit.py output, so none of those need to run.
- Versions: Python 3.13.18, torch 2.16.0 (CPU, 1 thread: 3 threads were about 60 times slower on the busy machine), numpy 2.5.5, scipy 1.18.1, Pillow 13.0.0, Node 22.24.

## Pictures and films
  bash tools/people2/motion/kit.sh          # garments these scenes were filmed with (men = wip/pair 02fe02e; women only here). The newer kit of wip/pair (2e087f8 and later) was not tried here
  node tools/people2/motion/film.cjs out.mp4 <frames> "<query>&heads=0&sr=6"          # 960x540, 24 fps, about 1.5-2 s a frame in the software browser; EVERY=n KEEP=<dir> for stills
- Walk: scene=pal&sex=man,woman, 297 frames (sheets/motion2_walk3.mp4). Faces mm=24, ww=11 (seeds). Cuts at 4.2 and 7.6 s, view=0-3 fixes one camera.
- Talk: scene=trio&sex=man,woman, 240 frames (sheets/motion2_talk.mp4). Seeds mm=24, ww=11, m2=31. Filmed at 4703a30, that is BEFORE the new hair of 6857cf6: a new film shows other hair.
- Stances: scene=stand&sex=man (or woman)&u=1, u = seconds into the clip (sheets/motion2_idles.jpg, also with the old hair). Hair: scene=sway&view=0|1, 337 frames (sheets/sway_a.mp4).

## Pelvis: the defect and the fix
The Rocketbox pelvis bone rolls more than the line between the hips, and my first solve followed the bone and even exaggerated it. Now the pelvis follows the hip line (weight 5000 on turn), and the exaggeration is gone.
Measured with roll.py, median range over 34 frames, ours / capture, degrees:
  pal man 4.7 / 1.9, woman 5.8 / 4.7. Man: neutral 5.4/4.8, easy 5.5/3.5, calm 3.9/1.3, stroll 5.1/2.7, slow 7.0/4.3, brisk 5.2/4.5. Woman: 6.0/4.4, 10.3/10.1, 7.1/6.0, 4.2/3.9, 7.1/6.1, 2.8/2.5.
STILL OPEN: the man keeps 1-3 degrees too much, worst in calm and pal. Yaw is within 2.1 degrees everywhere. Forward lean is SET (3.0, brisk 4.2), not captured (women's captures lean back 0-3 degrees); chosen by eye.

## Feet (motion_pack.py: worst slide during one stance, mm, man / woman)
  neutral 8/6, easy 5/4, calm 8/9, stroll 18/11, slow 10/11, brisk 4/3, pal 8/7, start 20/26, stop 15/22, turn_l 62/71, turn_r 47/84; standing clips below 2 (idle_a woman 1.5, cheer_b woman 1.8).
  Soles sink at most 4 mm, except start 7 / 6. Within one letter of st/say/ha the ball joint wanders at most 11 mm (man) and 13 mm (woman) (feet.py).
Turns: the captures step with overlapping contacts and our legs have other proportions; planned was turning by placed steps, slide under 15 mm. Not started.

## Hair solver src/people2/sway.js
makeSway(F.sway).share(F.swayOffsets).update(dt, head matrix, body matrix, wind [x,y,z] m/s). Fixed 60 Hz steps, PBD chains, capsules, soft limits, sleeps when still and calm; no allocation per frame intended (not profiled).
Measured in Node with real hair data (node tools/people2/motion/sway_test.mjs long ponytail ...; busy machine): 4-18 us per person and frame, long hair 11-18, ponytail 7-9; 24 long-haired people 0.27-0.44 ms. Still = 0 mm. After a 60 degree head turn under 3 mm again 2.0 s (long) to 2.7 s (ponytail) later. Stretch below 2 %, 3.2 % once in the ponytail at an instant start.
Failed before: hard limits and full push-out made locks on the shoulder tremble (jumps of 65 mm a frame); cured by push-out of 4 mm a step, friction on contact, soft limits.
Springs are tuned by eye, not to real hair. Joints collide, not the strands between them: tips dip into the sweater. Hair ignores the arms, hood and collar.
Garments (format agreed with the wardrobe agent): 5 joints a chain, offsets in the person's space, slots 0-7 hem, 8 hood, 9-10 strings, 11-12 scarf, 13-14 bag. Missing here: capsules for thighs and pelvis, several bones per solver, offsets in person space.

## Face, gaze, voice
- wearFace(F, R, p).update(dt, cast, {at: Vector3 | null, off: [yaw, pitch], say: makeSpeech(...).at(t), smile, nod, laugh}). Eyes first, head follows (35-72 % of the turn), blinks by itself.
- Speech is driven by phoneme lists with times (words() in motion2.js); there is NO sound and no audio alignment yet. attend.js: group.voice = (i) => 0..1 lets sound lead gaze, nods and gesture clips; never tried with sound.
- Hands: p.skin = F.skin.tone * 1.4 in the older scenes, * 1.15 in index.js after the face's own saturation change; not compared side by side.

## Decisions and failures
- Folds of undraped clips cannot be guessed from the pose (error of left-out clips 100 %), so they borrow the nearest draped frames: sleeves of folded arms, hip and pocket poses are borrowed. New drapes wanted: walk_neutral, talk_d, sit_a, st_b, st_e.
- Jeans inside the raised thigh by up to 20 mm in walk_neutral, start, stop (motion_cloth.py, kit of 02fe02e).
- Merge 17ac2d8: src/crowd.js by hand (our near people, SURF.at for the ground), src/extras/faces.js taken whole from the release. test_crowd.mjs passed; never seen on campus.
- Loading adds about 9 MB for both sexes. Clips nobody plays could go: talk/listen/idle_b-d/laugh, about 1000 frames.
- Still open to import: kit.js and head.js import ../materials.js; index.js needs extras/clothing/fabric.js and assets/pair/shoe_*.webp.

## Open defects, reproducible (branch commit b6adff1, kit from kit.sh)
- Long hair over the shoulder: side strands crumple and sink into the sweater while the head turns: scene=sway&view=0, frames 72-110 (seed 11, hair long).
- Turns slide: scene=clips&sex=woman&clips=turn_r&u=0,0.25,0.5,0.75 (stills; figure from motion_pack.py).
- Sweater and jersey collars toothed, skin gap at the nape when the head bends: scene=trio&view=1 (garments of 02fe02e; fixed later by the wardrobe agent according to their notes, not checked here).
