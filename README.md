# nd47 — Game Day

A non-commercial fan project: a walkable 3D model of the University of Notre Dame campus on a football Saturday,
built as the prototype for a Hitman-style game. Not affiliated with or endorsed by the University of Notre Dame.

**Play:** open the GitHub Pages URL for this repo. Desktop: WASD + mouse, F drone, M map, 1–9 landmarks, O quality, G Google reference.
Phone: left thumb joystick, drag right side to look.
Map: drag to pan, scroll or pinch to zoom, click or tap anywhere to travel there.

The model covers the Notre Dame campus and nothing else: about 2.2 × 1.9 km, cut at the University's own boundary. The trees
beyond that edge are set dressing, not survey data. God Quad (Main Building, Basilica, LaFortune and the halls around them, with
their walks, beds and planting) is modelled by hand; the rest is fitted to lidar.

## Data sources
- Buildings, roads, paths, land use, street furniture: © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)
- Roof shapes, building heights, tree positions and terrain: USGS 3D Elevation Program lidar, IN_Statewide_Opt1_B1_2017 (public domain)
- Roof colours: USDA NAIP aerial imagery (public domain)
- Optional reference layer: Google Photorealistic 3D Tiles, streamed live with the viewer's own API key (never stored here)
- People: Microsoft Rocketbox Avatar Library (MIT, https://github.com/microsoft/Microsoft-Rocketbox). Packed, re-dyed and baked for GPU animation by `tools/people/`.
- Cars and game-day gear, all CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) from Sketchfab, simplified and re-textured by `tools/people/`:
  "Generic passenger car pack" by comrade1280 (https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5), "BBQ Grills" by Caboose3d
  (https://sketchfab.com/3d-models/99f8e23e8d38459eb75a82d5092251af), "Folding Table" by AK STUDIO / inven2000
  (https://sketchfab.com/3d-models/dba1b4270fee431290c464742f5fd4f5), "Trash Can" by Lyskilde / longtail
  (https://sketchfab.com/3d-models/f61aeec14ff441abb0f6add5485a2e90), "Yellow bicycle" by Tatyana Volk.
  (https://sketchfab.com/3d-models/4cc719f387cb4cb4aea6e12a27e06e2e), "Baseball Cap 01 Package" by didpubs
  (https://sketchfab.com/3d-models/823e79f5e5ee41668abce9d8755c4926), "Low-poly beanie" by Iggy3D
  (https://sketchfab.com/3d-models/f1d328dc5d49429e8b381ca3c38a25c4). Tents, chairs, coolers, flags and lamps are made in code.
- Scanned materials: Poly Haven (CC0, https://polyhaven.com) and ambientCG leaves (CC0, https://ambientcg.com)
- Sacred Heart statue: This work is based on "Sacred Heart of Jesus" (https://sketchfab.com/3d-models/sacred-heart-of-jesus-3fee1b268bbd4c409bbee2e71e67466d)
  by brittosunny2 (https://sketchfab.com/brittosunny2) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Simplified and recoloured.
- Word of Life mural: Millard Sheets, 1964. The textures `assets/tex/word_of_life*` (both sizes) are made from two photographs:
  "Touchdown Jesus at Notre Dame" (https://commons.wikimedia.org/wiki/File:Touchdown_Jesus_at_Notre_Dame_(cropped).jpg) by Mendaliv, and
  "University of Notre Dame's Hesburgh Library" (https://commons.wikimedia.org/wiki/File:University_of_Notre_Dame%27s_Hesburgh_Library.JPG) by
  Michael Fernandes, both CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Changes: straightened, aligned, merged, enlarged 4x
  with Real-ESRGAN, rebalanced, and traced into stones (`tools/mural/`). Those texture files are likewise licensed CC BY-SA 3.0.
- Our Lady on the Dome and the St Edward statue are original stand-ins (`src/figures.js`), not scans of the real sculptures
- Libraries: three.js, meshoptimizer, postprocessing, n8ao, 3d-tiles-renderer (loaded from jsDelivr)

## Rebuilding the map data

    pip install numpy scipy shapely laspy lazrs pillow
    python tools/fetch_sources.py SRC     # about 1 GB of public data, no keys
    python tools/build_campus.py SRC      # writes data/campus.json and data/dtm.b64.txt

Every footprint is fitted with flat, gabled and hipped wings against the lidar surface (`tools/fit_roofs.py`). Facades, door
styles and parked cars are generated, not surveyed. The lidar is from 2017: buildings finished since then use published or
OpenStreetMap heights and assumed roofs.

## Detail on the rest of campus

- **Windows** (`src/windows.js`): walls near the camera are cut open and real units (reveals, mullions, sashes, hand-set panes) are instanced
  in the same bays the painted facade uses, so counts never change with distance.
- **Dormers and chimneys** (`tools/roof_features.py`, `rf` in `campus.json`): whatever the USGS lidar shows standing on the fitted roofs.
  Positions, widths and heights are measured; the faces are drawn in the style of the hall.
- **Grotto** (`src/grotto.js`): rock profile and orientation follow the lidar; stones, arch, niche, racks, rail and ivy are modelled from
  photographs. Individual stones are generated, not surveyed. The hillside is cut in `Terrain.cutGrotto()`.
- **Hesburgh Library** (`src/libext.js`): heights, setbacks and forecourt planters are lidar; the recessed ground floor follows the Libraries'
  floor map; stone, joints and lettering are from photographs. Slit-window spacing away from the forecourt is assumed.
- **Word of Life mural**: the picture and most joints come from the photographs; detail finer than about 2 cm is the upscaler's reconstruction.
  About 4,100 stones are traced (the real mural has roughly 6,700). Grain strength is measured from the photo per stone; the granite itself is generated.
- **Interpretive, not surveyed**: gutters, leaders, shrub beds, lamp positions, statue figures, and the stadium's
  masonry detail. Sculpture-park pieces are plain stand-ins.

## Doors, people and physics

`src/engine.js` (rules in `src/engine/`, no three.js in the core) runs at a fixed 60 ticks a second. A door is data: `registerDoor()` takes an
opening, a type, a swing and the leaf meshes, and the wall behind it gets its gap. `src/engine/campus.js` wires in the library doors, the room
doors found in the floor plans, entrance steps, benches, the Grotto candles and the visitors who go in and out of the library.

    node --expose-gc tools/test_engine.mjs    # doors, blocked doorways, walkers, steps, low frame rates; no browser

Room doors stand where the floor plans leave a clean gap in a wall; which way they are hung is a guess.

## God Quad assets

`assets/godquad/` holds the baked models: positions, normals, colours and roughness quantised to 20 bytes a vertex, compressed with
meshoptimizer, in four levels of detail per building. `tools/godquad/` is the baker (`dump.js` writes the source scene out from a
browser, `tex.mjs` packs textures, `bake.mjs` and `site.mjs` build the levels). The source models are not in this repository.
`site.mjs` drapes the walks over `data/dtm.b64.txt`, so run it again if the terrain changes.
