// Stepan Center (1962): a folded roof of aluminium pyramids on a wavy concrete rim, buttresses under the rim, low brick walls between them, glass in the corner bays, a box on the crown.
// Pages looked at (nothing of them is copied or shipped): magazine.nd.edu, "Life under the dome" (2022: gold faded to grey, clear glass put in, some 600 sections). Size, height and the five waves of the rim:
// lidar 2017; plan OpenStreetMap; canopy to the south and entrance building to the north: lidar, their look assumed.
import * as THREE from 'three';
import { W } from '../geo.js';
import { Face, prism, win, shade, U, B } from './eastparts.js';
import { lobby } from './hardware.js';

const C = [398.48, 404.98], R = 34.5, D = 19.6, J = 6, TH = 49.3 * Math.PI / 180, T0 = Math.PI / 10, RIM = 1, DROP = 0.55, SET = 1.5;
const dir = (th, az) => [Math.sin(th) * Math.cos(az), Math.sin(th) * Math.sin(az), Math.cos(th)];
// row j from the crown, step i of j in the fifth k: along great circles between the five spokes, so the rim dips at the spokes and rises between them
const node = (k, j, i) => { if (!j) return [0, 0, 1]; const a = dir(TH * j / J, T0 + k * Math.PI * 0.4), b = dir(TH * j / J, T0 + (k + 1) * Math.PI * 0.4), t = i / j, w = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w); return a.map((v, c) => v * p + b[c] * q); };
const place = (d, r) => [d[0] * r, d[1] * r, d[2] * r - D];
const POSTS = [254, 264.5, 275.5, 286].map((t) => { const a = t * Math.PI / 180; return [Math.cos(a) * 30.1, Math.sin(a) * 30.1]; });
const stepanPosts = () => POSTS.map(([x, y]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [C[0] + x + i * 0.16, C[1] + y + j * 0.16]));
// what a walker meets: the wall under the rim, the buttresses, the canopy's posts and the entrance building, so that the space between the buttresses and before the doors is free
const ENTRY = [[386.8, 428.7], [406.2, 429.8], [409, 435.5], [401.4, 438.9], [399, 439.9], [396.3, 439.7], [393.5, 439.2], [383.8, 434.1]];
export const stepanSolids = () => { const rim = []; for (let k = 0; k < 5; k++) for (let i = 0; i < J; i++) { const [x, y] = place(node(k, J, i), R - 0.24), r = Math.hypot(x, y); rim.push([x / r, y / r, r]); }
  const at = ([x, y, r], d, s = 0) => [C[0] + x * (r + d) - y * s, C[1] + y * (r + d) + x * s]; return [rim.map((p) => at(p, -SET)), ENTRY, ...rim.map((p) => [at(p, 0.55, -0.17), at(p, 0.55, 0.17), at(p, -SET, 0.17), at(p, -SET, -0.17)]), ...stepanPosts()]; };

export function stepanRoof(base) {
  const v = [], put = (...p) => { for (const q of p) v.push(q[0], q[2], -q[1]); };
  const fold = (a, b, c) => { const m = a.map((_, i) => a[i] + b[i] + c[i]), l = Math.hypot(...m), t = place(m.map((x) => x / l), R + 0.42), [p, q, r] = [a, b, c].map((d) => place(d, R - 0.24)); put(p, q, t, q, r, t, r, p, t); };
  for (let k = 0; k < 5; k++) for (let j = 1; j <= J; j++) for (let i = 0; i < j; i++) { fold(node(k, j, i), node(k, j, i + 1), node(k, j - 1, i)); if (i < j - 1) fold(node(k, j - 1, i), node(k, j, i + 1), node(k, j - 1, i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8f8c82, roughness: 0.42, metalness: 0.6, flatShading: true })); m.position.set(C[0], base, -C[1]); m.castShadow = m.receiveShadow = true; m.name = 'stepanRoof'; return m;
}
export function stepanWalls(gbs, tint) {
  const T = gbs.trim, G = gbs.glass, P = (x, y) => [C[0] + x, C[1] + y], rim = []; for (let k = 0; k < 5; k++) for (let i = 0; i < J; i++) { const [x, y, h] = place(node(k, J, i), R - 0.24), r = Math.hypot(x, y); rim.push({ x: x / r, y: y / r, r, h }); }
  const at = (n, d, y) => W(P(n.x * (n.r + d), n.y * (n.r + d)), y), N = rim.length, CONC = [0.5, 0.485, 0.45], FR = [0.1, 0.1, 0.105];
  for (let i = 0; i < N; i++) {
    const a = rim[i], b = rim[(i + 1) % N], k = i % J, fifth = (i / J) | 0, up = (n, d) => n.h + d;
    T.quad(at(a, RIM, a.h + 0.02), at(b, RIM, b.h + 0.02), at(b, -0.05, b.h + 0.02), at(a, -0.05, a.h + 0.02), ...U, CONC); T.quad(at(a, RIM, up(a, -DROP)), at(b, RIM, up(b, -DROP)), at(b, RIM, up(b, 0.02)), at(a, RIM, up(a, 0.02)), ...U, CONC); T.quad(at(a, -SET, up(a, -DROP)), at(b, -SET, up(b, -DROP)), at(b, RIM, up(b, -DROP)), at(a, RIM, up(a, -DROP)), ...U, shade(CONC, 0.8));
    { const t = [-a.y * 0.17, a.x * 0.17], q = (d, s) => [a.x * (a.r + d) + t[0] * s, a.y * (a.r + d) + t[1] * s], o = [q(0.55, -1), q(0.55, 1), q(-SET - 0.1, 1), q(-SET - 0.1, -1)]; for (const e of [0, 1, 3]) { const [p, r] = [o[e], o[(e + 1) % 4]]; T.quad(W(P(...p), -0.6), W(P(...r), -0.6), W(P(...r), a.h - DROP), W(P(...p), a.h - DROP), ...U, CONC); } }
    const p = [a.x * (a.r - SET), a.y * (a.r - SET)], q = [b.x * (b.r - SET), b.y * (b.r - SET)], F = new Face(P(...p), P(...q)), L = F.L, ya = a.h - DROP, yb = b.h - DROP, open = k === 0 || k === 5, doors = fifth === 3 && (k === 2 || k === 3), foot = open ? 0.45 : doors ? 2.6 : null;
    const wall = (y0) => gbs.plain.quad(F.P(0, 0, y0), F.P(L, 0, y0), F.P(L, 0, yb), F.P(0, 0, ya), [0, y0 / B], [L / B, y0 / B], [L / B, yb / B], [0, ya / B], tint);
    if (foot === null) { wall(-0.6); if (k === 1 || k === 4) { const m = L / 2, y = Math.min(ya, yb); lobby(F, gbs, 0.35, L - 0.35, y - 0.95, y - 0.15, 0.03, y - 2.6, true); for (const s of [0.33, 0.67]) F.flat(T, L * s - 0.04, L * s + 0.04, y - 0.95, y - 0.15, 0.05, FR); F.box(T, 0.25, L - 0.25, 0, 0.1, y - 1.07, y - 0.95, CONC); } }
    else if (doors) { wall(2.75); F.flat(G, 0, L, 0, 2.6, -0.15, [1, 1, 1]); F.box(T, 0, L, -0.15, 0.1, 2.6, 2.75, FR); for (let e = 0; e <= 4; e++) F.flat(T, Math.max(0, L * e / 4 - 0.05), Math.min(L, L * e / 4 + 0.05), 0, 2.6, -0.12, FR); F.flat(T, 0, L, 2.1, 2.2, -0.11, FR); }
    else { F.box(gbs.plain, 0, L, -0.3, 0.05, -0.6, foot, tint, true); F.box(T, 0, L, -0.3, 0.1, foot, foot + 0.1, CONC); G.quad(F.P(0, 0, foot), F.P(L, 0, foot), F.P(L, 0, yb), F.P(0, 0, ya), ...U, [1, 1, 1]); for (const s of [0.25, 0.5, 0.75]) F.flat(T, L * s - 0.04, L * s + 0.04, foot, ya + (yb - ya) * s, 0.03, FR); F.flat(T, 0, L, 1.95, 2.03, 0.03, FR); }
  }
  // the box on the crown
  prism(P, gbs, [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]], 14.2, 16.4, { stone: shade(CONC, 0.62), cap: 0.12 });
  // flat canopy over the south doors
  const arcOf = (r, y) => [250, 263.3, 276.6, 290].map((t) => { const a = t * Math.PI / 180; return W(P(Math.cos(a) * r, Math.sin(a) * r), y); }), o = arcOf(30.6, 3.2), i = arcOf(22.6, 3.2), o2 = arcOf(30.6, 2.85), i2 = arcOf(22.6, 2.85); for (let e = 0; e < 3; e++) { T.quad(o[e], o[e + 1], i[e + 1], i[e], ...U, CONC); T.quad(o2[e], o2[e + 1], o[e + 1], o[e], ...U, CONC); T.quad(i2[e], i2[e + 1], o2[e + 1], o2[e], ...U, shade(CONC, 0.8)); } T.quad(i2[0], o2[0], o[0], i[0], ...U, CONC); T.quad(o2[3], i2[3], i[3], o[3], ...U, CONC);
  for (const [x, y] of POSTS) prism(P, gbs, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + s * 0.13, y + t * 0.13]), -0.6, 2.85, { stone: FR, roof: false, cap: 0 });
  // the flat-roofed entrance building to the north, 3.2 m
  const A = ENTRY.map(([x, y]) => [x - C[0], y - C[1]]);
  prism(P, gbs, A, -1, 3.2, { tint, cap: 0.2, wins: (e, L) => (e === 2 || e === 6 ? [0.3, 0.7].map((s) => win(L * s, 1.8, 0.9, 2.4, { n: 2, ring: 0, frame: FR })) : e === 4 ? [win(L / 2, 1.9, 0.02, 2.4, { n: 2, ny: [2.1], ring: 0, frame: FR })] : []) });
}
