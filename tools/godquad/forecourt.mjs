// The ground before the Main Building: the square at the north end of the middle walk goes 0.16 m east onto the axis (src/axis.js), and the concrete between the front beds and the drive, which the survey leaves as lawn
// and the aerial shows paved (NAIP 2022, public domain), joins the quad's walks. Changes data/campus.json and data/walks.json once; a second run changes nothing.
// Also repairs the copy of the quad's outlines in walks.json (see below).
// Usage: node tools/godquad/forecourt.mjs          Afterwards: node tools/godquad/axis_check.mjs
import fs from 'node:fs';
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), H = ([x, y]) => [(x - 19.4) * CS + (y + 28.5) * SN, (x - 19.4) * SN - (y + 28.5) * CS], P = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS].map((v) => +v.toFixed(3));
const file = (f) => new URL('../../data/' + f, import.meta.url), D = JSON.parse(fs.readFileSync(file('campus.json'))), W = JSON.parse(fs.readFileSync(file('walks.json')));
if (W.quad.length > 2) { console.log('nothing to do'); process.exit(); }
const moved = new Map(); for (const p of W.pavers.o) { const [a, b] = H(p); if (Math.abs(a) < 9 && b > 19 && b < 27.1) moved.set(p.join(), P(Math.abs(a) < 1 ? 0 : a + 0.16, b)); }
let n = 0; const walk = (o) => { if (!Array.isArray(o)) { if (o && typeof o === 'object') Object.values(o).forEach(walk); return; } if (o.length === 2 && typeof o[0] === 'number') { const q = moved.get(o.join()); if (q) { [o[0], o[1]] = q; n++; } } else o.forEach(walk); };
walk(D.areas); walk(W.quad); walk(W.pavers.o); for (const i of [0, 2]) W.pavers.mouths[i] = W.pavers.mouths[i].map((p) => { const [a, b] = H(p); return P(a + 0.16, b); });
// where the walk meets the square and the walk that crosses it, the lawns end alike on both sides: the mean of the survey's two (they differed by up to 0.6 m)
{ const s = D.areas.find((a) => a.t === 'plaza' && a.hl?.length === W.quad[1].hl.length && a.o.length === W.quad[1].o.length), at = (i, a, b) => { const p = s.hl[i].find((q) => { const [x, y] = H(q); return Math.hypot(x - a, y - b) < 0.12; }); if (!p) throw new Error('no corner at ' + [i, a, b]); return p.join(); }; moved.clear();
  for (const [e, w, a, b] of [[[4.14, 28.29], [-3.86, 27.96], 4.0, 28.12], [[2.47, 28.62], [-2.34, 28.73], 2.4, 28.67], [[1.35, 29.47], [-1.35, 30.07], 1.35, 29.77], [[1.35, 56.59], [-1.35, 56.29], 1.35, 56.44], [[2.58, 57.65], [-2.92, 57.53], 2.75, 57.59]]) { moved.set(at(2, ...e), P(a, b)); moved.set(at(6, ...w), P(-a, b)); }
  for (const [e, w, a, b] of [[[1.35, 60.73], [-2.76, 60.94], 2.76, 60.84], [[1.35, 61.7], [-1.35, 61.89], 1.35, 61.8]]) { moved.set(at(1, ...e), P(a, b)); moved.set(at(5, ...w), P(-a, b)); } walk(D.areas); }
// the lawns either side of the middle walk: walks.json holds a copy of the quad's outlines, by which the paving is laid; the move on to the axis had left it where it was
{ const s = D.areas.find((a) => a.t === 'plaza' && a.hl?.length === W.quad[1].hl.length && a.o.length === W.quad[1].o.length); W.quad[1].hl = s.hl.map((r) => r.map((p) => [...p])); W.quad[1].o = s.o.map((p) => [...p]); }
const ring = W.quad[0].o.map(H), on = (a0, a1) => ring.filter(([a, b]) => b < 16 && b > 5 && a > a0 && a < a1).sort((p, q) => p[0] - q[0]);
for (const s of [-1, 1]) { const edge = on(...(s < 0 ? [-16, -8.8] : [10, 15])); W.quad.push({ o: (s < 0 ? [[-8.9, 7.0], [-8.9, 13.21], ...edge.reverse(), [-14.9, 8.3], [-12.9, 7.35]] : [[9.7, 12.47], [9.7, 7.0], [12.9, 7.35], [14.9, 8.3], [15.9, 8.85], ...edge.reverse()]).map((p) => P(...p)), hl: [] }); }
fs.writeFileSync(file('campus.json'), JSON.stringify(D)); fs.writeFileSync(file('walks.json'), JSON.stringify(W)); console.log('points moved', n, 'of', moved.size, 'places', JSON.stringify(W.quad.slice(2).map((q) => q.o.map((p) => H(p).map((v) => +v.toFixed(1))))));
