// Tracery of the tall windows in the aisles and in the side walls of the transept: two pointed lights under one pointed eye, a heavier bar at half height and thin saddle bars.
// Source: how the same windows look from the nave (photograph, by eye). The model had two circles and a heart there. Assumed: the profile outside, the tone of the stone, the transept like the aisles.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { lancet, plate } from './basilica_leaf.js';
import { BUFF, COPE, TAN, kits, mulc } from './basilica_shapes.js';
import { oldPorch, porch } from './basilica_porch.js';
import { flipInto } from './basilica_portal.js';

const IRON = { c: [0.022, 0.020, 0.018], e: [0.3, 0.6, 0, 0] };
export const SIDE = [...[21.0, 26.5, 32.0, 37.5].map((v) => ({ u: 9.80, v, dir: 'e', hw: 1.0, y0: 3.0, ys: 9.62, rise: 1.55 })), { u: 13.72, v: 18.05, dir: 's', hw: 0.96, y0: 3.0, ys: 10.25, rise: 1.52 }, { u: 13.72, v: 5.95, dir: 'n', hw: 0.96, y0: 3.0, ys: 10.25, rise: 1.52 }];
function light(S, M, { hw, y0, ys, rise }, lod) { // x = 0 on the axis, z = 0 on the glass
  const m = 0.055, w = (hw - 0.09 - m) / 2, c = m + w, yl = ys - 0.42, n = lod ? 2 : 7, eye = [], E = [[0, ys - 0.02], [0.40 * hw, ys + rise * 0.40], [0, ys + rise - 0.13], [-0.40 * hw, ys + rise * 0.40]], k = lod ? 1 : 5;
  for (let i = 0; i < 4; i++) for (let j = 0; j < k; j++) { const [a, b] = E[i], [p, q] = E[(i + 1) % 4], t = j / k, bow = 0.10 * Math.sin(Math.PI * t), l = Math.hypot(p - a, q - b); eye.push([a + (p - a) * t + (q - b) / l * bow, b + (q - b) * t - (p - a) / l * bow]); }
  plate(S, lancet(0, hw + 0.03, y0, ys, rise + 0.04, lod ? 4 : 10), [lancet(-c, w, y0 + 0.09, yl, w * 1.75, n), lancet(c, w, y0 + 0.09, yl, w * 1.75, n), eye], 0.02, 0.13, { c: BUFF }, lod ? 0 : 0.03);
  if (lod) return; S.tube([[0, y0 + 0.1, 0.17], [0, yl + 0.1, 0.17]], 0.032, { c: mulc(BUFF, 0.96) }, 6);
  const H = yl - y0, bars = [0.09, 0.2, 0.32, 0.43, 0.55, 0.68, 0.8, 0.92]; for (const f of bars) M.box(-hw + 0.08, hw - 0.08, y0 + H * f - 0.011, y0 + H * f + 0.011, 0.012, 0.04, IRON); { const y = y0 + H * 0.61; M.box(-hw + 0.06, hw - 0.06, y - 0.035, y + 0.035, 0.01, 0.075, { c: mulc(BUFF, 0.6), e: [0, 0, 0, 0] }); }
}
export function sides(lod = 0) {
  const K = kits(), S = new Geo(), M = new Geo(); for (const q of SIDE) { const s = new Geo(), t = new Geo(); light(s, t, q, lod); const m = new THREE.Matrix4().makeRotationY(q.dir === 'e' ? Math.PI / 2 : q.dir === 's' ? 0 : Math.PI).setPosition(q.u, 0, q.v); S.merge(s, m); M.merge(t, m); }
  // three-cornered dormers of the great roof: the model has black holes with a white line; painted slats like those of the belfry (assumed), frame toned to the stone
  for (const v of [20.98, 26.285, 31.61, 36.93]) { const s = new Geo(), t = new Geo(), W = (y) => Math.max(0, (19.60 - y) * 0.595), n = 8; for (let i = 0; i < n; i++) { const y = 17.93 + i * 0.185, a = W(y), b = W(y + 0.15); t.quad([-a, y, 0.055], [a, y, 0.055], [b, y + 0.15, 0.012], [-b, y + 0.15, 0.012], { c: TAN.c, e: TAN.e, k: [1, 1, 0.5, 0.5] }); }
    const Q = [[1.06, 17.88], [0, 19.66], [-1.06, 17.88]]; s.sweep([...Q, Q[0]], lod ? [[-0.09, 0.0], [-0.08, 0.09], [0.05, 0.09]] : [[-0.09, 0.0], [-0.09, 0.05], [-0.06, 0.09], [0.0, 0.10], [0.05, 0.07], [0.06, -0.05]], { c: mulc(COPE, 0.8) }); const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(6.16, 0, v); S.merge(s, m); M.merge(t, m); }
  // the stone porch at the east transept's end (there is none to the west; basilica_porch.js) was one blank sheet: courses and staggered joints on its cheeks and piers (their height is assumed)
  const E = new Geo(); if (!lod) { const J = { c: mulc(BUFF, 0.30) }, H = 0.39, w = 0.004, wall = (P, a, b, y0, y1, skip) => { const strip = (p, q, y, z) => E.quad(P(p, y), P(q, y), P(q, z), P(p, z), J); let i = 0; for (let y = y0; y < y1 - 0.05; y += H, i++) { if (skip && y + H > skip[0] && y < skip[1]) continue; strip(a, b, y - w, y + w); const n = Math.max(1, Math.round((b - a) / 0.75)); for (let k = 0; k <= n; k++) { const x = a + (b - a) * (k + (i % 2 ? 0.5 : 0.06 * ((i * 7 + k * 3) % 5))) / n; if (x > a + 0.12 && x < b - 0.12) strip(x - w, x + w, y, Math.min(y + H, y1)); } } };
    for (const [v, a, b, top] of [[14.306, 17.24, 19.06, 4.2], [14.856, 19.06, 19.74, 7.3]]) { wall((p, y) => [p, y, v], a, b, 0.05, top); wall((p, y) => [-p, y, 24 - v], -b, -a, 0.05, top); }
    for (const [a, b] of [[9.18, 9.84], [14.16, 14.82]]) wall((p, y) => [19.757, y, -p], -b, -a, 0.05, 6.6, [1.2, 3.5]); }
  for (const e of [1, -1]) { const m = new THREE.Matrix4().makeScale(e, 1, 1); flipInto(K.stone, S, m, e < 0); flipInto(K.metal, M, m, e < 0); } if (!lod) K.stone.merge(E, new THREE.Matrix4());
  const D = porch(lod), m = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0, 12); for (const k in D) if (D[k].p.length) K[k].merge(D[k], m); return K;
}
// the baked tracery that this replaces: thin stone right in front of the leaded glass (coordinates of the model)
export const oldTracery = (c, P) => oldPorch(c, P) || c === 'lime' && P.every(([u, y, v]) => { const a = Math.abs(u); return y > 2.9 && y < 11.6 && ((a > 9.72 && a < 10.0 && v > 17.8 && v < 42.1) || (a > 12.9 && a < 14.55 && (Math.abs(v - 18.1) < 0.14 || Math.abs(v - 5.9) < 0.14))); });
