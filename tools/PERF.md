# Budgets

Target: the game never gets slower from one release to the next, with no visible difference from drawing everything. There is no graphics card
where these numbers are made: they are exact counts of what the page asks for, not times. Times come from a real computer: open the game with `?bench`.

## Hard limits, `ultra`, counted for a screen 1800 lines high

Draws / triangles, measured with the rebuilt halls and the merged ground. "Usual" refreshes the nearest shadow cascade only; "worst" every cascade and the water's
reflection in one frame. Counted again since the far shadow maps got lighter: hero, God Quad and lake path; the other two are older counts. The limits are the measured counts plus 5 % (two runs differ by up to 3 %, as people walk) and live in `tools/budget.json`.

| view | usual | limit | worst | limit |
|---|---|---|---|---|
| hero (South Quad side, to the Dome) | 889 / 5.63M | 935 / 5.9M | 1631 / 8.87M | 1715 / 9.4M |
| God Quad | 876 / 6.26M | 900 / 6.7M | 1566 / 9.88M | 1670 / 9.9M |
| stadium car parks | 1396 / 6.13M | 1470 / 6.5M | 2703 / 10.36M | 2840 / 10.9M |
| lakeside | 1230 / 6.86M | 1300 / 7.3M | 2471 / 11.05M | 2600 / 11.7M |
| lake path, to the Grotto | 1016 / 5.81M | 1070 / 6.1M | 1962 / 10.98M | 2060 / 11.6M |

Before a release:

    CDN=<cache dir> node tools/compare.cjs OUT_DIR --budget          no pictures; ends with 2 if a view is over or merged meshes fell apart

Lower a limit when something gets cheaper; raise one only on purpose, and say why in the commit. Still wanted, not reached: a usual frame of half this size and a worst
frame of at most 1.5 times the usual one. These limits are for the game while playing; the film level has none.

Older tables counted another way (every cascade in every frame, smaller screen) and cannot be compared with this one.

## What each quality leaves out (from the code)

| | ultra | high | low | phone (as `high`) |
|---|---|---|---|---|
| shadow maps | 3 x 3072, to 1000 m | 3 x 2048, to 1000 m | 2 x 1024, to 450 m | 2 x 1536, to 600 m |
| shadows of far cars and people | yes | no | no | no |
| ambient occlusion | medium | low | off | low |
| light shafts (steps, scale) | 26, 0.5 | 16, 0.34 | 10, 0.25 | 10, 0.25 |
| cars: full detail to / second level to | 26 / 85 m | 16 / 60 m | none / 35 m | 6 / 28 m |
| people: level changes at | 11, 30, 85 m | 7, 20, 60 m | 4, 12, 40 m | 0, 9, 32 m |
| people drawn to, and far ones at most | 800 m, 4000 | 600 m, 2600 | 400 m, 1500 | 260 m, 900 |
| 3D grass, captured surroundings | yes | yes | off | grass reduced, capture 128 px |
| smallest thing drawn, view / mirror | 1.2 / 3 px | 1.2 / 3 px | 2 / 3 px | 2 / 6 px |
| textures | full | full | full | `assets/tex/512` |

## Rules for new features

- Many moving copies: one InstancedMesh with `mesh.userData.instances = {}` (src/instances.js). It is then culled per instance in the view,
  every cascade and every mirror. `shadowIndex` and `farIndex` name coarser index lists for the second and the last cascade.
- `frustumCulled = false` without that costs its full count in every pass. This was the largest waste found.
- Things smaller than a pixel are hidden unless they glow (src/cull.js). Check such a rule in a picture where the hidden thing would show.
- Many still meshes of one material: `fuse` in src/ranges.js draws them as one mesh, of which only the parts in view are sent. Taken so far: ground tiles and plant beds. A mesh that is moved
  or given another geometry or material falls out and draws itself again; `scene.userData.fused.out` lists them and should be empty. Levels of detail go through `level(mesh, k)`.
- A far shadow map skips what is hidden from the eye together with the space its shadow falls through (`dark` in src/hide.js), and people's shadows are never among it.
- What only counts near one place is held at full size only near there, and something plain stands in for it at all times: the pictures of the people in the stands (`fanSheet` in
  src/extras/stadium/fansheet.js) are the pattern. Load at least 120 m of walking ahead, let go later than you load, one small piece in a frame, swap when all pieces are done.
- Long work while loading goes through the breather (src/breath.js), so that the page answers and the bar moves.
- Geometry arrays are released after upload (src/memory.js). Set `geometry.userData.keep` if they are read later.
- New files the loader needs before the title belong in `assets/preload.json`; regenerate it, do not edit it.

## What comes after the first picture

The visitor walks as soon as the campus stands. The cast, cars, tailgates, people in the stands and everything in `ctx.after` (src/extras.js; a module with `export const CAST = true` goes there by itself) is fetched, built, compiled and uploaded afterwards, in a hidden group (src/late.js), and shown at once in a dissolve.

- Work in there gives way with `breather()` or `turn()` (src/breath.js): 5 ms a frame on foot, 12 ms behind the title. No loop over the whole campus without it.
- Automated browsers (`navigator.webdriver`), `?bench`, `?whole` and the film get everything before the title, as before. `?live` shows them what visitors get.
- A far place may come later, too: `place(name, where, make, into)` in src/places.js, `make` a generator that yields between steps. So far the Grotto's stones, the thickets round the lakes and the stadium's turf. Colliders, floors and lamps stay outside of it: a lamp more or less compiles every shader anew. Nearest first; the map, the spawns, keys 1-8 and `?view=` put theirs first, behind the loading veil if it is not there yet (`arrivals.go` in src/main.js). A title shot that shows such a place names it (`needs`, src/cinema.js) and is left out until then.
- On foot, whoever would appear within 60 m before one's eyes waits until they are out of sight or farther away (`people.hold`).
- `await __nd.settled()` is over when everything is there. Until then `__nd.people` is empty.

## Plans worked out beforehand

What comes out the same for every visitor and takes long is read from `data/plans/*.bin` (src/plans.js): the smoothed courses of the streets (`roads`, exact to the last digit) and, for phones, the corners and joints of the walks (`walks`, to a thousandth of a metre, and worked out to the same rounding). 516 kB on a phone, 140 kB elsewhere.

- `THREE=<three.module.js 0.170> node tools/plans.mjs` writes them from the modules of the page, in about ten seconds. `node tools/test_plans.mjs` fails when one is out of date: run it after any change to the survey, to what src/signature does to roads, areas and outlines, or to the code of the walks.
- Each file carries a sum over the survey it was made from and the mark of its code. The page works the plan out itself if the file is missing or either differs (`console.warn`), which costs time but nothing else. `?noplans` does so on purpose.
- What a module claims as it loads (`claim()` in src/extras/walks.js) belongs to the survey; the tool loads those modules in the page's order. The node test cannot see a difference between node and the page: after a change there, load the page once and look for `plan … is worked out here` in the console.
- Phone path, software rendering with drawing off, three loads each in turn, before and after: to the title 61.5 -> 57.6 s, script without the wait for the driver 38.1 -> 33.9 s; raising the buildings 6.2 -> 4.0 s, walks 2.0 -> 0.6 s, survey 0.9 -> 0.3 s.
- Worth it only for small results of long work. The ground maps (1.3 s on the phone path) pack to 2.3 MB; half of their time went into asking the same heights again and again, which needed no file. Look for that first: `closer` (src/geo.js) instead of Math.hypot over every tree, numbers instead of strings as keys of a grid, a box before a polygon.

## Tools

    CDN=<cache dir> node tools/perf.cjs ultra                                    counts, memory, load phases, biggest owners
    CDN=<cache dir> node tools/perf.cjs ultra high low --load-only --write-preload
    CDN=<cache dir> node tools/compare.cjs OUT_DIR --rules turf,ranges,fuse --views "..."   one rule off and on: counts, pictures and their difference
    CDN=<cache dir> node tools/bench.cjs OUT_DIR                                 does ?bench itself work
    node tools/heap.cjs                                                          what keeps main memory
    MESHOPT=<package dir> node tools/people/cars_far.mjs                         the far level of the cars

`?nofuse` leaves the ground in its own meshes; `?nocull` and `?noinst` switch all culling, or only the per-instance part, off for comparison.

## KTX2 textures: measured, not now

WebP and JPEG are small to download but unpack to 4 bytes a texel plus mipmaps on the graphics card. KTX2 stays compressed there. Five of our textures, encoded with
`ktx2-encoder` 0.6.0 (Zstandard on, mipmaps included; the card's share is calculated from the format):

| texture | file now | UASTC | ETC1S | on the card now | compressed at 1 byte a texel |
|---|---|---|---|---|---|
| paving, roughness, 1024 | 476 kB | 907 kB | 150 kB | 5.6 MB | 1.4 MB |
| paving, normal, 1024 | 1184 kB | 1294 kB | 224 kB | 5.6 MB | 1.4 MB |
| brick, colour, 2048 | 720 kB | 4911 kB | 778 kB | 22.4 MB | 5.6 MB |
| brick, normal, 2048 | 704 kB | 3727 kB | 638 kB | 22.4 MB | 5.6 MB |
| basilica vault, 2048 cut | 882 kB | 4192 kB | 852 kB | 22.4 MB | 5.6 MB |

- Gain: a quarter of the memory on the card for these, and cheaper texture reads. It does nothing for draws, triangles, shadow maps or textures made while loading.
- Price: UASTC, the good one, makes these five files 3.8 times larger together. ETC1S is a third smaller than today, but its quality was not judged in pictures, and it is
  known to be weak on normal maps. Every loader changes, and many places read or stack images in JavaScript, which compressed ones do not allow.
- So: worth it only if a real computer turns out to be short of graphics memory or texture speed. If so, start with the few 2048 maps that are always loaded, in UASTC.
