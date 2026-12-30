// The ground in front of halls whose planting photographs show: beds, small trees and bicycle hoops set by hand where the rule (plan.js) puts others or none.
// Pages looked at (nothing of them is copied): tour.nd.edu coleman-morse-center, law-school, badin-hall, howard-hall; residentiallife.nd.edu howard-hall, farley-hall; dining.nd.edu. Kinds of plants by eye, places within a metre or two; North Dining's rows between its buttresses are thinned.
// Frame of each hall: u, v along its own axes. A bed runs from [u0, v0] to [u1, v1] with the lawn on its right hand.
import { inPoly, mulberry } from '../../geo.js';
import { HALF, obstacles, segD } from './plan.js';
import { prepareSites, sites } from './sites.js';

export const COLEMAN = 152173981, LAW = 76245805, BADIN = 152174002, HOWARD = 152173956, SDH = 76245835, RYAN = 152173957, NDH = 152170412, FARLEY = 152173979, STAYER = 351695732;
const LEWIS = 3184210, ZAHM = 16214779, EDWARD = 16214784, CAVANAUGH = 152170415, BP = 152170417, KEENAN = 152170433, STANFORD = 152170427;
// bed: [u0, v0, u1, v1, depth, what grows, first metre]; ring: [u, v, radius] of bark round a small tree; tree: [u, v, height, kind]; rack: [u0, v0, u1, v1] line of hoops square to it
const YARDS = {
  // Baumer: the raised bed within its curved wall before the north door and the looser planting outside it (tour.nd.edu, residentiallife.nd.edu; the line: NAIP 2022)
  726163744: { beds: [[-188.4, -602.1, -183.2, -602.1, 2.7, 'garden'], [-183.2, -600.2, -189.6, -600.2, 2.6, 'loose']], trees: [[-190.6, -599.2, 3.6, 'crabapple']] },
  [COLEMAN]: { beds: [[-125.6, -278.3, -107, -278.3, 2.0, 'dense'], [-142.8, -278.3, -133.8, -278.3, 1.9, 'shrubs']], rings: [[-134.0, -282.3, 1.25], [-125.2, -282.3, 1.25]], trees: [[-134.0, -282.3, 4.4, 'crabapple'], [-125.2, -282.3, 4.6, 'crabapple']], racks: [[-122.6, -282.5, -115.6, -282.5], [-142.6, -282.5, -137.4, -282.5]] },
  [LAW]: { beds: [[95, -348.8, 74.2, -348.8, 2.1, 'domes'], [64.2, -348.8, 58.8, -348.8, 2.1, 'domes'], [58.5, -349.6, 58.5, -358, 2.0, 'domes'], [88, -340.9, 74.5, -340.9, -1.5, 'low'], [76, -446.6, 88, -446.6, 2.2, 'rust']], trees: [[78.5, -457.3, 4.6, 'crabapple']], seats: [['benchTimber', 75.2, -455.75, 0, 1]], clear: [[84, 90.5, -462, -431], [101.5, 108, -462, -443]] }, // the last bed: beside the walk that comes from the west to the archway, a small tree across from it
  [BADIN]: { beds: [[-160.9, -250.0, -167.0, -250.0, 3.4, 'garden'], [-167.0, -255.0, -160.9, -255.0, 3.4, 'garden']], trees: [[-163.8, -257.0, 6.2, 'birch'], [-164.6, -246.2, 6.4, 'birch']],
    paved: [[-170.9, -246.2, -163, -238.3], [-170.9, -263.9, -163, -258.8]],
    seats: [[-165.2, -243.6], [-165.4, -260.9]].flatMap(([u, v]) => [['teakTable', u, v, 0, 1], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ['teakChair', u + x * 0.78, v + y * 0.78, -x, -y])]) },
  [HOWARD]: { beds: [[-246.0, -262.4, -246.0, -274.4, 1.4, 'shrubs'], [-234.0, -243.5, -234.0, -258.5, 1.9, 'shrubs']], racks: [[-237.6, -244.6, -237.6, -252.4]] },
  // clipped bushes on both sides of the way to the three doors (dining.nd.edu); their number and distance from the walk are assumed
  [SDH]: { beds: [[-203.6, -358.9, -209.4, -358.9, 1.3, 'shrubs'], [-175.6, -358.9, -181.4, -358.9, 1.3, 'shrubs'], [-197.9, -351.7, -205.8, -351.7, 2.0, 'domes'], [-182, -351.7, -189.9, -351.7, 2.0, 'domes']] },
  [NDH]: { beds: [[239.9, 134.4, 239.9, 106.6, 1.5, 'cover'], [239.9, 170.6, 239.9, 143, 1.5, 'cover'], [282.5, 88.8, 282.5, 94.4, 2.0, 'garden'], [287.8, 86.3, 287.8, 91, 4.0, 'loose'], [288.0, 90.8, 288.0, 93.9, 1.3, 'hostas']] },
  // Stayer's court (facilities.nd.edu, completed projects; extent and rows of furniture: NAIP 2022, its kind assumed)
  [STAYER]: { beds: [[215.2, -786, 219.1, -786, 1.3, 'low'], [225.5, -786, 229.4, -786, 1.3, 'low'], [235.8, -786, 240.6, -786, 1.3, 'low'], [206.8, -786, 208.8, -786, 1.1, 'low']], paved: [[205.3, -801.6, 240.9, -786.05]],
    seats: [211.5, 218, 224.9, 231.4].flatMap((u) => [-792.4, -797.2].flatMap((v) => [['teakTable', u, v, 0, 1], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ['teakChair', u + x * 0.78, v + y * 0.78, -x, -y])])) },
  // both sides of the iron fence east of the entrance walk (tour.nd.edu, residentiallife.nd.edu): low roses and an edging of day lilies towards the lawn, tall reed grass behind it at both ends, bicycles between (kinds and depth by eye)
  [RYAN]: { beds: [[-61.9, -627.1, -63.9, -622.7, 1.5, 'border'], [-63.3, -623.9, -66.5, -616.8, 1.5, 'border'], [-66.0, -618.1, -68.6, -610.1, 1.5, 'border'], [-68.3, -611.5, -68.6, -604.1, 1.5, 'border'], [-68.6, -605.5, -68.5, -601.5, 1.5, 'border'], [-68.8, -601.5, -69.0, -605.6, 1.1, 'reeds'], [-69.0, -604.4, -68.7, -610.5, 1.1, 'reeds'], [-64.0, -623.6, -62.2, -627.1, 1.1, 'reeds']],
    trees: [[-70.1, -616.3, 7.2, 'maple'], [-62.7, -632.6, 10, 'redmaple']], // broadleaved in the pictures where the survey guessed conifers
    racks: [[-70.8, -611.4, -70.5, -615.2], [-66.9, -620.2, -65.7, -624.1]] },
  // the foot of the walls on both sides of the entrance (tour.nd.edu, residentiallife.nd.edu): bark with low cover and a few bushes at Keough, looser shrubs and hostas at McGlinn
  76245802: { beds: [[-153.5, -538.9, -161.2, -538.9, 1.5, 'cover'], [-168.2, -534.6, -168.2, -512, 1.25, 'cover']] },
  76245786: { beds: [[-272.4, -540.4, -279.9, -540.4, 1.7, 'shrubs'], [-287, -536.4, -287, -512, 1.7, 'shrubs']] },
  // The north halls: strips, racks and gravel after the Indiana imagery of 2022, kinds by eye (tour.nd.edu and residentiallife.nd.edu, each hall's page), numbers assumed. Gravel is shown as bark
  [FARLEY]: { beds: [[260.6, 8.5, 274.6, 8.5, 3.0, 'loose'], [247.4, 8.5, 252.2, 8.5, 2.2, 'loose']], racks: [[260.2, 4.4, 268, 4.4]] },
  [BP]: { beds: [[250, -18.4, 250, -24.4, 2.0, 'loose'], [249.1, -25, 249.1, -28.8, 1.4, 'cover'], [250, -29.4, 250, -49.6, 2.4, 'loose']] },
  [LEWIS]: { clear: [[-17.6, -9, 141.8, 157]], beds: [[-16.9, 126, -16.9, 142.4, 1.9, 'shrubs'], [-12.9, 151.6, -12.9, 156, 1.5, 'garden'], [-6.1, 157, -6.1, 200, 1.7, 'cover']] },
  [ZAHM]: { clear: [[124, 153, 22, 28], [168, 175, 20, 48]], beds: [[137.2, 27.3, 145.6, 27.3, 2.0, 'cover'], [131.9, 26.5, 137, 26.5, 1.3, 'cover'], [145.8, 26.5, 150.6, 26.5, 1.3, 'cover'], [169.65, 21.4, 169.65, 47, 4.6, 'loose'], [153.95, 19.6, 153.95, 4.0, 1.9, 'roses']], paved: [[124.6, 24.6, 131.8, 27.25]], racks: [[125.3, 25.8, 131.3, 25.8]] },
  [EDWARD]: { clear: [[69, 113, 23, 28]], beds: [[101.4, 26.1, 111.2, 26.1, 1.7, 'garden'], [78.6, 20.75, 85.7, 21.75, 2.1, 'roses'], [85.7, 21.75, 100.1, 21.3, 2.1, 'roses'], [100.1, 21.3, 103.4, 20.6, 2.0, 'roses']], paved: [[72, 23.7, 79.6, 26.1], [87, 23.7, 94, 26.1]], racks: [[72.6, 24.9, 79, 24.9], [87.6, 24.9, 93.4, 24.9]] },
  [CAVANAUGH]: { beds: [[157.4, -58.9, 166.9, -58.9, 1.5, 'rust'], [172.2, -58.6, 172.2, -51.2, 3.4, 'garden'], [169.3, -50.4, 169.3, -28, 3.0, 'loose']] },
  [KEENAN]: { beds: [[168.6, 109.6, 168.6, 129.2, 2.8, 'dense'], [167, 131, 167, 135.4, 2.0, 'hostas'], [167, 142.6, 167, 146, 2.0, 'hostas']] },
  [STANFORD]: { beds: [[167.3, 149.4, 176.6, 149.4, 2.4, 'dense'], [176.9, 149.8, 176.9, 154.4, 2.2, 'domes']] },
};
const FILL = {
  loose(len, D, rng, put) { for (let s = 0.9; s < len - 0.7; s += 2.1 + 1.6 * rng()) { put(['viburnum', 'round', 'yew', 'dome'][rng() * 4 | 0], s, 0.85 + 0.3 * rng(), 0.66 + 0.42 * rng()); for (let d = 1.75; d < D - 0.35; d += 0.8) if (rng() < 0.62) put(['cover', 'hosta', 'aster', 'grass', 'cover'][rng() * 5 | 0], s + 0.5 + 0.9 * (rng() - 0.5), d + 0.2 * rng(), 0.72 + 0.3 * rng(), { tint: 6 }); } }, // single bushes far apart, small plants scattered before them
  roses(len, D, rng, put) { for (const d of [0.42, D - 0.5]) for (let s = 0.5; s < len - 0.3; s += 0.9 + 0.3 * rng()) if (rng() < 0.8) put('rose', s, d + 0.1 * rng(), 0.72 + 0.24 * rng()); }, // on both sides of a fence
  hostas(len, D, rng, put) { for (let d = 0.6; d < D - 0.3; d += 0.72) for (let s = 0.5; s < len - 0.35; s += 0.8) if (rng() < 0.88) put('hosta', s + 0.2 * (rng() - 0.5), d, 0.95 + 0.35 * rng()); },
  border(len, D, rng, put) { for (let s = 0.45; s < len - 0.3; s += 0.85 + 0.25 * rng()) if (rng() < 0.86) put('rose', s, 0.5 + 0.12 * rng(), 0.92 + 0.22 * rng()); for (let s = 0.25; s < len - 0.2; s += 0.36) put('lily', s, 1.1 + 0.14 * rng(), 0.82 + 0.24 * rng()); },
  reeds(len, D, rng, put) { for (let d = 0.35, i = 0; d < D - 0.2; d += 0.45, i++) for (let s = 0.4 + i * 0.3; s < len - 0.25; s += 0.8) put('grass', s + 0.15 * (rng() - 0.5), d, 0.82 + 0.2 * rng()); },
  dense(len, D, rng, put) { for (let s = 0.75; s < len - 0.6; s += 1.02 + 0.16 * rng()) put(rng() < 0.75 ? 'viburnum' : 'yew', s, 0.85 + 0.15 * rng(), 1.08 + 0.18 * rng()); for (let s = 0.5; s < len - 0.4; s += 0.95 + 0.5 * rng()) put(rng() < 0.6 ? 'hosta' : 'cover', s, 1.62, 0.9 + 0.3 * rng()); },
  shrubs(len, D, rng, put) { const d = Math.min(0.85, D * 0.55); for (let s = 0.8; s < len - 0.7; s += 1.3 + 0.35 * rng()) put(rng() < 0.7 ? 'viburnum' : 'round', s, d + 0.12 * rng(), 0.82 + 0.3 * rng()); if (D > 1.6) for (let s = 0.7; s < len - 0.4; s += 0.9 + 1.1 * rng()) put('hosta', s, 1.55, 0.85 + 0.3 * rng()); },
  domes(len, D, rng, put) { for (let s = 1; s < len - 0.8; s += 1.62) put('dome', s, 0.95, 0.98 + 0.14 * rng()); for (let s = 0.6; s < len - 0.4; s += 0.85) put('cover', s, D - 0.42, 0.95); },
  rust(len, D, rng, put) { for (let s = 0.7; s < len - 0.6; s += 1.15 + 0.2 * rng()) put('viburnum', s, 0.75 + 0.15 * rng(), 0.62 + 0.14 * rng()); for (let s = 0.5; s < len - 0.4; s += 0.72) put('sedum', s, 1.62 + 0.16 * (rng() - 0.5), 1.15, { tint: 7 }); }, // low shrubs in red and rust
  low(len, D, rng, put) { for (let s = 0.7; s < len - 0.6; s += 1.4) put('low', s, D / 2, 1, { long: 1 }); },
  cover(len, D, rng, put) { let i = 0; for (let s = 0.7; s < len - 0.5; s += 0.95) { if (i++ % 7 === 3) put(rng() < 0.6 ? 'viburnum' : 'dome', s, 0.78, 0.68 + 0.16 * rng()); else if (rng() < 0.8) put('cover', s, D - 0.55 - 0.2 * rng(), 1.02); } },
  garden(len, D, rng, put) { // perennials in drifts: grass at the back, coral bells, stonecrop and low roses' green in front
    let i = 0; for (let d = 0.5; d < D - 0.3; d += 0.78, i++) for (let s = 0.5 + (i % 2) * 0.35; s < len - 0.35; s += 0.8) { const k = (Math.floor(s / 1.7) + i * 2) % 5, r = rng(); if (r < 0.14) continue; const j = 0.16 * (r - 0.5); if (k === 0) put('grass', s + j, d, 0.62 + 0.16 * r); else if (k === 1) put('sedum', s, d + j, 1.15, { tint: 7 }); else if (k === 2) put('coral', s + j, d, 1.2, { tint: 9 }); else if (k === 3) put('hosta', s, d + j, 0.95); else put('aster', s + j, d, 1, { tint: 6 }); }
  },
};
const frame = (b) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return (u, v) => [u * c - v * s, u * s + v * c]; };
const each = (data, fn) => { for (const b of data.buildings) if (YARDS[b.id] && b.w) fn(b, YARDS[b.id], frame(b)); };

// before the trees and the street furniture are made
export function prepareYards(data) {
  data.racks ||= []; data.seats ||= []; prepareSites(data);
  each(data, (b, y, P) => {
    for (const [u, v, h, kind] of y.trees || []) { const [x, z] = P(u, v), at = data.trees.find((t) => Math.hypot(t[0] - x, t[1] - z) < 2.2); if (at) { at[3] = 0; at[4] = kind; } else data.trees.push([x, z, h / 16, 0, kind]); }
    for (const [u0, v0, u1, v1] of y.paved || []) data.areas.push({ t: 'plaza', kind: 12, o: [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], hl: [], n: '' });
    for (const [t, u, v, du, dv] of y.seats || []) data.seats.push([t, ...P(u, v), ...P(du, dv)]); // kind, place, the way it looks
    for (const [u0, v0, u1, v1] of y.racks || []) { const p = P(u0, v0), q = P(u1, v1), L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(L / 0.92) + 1; data.racks.push({ a: Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2, p: Array.from({ length: n }, (_, i) => [p[0] + (q[0] - p[0]) / L * 0.92 * i, p[1] + (q[1] - p[1]) / L * 0.92 * i]) }); }
  });
}
export function yards(plan, data) {
  const { walks, doors } = obstacles(data);
  each(data, (b, y, P) => {
    const rng = mulberry((b.id | 0) + 7), lay = (a, c, D, fill, depth) => {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), u = [(c[0] - a[0]) / len, (c[1] - a[1]) / len], n = [u[1], -u[0]], at = (s, d) => [a[0] + u[0] * s + n[0] * d, a[1] + u[1] * s + n[1] * d], loc = (x, z) => [(x - a[0]) * u[0] + (z - a[1]) * u[1], (x - a[0]) * n[0] + (z - a[1]) * n[1]];
      const hit = (x, z, pad) => { const [s, d] = loc(x, z); return s > -pad && s < len + pad && d > -0.6 && d < depth + pad; };
      if (fill) { const gone = plan.beds.filter((q) => q.b === b && !q.hand && hit(...[0, 1].map((k) => q.a[k] + q.u[k] * q.len / 2 + q.n[k] * 0.5), 0.3)); if (gone.length) { plan.beds = plan.beds.filter((q) => !gone.includes(q)); plan.plants = plan.plants.filter((p) => p.hand || !gone.some((q) => inPoly([p[1], p[2]], q.o))); } }
      const o = [at(0, 0.02)]; for (let i = 0, m = Math.max(4, Math.round(len / 0.7)); i <= m; i++) o.push(at(len * i / m, D(len * i / m))); o.push(at(len, 0.02)); plan.beds.push({ o, a, u, n, len, D, b, hand: true, wide: depth > 2.2 });
      if (fill) FILL[fill](len, depth, rng, (t, s, d, k, q = {}) => {
        const [x, z] = at(s, d), r = (HALF[t] || 0.25) * k * 0.7; if (d > D(s) - 0.1 || walks.at(x, z).some(([p, e, w]) => segD(x, z, p, e) < w + r) || doors.at(x, z).some((e) => Math.hypot(e[0] - x, e[1] - z) < 2)) return;
        const p = [t, x, z, Math.atan2(u[1], u[0]) + (t === 'low' || t === 'cover' ? 0 : rng() * 6.283), k, q.long || 1, q.tint ?? -1, rng()]; p.hand = true; plan.plants.push(p);
        if (HALF[t] > 0.5) plan.solid?.push([at(s - r, d - r), at(s + r, d - r), at(s + r, d + r), at(s - r, d + r)]);
      });
    };
    for (const [u0, u1, v0, v1] of y.clear || []) { // no bed of the rule before the open arches
      const c = Math.cos(b.ax), s = Math.sin(b.ax), gone = plan.beds.filter((q) => { if (q.hand) return false; for (let t = 0; t <= q.len; t += 0.5) { const x = q.a[0] + q.u[0] * t + q.n[0] * 0.6, z = q.a[1] + q.u[1] * t + q.n[1] * 0.6, u = x * c + z * s, v = z * c - x * s; if (u > u0 && u < u1 && v > v0 && v < v1) return true; } return false; });
      if (gone.length) { plan.beds = plan.beds.filter((q) => !gone.includes(q)); plan.plants = plan.plants.filter((p) => p.hand || !gone.some((q) => { const x = p[1] - q.a[0], z = p[2] - q.a[1], t = x * q.u[0] + z * q.u[1], d = x * q.n[0] + z * q.n[1]; return t > -0.9 && t < q.len + 0.9 && d > -0.6 && d < 3; })); }
    }
    for (let [u0, v0, u1, v1, depth, fill] of y.beds || []) { depth = Math.abs(depth); const L = Math.hypot(u1 - u0, v1 - v0); lay(P(u0, v0), P(u1, v1), (s) => Math.max(0.3, (depth + 0.08 * Math.sin(s * 1.1 + u0)) * Math.min(1, 0.35 + 0.65 * Math.sqrt(Math.max(0, Math.min(1, Math.min(s, L - s) / 0.8))))), fill, depth); }
    for (const [u, v, r] of y.rings || []) for (const e of [1, -1]) lay(P(u - r * e, v), P(u + r * e, v), (s) => Math.max(0.04, Math.sqrt(Math.max(0, r * r - (s - r) ** 2))), null, r);
  });
  return sites(plan);
}
