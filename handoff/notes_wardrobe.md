# Wardrobe / people kit: handoff (branch wip/pair)
Marks: [M] measured by me, [L] looked at by me in a rendered picture, [G] guess or untested.

## State
- d7eeda6: men's set. Works on the bare stage [L]: rig, skin, neck, sneaker, boot, jeans, chino, hoodie, longsleeve, jersey, qzip, vest; three builds.
- 2e087f8: adds women (rig skin neck sneaker boot jeans leggings qzip sweater djacket parka tee shirt coat scarf), item headers and swing weights on ALL garments, and `aN.w` = shade. Collars and jacket cuffs in that commit are crumpled. Fixed in the last commit of wip/pair ("women's collars and cuffs"); 96ea68f, use that one, not 2e087f8.
- The men's meshes are d7eeda6's; only header and `sway` were added. rig, garments and assets/motion2/move_*.bin.gz were solved as one set per sex: never mix commits.
- Men's tee, shirt, coat, djacket, scarf: cut rules exist in kit.py, draping began, nothing packed. Stopped on order.
- Not in the campus, not tried on a phone, frame cost not measured. Mid/far switching in motion never watched [G].

## Files
- tools/people2/kit.py: poses, cuts (KIT), draping, folds, packing. ward_make.py: pattern functions `upper()`, `pants()`. xpbd.py: cloth solver (numba). pair.py: body wrapper (Hero), shoes, thinning. kit_items.py: item header + swing weights.
- mhr_fit.py (stance -> MHR), motion_src.mjs + motion_fit.py (captured clips -> MHR), mhr_takes.py (which captured frames become garment keys).
- src/people2/kit.js: loader, builds, shaders, levels, `swayOf(person)`. src/extras/kit.js: test people (SIX, WOMEN).
- kit_build.sh, kit_shot.sh, stage.cjs, montage.py, kit_chains.py, requirements-kit.txt: were scratch scripts, now in tools/people2. kit_build.sh and kit_shot.sh are tidied copies; the tidied versions have NOT been run from an empty folder [G].

## Inputs outside git
- MHR (Momentum Human Rig, Meta), Apache 2.0 for code and model data. https://github.com/facebookresearch/MHR/releases/download/v1.2.2/ : mhr-1.2.2-py3-none-any.whl, mhr-assets-v1-common.zip (241 KB, sha256 e8fa874c...05724), mhr-assets-v1-lod1.zip (24.3 MB, sha256 2ce8cb91...c6e2e). Unzip both into WORK/mhr -> lod1.npz (92 MB), rig.npz (4.5 MB). Rig: 127 joints.
- Older body and shoes that the stances and patterns start from: packs listed in tools/people2/build.sh (MakeHuman system assets CC0, shoes01 CC0, shoes02 CC BY, mpfb data CC0, 100STYLE CC BY 4.0, ICT-FaceKit MIT), unpacked in WORK/dl. Sneaker: punkduck CC BY 3.0; boot: toigo CC0.
- Captured clips: Microsoft Rocketbox (MIT) and 100STYLE, through motion_src.mjs into WORK/m2w/src_{m,f}.{json,f32} (2.5 MB each).
- WORK/cache in this session: <ND47 session scratch>/ward_work/cache (4.8 GB, all derived). Reaches nobody else; the parts that save hours are mhr_{man,woman}.npz (77 MB each).

## Rebuild ONE garment: hoodie on the man
    python3.13 -m venv v && v/bin/pip install -r tools/people2/requirements-kit.txt      # numpy scipy numba pillow bpy
    python3.13 -m venv t && t/bin/pip install torch==2.16.0 numpy==2.5.5 mhr-1.2.2-py3-none-any.whl  # torch: CPU build
    export WORK=~/kitwork PY=$PWD/v/bin/python PYT=$PWD/t/bin/python; mkdir -p $WORK
    tools/people2/kit_build.sh setup          # then put mhr/, dl/, m2w/ into WORK
    tools/people2/kit_build.sh poses man      # skip if you have cache/mhr_man.npz
    (cd $WORK; $PY src/kit.py drape man stand)            # repeat for walk pocket talk cheer cup phone sit
    (cd $WORK; $PY src/kit.py pack man rig hoodie)        # -> out/kit_man_hoodie.bin.gz
    tools/people2/kit_shot.sh /tmp/shots men              # sheet.jpg
- `drape` makes every garment in KIT[sex] whose cache/kit_<sex>_<garment>_<clip>.pkl is missing; to make only the hoodie comment the others out (it needs jeans: it is draped over them). To redo a garment delete its kit_* files AND cache/kitp_<sex>_<garment>.pkl (the cut).
- Time [M]: drape 45-115 s per garment and clip on 2 threads (hoodie over all 8 clips about 12 min); pack 1-3 min per garment. Memory [M]: 0.7-1.5 GB. Poses: hours on one thread; under machine load the fit once passed 30 min per clip group, warm start CLIPS_AGAIN="stand talk ..." repeats only the named clips.

## Draping
- Body = posed MHR skin with its correctives, 5.5 mm gap; other garments under it 8.5 mm gap; sneakers 4 mm. 30 frames/s, 12 substeps, 2 iterations, 30 lead-in frames from the rest pose, self-collision 5.5 mm, friction .6 (trousers and jackets .3), damping .5, gravity 9.81, speed limit 2.5 m/s.
- Cloth: kstretch 6000, kshear 900, kbend 6, kcomp .35, mass .3 kg/m2 by default. Hoodie: KNIT set with kbend 3.4. Coat: kbend 34, kstretch 8000, kcomp .6, mass .55. Jeans kbend 3.4, kcomp .38.
- Patterns are not sewn panels: the garment is grown from the body surface with ease, then collar/hood/cuff bands are added. Ease in metres per part (`ease`, `arm`, `long`, `hem`, `fit`).
- 56 usable keys per garment: stand 8, walk 32 (every second draped), talk 8, pocket 4, cup 4, phone 4, cheer 8, sit 4.
- After the drape, in pack_garment: torn edges relaxed, folded-in cloth opened, hems evened, cuffs drawn to the wrist, `fold_field` adds drawn folds (factor per garment in FOLDS), hood pouch pushed over the hands.

## File format  assets/kit/kit_<sex>_<name>.bin.gz
gzip( uint32 n, JSON header of n bytes, buffers ). header.buf[name] = [offset, count, type]; all but bi, co, sway are differences along the corners (running sum when read).
- base int16 x1e-4 m, y up, face +z: mean shape with the bones taken out. nrm int8. ao int8. bi/bw: 4 bones, 4 weights uint8.
- fp int8 [shape*3 + axis][corner] x sp[shape] m: fold shapes. fn: their normals x sn[shape]. fa: their shade x sa. At most 32 shapes (outer layers) or 24; mean error 1.2 mm trousers, 3-4 mm tops, 4-6 mm coat/denim jacket, p99 up to 17 mm [M].
- co: shape amounts per frame of the rig; the rig file holds bone rows for the same frames. Place = bones * (base + sum(amount * shape)).
- aR rest place /8192 m, axes DIFFERENT: x = person's left, y = back, z = up. aN rest normal. aK /3500: [kind of part, way to the edge, way along sleeve or collar, side]. The shader draws seams, pockets, buttons, plaid from aR and aK; there are no texture coordinates.
- ix0/ix1/ix2: near, mid, far triangles over the same corners (hoodie 14550/4010/1257). marks: heights and collar [front, back] in aR axes.
- item: slot, layer, material, hides, chains. Chain: id (0-7 hem from the front over the left, 8 hood, 9-10 strings, 11 scarf), bone, joints[5], stiff[5], damp, limit[5] m, gravity, wind, radius. sway uint8 x4: chain A, chain B, share of B, way root to tip.
- kit.js reads offsets from a float texture, 75 texels a person (chain*5+joint). With all offsets 0 the shape is the modelled one [L]. No solver has been connected on this branch, so nothing swings yet [G].

## The 16-attribute limit
Instanced garments use position, normal, aR, aN, aK, aBi, aBw, 4 for instanceMatrix, iA, iB, iC = 14. With aAo and aSway it was 16, plus gl_VertexID, and every garment with aSway failed to link (Shader Error 1282, VALIDATE_STATUS false; I take gl_VertexID to be the 17th [G]). Moving the shade into aN.w (15) cured it [M]. Room left: nothing.

## Size [M]
One man's outfit 1.4-2.0 MB with the shared files (goal was 1.2); a further piece 0.4-0.8, coat 1.2. Three men: 134k triangles, 10 draws, 8.7 MB fold textures.

## Decisions and failures
- MHR instead of the MakeHuman body: shoulders, elbows and hands hold in poses. Its waist (82 cm) is thinner than the ANSUR mean (94): corrected per person by `build` at run time, bones scaled, feet kept on the ground.
- Hand-made stances looked like a gunslinger, hands went through thighs. Captured idles replaced them; pocket, cup and phone keep our arms.
- "stand" in the rig is a row of unrelated keys; play idle_a-d.
- The step that opens folded cloth destroyed turned collars (folded by design) -> spikes. Collars now keep their cut shape and follow the neckline; the last 20 cm of a sleeve return to the cut shape, because loose sleeves slid over the hands. Only for shirt, djacket, coat (COLLAR in kit.py). The turned part shows the back of the cloth: `flip` turns its shade and edge.
- A plane-shaped collar band gave yellow teeth; distance from the neck hole works.
- Heads are Rocketbox (MIT) through head.js; the face agent's new heads were never seen on this branch.

## Open faults (stage: tools/stage.html?m=kit)
- Men: pocket folds soft, trouser hems a little bunched, talk hands open. `only=0,2,4&row=1&gap=0.95`
- Women: `set=women&row=1&gap=0.8&t=1.2`, camera n=399.5,1.5,-301.7 -> 399.4,1.2,-300 fov 46 (sheets/women1.jpg, last commit) [L]: coat hem balloons with clip=idle (first person); torso-sleeve seam of the plaid shirt is ragged, fine swirl in its cloth close up; hard step where the denim cuff begins; coat cuff shows the sweater under it; open jacket front edge has a kink over the hip; dark specks at the tee's neck under the denim collar.
- Ponytail strands go black, bun has dark specks: heads, not garments.
- Collar, cuff and coat seen only standing, talking, with cup and phone. Walk, cheer, sit and pocket of the women never looked at [G].
- Skin mask under collars: none in kit.js (only header item.hides.neck).
- Shapes and cloth are plausible, not photoreal: folds are weak on sweater, coat and jeans.
