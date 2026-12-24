# Budgets

Target: 60 fps on a mid-range desktop GPU, and no visible difference from drawing everything. There was no GPU here to time, so the numbers
below are exact counts of what the page asks for; whether they reach 60 fps still has to be checked on a real card.

## Triangles per frame, `ultra`, sun at 31 degrees (measured, every shadow cascade and the reflection refreshed)

| view | budget | now | of that shadows | reflection | without per-instance culling |
|---|---|---|---|---|---|
| hero (South Quad side, to the Dome) | 15M | 12.8M | 5.1M | 2.9M | 25.7M |
| God Quad | 15M | 11.9M | 4.9M | 2.6M | 23.0M |
| stadium car parks | 15M | 11.9M | 3.6M | 3.2M | 34.5M |
| lakeside | 15M | 14.5M | 4.3M | 4.2M | 18.4M |
| lake path, to the Grotto | 15M | **16.2M, over** | 5.6M | 4.5M | 23.1M |

A frame usually costs less: distant cascades are refreshed every few frames, and a reflection only while its water is visible.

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
- Geometry arrays are released after upload (src/memory.js). Set `geometry.userData.keep` if they are read later.
- New files the loader needs before the title belong in `assets/preload.json`; regenerate it, do not edit it.

## Tools

    CDN=<cache dir> node tools/perf.cjs ultra                                    counts, memory, load phases, biggest owners
    CDN=<cache dir> node tools/perf.cjs ultra high low --load-only --write-preload
    node tools/heap.cjs                                                          what keeps main memory
    MESHOPT=<package dir> node tools/people/cars_far.mjs                         the far level of the cars

`?nocull` and `?noinst` switch all culling, or only the per-instance part, off for comparison.

## Next: KTX2 textures

WebP is small to download but unpacks to 4 bytes a texel plus mipmaps on the GPU. KTX2 (UASTC or ETC1S) stays compressed there, at 1 byte or
less a texel. That changes every texture loader and needs an encoder in the asset scripts (`ktx2-encoder` on npm would do), so it was left out.
