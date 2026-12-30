# nd47 — Game Day

A non-commercial fan project: a walkable 3D model of the University of Notre Dame campus on a football Saturday,
built as the prototype for a Hitman-style game. Not affiliated with or endorsed by the University of Notre Dame.

**Play:** open the GitHub Pages URL for this repo. Desktop: WASD + mouse, F drone, P photo mode, M map, B report a problem, Tab objectives, 1–8 landmarks, N sound,
O quality, G Google reference. Phone: see [Phone controls](#phone-controls).
Map: drag to pan, scroll or pinch to zoom, click or tap anywhere to travel there.

The model covers the Notre Dame campus and nothing else: about 2.2 × 1.9 km, cut at the University's own boundary. The trees
beyond that edge are set dressing, not survey data. God Quad (Main Building, Basilica, LaFortune and the halls around them, with
their walks, beds and planting) is modelled by hand; the rest is fitted to lidar.

## Data sources
- Buildings, roads, paths, land use, street furniture: © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)
- Roof shapes, building heights, tree positions and terrain: USGS 3D Elevation Program lidar, IN_Statewide_Opt1_B1_2017 (public domain)
- Roof colours: USDA NAIP aerial imagery (public domain)
- Places of the headstones, track, ballpark, fields, greens and round plazas: USDA NAIP aerial imagery 2022 (public domain) and OpenStreetMap; their looks from pages named in `src/signature/outdoors.js`, nothing copied
- What grows and lies along the two lakes (`src/lakeshore.data.js`: thicket, reed stand, stony banks, fallen trunks): read from Indiana's current leaf-off orthophotography, 3 inch (CC0); lawns told apart with the USDA NAIP summer aerial (public domain)
- The city beyond the campus (`src/signature/beyond.data.js`): outlines and streets © OpenStreetMap contributors, ODbL; heights and trees USGS 3DEP lidar 2017, roof colours USDA NAIP 2022 (both public domain). Light masts of lots and fields (`src/signature/lots.js`): the same lidar and aerial
- Optional reference layer: Google Photorealistic 3D Tiles, streamed live with the viewer's own API key (never stored here)
- People: Microsoft Rocketbox Avatar Library (MIT, https://github.com/microsoft/Microsoft-Rocketbox)
- Wall materials (`assets/walls/`): bricks of the halls from the 1930s on cut from ambientCG Bricks105, stones from Poly Haven sandstone_blocks_05, concrete_wall_008 (all CC0); the buff brick of the older halls and the limestone are procedural. All made by `tools/walls/make_tiles.py`
- People: Microsoft Rocketbox Avatar Library (MIT, https://github.com/microsoft/Microsoft-Rocketbox). Packed, re-dyed and baked for GPU animation by `tools/people/`. Smaller files for phones (`anim_*_s.bin`, `*_ns.jpg`, `assets/faces/gen/skins_s.webp`) are cut from these by `tools/people/lite.py`.
- How people move (`assets/people/anim_*.bin`, made by `tools/people/clips.mjs`): motion capture of the Microsoft Rocketbox library (MIT, as above) and, for the
  manner of walking (hands in pockets, on the phone, old, proud, elated, waving, skipping, hands behind the back), of the 100STYLE dataset by Ian Mason, Sebastian
  Starke and Taku Komura, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/, https://doi.org/10.5281/zenodo.8127870, paper https://doi.org/10.1145/3522618).
  Changed: retargeted, cut into loops, feet locked to the ground, arms of one capture on the legs of another. Throwing, bean bags, grilling, eating, carrying,
  hands held, directing cars and sitting on the ground are posed by us on captured motion.
- Movement of the kit people (`assets/motion2`, built by `tools/people2/motion_src.mjs`, `motion_fit.py`, `motion_pack.py`): the same Rocketbox captures (MIT) solved onto the skeleton of MHR (© Meta Platforms, Apache License 2.0). Changed: feet planted, pelvis and lean set, one 13 s stroll composed of several captures; the standing, speaking and laughing clips `st_*`, `say_*`, `ha_*` are posed by us on captured sway.
- Faces, eyes, hair and hands: close-up maps in `assets/faces`, derived by `tools/faces/build.py` from the same Rocketbox originals (MIT, notice in `assets/faces/LICENSE.txt`).
- New people, 24 of them on God Quad (`src/people2/quad.js`) with two bodies (`assets/people2`, `src/people2`, `src/extras/people2.js`, built by `tools/people2/`; the rest of the crowd uses the people above, and near the camera hoodies, sweaters, fleeces, jerseys, varsity jackets and hats from the wardrobe below, `src/people2/near.js`):
  - idle, talking, drinking and phone clips: the Microsoft Rocketbox clips above (MIT), carried over to the new skeleton at load time by `src/people2/clips.js`
- Generated faces (`assets/faces/gen`, made by `tools/faces`): shapes from the ICT-FaceKit light model, © 2020 USC Institute for Creative Technologies, MIT, carried over to the Rocketbox heads; face skins cut from the same Rocketbox originals (MIT). Notices in `assets/faces/LICENSE.txt`. No face is modelled on a real person.
- Rigged faces (`src/people2/face`, `assets/facerig`, made by `tools/facerig`): shared mesh, expression shapes and directions of the face space from ICT-FaceKit, © 2020 USC Institute for Creative Technologies, MIT (https://github.com/ICT-VGL/ICT-FaceKit); head shapes, photographed skins and hair from the Microsoft Rocketbox Avatar Library, MIT (https://github.com/microsoft/Microsoft-Rocketbox). Notices in `assets/facerig/LICENSE.txt`. Simplified with meshoptimizer (MIT, build tool only).
  - the speech proof (not part of the site) was spoken by Piper with its English LibriTTS voice, trained on LibriTTS, CC BY 4.0 (https://www.openslr.org/60/, Zen et al. 2019), recordings of LibriVox in the public domain; each voice is the mean of six speakers, nobody's own
- New people, a first pair (`assets/people2`, `src/people2`, `src/extras/people2.js`, built by `tools/people2/`; not in the crowd yet):
  - heads: those of the Microsoft Rocketbox people above (MIT), drawn from `assets/people` and `assets/faces` on the new bodies; `tools/people2/crown.py` places them and makes the hats
  - ICT-FaceKit, © 2020 USC Institute for Creative Technologies, MIT (https://github.com/ICT-VGL/ICT-FaceKit, notice in `assets/people2/LICENSE.txt`): used in the build for the proportions of head and neck and the skin atlas of the hands
  - bodies, hands, skeleton and skin photographs: MakeHuman / MPFB2 data by the MakeHuman community, CC0 (https://github.com/makehumancommunity/mpfb2)
  - tennis shoes: "TennisShoes" by punkduck, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/), from the MakeHuman community assets, recoloured; ankle boots by MRT (toigo), CC0
  - poses: 100STYLE by Ian Mason, Sebastian Starke and Taku Komura, CC BY 4.0 (https://zenodo.org/records/8127870, https://creativecommons.org/licenses/by/4.0/), one stride fitted to our skeleton
  - clothes, cap, knit hat and cup are made in code; fabric weaves are the site's Poly Haven scans (CC0)
- Hero pair (`assets/pair`, `src/people2/pair.js`, built by `tools/people2/pair.py` and `mhr_fit.py`): one man and one woman played back from simulated frames
  - people kit (`assets/kit`, made by `tools/people2/kit_build.sh`, how in `tools/people2/KIT_NOTES.md`): the same bodies, garments and sneakers as listed next, ankle boots by MRT (toigo), CC0
  - bodies and hands: MHR (Momentum Human Rig), © Meta Platforms, Apache License 2.0 (https://github.com/facebookresearch/MHR), fitted to our own proportions and posed by us; only the hands and forearms are shipped, as baked frames
  - garments: MakeHuman base meshes (CC0) recut to our own patterns, draped by our own cloth simulation; sneakers: "TennisShoes" by punkduck, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/), reshaped, marks painted out; heads: Microsoft Rocketbox (MIT), as above
- Wardrobe for the new people (`assets/people2/ward_*`, `hair_styles.*`, `src/people2/wardrobe.js`, `outfit.js`, `extras.js`, built by `tools/people2/ward_*.py`); garments are our own patterns, draped by our own cloth simulation. All other pieces come from the MakeHuman community assets (http://www.makehumancommunity.org), thinned out and recoloured:
  - shoes: tennis shoes, running shoes and sneakers by punkduck, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/); oxfords by Mindfront, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); CC0: ankle boots by MargaretToigo, laced boots by culturalibre
  - hair, CC0: short01, short02, short04, afro01, bob01, ponytail01 by the MakeHuman team; blunt bob by MargaretToigo; long01 by 04saken; bun by RehmanPolanski; french braid and double braid by Elvaerwyn
  - hair, CC BY (https://creativecommons.org/licenses/by/4.0/): curly01 by 04saken (adapted by punkduck); braided rows, short side and inverted curly bob by Elvaerwyn
- Game-day gear, all CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) from Sketchfab, simplified and re-textured by `tools/people/`:
  "Trash Can" by Lyskilde / longtail
  (https://sketchfab.com/3d-models/f61aeec14ff441abb0f6add5485a2e90), "Yellow bicycle" by Tatyana Volk.
  (https://sketchfab.com/3d-models/4cc719f387cb4cb4aea6e12a27e06e2e), "Baseball Cap 01 Package" by didpubs
  (https://sketchfab.com/3d-models/823e79f5e5ee41668abce9d8755c4926), "Low-poly beanie" by Iggy3D
  (https://sketchfab.com/3d-models/f1d328dc5d49429e8b381ca3c38a25c4). Tents, chairs, coolers, flags and lamps are made in code. Canopies, tables, seats, coolers, grills, food and bean-bag boards are our own shapes too (`tools/gear/`)
- Scanned materials: Poly Haven (CC0, https://polyhaven.com) and ambientCG leaves (CC0, https://ambientcg.com)
- Foliage: leaf sprays and litter (`assets/tex/sprays.webp`, `litter.webp`) are composed by `tools/foliage/sprays.py` from ambientCG leaf scans (LeafSet 002, 007,
  010, 014, 022, 023, 024, 027, 028, 030; CC0); needles are generated. Bark (`bark_*`) is Poly Haven tree_bark_03, bark_willow_02 (recoloured by `tools/foliage/oak_bark.py`), japanese_sycamore and pine_bark (CC0)
- Broadleaf twigs, falling and lying leaves: a few large leaves to a twig, from the ambientCG LeafSets named below and LeafSet 027 (all CC0), set by `tools/foliage/twigs.py`. The maples' form and colour were measured on openly licensed iNaturalist photographs, none of which is shipped.
- Twig cells made by `tools/foliage/twigs.py`: leaves from ambientCG LeafSet 006, 007, 008, 009, 010, 011, 014, 021, 022, 023, 024, 030 (all CC0), folded, curled and set on generated twigs. Some species use the nearest scan at hand (maple leaves for sycamore, small oval leaves for locust, toothed oval leaves for birch); pine, spruce and hemlock shoots are drawn needle by needle by the same script, without a scan; October colours are ours
- Ground layers (`assets/tex/ground`, baked by `tools/ground/bake_layers.py`): Poly Haven brushed_concrete_2, worn_asphalt, rectangular_paving, mud_forest, ganges_river_pebbles, withered_grass, forest_leaves_02 and ambientCG Grass004 (all CC0). Where walks, roads and lots run is mapped data; their joints, cracks, patches, puddles, curbs, line markings and parking bays are generated to standard sizes, not surveyed
- Campus brick (`assets/tex/nd_brick_*`): single bricks cut from ambientCG Bricks105 (CC0) and relaid by `tools/brick/lay_bricks.py`
- Roof slates: original 16-slate atlas (`tools/roofs_atlas.py`); rooftop plant measured from USGS 3DEP lidar, public domain (`tools/roofs_units.py`)
- Planting (`assets/planting/`): leaves from ambientCG LeafSet 002, 014, 022, 024, 026, 028, grass blades and seed heads from Foliage 001 and 002 (CC0), bark mulch from Poly Haven `yellow_flower_mulch` (CC0); needles, petals, hosta and Boston ivy leaves are generated by `tools/planting/atlas.py`. Bed positions come from a rule over the survey data, not from a planting plan of the real campus
- Entrances and windows (`src/extras/doors*`, `assets/doors`): oak grain from Poly Haven's oak_veneer_01; the rooms behind the glass are Poly Haven interior panoramas (hotel_room, relax_inn_seaview_suite, church_meeting_room, poly_haven_studio, church_stairway, entrance_hall, st_fagans_interior, lythwood_lounge), all CC0. They stand in for campus interiors and are not photographs of them. Built by `tools/doors_textures.py`
- Grotto stone (`assets/grotto/`): granite from Poly Haven rock_04 and rock_08, sandstone flags from worn_rock_natural_01 (all CC0), ground cover (`cover.webp`) from this project's own plant atlas, baked by `tools/grotto/bake.py`; the stones, statues and fittings are modelled in code
- Walk textures: `brushed_concrete_03` and `granular_concrete` from [Poly Haven](https://polyhaven.com), `PavingStones092` and `LeafSet011/012/015/021` from [ambientCG](https://ambientcg.com), all CC0, baked by `tools/walks/`. Footpath surface tags in `data/walks.json`: © OpenStreetMap contributors, ODbL. `node tools/walks/check.mjs` measures coverage, overlaps and height of every footpath.
- Leaves lying on lawns and walks (`src/lying.js`): the same `assets/walks/leaves.webp` (ambientCG LeafSets, CC0), tinted by the tree above. Panoramas and ground scans from Poly Haven (CC0) were looked at for how leaves gather; nothing of them is shipped.
- Game-day dressing (`assets/dressing/`): surfaces from Poly Haven poly_wool_herringbone, polar_fleece, knitted_fleece, leather_white, plywood, rubberized_track, rough_linen and forest_leaves_02, and ambientCG Fabric066, Paper001 and Metal009 (all CC0), baked to grey layers by `tools/dressing/atlas.py`; plastic and tarpaulin are procedural. Blankets, jackets, scarves and the tablecloth are draped by our own cloth solver, `tools/dressing/drape.mjs`; every object is modelled in code, and signs, programs and chalk drawings are drawn at load
- Basilica interior (src/extras/basilica): stained glass and paintings are photographs of public-domain works from
  [The Metropolitan Museum of Art, Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) (CC0), not
  reproductions of the Basilica's own Carmel du Mans windows or Gregori murals: standing saints from Boppard 1440–46 (37.52.1–.6), Austrian
  panels 1340–50 (65.96.1–.2, 65.97.1–.4, 65.98, 68.224.4–.5), two fresco angels c. 1330, saints by Crivelli and others, and Passion
  paintings (object pages 436745, 436054, 438691, 436982, 437065, 459087, 439977, 437202, 435817, 437035, 435733). The painted
  vaults and the aisle altarpiece use Carracci's Coronation of the Virgin (1971.155), Maulbertsch's Glorification of the Royal Hungarian
  Saints (2007.28), Rubens's Coronation of the Virgin (1984.433.336) Mengs's Vision of Saint Anthony (51.160) and four of the Six Angels, Florentine, c. 1365 (1975.1.65, object 459006), all CC0. Architecture, vault
  painting, altars, organ and pews are generated in code from the surveyed footprint and published descriptions.
  The gold and blue vaults of the near versions carry whole figures on clouds after Champaigne's Annunciation (2004.31), Giordano's Annunciation (1973.311.2) and Reni's Immaculate
  Conception (59.32) from the same museum, Goya's Saint Ambrose (1969.23), Ribera's Saint Jerome (1961.219) and La Tour's Repentant Saint Peter (1951.454) from [The Cleveland
  Museum of Art, Open Access](https://www.clevelandart.org/open-access), and Velázquez's Saint John the Baptist in the Wilderness (1957.563) from [The Art Institute of Chicago](https://www.artic.edu/open-access), all CC0;
  recoloured and arranged by `tools/basilica/crossing.py`. Rebuild the picture atlas with `tools/basilica/art.py`, then the larger vault and apse paintings of the near versions (same works) with `tools/basilica/vault.py`, and the light bake with `tools/basilica/bake.sh`.
  The high altar and its tower (`assets/basilica/altar.bin`) and the furnishings of the Lady Chapel (`lady.bin`) are modelled by `tools/basilica/altar.mjs` and `lady.mjs`, the carved capitals, corbels, vault bosses, pier feet, pew ends and lanterns of the nave (`nave.bin`) by `nave.mjs`, the coarsest level of all three by `far.mjs`; their saints and angels are reduced from this project's own
  statues (`assets/statues/`, posed Microsoft Rocketbox bodies, MIT).
- Ground layers (`assets/tex/ground`, baked by `tools/ground/bake_layers.py`): Poly Haven brushed_concrete_2, worn_asphalt, rectangular_paving, mud_forest, ganges_river_pebbles, withered_grass, forest_leaves_02 and ambientCG Grass004 (all CC0); the lawn and thatch layers are then replaced by the turf bake below. Where walks, roads and lots run is mapped data; their joints, cracks, patches, puddles, curbs, line markings and parking bays are generated to standard sizes, not surveyed
- Asphalt from above (`assets/tex/ground/lot.webp`, and its 4K original for the `#film` level, fetched by `tools/film_assets.py` and not kept here): Poly Haven aerial_asphalt_01 (CC0)
- Turf (`assets/turf`, the lawn and straw ground layers): blades, clover, dandelions, leaves and twigs painted and baked by `tools/turf`; the soil under them is Poly Haven mud_forest (CC0)
- Sacred Heart statue: This work is based on "Sacred Heart of Jesus" (https://sketchfab.com/3d-models/sacred-heart-of-jesus-3fee1b268bbd4c409bbee2e71e67466d)
  by brittosunny2 (https://sketchfab.com/brittosunny2) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Simplified and recoloured.
- Word of Life mural: Millard Sheets, 1964. The textures `assets/tex/word_of_life*` (both sizes) are made from two photographs:
  "Touchdown Jesus at Notre Dame" (https://commons.wikimedia.org/wiki/File:Touchdown_Jesus_at_Notre_Dame_(cropped).jpg) by Mendaliv, and
  "University of Notre Dame's Hesburgh Library" (https://commons.wikimedia.org/wiki/File:University_of_Notre_Dame%27s_Hesburgh_Library.JPG) by
  Michael Fernandes, both CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Changes: straightened, aligned, merged, enlarged 4x
  with Real-ESRGAN, rebalanced, and traced into stones (`tools/mural/`). Those texture files are likewise licensed CC BY-SA 3.0.
- Our Lady on the Dome and the St Edward statue are original stand-ins (`src/figures.js`), not scans of the real sculptures
- Typeface: Barlow and Barlow Condensed, © 2017 The Barlow Project Authors, SIL Open Font License 1.1 (`assets/fonts/`)
- Outdoor statues (`src/extras/statues.js`, `assets/statues/`): original digital sculptures made by `tools/statues/` from posed Microsoft Rocketbox bodies (MIT),
  simulated cloth, hand-placed folds and distance-field modelling. Pose, dress and size follow published descriptions where there are any (Sorin, Corby, Moses, Rockne, Our Lady); the poses and dress of Leahy, Holtz, Parseghian, Devine, Hesburgh and Joyce are simplified or assumed, and no face is a likeness. Not scans or copies.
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
- **Brick and glass** (`src/masonry.js`): one regular bond at US modular size; the shader tints every brick by its place in the wall, then adds
  rain streaks, damp, efflorescence and moss. Windows mirror a cube of the campus taken once at start-up from the middle of South Quad,
  so reflections are plausible, not exact. Rooms, blinds and lamps are generated.
- **Interpretive masonry**: quoins on the gothic halls and the great-hall windows of South Dining Hall
  are drawn in the style of the buildings, not surveyed.
- **Roofs from the air** (`src/extras/roofs.js`, `src/extras/roofs/`): machines stand only where the lidar shows something flat-topped on a roof that is drawn (`tools/roofs_units.py`). Hatches, fans, vent
  pipes, drains, ducts between those machines, membrane seams, puddle marks and patches are assumed, as are the corbelled courses and lead round the Main Building's chimneys. The slate bands of the Main Building
  (four courses each) and Washington Hall (five each) are counted and coloured after photographs.
- **Dormers and chimneys** (`tools/roof_features.py`, `rf` in `campus.json`): whatever the USGS lidar shows standing on the fitted roofs.
  Positions, widths and heights are measured; the faces are drawn in the style of the hall.
- **Grotto** (`src/grotto.js`, `src/grotto/`): position, height and direction are lidar; the outline, arch, niche, racks, fence, altar and court are measured by eye
  from photographs. Each stone is its own geometry, but which stone sits where is generated, not surveyed. The hillside is cut in `Terrain.cutGrotto()`, the bank and
  the back of the mound are assumed, and so are the hemlocks (`HEMLOCKS` in `grotto/plan.js`). The court belongs to this module: `claim()` keeps the walks out of it.
  The candlelight on the stones and the floor is baked into the vertices, not a lamp. Two flights of steps go up beside it (`FLIGHTS` in `grotto/plan.js`,
  built by `grotto/stairs.js`): their lines, ends and rise are survey and lidar; number of runs, widths, landings, rails and the lantern are by eye from photographs.
  `Terrain.cutGrotto()` lowers the 2 m grid under them and the court, and `grotto.js` lays a finer hillside up to their edges. No tree may stand on either (`onSteps`, `paved`).
  Look at it alone with `tools/stage.html?m=grotto`.
- **Halls of the east and south-west campus** (`src/halls.js`, `src/signature/east*.js`): brick, roof and trim colours, window types and each hall's known feature were judged by eye from
  the pages of tour.nd.edu/locations and residentiallife.nd.edu; no picture is copied or shipped. Places and heights: lidar 2017, OpenStreetMap, shadows in NAIP 2022. Sides no page shows are assumed.
- **Corby Hall** (`src/extras/corby.js`, `src/extras/corby/`): the hall was rebuilt in 2018 to 2020, after the lidar flight, so the lidar's heights there are the old
  hall's and are not used. The outline is OpenStreetMap's; heights and openings of the south and west sides are read by eye from photographs, scaled by the outline.
  The ground is regraded to match (`grade()` in `corby/plan.js`). Assumed: north, east and court sides, the chapel's glass pattern, porch furniture layout. The low wing
  to the Basilica has its measured outline, eaves and ridge; its windows, the light wells at the Basilica end and its materials are assumed.
- **Hesburgh Library** (`src/libext.js`): heights, setbacks and forecourt planters are lidar; the recessed ground floor follows the Libraries'
  floor map; stone, joints and lettering are from photographs. Slit-window spacing away from the forecourt is assumed; so are the stains, the soffit panels and what is seen behind the big panes.
- **Word of Life mural**: the picture and most joints come from the photographs; detail finer than about 2 cm is the upscaler's reconstruction.
  About 4,100 stones are traced (the real mural has roughly 6,700). Grain strength is measured from the photo per stone; the granite itself is generated.
- **Faces** (`src/people2/face/`): a system for building faces. One mesh, one UV layout and one set of 62 controls (`core.js`, with the muscle behind each); a face is a recipe: base heads, 36 shape parameters, skin, eyes, hair (`recipe.js`). `speech.js` turns timed phonemes into mouth shapes, `light.js` bakes light heads for people further off. Hair is our own: strips of strands grown by `tools/facerig/hairgrow.mjs`, packed by `node tools/facerig/hairpack.mjs` into `assets/facerig/strands` and laid on any head by `hair.js`. Crew cut and coils are thin layers over the scalp made in `hair.js`. `chains.js` works out which strips swing with which chain of joints (`F.sway`, moved by writing `F.swayOffsets`); `cover.js` hides neck skin under a collar; `hat.js` makes a plain cap and beanie.
  Developer page: `tools/facerig/editor.html`; automatic test: `node tools/facerig/test.mjs 200`. Base heads, in the order pack.py and bank.py take them: Female_Adult_01 Male_Adult_08 Male_Adult_12 Business_Male_01 Female_Adult_04 Female_Adult_05 Female_Adult_07 Female_Adult_08 Female_Adult_09 Female_Adult_12 Female_Adult_13 Female_Adult_14 Female_Adult_17 Male_Adult_01 Male_Adult_02 Male_Adult_03 Male_Adult_04 Male_Adult_05 Male_Adult_06 Male_Adult_10 Male_Adult_13 Male_Adult_14 Male_Adult_17 Male_Adult_18 Male_Adult_20. After pack.py run light.mjs (light.bin counts vertices of face.bin). Dressed people under the real sky: `tools/facerig/people.html`.
- Test pages for faces: `tools/facerig/HANDOFF.md`. `tools/facerig/bust/` (two busts with clothes and hair) comes from Microsoft Rocketbox (MIT), for `lab.html` only. Skin and hair pass through `src/people2/face/film.js`, which counters the steep daylight film.
- **Tailgates** (`src/tailgate/`): the parties in the car parks by the stadium and on the Irish Green. Thirteen arrangements are written by hand in `layout.js` (canopies, tables of food, grills, coolers, chairs, bean-bag boards, flags in plain colours, rows of portable toilets); which bays they take is drawn by a fixed seed and is an assumption, as is every one of them. Canopies, tables and their cloths, seats, coolers, grills, food, boards and bags are modelled by `tools/gear/` (moulded, turned and bent shapes; cloth hung by a small solver; the shade in corners is baked into the colours) and packed in `assets/props/tailgate.bin`, 1.5 MB, near stage up to 6,000 triangles, middle up to 1,250; `tools/gear/build.sh` makes it again. Griddle, smoker, wagon, toilets and the rest are modelled in code (`shapes.js`), the bin is credited above, and everything is drawn in one batched call. `set.anchors` lists the places people take: standing, sitting and queueing, with heading and what they do there. No brands, no emblems
- **Game-day dressing** (`src/extras/dressing.js`, places in `src/extras/dressing/places.js`): some three dozen small scenes in and around God Quad, each set by hand with its own coordinates: instrument cases by the steps, a blanket under the maple, half-raked lawn, pennants going up, a half-painted sheet. What lies on a bench follows the bench; nothing permanent is added. The scenes are assumptions about a football Saturday, not a record of one
- **Air and animals** (`src/extras/atmosphere.js`): dust, gnats and gossamer that light up toward the sun, grill haze, kitchen steam, lake
  mist; starlings, geese, mallards, swans, sparrows and fox squirrels. All modelled in code; no downloaded assets. Lakes, walks and trees
  come from the survey; where each animal is, and which roof units steam, is invention. `tools/stage.html?m=atmosphere&zoo` lines them up.
- **Stadium exterior** (`src/extras/stadium/wall.js`, `plaza.js`): the line and height of the outer wall, its brick blocks, the Rockne Gate, the upper
  concourse deck and the rim are measured from the 2017 USGS lidar. Openings, panels, ribs, trim and the square before the gate are proportioned by eye
  from photographs. The wall behind Corbett, Duncan and O'Neill is not modelled, because nothing shows it. Lettering is the plain gate names
  only, raised capitals with outlines from Liberation Serif (SIL Open Font License 1.1, `letters.js`). Ironwork, mesh and lanterns have a fine version within 12 m
  of each gate and a plain one beyond.
  Assumed: five openings at gates A, D and E (counted only at B), the name of gate E (left out), five bays on each north flank (one is photographed
  close up, its width fills the measured length five times), what stands on the upper concourse, lanterns, beams and banners
  behind the gates, the pattern of the ironwork, the number of benches and where the ring in the square lies.
- **Stadium interior** (`src/extras/stadium.js`, `data/stadium.json`): rake, rim, cross aisle, vomitory positions, wing planes, board and light
  heights are measured from the 2017 USGS lidar; the field follows the rule book. About 50,000 seated people, each drawn on their own
  (`src/extras/stadium/crowd.js`): nearby the moving figures of the campus crowd (Microsoft Rocketbox avatars, MIT), beyond them lit cards
  photographed from the same figures at load (`fansheet.js`), so the stands download nothing of their own.
  Players, officials and coaches (`src/extras/stadium/team.js`, `assets/stadium/team.*`, made by `tools/team/build.sh`): bodies, hands and weights from MHR (Momentum Human Rig),
  © Meta Platforms, Apache License 2.0 (https://github.com/facebookresearch/MHR, notice in `assets/pair/LICENSE-MHR.txt`), reshaped and posed by us; helmets, pads, cloth and shoes are our own. Nobody real, no marks.
  The outer ring of the concourse (brick front of 1930 indoors, steel columns on brick feet, lanterns, long signs) follows by eye the photographs on segd.org of the 2017 sign project; nothing copied. Interpretive: section count, stalls, pipes and the older hall under the stands, wing facades, north board, lamp type and everything on the screens; no real marks appear.
  On foot: through the Rockne Gate or the middle opening of gates A, B, D and E, then the tunnel to the field, or the concourse, a vomitory, the lower aisles and the cross aisle (the upper tier is closed).
  Beside the field, in the tunnel and in the loge boxes (`src/extras/stadium/fittings.js`, `assets/stadium/fittings.bin`, 0.7 MB, made by `tools/stadium/build.sh` with the tools of `tools/gear`): goal posts, pylons, benches, drinks tables, ball racks, cameras, handrails, vinyl covers and loge boxes, all our own shapes. The sizes of posts and pylons are those of the rules; how many of the others there are, where they stand and how they are made is assumed.
  Street furniture at arm's length (`assets/street/street.bin`, 1.1 MB, made by `tools/street/build.sh`): lamp posts with see-through lantern panes (`src/extras/streetscape/panes.js`), litter and recycling bins, hydrants, crowd barriers, bike hoops and three bikes, all our own shapes without makers' marks. Racks, lamps, bins and benches keep clear of porches, stoops, fences and flower beds as they are built, not only of the surveyed outlines (`src/extras/streetscape/solid.js`); `tools/street/check.cjs` loads the campus and lists every piece that still cuts something or stands off its ground. Their details, wear and which bike stands where are assumptions; beyond some 20 m the simpler models of `src/extras/streetscape/models.js` take over.
- **Clarke Memorial Fountain**: proportions read from two photographs; footprint from OpenStreetMap; ball, jets and which arch carries which name are assumed.
- **Interpretive, not surveyed**: gutters, leaders, shrub beds, lamp positions, statue figures, facings and bases. Sculpture-park pieces are plain stand-ins.

## Camera, film and sound

- **Camera** (`src/camera.js`): the third-person boom is tested against walls, terrain, ceilings and tree trunks every frame. Looking around is never
  filtered through the follow spring. The drone and photo cameras have inertia.
- **Title sequence** (`src/cinema.js`): add a shot to `SHOTS`. Viewers who ask for reduced motion get still frames that dissolve, and no camera sway.
- **Photo mode** (`src/photo.js`): pauses the world; a slider blurs what lies before and behind the middle of the picture (`src/photolens.js`, not on phones); saves a PNG at up to 3840 × 2160 on desktop, at screen resolution on phones.
- **Sound** (`src/audio.js`, `src/synth.js`): all synthesised in the browser, no recordings. The bells, the drum cadence and the bird calls are
  original imitations, not the Basilica's real bells or any band's music. Nothing plays before the first click, tap or key.
## Phone controls

Upright or sideways. The left thumb may land anywhere on the left half: a little way strolls, further walks, to the rim runs. The right thumb looks; two fingers on the
right half move the camera nearer or further, or zoom a photo. Doors, seats and lifts show a button when you are near. In the drone a bar on the right goes up and down.
The menu has the rest: report a problem, objectives, landmark views by name, sound, graphics quality, the Google reference, the way back to the title.
On an iPhone, Share, then *Add to Home Screen*, starts the game without the browser's bars. Code: `src/touch.js`.
`node tools/touch.cjs` does everything the keyboard can do with fingers, on an iPhone-sized screen both ways up (`CAMPUS=1` on the real campus instead of its plain stand-in).

## Reporting problems

For everybody who sees something wrong. Press **B** while walking, flying or in photo mode (on a phone: menu, then *Report a problem*). The picture
stands still. Click the wrong spot, or drag a circle round it; choose the kind of problem, type a note, save. **My list** in the same bar shows all
reports: go back to the exact view, edit, copy a link, delete.

- On the public site reports stay in the visitor's own browser (IndexedDB) and nothing is uploaded. Clearing the browser's data deletes them, and Safari may do so after some weeks without a visit, so export now and then.
- **Export all** saves one ZIP: `issues.html` (pictures and notes to look through; unpack the ZIP first), `issues.json` (camera, clicked point, normal, object, quality, frames per second, version) and the JPEGs.
- To merge lists, friends send their ZIP and you press **Import**. Reports you already have are not doubled; the newer version of a report wins.
- `?view=x,h,y,tx,th,ty,fov` in the address opens the campus at a camera view (plan metres, heights above ground; `&level=` inside the library, `&roll=` for a tilted camera).
- Public list: where the game's address keeps one (`tools/front/reports.js`), saved reports go there at once and everybody sees everybody's: picture, note and, if given, name. The dialog says so next to
  *Save report*. Only the browser that made a report can change or delete it. Reports that could not be sent wait in the browser; reports from before are sent only after a click on *Share*.
- Code: `src/report.js` (loaded at the first use), `src/report/`, `src/viewlink.js`. `src/report/shared.js` is the public list. Tests: `CDN=<cache folder> node tools/report/test.cjs [outdir]`, and `REPORTS=<reports.js> node --experimental-sqlite tools/report/test_shared.cjs [outdir]` with the server's own code on a small local database.

## The crowd

About 20,000 people are on the campus at the highest quality (14,000 / 8,000 / 3,000 at high, low and on phones), besides those in the stands. Add
`?crowd=50000` to the address for another number, and `?fps` for a readout of frame time, graphics time and what is drawn on your computer.
`?bench` runs a speed test of about a minute and a half by itself and shows a table you can copy; nothing is sent anywhere.

- `src/crowd/routes.js` joins the mapped footpaths into closed one-way circuits; whoever keeps right on them meets nobody head on. The shader
  works out where each walker is from a start and a speed, so distant people cost no processor time.
- `src/crowd/sheet.js` photographs a dozen of the Rocketbox people from all sides when the page loads (nothing extra is downloaded). Beyond
  about 70 m everybody is a card with such a picture, wearing the same outfit as the full body that takes its place when you come closer.
- `src/crowd/masses.js` holds the people, 40 bytes each, and hands those nearby to `src/crowd.js`, where they step round you and each other.
- `src/crowd/looks.js` gives each of them one of the generated faces, with its skin and hair on the card too, and `glasses.js` puts sunglasses (26 of 101
  adults, a guess) or plain ones (12) on their noses, near and far.
- `src/crowd/acts.js` says which clips stand for what people do, `party.js` who walks with whom, `flow.js` leads most of them from the car parks and
  halls to the gates before kick-off (`node tools/test_flow.mjs`), `gameday.js` places ball games, benches, attendants and company at the grills.
- `src/traffic.js`: slow traffic round the stadium that stops for whoever crosses. All seven car types (SUV, sedan, pickup, minivan, hatchback, small town car, an older square four-by-four) are our own, of no make: `tools/cars/` describes each body (`kinds.py`) as one smooth surface, cuts doors, glass and lamps out of it, bakes the light and packs a close (under 60,000 triangles, nearest twelve cars at most), a 25 m and a far version and a shadow shell of about 500, in meshopt coding; `src/cars_near.js` loads them, opens the tailgate (with its cables or struts) and holds the lacquer, lamp, plate and cabin shaders. No image textures.
- `src/crowd/campus.js` decides how many there are and where; `node tools/test_crowd.mjs` checks that nobody walks through anything solid.
  `node tools/shadowfit.cjs <out folder> [quick]` (playwright) compares what everybody looks like from the sun with the shadow they cast, near and far; run it after any change to people or shadows. With `change` as the second argument it compares each body with the card that takes its place, as the visitor sees them (outline, light, colour), and writes strips of the change. With `heads` it compares the heads close up, from 12 directions and with five hair colours: no specks, and the face as bright as the body's. `heads faces` does so for the generated faces, by complexion. With `stands` it does the same for the people in the stadium; `rows` takes pictures in the real bowl before and after and measures how dark the rows get (`ROWS=`, see the head of the file). The people in the stands cast shadows of their own shape; `?standshade=-1` in the address turns that off, `0` to `7` leaves it to one eighth of the bowl. `SEED=<n>` puts other people there, `LEVEL=high` or `low` measures another quality. `tools/people/far.mjs` makes `assets/people/far.bin`, the coarsest level of the bodies near that change; run it after `build.mjs`.

## Doors, people and physics

`src/engine.js` (rules in `src/engine/`, no three.js in the core) runs at a fixed 60 ticks a second. A door is data: `registerDoor()` takes an
opening, a type, a swing and the leaf meshes, and the wall behind it gets its gap. `src/engine/campus.js` wires in the library doors, the room
doors found in the floor plans, entrance steps, benches, the Grotto candles and the visitors who go in and out of the library.

    node --expose-gc tools/test_engine.mjs    # doors, blocked doorways, walkers, steps, low frame rates; no browser

Room doors stand where the floor plans leave a clean gap in a wall; which way they are hung is a guess.
## Light and air
- **Sun** (`src/shadows.js`): one 17 degree sun, three shadow cascades (two on phones), filtered by distance to the caster so shadows are crisp at the trunk and soft at the crown. Far cascades refresh every 2nd and 4th frame.
- **Sunlit air** (`src/volume.js`, `src/atmosphere.js`): the view ray is marched through the shadow cascades at reduced resolution. Rays that cross both light and shade are weighted up, so this is tuned for the picture, not physically exact.
- **The sun** (`src/sun.js`): Saturday, October 24, 3:15 pm EDT, 31.4 degrees up, true bearing 210.8. `?sun=altitude,bearing` tries another hour; the baked parts stay as they are.
- **Bounced light** (`src/gi.js`, `tools/light`): sky visibility and sunlight thrown back by lawns, walks, walls and leaves, path traced offline over a rough model of the
  campus (the grid of roofs from `tools/roofcheck/draw.mjs`, today's trees, areas and ground from `world.mjs`, then `scene.py`, `bake.c`, `pack.py`) and read as a volume of first-order spherical harmonics. Surface colours and leaf density are estimates. It covers the
  campus at 4 m and 825 x 712 m round God Quad and the library at 1.5 m (2.7 MB; phones load the coarse part only). `?nogi` turns it off.
- **Sky and wind** (`src/sky.js`, `src/clouds.js`, `tools/sky`): a scattering atmosphere computed at start-up, graded to the deep blue of a dry October day, under cumulus and cirrus baked offline by `tools/sky/bake.sh`. The same clouds cast the moving shadows on the ground (`assets/gi/clouds.webp`). One wind (`WIND`) carries clouds, smoke, leaves, flags, crowns and ripples. The clouds are invented, and so are the woods and fields beyond the survey (`farLand` in `src/world.js`). The environment map uses a generic lawn and tree line.
- **Lens and film** (`src/lens.js`, `src/post.js`): glare, starburst and ghosts fade with the visible share of the sun; AgX-style film curve.
- **Adaptive resolution** (`src/governor.js`): steps the render scale down below about 50 fps and back up when there is room. `?nogov` turns it off; `?norays`, `?noflare`, `?noao`, `?noatmo` switch off single effects.
- **Trees** (`src/treegen.js`, `src/eztrees.js`): positions and heights are lidar, God Quad species come from the quad's own list. Elsewhere the lidar only
  separates conifers from broadleaves, so species, crown shape and October colour are plausible assignments, not a survey. Twenty-three shapes are grown at load,
  broadleaves from evenly spread twig ends back to the trunk; near, middle and far levels share one lighting model with light passing through the leaves.

## God Quad assets

`assets/godquad/` holds the baked models: positions, normals, colours and roughness quantised to 20 bytes a vertex, compressed with
meshoptimizer, in four levels of detail per building. `tools/godquad/` is the baker (`dump.js` writes the source scene out from a
browser, `tex.mjs` packs textures, `bake.mjs` and `site.mjs` build the levels). The source models are not in this repository.
`site.mjs` drapes the walks over `data/dtm.b64.txt`, so run it again if the terrain changes.
