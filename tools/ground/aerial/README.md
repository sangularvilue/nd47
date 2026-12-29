# The ground against the aerial

`air.py` fetches one tile of Indiana's current imagery (public), `gj.py` joins them at 0.5 m, `gmap.mjs` writes our own ground as a class map, `cls.py` learns paved and soft colours from where the two agree and prints the share and the largest differences, `pat.py` lists pavement we lack, `vec.py` turns what was accepted by eye (`REJ` holds what was not) into outlines, `mkjs.py` writes `src/signature/paving.data.js`. Paths are those of the scratch folder in `$S`.

Second pass (straight edges): `rw.py` measures street widths off the picture, `fit24.py` puts straight runs and arcs through the outlines (95 % within 0.45 m of the traced edge),
`hand24.py` holds what was drawn by hand (Douglas Road, the avenue, courts, lots with their rows of bays, beds, crossings, arrows), `mk24.py` writes `src/signature/paving.data.js`,
`ov24.py` lays our outlines over the picture for checking. On the bench, `street=1` adds parked cars, tailgates and crossings (tools/lots_stage.js).
