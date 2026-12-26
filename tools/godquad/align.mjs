// Puts the survey's middle walk of the God Quad on the axis of the Main Building (src/axis.js): footway, lawns, paver outline, bark beds. Changes data/campus.json and data/walks.json once; a second run changes nothing.
// Usage: node tools/godquad/align.mjs          Afterwards: node tools/godquad/axis_check.mjs
import fs from 'node:fs'; import { WALK, axisMove } from '../../src/axis.js';
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), H = ([x, y]) => [(x - 19.4) * CS + (y + 28.5) * SN, (x - 19.4) * SN - (y + 28.5) * CS], P = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS].map((v) => +v.toFixed(3));
const file = (f) => new URL('../../data/' + f, import.meta.url), D = JSON.parse(fs.readFileSync(file('campus.json'))), W = JSON.parse(fs.readFileSync(file('walks.json'))), key = (p) => p.map((v) => v.toFixed(1)).join(), moved = new Map(), near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.08;
const put = (p, a, b) => { const k = p.join(), q = P(a, b); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.004) moved.set(k, q); };
const plaza = D.areas.find((a) => a.t === 'plaza' && near(a.o[0], [33.4, -122.1])), foot = D.roads.filter((r) => r.f && r.p.some((p) => near(p, [19.8, -50]) || near(p, [19.4, -33.1])) || r.f && r.p.some((p) => near(p, [23.2, -124.2])));
if (!plaza || !foot.length) { console.log('nothing to do'); process.exit(); }
for (const i of W.pavers.lawns) for (const p of plaza.hl[i]) { const [a, b] = H(p), s = Math.sign(a); if (Math.abs(a) < 2) put(p, s * WALK, b); else if (Math.abs(a) < 3) put(p, a + s * (WALK - 1.3), b); } // both lawns end at the same distance
for (const r of foot) for (const p of r.p) { const [a, b] = H(p); if (Math.abs(a) < 0.7 && b > 0 && b < 97) put(p, 0, b); }
const old = D.roads.map((r) => key([...r.p[0], ...r.p.at(-1)])); let n = 0;
const walk = (o) => { if (!Array.isArray(o)) { if (o && typeof o === 'object') Object.values(o).forEach(walk); return; } if (o.length === 2 && typeof o[0] === 'number') { const q = moved.get(o.join()); if (q) { o[0] = q[0]; o[1] = q[1]; n++; } } else o.forEach(walk); }; walk(D.areas); walk(D.roads); walk(D.barriers); walk(W.quad); // walks.json keeps a copy of the quad's outlines: the paving is laid by that one
const ren = {}; D.roads.forEach((r, i) => { const k = key([...r.p[0], ...r.p.at(-1)]); if (k !== old[i]) ren[old[i]] = k; }); for (const t of ['ways', 'widths']) for (const k in ren) if (W[t]?.[k] !== undefined) { W[t][ren[k]] = W[t][k]; delete W[t][k]; console.log(t, k, '->', ren[k]); }
W.pavers.runs[4] = [P(0, 28.53), P(0, 91.77)]; W.pavers.mouths[10] = [P(-2.05, 91.78), P(2.05, 91.78)];
for (const p of W.pavers.o) { const [a, b] = H(p); if (Math.abs(Math.hypot(a - 0.04, b - 105.69) - 9.05) < 0.12 && b > 99) { const q = P(a - 0.04, b); p[0] = q[0]; p[1] = q[1]; } } // the outer kerb runs round the garden's middle
for (const o of W.beds) { if (!o.every((p) => { const [a, b] = H(p); return Math.abs(a) < 11 && b > 26 && b < 96; })) continue; // traced where the bark lay then, 0.85 m (west bed) and 0.50 m (east bed) west of the bake: back there, then along with it
  for (const p of o) { const w = H(p)[0] < 0, x = p[0] + (w ? 0.85 : 0.5), [d, e] = axisMove(x, p[1]), [a, b] = H([x + d, p[1] - e]), q = Math.abs(H(p)[0]) < 2.05 ? P((w ? -1 : 1) * WALK, b) : P(a, b); p[0] = q[0]; p[1] = q[1]; } }
fs.writeFileSync(file('campus.json'), JSON.stringify(D)); fs.writeFileSync(file('walks.json'), JSON.stringify(W)); console.log('points moved', n, 'of', moved.size, 'places');
