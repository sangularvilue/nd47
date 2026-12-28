// The twigs of the near conifers (src/needles.js) as numbers, for needle_cells.py.   node needle_twigs.mjs OUT.json   (three must resolve)
import fs from 'node:fs';
import { twigs, KIND } from '../../src/needles.js';
import { mulberry } from '../../src/geo.js';
// atlas cell: kind, seed, length of the spray in metres
const CELLS = { 10: ['pine', 4, 0.5], 12: ['spruce', 9, 0.48], 13: ['bspruce', 21, 0.36] }, out = {};
for (const c in CELLS) { const [k, seed, size] = CELLS[c], K = KIND[k]; out[c] = { ln: K.ln / size, lean: K.lean, gap: K.gap / size, w: K.w / size, form: K.form, size, twigs: twigs(K, mulberry(seed), 0).map((t) => [...t.a.toArray(), ...t.b.toArray(), t.k, t.from || 0]) }; }
fs.writeFileSync(process.argv[2], JSON.stringify(out));
