// The fronts of Eddy Street's shops and flats, south of Angela Boulevard. After the photographs on stories.nd.edu/stories/rolling-out-the-welcome-mat, facilities.nd.edu/news/eddy-street-commons-phase-ii,
// tour.nd.edu/locations/eddy-street-commons and architectmagazine.com (The Foundry Lofts): red brick at the corner with a shop floor of pale stone, brick piers that stand above the parapet, light panels under
// the windows, stacks of black balconies, a dark metal pent roof round the corner and an open eight-sided brick lantern over it; then a pale house with a dark metal bay window, then brown and buff brick with
// stepped or corniced parapets, black shop windows, and rows of air units on white roofs. Assumed: the rhythm away from the corner, which shop has which awning, doors, and all sizes but the
// overall heights. No names, no signs.
import { W, capPoly, inPoly, hash1 } from '../geo.js';
import { Face, LIME, shade } from './eastparts.js';

const BLACK = [0.02, 0.02, 0.022], BRONZE = [0.075, 0.06, 0.05], STONE = [0.6, 0.55, 0.46], PANEL = [0.6, 0.55, 0.44], METAL = [0.035, 0.055, 0.05], GLASS = [0.55, 0.55, 0.55], CLOTH = [[0.03, 0.07, 0.045], [0.16, 0.025, 0.022], [0.025, 0.035, 0.07], [0.05, 0.047, 0.043]];
const RED = [1.05, 0.52, 0.37], BUFF = [1.12, 0.72, 0.5], BROWN = [0.82, 0.48, 0.37], PALE = [1.25, 1.06, 0.84], BASE = 4.4, FOUNDRY = 3182437, CORNER = [320, -1144];
const wedge = (F, g, a, b, o0, o1, y0, y1, c) => { g.face(F.P(a, o1, y0), F.P(b, o1, y0), F.P(b, o0, y1), F.P(a, o0, y1), c); for (const [s, t] of [[a, 1], [b, 0]]) { const v = [F.P(s, o0, y0), F.P(s, o1, y0), F.P(s, o0, y1)]; g.tri(...(t ? v : v.reverse()), [0, 0], [1, 0], [0, 1], shade(c, 0.7)); } g.face(F.P(a, o0, y0), F.P(b, o0, y0), F.P(b, o1, y0), F.P(a, o1, y0), shade(c, 0.5)); };

// lengths of a front and what stands there: [from, to, kind]; kinds: 0 red with piers and balconies, 1 pale with a metal bay, 2 brown, stepped gable, 3 buff, cornice
function houses(F, id, k0) {
  const L = F.L, mid = F.xy(L / 2), cut = [];
  if (id === FOUNDRY && Math.abs(mid[0] - 320) < 3 && L > 40) { const y0 = F.p[1], s = (y) => Math.min(L, Math.max(0, (y - y0) / F.d[1])), c = [[-1140, -1178, 0], [-1178, -1190, 1], [-1190, -1225, 2]].map(([a, b, k]) => [Math.min(s(a), s(b)), Math.max(s(a), s(b)), k]); return c.filter((q) => q[1] - q[0] > 1).sort((a, b) => a[0] - b[0]); }
  if (id === FOUNDRY && mid[1] > -1146 && L > 40) { const w = 26, west = F.p[0] < mid[0]; return west ? [[0, w, 0], [w, L, 3]] : [[0, L - w, 3], [L - w, L, 0]]; }
  if (id === FOUNDRY && F.xy(L / 2)[1] > -1180 && mid[0] < 330) return [[0, L, 0]];
  const m = Math.max(1, Math.round(L / 23)); for (let k = 0; k < m; k++) cut.push([L * k / m, L * (k + 1) / m, m < 2 && L < 9 ? 3 : 1 + (k + k0) % 3]); return cut;
}

function balcony(F, gbs, a, b, e, y) { const D = gbs.detail, o = e + 1.0; F.box(gbs.units, a, b, e, o, y - 0.28, y, BLACK, false, true); for (const z of [0.12, 1.02]) F.box(D, a, b, o - 0.04, o, y + z, y + z + 0.045, BLACK); const n = Math.round((b - a) / 0.13); for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; F.flat(D, s - 0.012, s + 0.012, y, y + 1.03, o - 0.01, BLACK); } for (const s of [a, b]) for (let i = 1; i < 7; i++) { const t = e + i / 7, p = [F.P(s, t - 0.012, y), F.P(s, t + 0.012, y), F.P(s, t + 0.012, y + 1.03), F.P(s, t - 0.012, y + 1.03)]; D.face(...p, BLACK); D.face(...p.reverse(), BLACK); } }

function oriel(F, gbs, m, e, y0, y1, n) { const a = m - 1.75, b = m + 1.75, o = e + 1.05, H = (y1 - y0) / n; F.box(gbs.trim, a, b, e, o, y0, y1, METAL, false, true); wedge(F, gbs.trim, a - 0.12, b + 0.12, e, o + 0.12, y1, y1 + 0.7, BLACK);
  for (let i = 0; i < n; i++) { const p = y0 + i * H + 0.75, q = y0 + (i + 1) * H - 0.3; for (let k = 0; k < 3; k++) { const s = a + 0.16 + k * 1.09, t = s + 1.0; F.flat(gbs.trim, s, t, p, q, o + 0.015, PANEL); F.flat(gbs.glass, s + 0.07, t - 0.07, p + 0.07, q - 0.07, o + 0.03, GLASS); F.flat(gbs.detail, s, t, (p + q) / 2 - 0.03, (p + q) / 2 + 0.03, o + 0.045, PANEL); } for (const [s, t] of [[a, 1], [b, -1]]) { const v = [F.P(s - t * 0.015, e + 0.14, p), F.P(s - t * 0.015, o - 0.14, p), F.P(s - t * 0.015, o - 0.14, q), F.P(s - t * 0.015, e + 0.14, q)]; if (t < 0) { const w = [v[1], v[0], v[3], v[2]]; gbs.glass.quad(...w, [0, 0], [1, 0], [1, 1], [0, 1], GLASS); } else gbs.glass.quad(...v, [0, 0], [1, 0], [1, 1], [0, 1], GLASS); } } }

// one house of a front: s0..s1, standing e out of the wall's line
function shopfront(gbs, F, s0, s1, e, g, h, kind, bayed, seed) {
  const T = gbs.trim, D = gbs.detail, tint = [RED, PALE, BROWN, BUFF][kind], n = Math.max(1, Math.round((h - BASE) / 4.1)), H = (h - BASE) / n, w = Math.max(1, Math.round((s1 - s0) / 4.1)), B = (s1 - s0) / w, Y = g + BASE, stone = kind < 2, up = h + [0.7, 1.0, 0.8, 1.1][kind], pier = stone ? STONE : null;
  bayed(gbs, 11, F, s0, s1, e, Y, g + h, w, n, tint); F.flat(gbs.plain, s0, s1, g + h, g + up, e, tint, true); F.flat(gbs.plain, s0, s1, g - 1.4, Y, e - 0.35, shade(tint, 0.4), true);
  // band over the shops, line under the parapet, coping
  F.box(T, s0, s1, e - 0.36, e + 0.16, Y - 0.42, Y + 0.06, stone ? STONE : LIME, false, true); F.box(T, s0, s1, e - 0.3, e + (kind === 3 ? 0.42 : 0.12), g + up - (kind === 3 ? 0.34 : 0), g + up + 0.16, kind === 1 ? METAL : LIME, false, kind === 3); if (kind !== 0) F.box(D, s0, s1, e, e + 0.07, g + h - 0.1, g + h + 0.1, LIME);
  if (kind === 2) { const m = (s0 + s1) / 2; for (const [d, z] of [[4.6, 0.85], [2.6, 1.7]]) { F.box(gbs.plain, m - d, m + d, e - 0.3, e + 0.03, g + up + 0.1, g + up + z, tint, true, false); F.box(T, m - d - 0.08, m + d + 0.08, e - 0.36, e + 0.1, g + up + z, g + up + z + 0.14, LIME); } }
  for (let k = 0; k <= w; k++) { const s = Math.min(s1 - 0.32, Math.max(s0 + 0.32, s0 + k * B)), top = kind === 0 ? up + 0.55 : up - 0.36; // piers from the pavement to the parapet
    if (kind !== 1) { F.box(gbs.plain, s - 0.3, s + 0.3, e, e + 0.2, Y, g + top, shade(tint, 0.96), true, false); if (kind === 0) F.box(D, s - 0.36, s + 0.36, e - 0.3, e + 0.27, g + top, g + top + 0.13, LIME); }
    if (pier) F.box(T, s - 0.42, s + 0.42, e - 0.35, e + 0.2, g - 1.3, Y - 0.4, pier); else { F.box(gbs.plain, s - 0.38, s + 0.38, e - 0.35, e + 0.2, g - 1.3, Y - 0.4, shade(tint, 0.96), true, false); F.box(D, s - 0.44, s + 0.44, e - 0.35, e + 0.26, g - 1.3, g + 0.5, STONE); }
    if (k % 2 && kind !== 1) { F.box(D, s - 0.1, s + 0.1, e + 0.2, e + 0.36, g + 2.7, g + 3.1, BLACK); } }
  if (kind === 1) oriel(F, gbs, (s0 + s1) / 2, e, Y + H * 0.92, Y + Math.min(n, 3) * H - 0.25, Math.max(1, Math.min(n, 3) - 1));
  for (let k = 0; k < w; k++) { const a = s0 + k * B + 0.42, b = s0 + (k + 1) * B - 0.42, i = e - 0.28, r = hash1(seed + k * 7.7), m = (a + b) / 2;
    // upper floors: a light panel under every other window, balconies in stacks
    if (kind === 0 || (kind === 2 && k % 2)) for (let j = 1; j < n; j++) F.flat(T, a + 0.5, b - 0.5, Y + j * H - 0.42, Y + j * H + 0.55, e + 0.03, PANEL);
    if (k % 3 === 1 && !(kind === 1)) for (let j = 0; j < n; j++) balcony(F, gbs, m - 1.15, m + 1.15, e + 0.02, Y + j * H + 0.62);
    // the shop: glass back from the piers in black frames, a door in every third
    const door = k % 3 === 1; F.flat(T, a, b, g - 0.2, Y - 0.4, i, BLACK); const lights = door ? [[a + 0.1, m - 0.75], [m - 0.66, m - 0.04], [m + 0.04, m + 0.66], [m + 0.75, b - 0.1]] : [[a + 0.1, m - 0.05], [m + 0.05, b - 0.1]];
    for (const [p, q] of lights) if (q - p > 0.25) F.flat(gbs.glass, p, q, g + (door && q - p < 0.7 ? 0.16 : 0.55), g + 2.75, i + 0.02, GLASS); F.flat(gbs.glass, a + 0.1, b - 0.1, g + 2.9, Y - 0.52, i + 0.02, GLASS); F.flat(D, m - 0.04, m + 0.04, g + 2.9, Y - 0.52, i + 0.03, BLACK); if (door) for (const d of [-0.14, 0.1]) F.box(D, m + d, m + d + 0.04, i + 0.02, i + 0.09, g + 0.9, g + 1.35, [0.4, 0.4, 0.4]);
    if (r < 0.42) wedge(F, T, a - 0.05, b + 0.05, e - 0.3, e + 1.15, g + 2.75, g + 3.75, CLOTH[Math.floor(r * 9.5) % 4]); else if (r < 0.72) { F.box(T, a - 0.1, b + 0.1, e - 0.3, e + 1.35, g + 2.95, g + 3.07, BRONZE, false, true); for (const s of [a + 0.25, b - 0.25]) { const p = F.P(s - 0.02, e + 1.25, g + 3.05), q = F.P(s + 0.02, e + 1.25, g + 3.05), u = F.P(s + 0.02, e + 0.18, Y - 0.1), v = F.P(s - 0.02, e + 0.18, Y - 0.1); D.face(p, q, u, v, BLACK); } } }
  if (e) for (const s of [s0, s1]) { const c = [F.P(s, 0, g - 1.4), F.P(s, e, g - 1.4), F.P(s, e, g + up), F.P(s, 0, g + up)]; if (s === s1) c.reverse(); gbs.plain.quad(...c, [0, 0], [0.4, 0], [0.4, up / 1.6], [0, up / 1.6], tint); }
}

// the corner's pent roof on brackets, and the lantern over it
function corner(gbs, g, h) {
  const T = gbs.trim, [cx, cy] = CORNER; for (const F of [new Face([cx, cy], [cx, cy - 12]), new Face([cx + 12, cy], [cx, cy])]) { const west = Math.abs(F.d[1]) > 0.5, a = west ? -3.0 : 0, b = west ? 12 : F.L + 3.0; for (const s of [1, -1]) if (s > 0) { T.face(F.P(a, 2.9, g + 3.55), F.P(b, 2.9, g + 3.55), F.P(b, 0.2, g + 4.25), F.P(a, 0.2, g + 4.25), BRONZE); T.face(F.P(a, 0.2, g + 3.5), F.P(b, 0.2, g + 3.5), F.P(b, 2.9, g + 3.4), F.P(a, 2.9, g + 3.4), shade(BRONZE, 0.6)); T.face(F.P(a, 2.9, g + 3.35), F.P(b, 2.9, g + 3.35), F.P(b, 2.9, g + 3.57), F.P(a, 2.9, g + 3.57), BRONZE); } for (let s = 1; s < 12; s += 0.45) F.box(gbs.detail, s - 0.03, s + 0.03, 0.2, 2.88, g + 3.6, g + 3.64, BRONZE); }
  const C = [cx + 6.6, cy - 6.6], R = 4.6, P = (i, r, z) => { const a = (i + 0.5) * Math.PI / 4; return W([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r], z); }, y = g + h;
  for (let i = 0; i < 8; i++) { const q = (gb, r, z0, z1, c, br) => { const v = [P(i, r, z0), P(i + 1, r, z0), P(i + 1, r, z1), P(i, r, z1)]; if (br) gb.quad(...v, [0, z0 / 1.6], [2.2, z0 / 1.6], [2.2, z1 / 1.6], [0, z1 / 1.6], c); else gb.face(...v, c); }; q(gbs.plain, R, y, y + 1.7, RED, 1); q(T, R + 0.08, y + 1.7, y + 1.9, LIME); q(gbs.plain, R, y + 4.2, y + 5.0, RED, 1); q(T, R + 0.35, y + 5.0, y + 5.25, BRONZE);
    { const v = [P(i + 1, R, y + 4.2), P(i, R, y + 4.2), P(i, R - 0.4, y + 4.2), P(i + 1, R - 0.4, y + 4.2)]; T.face(...v, shade(BRONZE, 0.7)); const w = [P(i + 1, R - 0.4, y + 4.2), P(i, R - 0.4, y + 4.2), P(i, R - 0.4, y + 5.0), P(i + 1, R - 0.4, y + 5.0)]; T.face(...w, BRONZE); }
    T.tri(P(i, R + 0.35, y + 5.25), P(i + 1, R + 0.35, y + 5.25), W(C, y + 6.3), [0, 0], [1, 0], [0.5, 1], BRONZE); T.tri(P(i + 1, R + 0.35, y + 5.0), P(i, R + 0.35, y + 5.0), W(C, y + 5.4), [0, 0], [1, 0], [0.5, 1], shade(BRONZE, 0.6)); gbs.roofs.flat.tri(P(i, R, y + 1.7), P(i + 1, R, y + 1.7), W(C, y + 1.7), [0, 0], [1, 0], [0.5, 1], [0.5, 0.48, 0.45]);
    const a = (i + 0.5) * Math.PI / 4, p = [C[0] + Math.cos(a) * (R - 0.25), C[1] + Math.sin(a) * (R - 0.25)], n = [-Math.sin(a), Math.cos(a)], F = new Face([p[0] - n[0] * 0.38, p[1] - n[1] * 0.38], [p[0] + n[0] * 0.38, p[1] + n[1] * 0.38]); F.box(gbs.plain, 0, F.L, -0.25, 0.27, y + 1.8, y + 4.25, RED, true, false); F.flat(gbs.plain, 0, F.L, y + 1.8, y + 4.25, 0.27, RED, true); const bk = new Face(F.xy(F.L, -0.25), F.xy(0, -0.25)); bk.flat(gbs.plain, 0, bk.L, y + 1.8, y + 4.25, 0, RED, true); }
  F2(T, C, y + 6.2, y + 9.5);
}
function F2(T, C, y0, y1) { for (let i = 0; i < 3; i++) { const a = i * 2.094, b = a + 2.094, P = (t, z) => W([C[0] + Math.cos(t) * 0.05, C[1] + Math.sin(t) * 0.05], z); T.face(P(a, y0), P(b, y0), P(b, y1), P(a, y1), BLACK); } }

// air units in rows and low sheds on the white roofs; the rows' places are assumed
function plant(gbs, o, holes, y, id) {
  const X = o.map((p) => p[0]), Z = o.map((p) => p[1]), free = (x, z, m) => [[-m, -m], [m, -m], [m, m], [-m, m]].every(([a, b]) => inPoly([x + a, z + b], o) && !holes.some((q) => inPoly([x + a, z + b], q))), box = (x, z, a, b, h, c) => { const F = new Face([x - a, z - b], [x + a, z - b]); F.box(gbs.units, 0, 2 * a, -2 * b, 0, y, y + h, c, false, false); const G = new Face([x + a, z + b], [x - a, z + b]); G.flat(gbs.units, 0, 2 * a, y, y + h, 0, c); }; let n = 0;
  for (let x = Math.min(...X) + 9; x < Math.max(...X) - 6; x += 17) for (let z = Math.min(...Z) + 8; z < Math.max(...Z) - 6; z += 15) { const r = hash1(x * 1.3 + z * 2.1 + id % 97); if (r < 0.14 && free(x, z, 5)) { box(x, z, 3.6, 2.4, 2.7, [0.14, 0.125, 0.115]); continue; } if (r > 0.72) continue; for (let i = 0; i < 4; i++) for (const s of [-0.8, 0.8]) if (free(x + i * 1.5 - 2.2, z + s, 1.6) && n++ < 36) box(x + i * 1.5 - 2.2, z + s, 0.45, 0.45, 0.95, [0.17, 0.17, 0.17]); }
}

// a whole block; plainly: how its backs are drawn (beyond.js), bayed: a stretch of real windows
export function eddyBlock(gbs, o, holes, g, h, id, bayed, plainly) {
  capPoly(gbs.roofs.flat, o, holes, g + h, 4, [0.95, 0.95, 0.94]); let k0 = id % 3;
  o.forEach((p, i) => { const q = o[(i + 1) % o.length], F = new Face(p, q), m = F.xy(F.L / 2), street = F.L > 5 && (Math.abs(m[0] - 306) < 21 || (m[1] > -1156 && F.n[1] > 0.5));
    if (!street) return plainly(F, i, false); for (const [a, b, kind] of houses(F, id, k0)) { shopfront(gbs, F, a, b, kind === 1 ? 0.5 : kind === 2 ? 0.25 : 0, g, h, kind, bayed, a + i * 13.1 + id % 89); k0++; } });
  for (const r of holes) r.forEach((p, i) => plainly(new Face(r[(i + 1) % r.length], p), i, true)); if (id === FOUNDRY) corner(gbs, g, h); plant(gbs, o, holes, g + h, id);
}
