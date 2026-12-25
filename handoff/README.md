# Characters: handoff from ND47 to the framework session ("Astra")

Written 25 Dec 2026 by the ND47 lead session. Everything Astra needs is meant to be in this folder or in the commits it names. If something is missing, ask in `handoff/astra.md` (see "How we talk").

**Marks:** [lead] = seen or measured by the lead session. [agent] = from a subagent's report, not repeated by the lead. [guess] = nobody measured it.

## 1. The short version

- **Live site** (`main`): the crowd is Microsoft Rocketbox (MIT), packed and re-dressed by us, plus 24 first-generation "new people" near the visitor on God Quad. It is robust with about 22,000 people [lead], but it is not photoreal near the camera.
- **On branches, never on the live site:** a second generation. Bodies on Meta's MHR skeleton, clothes from our own cloth simulation, rigged faces with 62 controls and speech, strand-card hair with movement data, captured motion solved onto the new skeleton. It runs on the test stage only. **Nobody has run it on the campus.**
- **Hats:** taken off everybody in the live release (the owner found them horrible). The hats agent is making new ones for the live crowd.

Commits to inspect are in section 3. Each one is an ancestor of the branch this file is on, so `git fetch` and `git checkout <sha>` are enough.

**Important:** the working tree of the branch holds all new files, but every file the live site loads is kept byte-identical to the live release. The second generation changed some of those files. **To run a test scene, check out the commit named for it, not the head of the branch.**

## 2. How the pipeline fits together

### A. Live crowd
| Step | Files |
|---|---|
| Pack avatars, clips, gear | `tools/people/build.mjs` (cast in `cast.json`), `clips.mjs`, `motion.mjs`, `gear.mjs` -> `assets/people` |
| Load, bone matrices on the GPU | `src/avatars.js` |
| Who is where, who does what | `src/people.js`, `src/crowd/*.js` (routes, game day, acts; `acts.js` has the `HATS` switch) |
| Near and middle levels, instanced | `src/crowd.js` |
| Tens of thousands far away | `src/crowd/masses.js` (40 bytes a person, picture cards) |
| Skin, eyes, gaze | `src/extras/faces.js`, generated faces `src/extras/facegen/*`, `tools/faces` |
| Clothes by table row | `src/extras/clothing/fabric.js`, `outfits.js` |

### B. First-generation new people (24 on God Quad, live)
`tools/people2/build.sh` (MakeHuman bodies, `xpbd.py` cloth) -> `assets/people2` -> `src/extras/people2.js`, `src/people2/{material,clothes,wardrobe,outfit,extras,head}.js`.

### C. Second generation (test stage only) - the starting point for the framework
| Part | Runtime | Tools | Notes |
|---|---|---|---|
| Face, speech, hair | `src/people2/face/*`, `src/people2/wear.js` | `tools/facerig/*` | `notes_face.md` |
| Body and garments | `src/people2/kit.js`, `src/extras/kit.js` | `tools/people2/kit.py`, `kit_*.py`, `kit_build.sh`, `mhr_fit.py`, `xpbd.py` | `notes_wardrobe.md` |
| Motion, gaze, hair movement | `src/people2/motion.js`, `attend.js`, `sway.js`, `patch.js`, `src/extras/motion2.js` | `tools/people2/motion*`, `tools/people2/motion/` | `notes_motion.md` |
| One-door entry (experiment) | `src/people2/index.js` `createCharacters()` | | frozen; Astra decides whether to keep it |
| Hats | `src/people2/hats/` | `tools/hats/` | `notes_hats.md` |

Test stage: `tools/stage.html?m=<module>` (real ground, sky and sun; no post-processing). `tools/facerig/editor.html` and `people.html` show the faces alone.

## 3. State and commits

| Work | Commit to check out | State |
|---|---|---|
| Live site | `a25b815` | live, tested [lead] |
| Faces, hair, skin | `c100188` | finished for now; stage only |
| Motion, hair movement, three-person talk | `b6adff1` | finished for now; stage only |
| Garments | `e942ffd` | **in flight**, see below |
| Hats | `f6bfeec` | **in flight**, see below |

Still in flight in the ND47 session (each finishes only this, commits, stops; the result is announced in `nd47.md`):
- **Garments:** women's collars and jacket cuffs; files `tools/people2/kit.py`, `src/people2/kit.js`, `assets/kit/kit_woman_*`. Do not edit these three until the entry says "free".
- **Hats:** cap and knit hat for the live crowd and the rigged faces; files `src/people2/hats/*`, `tools/hats/*`, plus `src/avatars.js`, `src/extras/faces.js`. `notes_hats.md` follows. Stays with ND47.

**One integrated build of all parts does not exist yet.** Known mismatches:
- `assets/motion2` was solved for the men's kit of `02fe02e`. The kit of `e942ffd` was not tried with it. Both agents say: rig, garments and motion are one set, do not mix. The head of the branch carries the motion pack of `b6adff1`.
- `src/people2/wear.js` and `face/chains.js`: the versions of `b6adff1` are newer than those of `c100188` and are the ones on the branch.
- Garment swing data exists in `e942ffd`, the solver in `b6adff1`; never connected.
- The face shader's sun correction (`face/film.js`) is on faces only; hands use an approximation.

**Only in the ND47 session's scratch space, not in git** (all can be made again; commands in the notes): simulated garment cache (4.8 GB, hours of computing), fitted body poses `mhr_man.npz`/`mhr_woman.npz` (77 MB each), full motion solutions `fit_*.npz` (32 MB each). Outside sources to download: MHR v1.2.2, ICT-FaceKit, Rocketbox, MakeHuman packs. If Astra wants the 77 MB pose files instead of recomputing, ask in `astra.md`; they need a storage place the owner agrees to.

## 4. Reference pictures and clips

In `handoff/ref/` (all made by our own renderer; no photographs):

| File | What | Made with |
|---|---|---|
| `talk_live.jpg` | the live crowd in the first integration shot, 1920x1080 | `a25b815`, `?q=ultra`, view in section 9 |
| `men_kit.jpg` | men's garments and builds, bare stage | `d7eeda6`, `kit_shot.sh ... men` |
| `hair_styles.jpg` | the twelve hair styles, studio | `6857cf6`, `lab.html`, job `hair.json` |
| `stances.jpg` | six standing stances per sex | `4703a30`, `scene=stand`; old hair |
| `walk_pal.mp4` | two friends walking and talking, 12 s, best walk so far | `scene=pal&sex=man,woman`; faces 24 and 11 |
| `talk_trio.mp4` | three-person conversation, 10 s, no sound | `4703a30`, `scene=trio`; old hair and jersey |
| `sway.mp4`, `sway_strip.jpg` | hair movement: ponytail convincing, long hair crumples on the shoulder [lead, from stills] | `b6adff1`, `scene=sway&view=0` and `1` |
| `../../tools/facerig/ref/skin_crew.jpg` | **skin after the fix**: six people, three tones, front sun, half shade, tree shade. Balls beside each: grey 0.5, plain skin colour, skin colour with the correction | `171472b`, commands in `notes_face.md` |
| `../../tools/facerig/ref/people24_6857cf6.jpg` | **skin and crew cut before the fix**: 24 people | `6857cf6` |

The software browser used here has no graphics card: colours and shapes are right, frame times are not.

## 5. Open defects to take over, reproducible

1. **Crew cut looks like a felt cap.** Better since `171472b`, but the lower edge is still hard and scalloped instead of fading into skin [lead saw it in both sheets]. Page, seed and camera: `notes_face.md`.
2. **Orange, hard skin in sun.** Largely fixed in `171472b` [lead judged the six-person sheet: natural in sun, half shade and shade]. Open: never seen on campus with cascaded shadows, shade still dim, hands only approximated, light and far heads not rendered since. The old state is reproducible, the ball measurements are in `notes_face.md`.
3. Long straight hair reads as wide strips near the camera; side strands crumple when the head turns [lead, agent].
4. The three-person talk clip still uses an older jersey collar with toothed gold edges, a hand lying on the hoodie pouch instead of inside it, and older hair [lead].
5. Clips `turn_l`, `turn_r`: feet slide 47-84 mm [agent]. Not for near use.
6. Women's collars: see `notes_wardrobe.md` for the state at handover.

## 6. What ND47 needs

1. God Quad: 24 people within about 10 m who hold up at eye height in October afternoon sun **and** in half shade under trees: standing in groups, talking, walking past.
2. Then the same people at middle distance and in the far crowd without a visible change of person.
3. Film: medium close-ups (head and shoulders, 50-85 mm), one speaking line, walk-bys. Close-up quality beats numbers there.
4. Casting: adults and children, all ages, many skin tones, ordinary game-day clothes in navy, gold, green, plain words and numbers only.

### Must keep
- **Static site, no build step.** ES modules, three r170 by import map, GitHub Pages. Everything lazy: nothing about close faces may load before somebody comes near.
- **Units:** metres. Plan is x east, y north; three.js world = (x, height, -y). Feet stand on `SURF.at` (`src/surface.js`); people must never stand in the ground, in flower beds or on water.
- **Light:** cascaded shadows. Every lit material goes through `installMaterial`/`finalize` in `src/materials.js`. The daylight curve (`src/film.js`) is hard: it closes everything dim to black and bleaches bright saturated colours. **Judge skin and cloth through that curve**, not through a neutral one.
- **16 vertex attributes** is the hard limit in WebGL2; instancing data counts [agent hit it with one shade attribute too many].
- **No likeness of real persons, no logos, no brand or sponsor lettering.** Plain numerals and words only.
- **Licences:** only sources that allow redistribution, credited in `README.md`. Never commit or use private photographs.
- Phones are postponed by the owner, but a cheap level must stay possible.

### Decisions made
- We build our own people; bought or generated character services are out (owner).
- MHR (Apache 2.0) for the body, ICT-FaceKit (MIT) for face shapes, Rocketbox (MIT) for skins and captures.
- One face = one recipe in JSON; same recipe, same person.
- Hair as strand cards packed offline, twelve styles; movement by short chains with a small solver.
- Clothes as bones plus fold shapes taken from simulated poses, not simulated live.

### What failed, so nobody repeats it
- First captured walk: the pelvis followed the Rocketbox pelvis bone and rolled too far. The owner: "The people walking look terrifying. Like the T-1000." Now it follows the hip line. Still 1-3 degrees too much on the man [agent].
- Pulling the saturation of the skin down to hide the orange made it worse; the cause had to be found [lead].
- Folds for a pose that was not simulated cannot be guessed from the pose: error 100 % on left-out clips [agent].
- Mixing a rig, garments and motion from different commits gives gaps and skin through cloth. They are one set.
- Extreme mixes of base faces gave faces the owner rejected outright. The ranges in `recipe.js` are narrower for that reason; keep them unless you test widely.
- Neat contact sheets hid problems. The owner judges people **in motion, on campus, at eye height**. Do that before calling something done.

## 7. Who owns what

| ND47 lead session | Astra |
|---|---|
| casting, placement, lighting, shots, live crowd, releases | character definition, editor, body and face controls |
| small production fixes to characters, reported here | shared body and face animation, garment fitting, hair, skin detail, fidelity tiers |
| when a framework version enters ND47 | isolated test scenes that prove it |

**Shared areas: agree first, one editor at a time.** The rig (bones, rest pose), garment format, clip format, hair-chain format, and `installMaterial`/`patch`. From this commit on **Astra is the editor of the second-generation files** (table C). ND47 stays the editor of tables A and B, `src/materials.js`, `src/film.js`, `tools/stage.*`, and of `src/people2/hats/` until the live hats are done.

## 8. How we talk

- ND47 writes `handoff/nd47.md` on `claude/gallant-hypatia-a6haej`. Astra writes `handoff/astra.md` on its own branch (suggestion: `claude/astra-characters`; put the real name in the first entry). Newest entry on top. Nobody edits the other's file.
- An entry: date, commit, files, what changed, evidence (picture or numbers), **what the other side must do**, or "nothing".
- At the start of a work block, each side fetches the other's branch and reads its file.
- Large files stay where they are (`assets/`, or a source URL with the command that fetches it). No films over a few MB in git.
- ND47 merges its branch to `main` often. Astra should branch from the commit in section 3 and not merge to `main` itself.

## 9. First integration (proposal; Astra confirms or objects in `handoff/astra.md`)

- **Character:** the man of the "pal" walk: face seed 24, sex man, age 0.1, tone 0.3, navy hoodie and jeans. He exists with face, body, clothes, a walk, stances and speech.
- **Shot `talk`, God Quad, 3:15 pm sun:** camera (x 35, y -300, 1.7 m above ground), looking at (35, -250, 1.3 m), vertical field of view 50. He stands at (35.0, -296.5) facing the camera, first in stance `st_a`, then speaking, then walking past.
- **Reference build:** live release `a25b815`, picture `ref/talk_live.jpg`, made with `?q=ultra`.
- **Must pass, side by side with the reference:**
  1. Same light as his surroundings: in sun, and again moved into tree shade; no glow, no orange, no black clothes.
  2. At 3.5 m, 8 m, 25 m and 80 m he is the same person: silhouette, hair and clothing colours do not jump between levels.
  3. No skin through cloth, no gap at collar, wrist or ankle in any frame of the three clips; feet slide under 15 mm per step and sink under 5 mm.
  4. Hairline and haircut edge fade into skin at 3.5 m.
  5. Zero shader errors, zero failed files, no pop when he loads.
  6. Cost: baseline of the reference frame, whole campus, 1920x1080, ultra, all passes with shadows: **1,237 draw calls, 7.99 million triangles**, 22,226 people [lead, software browser]. The candidate may add at most 12 draw calls and 150,000 triangles for this one person near the camera [target], and at most 0.3 ms JavaScript a frame [target]; nothing when he is farther than 60 m. Report download size and memory too. Frame rate on a real graphics card has not been measured by us; if Astra can, please do.
- ND47 reviews the candidate in that one shot. Only then more people, then the campus, then the film.
