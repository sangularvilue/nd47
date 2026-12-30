// The ordinary walls of DeBartolo Hall and the Mendoza College with their windows where the pictures have them. Pages looked at (nothing of them is copied): tour.nd.edu/locations: debartolo-hall, mendoza-college-of-business.
// Seen: the west front and the south end of DeBartolo, the west front of Mendoza. Assumed: the ground floor of DeBartolo behind its trees, and that all other sides repeat these windows.
import { turn, shade, LIME } from './eastparts.js';
import { Face } from './sash.js';
import { beside } from './openings.js';

const DEBARTOLO = 43656200, MENDOZA = 43666502, U = [[0, 0], [1, 0], [1, 1], [0, 1]];
const even = (L, pitch, edge = 0.9) => { const n = Math.max(1, Math.floor((L - 2 * edge) / pitch + 0.35)); return Array.from({ length: n }, (_, i) => L / 2 + (i - (n - 1) / 2) * pitch); };

// Mendoza: tall narrow windows, larger ones on the ground floor, a pale lintel on each; [sill, height, width]
function mendoza(b, F, L, z0, z1, side) {
  const up = [[6.0, 2.0], [9.75, 2.0]].map(([y, h]) => [y, h, 0.95]), rows = z1 < 6 ? [[0.55, 3.0, 1.65]] : z0 > 4 ? up : z1 > 13 ? [[0.6, 2.9, 1.15], ...up] : z1 > 9 ? [[0.6, 2.9, 1.15], [6, 1.9, 0.95]] : null; if (!rows) return null;
  const win = even(L, z1 < 6 ? 4.1 : 3.1).flatMap((s) => rows.filter(([y, h]) => y > z0 + 0.3 && y + h < z1 - 0.3).map(([y, h, w]) => [s, y, w, h, 12]));
  const slate = side && z0 > 4 && F.xy(L / 2)[1] > -662 + 0; b.ownFronts.push({ F, L, win, z0, z1, slate, sill: z1 < 6 || z0 <= 0 ? [4.86, 5.1] : null });
  return { win, belts: [...(z0 <= 0 && z1 > 6 ? [[4.86, 5.1]] : []), ...(z1 > 13 ? [[8.8, 9.02]] : [])] };
}
// DeBartolo: right under the eave one wide dark band of large lights with a bar low in each, thin stone posts between; narrow windows below; at the gable end two wide pairs beside a dark middle bay, glass at the back of the recesses
function debartolo(b, F, L, z0, z1, side, end, at, u) {
  if (z0 <= 0 && z1 < 6 && u < 201 && u > 198) return { win: [[1.1, 0.9, 1.3, 2.6, 12], [L - 1.1, 0.9, 1.3, 2.6, 12]] }; // the low bay before a recess, with the door
  if (z0 > 0 || z1 < 11) return null; const c = L / 2, win = [], add = (s, y, w, h) => { if (s - w / 2 > 0.3 && s + w / 2 < L - 0.3) win.push([s, y, w, h, 12]); };
  const band = (n, w, y, h, m = c, post = 0.16) => { for (let i = 0; i < n; i++) add(m + (i - (n - 1) / 2) * (w + post), y, w, h); };
  if (end && L > 15) { for (const s of [-1, 1]) { band(2, 2.55, 9.15, 1.95, c + s * 6.35); band(2, 1.25, 5.2, 1.95, c + s * 6.35, 1.3); band(2, 1.25, 1.0, 2.2, c + s * 6.35, 1.3); } band(2, 1.45, 9.6, 1.9); band(2, 1.45, 5.2, 1.95); }
  else if (side && u > 198) { band(4, 1.5, 9.0, 2.5); band(4, 1.5, 5.8, 2.1); }
  else if (side && L > 14) { band(10, 1.52, 9.15, 1.95); for (let i = 0; i < 6; i++) { add(c + (i - 2.5) * 2.7, 5.2, 0.95, 1.95); add(c + (i - 2.5) * 2.7, 1.0, 0.95, 2.2); } }
  else if (L > 5 && L < 6.5) { band(2, 2.1, 9.15, 1.95); band(2, 0.95, 5.2, 1.95, c, 1.4); band(2, 0.95, 1.0, 2.2, c, 1.4); }
  else for (const s of even(L, 3.3)) { for (const e of [-0.8, 0.8]) add(s + e, 9.15, 1.45, 1.95); add(s, 5.2, 0.95, 1.95); add(s, 1.0, 0.95, 2.2); }
  b.ownFronts.push({ F, L, win: [], z0, z1, strips: side || end || L > 5 && L < 6.5 ? win.filter((q) => q[1] > 9 && q[2] > 1.4).map((q) => [q[0] - q[2] / 2, q[0] + q[2] / 2]) : [] });
  return { win, belts: [[4.1, 4.28], [8.0, 8.16]] };
}
export function prepareFronts(data) {
  for (const [id, make] of [[DEBARTOLO, debartolo], [MENDOZA, mendoza]]) {
    const b = data.buildings.find((q) => q.id === id); if (!b?.w) continue; const uv = turn(-b.ax); b.par = 0.35; b.ownFronts = [];
    b.plan = ([x0, y0, x1, y1, z0, z1, gab]) => { const F = new Face([x0, y0], [x1, y1]), L = F.L, [nu, nv] = uv(...F.n); if (id === DEBARTOLO && uv(...F.xy(L / 2))[0] > 247.4 && Math.abs(uv(...F.xy(L / 2))[1] + 526.6) < 9.8) return 'own'; /* the pointed room: east.js */ if (L < 2.4) return { win: [] }; if (gab > 0 && z0 > 6) return null; return make(b, F, L, z0, z1, nu < -0.9, Math.abs(nv) > 0.9 && uv(...F.xy(L / 2))[0] < 218, null, uv(...F.xy(L / 2))[0]); };
  }
}
export function drawFronts(b, gbs) {
  const T = gbs.trim, D = gbs.detail || T; for (const { F, L, win, z0, z1, slate, sill, strips } of b.ownFronts || []) {
    for (const [s, y, w, h] of win) F.flat(D, s - w / 2 - 0.09, s + w / 2 + 0.09, y + h, y + h + 0.34, 0.012, LIME);
    if (sill && z1 < 6) { let s0 = 0; for (const [s, , w] of [...[...win].sort((p, q) => p[0] - q[0]), [L, 0, 0]]) { if (s - w / 2 - 0.08 - s0 > 0.1) for (const [a, c] of beside(F, s0, s - w / 2 - 0.08, 1.35, 1.6)) F.box(T, a, c, 0, 0.07, 1.35, 1.6, LIME); s0 = s + w / 2 + 0.08; } } // between the windows, not across the glass
    if (strips) for (const [a, c] of strips) { F.flat(D, a, c, 8.95, 9.15, 0.015, shade(LIME, 0.92)); for (const x of [a, c]) F.flat(D, x - 0.05, x + 0.05, 8.95, 12.2, 0.02, LIME); }
    if (!slate) continue; // the third storey of the north part is hung with slate over a stone ledge
    const g = gbs.roofs.slate, y0 = 9.02, y1 = z1 + 0.25, o = 0.07, q = (a, c, p, r) => g.quad(F.P(a, o, p), F.P(c, o, p), F.P(c, o, r), F.P(a, o, r), [a / 3.4, p / 3.4], [c / 3.4, p / 3.4], [c / 3.4, r / 3.4], [a / 3.4, r / 3.4], [1.02, 1.0, 1.08]), hs = win.filter((v) => v[1] > 9).sort((p, r) => p[0] - r[0]);
    if (!hs.length) { q(0, L, y0, y1); continue; } const [ya, yb] = [hs[0][1], hs[0][1] + hs[0][3]]; q(0, L, y0, ya); q(0, L, yb, y1); let s = 0; for (const v of [...hs, [L, 0, 0]]) { q(s, v[0] - v[2] / 2, ya, yb); s = v[0] + v[2] / 2; }
    F.box(T, 0, L, 0, 0.2, 8.72, 9.02, LIME);
  }
}
