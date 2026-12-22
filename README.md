# nd47 — Game Day

A non-commercial fan project: a walkable 3D model of the University of Notre Dame campus on a football Saturday,
built as the prototype for a Hitman-style game. Not affiliated with or endorsed by the University of Notre Dame.

**Play:** open the GitHub Pages URL for this repo. Desktop: WASD + mouse, F drone, M map, 1–9 landmarks, O quality, G Google reference.
Phone: left thumb joystick, drag right side to look.
Map: drag to pan, scroll or pinch to zoom, click or tap anywhere to travel there.

The model covers about 3.5 × 2.9 km: all of Notre Dame, Saint Mary's College, Holy Cross College, the lakes, both golf
courses, the St. Joseph River and the neighbourhoods between them. The trees beyond that edge are set dressing, not survey data.

## Data sources
- Buildings, roads, paths, land use, street furniture: © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)
- Roof shapes, building heights, tree positions and terrain: USGS 3D Elevation Program lidar, IN_Statewide_Opt1_B1_2017 (public domain)
- Roof colours: USDA NAIP aerial imagery (public domain)
- Optional reference layer: Google Photorealistic 3D Tiles, streamed live with the viewer's own API key (never stored here)
- People: Microsoft Rocketbox Avatar Library (MIT, https://github.com/microsoft/Microsoft-Rocketbox)
- Scanned materials: Poly Haven (CC0, https://polyhaven.com)
- Libraries: three.js, postprocessing, n8ao, 3d-tiles-renderer (loaded from jsDelivr)

## Rebuilding the map data

    pip install numpy scipy shapely laspy lazrs pillow
    python tools/fetch_sources.py SRC     # about 1 GB of public data, no keys
    python tools/build_campus.py SRC      # writes data/campus.json and data/dtm.b64.txt

Every footprint is fitted with flat, gabled and hipped wings against the lidar surface (`tools/fit_roofs.py`). Facades, door
styles and parked cars are generated, not surveyed. The lidar is from 2017: buildings finished since then use published or
OpenStreetMap heights and assumed roofs.
