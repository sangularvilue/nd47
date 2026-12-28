// The ordinary walls of DeBartolo Hall and the Mendoza College with their windows where the pictures have them. Pages looked at (nothing of them is copied): tour.nd.edu/locations: debartolo-hall, mendoza-college-of-business.
// Seen: the west front and the south end of DeBartolo, the west front of Mendoza. Assumed: the ground floor of DeBartolo behind its trees, and that all other sides repeat these windows.
import { turn, shade, LIME } from './eastparts.js';
import { Face } from './sash.js';

const DEBARTOLO = 43656200, MENDOZA = 43666502, U = [[0, 0], [1, 0], [1, 1], [0, 1]];
const even = (L, pitch, edge = 0.9) => { const n = Math.max(1, Math.floor((L - 2 * edge) / pitch + 0.35)); return Array.from({ length: n }, (_, i) => L / 2 + (i - (n - 1) / 2) * pitch); };

// Mendoza: tall narrow windows, larger ones on the ground floor, a pale lintel on each; [sill, height, width]
function mendoza(b, F, L, z0, z1, side) {
  const up = [[6.0, 2.0], [9.75, 2.0]].map(([y, h]) => [y, h, 0.95]), rows = z1 < 6 ? [[0.55, 3.0, 1.65]] : z0 > 4 ? up : z1 > 13 ? [[0.6, 2.9, 1.15], ...up] : z1 > 9 ? [[0.6, 2.9, 1.15], [6, 1.9, 0.95]] : null; if (!rows) return null;
  const win = even(L, z1 < 6 ? 4.1 : 3.1).flatMap((s) => rows.filter(([y, h]) => y > z0 + 0.3 && y + h < z1 - 0.3).map(([y, h, w]) => [s, y, w, h, 12]));
  const slate = side && z0 > 4 && F.xy(L / 2)[1] > -662 + 0; b.ownFronts.push({ F, L, win, z0, z1, slate, sill: z1 < 6 || z0 <= 0 ? [4.86, 5.1] : null });
  return { win, belts: [...(z0 <= 0 && z1 > 6 ? [[4.86, 5.1]] : []), ...(z1 > 13 ? [[8.8, 9.02]] : [])] };
}
// DeBartolo: ribbons of small-paned lights under the eave, narrow ones below; at the gable ends two wide pairs beside a dark middle bay
function debartolo(b, F, L, z0, z1, side, end, at) {
  if (z0 > 0 || z1 < 11) return null; const c = L / 2, groups = L > 40 ? [-474.6, -498.8, -524.2, -549.6, -574.7].flatMap((v) => [-6.2, 0, 6.2].map((d) => at(v + d))) : [-L * 0.31, 0, L * 0.31].map((d) => L / 2 + d), win = [], add = (s, y, w, h) => { if (s - w / 2 > 0.5 && s + w / 2 < L - 0.5) win.push([s, y, w, h, 12]); };
  if (end && L > 15) { for (const s of [-6.4, 6.4]) for (const e of [-0.85, 0.85]) { add(c + s + e, 8.3, 1.6, 2.5); add(c + s + e, 4.6, 1.6, 2.2); add(c + s + e, 0.9, 1.6, 2.1); } for (const e of [-0.72, 0.72]) for (const y of [9.9, 7.2, 4.5]) add(c + e, y, 1.36, y > 9 ? 1.7 : 2.4); }
  else if (side && L > 14) for (const s of groups.map((g) => g - c)) { for (const e of [-1.68, -0.56, 0.56, 1.68]) add(c + s + e, 8.55, 1.06, 2.35); for (const e of [-1.5, 0, 1.5]) { add(c + s + e, 4.75, 0.72, 2.1); add(c + s + e, 0.95, 0.72, 2.2); } }
  else for (const s of even(L, 3.3)) { for (const e of [-0.56, 0.56]) add(s + e, 8.55, 1.06, 2.35); add(s, 4.75, 0.9, 2.1); add(s, 0.95, 0.9, 2.2); }
  b.ownFronts.push({ F, L, win: [], z0, z1, strips: side || end ? win.filter((q) => q[1] > 8.2 && q[1] < 8.7).map((q) => [q[0] - q[2] / 2, q[0] + q[2] / 2]) : [] });
  return { win, belts: [[4.1, 4.28], [7.9, 8.06]] };
}
export function prepareFronts(data) {
  for (const [id, make] of [[DEBARTOLO, debartolo], [MENDOZA, mendoza]]) {
    const b = data.buildings.find((q) => q.id === id); if (!b?.w) continue; const uv = turn(-b.ax); b.par = 0.35; b.ownFronts = [];
    b.plan = ([x0, y0, x1, y1, z0, z1, gab]) => { const F = new Face([x0, y0], [x1, y1]), L = F.L, [nu, nv] = uv(...F.n); if (L < 2.4) return { win: [] }; if (gab > 0 && z0 > 6) return null; return make(b, F, L, z0, z1, nu < -0.9, Math.abs(nv) > 0.9 && uv(...F.xy(L / 2))[0] < 218, (v) => { const p = uv(...F.xy(0))[1], q = uv(...F.xy(L))[1]; return (v - p) / (q - p) * L; }); };
  }
}
export function drawFronts(b, gbs) {
  const T = gbs.trim, D = gbs.detail || T; for (const { F, L, win, z0, z1, slate, sill, strips } of b.ownFronts || []) {
    for (const [s, y, w, h] of win) F.flat(D, s - w / 2 - 0.09, s + w / 2 + 0.09, y + h, y + h + 0.34, 0.012, LIME);
    if (sill && z1 < 6) F.box(T, 0, L, 0, 0.07, 1.35, 1.6, LIME);
    if (strips) for (const [a, c] of strips) { F.flat(D, a, c, 8.25, 8.5, 0.015, shade(LIME, 0.92)); F.flat(D, a - 0.035, a + 0.035, 8.5, 11.4, 0.02, LIME); }
    if (!slate) continue; // the third storey of the north part is hung with slate over a stone ledge
    const g = gbs.roofs.slate, y0 = 9.02, y1 = z1 + 0.25, o = 0.07, q = (a, c, p, r) => g.quad(F.P(a, o, p), F.P(c, o, p), F.P(c, o, r), F.P(a, o, r), [a / 3.4, p / 3.4], [c / 3.4, p / 3.4], [c / 3.4, r / 3.4], [a / 3.4, r / 3.4], [1.02, 1.0, 1.08]), hs = win.filter((v) => v[1] > 9).sort((p, r) => p[0] - r[0]);
    if (!hs.length) { q(0, L, y0, y1); continue; } const [ya, yb] = [hs[0][1], hs[0][1] + hs[0][3]]; q(0, L, y0, ya); q(0, L, yb, y1); let s = 0; for (const v of [...hs, [L, 0, 0]]) { q(s, v[0] - v[2] / 2, ya, yb); s = v[0] + v[2] / 2; }
    F.box(T, 0, L, 0, 0.2, 8.72, 9.02, LIME);
  }
}
