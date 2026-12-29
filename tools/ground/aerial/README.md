# The ground against the aerial

`air.py` fetches one tile of Indiana's current imagery (public), `gj.py` joins them at 0.5 m, `gmap.mjs` writes our own ground as a class map, `cls.py` learns paved and soft colours from where the two agree and prints the share and the largest differences, `pat.py` lists pavement we lack, `vec.py` turns what was accepted by eye (`REJ` holds what was not) into outlines, `mkjs.py` writes `src/signature/paving.data.js`. Paths are those of the scratch folder in `$S`.
