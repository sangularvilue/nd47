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
- People: Microsoft Rocketbox Avatar Library (MIT, https://github.com/microsoft/Microsoft-Rocketbox)
- Scanned materials: Poly Haven (CC0, https://polyhaven.com) and ambientCG leaves (CC0, https://ambientcg.com)
- Sacred Heart statue: This work is based on "Sacred Heart of Jesus" (https://sketchfab.com/3d-models/sacred-heart-of-jesus-3fee1b268bbd4c409bbee2e71e67466d)
  by brittosunny2 (https://sketchfab.com/brittosunny2) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Simplified and recoloured.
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
- **Grotto**: rock profile and orientation follow the lidar; the hillside is cut in `Terrain.cutGrotto()`.
- **Interpretive, not surveyed**: gutters, leaders, shrub beds, lamp positions, statue figures, the stadium's masonry detail and the
  library mosaic, which is an original drawing on the theme rather than a copy. Sculpture-park pieces are plain stand-ins.

## God Quad assets

`assets/godquad/` holds the baked models: positions, normals, colours and roughness quantised to 20 bytes a vertex, compressed with
meshoptimizer, in four levels of detail per building. `tools/godquad/` is the baker (`dump.js` writes the source scene out from a
browser, `tex.mjs` packs textures, `bake.mjs` and `site.mjs` build the levels). The source models are not in this repository.
`site.mjs` drapes the walks over `data/dtm.b64.txt`, so run it again if the terrain changes.
