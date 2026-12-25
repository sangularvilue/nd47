# Handover: faces and hair (branch wip/facerig, code as of 171472b, notes and pictures after it; not pushed by this agent)

STATUS WORDS: [measured] by me; [seen] judged on pictures; [guess] not checked.

## Works
- One mesh, one UV layout, 62 controls; a face = one JSON recipe (`src/people2/face/recipe.js`, `random(P, bank, seed, {sex, age, tone})`, mix). Speech, expressions, gaze. Accepted earlier by the lead.
- 12 hair styles. Women: shoulder shoulderTuck long longTuck bob curls ponytail; men: sidepart tousled balding (strips from files), crew coils (built in the browser, no file).
- Light head for the middle distance, painted head for far. Hair that lies flat under a hat (band = `brim(z)` in hairline.js).
- Hair chains (`F.sway`, `F.swayOffsets`): solver is src/people2/sway.js of wip/motion2. In my tests only fixed bends.

## Experimental
- `film.js` (the bend against the steep film), new crew cut and coils edge, sideburns, stronger fill (0.35 -> 0.75): seen on the stage only, never on the campus with CSM, never on a real graphics card or phone.
- The light and far heads got the same bend and a painted cap for crew and coils: in the code, NOT rendered since.
- `cover.js` (neck skin under a collar).

## Broken or weak
- Curls streaky, blonde long hair stringy, beard with a gap round the lips, quarter-zip shows black below the neck.
- Shade on the stage is very dark (grey ball 0.5: about 60 in shade, 238 in sun); clothes go almost black beside lit faces. Stage/film question, not skin.
- Hands use `filmSkin()` (sum for sunlit skin): darker than the face in shade [guess, not measured]. Kit material would need `throughFilm(shader)`.
- shape.age = 1.0 can push teeth through rolled lips (seed 33, 2.89 mm) [measured]; random people stop at 0.9. 3 of 700 random faces fail the fold check with lips rolled in.

## Files
- `src/people2/face/`: index.js (openFaces, build), core.js (rig, contact), recipe.js, skin.js (skin picture per face), look.js (skin and eye shader), hair.js, hairline.js, chains.js, film.js, cover.js, light.js, speech.js, hat.js (plain cap; the hats agent replaces it). `src/people2/wear.js` puts a face on a kit body.
- `assets/facerig/` 15 MB. `tools/facerig/`: builders, pages, jobs, sheets.
- Axes: metres, y up, face +z, person's left +x, origin between the eyeballs. Kit marks: z up, y to the back.
- Recipe fields and ranges, F.* interface, sway layout: long form in reqs/facerig.txt (copy: tools/facerig/NOTES.txt).
- Strand file: uint32 header length, JSON header, 72x40 uint16 radius map (1/200000 m), 12 bytes per strip, 12 bytes per point (int16 position * 1.2e-5 m). Details at the top of hairpack.mjs.

## Rebuild
- Hair style: `node tools/facerig/hairpack.mjs long` (Node 22, no browser, needs only the repository).
- Checks: `node tools/facerig/test.mjs 200`, `chains_test.mjs`, `shares.mjs`, `film_fit.mjs`.
- Meshes and skins (rarely needed), Python 3.13, numpy 2.5.5, scipy 1.18.1, pillow 13.0.0, OpenCV: fit.py, bake.py, wrinkles.py, bank.py, pack.py, light.mjs; order and list of heads in README.md. Inputs outside git: ICT-FaceKit FaceXModel (387 MB, MIT, github.com/ICT-VGL/ICT-FaceKit), Microsoft Rocketbox avatars (2.5 GB here, MIT, github.com/microsoft/Microsoft-Rocketbox); environment ICT, RB, WORK (common.py).

## Pictures
    git worktree add ../site e63c479                    # campus stage: sky, film, ground
    export WORK=/some/cache SITE=$(realpath ../site); bash tools/facerig/setup.sh      # clothes from KIT=e942ffd (wip/pair)
    export ROOT=$PWD CDN=/empty/folder NODE_PATH=$(npm root -g) WAIT=300000             # needs playwright with chromium
    P='people.html?site=/w/site/&root=/w/root/&m=turf'
    node tools/facerig/shoot.cjs out "$P&skin" tools/facerig/jobs/skin_crew.json && python3 tools/facerig/sheet.py skin_crew out skin_crew.jpg
    node tools/facerig/shoot.cjs out "$P" tools/facerig/jobs/people24.json && python3 tools/facerig/sheet.py people24 out people24.jpg
    node tools/facerig/shoot.cjs out "lab.html?w=900&h=1125" tools/facerig/jobs/hair.json                      # single heads, studio
- 60 to 170 s each with software rendering. Memory not measured; our queue waits for 5 GB free.
- Page parameters: x, y place (400, -300), seed 11 (clothes, places), from 601 (first face), n 24; `skin` = six fixed people; `film=1` = bend off. 1920x1080, half float, no multisampling, dayLook, SMAA. Sun of the site: 31.4 deg high, bearing 210.8.

## Defect A: crew cut like a felt cap with a cut edge
- Commit 6857cf6. people24, person 3 = face seed 604 (crew, darkBrown, tone 0.45). Job "l" of people24.json: camera [-2.0,1.65,2.4] looking at [-1.7,1.45,-1] (metres from the group's middle, y above ground, z towards the camera), fov 34, t = 2 s. Sun as above.
- Repeat: WORK as above, ROOT = a worktree of 6857cf6, same page `$P` (without skin). Picture: tools/facerig/ref/people24_6857cf6.jpg, bottom left. That picture used the kit of d7eeda6 and women's files that are in no commit, so clothes and his head turn differ. Repeated with setup.sh (KIT=e942ffd): same cap, same edge [seen]. tools/facerig/ref/crew_before_after.jpg: old sheet | 6857cf6 repeated | now, same person; the last two under equal conditions.
- Cause: thin layers all over with full density 11 mm behind the line, solid paint below, no longer hair on top.
- Now: density rises over 18 mm (top) to 30 mm (sides, nape) in paint and layers, dots of single hairs, sides 1 to 4.5 mm, 1500 small strips (6 to 22 mm) in clumps on top, temples at least 0.30.
- Result [seen]: cap gone at 1 m (skin_crew.jpg). NOT finished: at 2.5 to 3 m the front edge of seed 604 is still rather straight, a strip of bare skin before the ear, small V-shaped clumps on the forehead, speckled coils, a few white strips on dark hair in sun. No grey crew looked at, no hat over the small strips.

## Defect B: orange, hard skin in the sun
- Commit 6857cf6, any lit face of people24. Same effect today with `$P&skin&film=1`, job front_1_0 or front_1_1 of skin_crew.json (camera 1 m, fov 34, height 1.62, sun 32 deg to the side of the view).
- Cause [measured]: mostly not the skin. A plain matte ball of measured skin colour burns the same way in this sun and film. Sums: the film slope 1.75 stretches the distance between red and blue; sunlit surfaces get about 2.8 times the light the film shows as is. My shader added to it: red scatter wrapped over the whole lit side.
- Lowering saturation (tried at 0.88 and 0.82) only hid it. Removed.
- Now: slope 0.70 round pivot 0.118/0.120/0.131 on the light leaving skin and eyes; hair gets it mainly on colour (blonde and light brown still too yellow); scatter only at the edge of the light; roughness 0.54, oily parts 0.33.

## Measurements (sRGB in the final picture, middle of ball, front sun, 2.5 m, commit 171472b) - finished for these six people only
| | grey 0.5 | measured skin, plain | measured skin with bend | man, cheeks | woman, cheeks |
|---|---|---|---|---|---|
| light .78 .60 .50 | 238,230,218 | 248,210,172 | 219,181,148 | 232,185,155 / 237,192,163 | 229,178,148 / 197,153,118 |
| mid .62 .44 .34 | 237,230,216 | 232,162,101 | 196,147,109 | 196,138,99 / 213,158,116 | 208,151,109 / hair |
| dark .33 .21 .16 | 238,230,218 | 134,75,48 | 124,84,66 | 123,75,51 / 163,111,85 | 164,114,91 / 155,116,90 |
- Same six with film=1 (bend off, today's shader), 1 m: grey 239,231,220; mid ball 234,164,102; mid man 235,151,84 / 248,187,131; mid woman 247,179,122 / 248,208,166.
- Result [seen]: orange and burnt spots gone on people24 and the six. Remaining: faces now a little flat beside the contrasty clothes; grainy highlight on mid-tone foreheads.
- Lead's target for light skin in sun: 225,180,155. Before (6857cf6 materials, same six people): light man 250,220,194 / 252,225,203; mid man 237,164,107 / 246,188,139; dark man 134,69,39 / 184,117,80.
- Tree shade, light man: 101,74,67 / 114,85,78 (before 82,54,44 / 100,69,60). Grey 59,62,70. Still dim.
- Shade is made by a cloud of discs, not a real tree. Points are found by projection; some land on hair or on patches of sun.

## Decisions and failures
- Averaged chain paths ran up to 70 mm inside the head; one real strip now stands for each bunch (at most 14 mm).
- Leaf-like cards for crew and coils failed at 1.5 m; layers alone gave the felt cap; layers plus small strips is the present answer.
- Hair weights are worked out in the browser: no extra file size, 5 to 45 ms once per style (one 100 ms outlier).
