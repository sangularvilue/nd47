// The God Quad's beds come with the model as flat brown sheets. Once the walks have trimmed them to their final outline (walks/front.js), each sheet is
// replaced by a low mound of bark: cut down to the soil along the edge, uneven on top, darker where a shrub stands.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { hash1 } from '../../geo.js';

const C = 0.1, TILE = 20, PAD = 1.6, STEP = 0.36, MAX = 1.3, key = (m) => m.material?.userData?.key || '', EDGE = [18, 15, 12], MULCH = /\|gqmulch(\||$)/; // other modules add their own patches to a material's key: never match its end
const noise = (x, y) => { const f = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h = (p, q) => hash1((i + p) * 7919 + (j + q) * 104729), s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t; }; return f(x, y) * 0.62 + f(x * 2.7 + 9, y * 2.7) * 0.38; };
const world = (m) => { m.updateMatrix(); const e = m.matrix.elements, p = m.geometry.attributes.position; return (i) => [e[12] + p.getX(i) * e[0], -e[14] - p.getZ(i) * e[0]]; };

// distance into the bed (negative outside), from the sheet's triangles painted on a 10 cm grid
function field(tris, x0, y0) {
  const n = Math.ceil((TILE + 2 * PAD) / C), X = x0 - PAD, Y = y0 - PAD, a = new Float32Array(n * n), b = new Float32Array(n * n).fill(99); a.fill(0);
  const on = new Uint8Array(n * n);
  for (const [p, q, r] of tris) {
    const i0 = Math.max(0, Math.floor((Math.min(p[0], q[0], r[0]) - X) / C)), i1 = Math.min(n - 1, Math.ceil((Math.max(p[0], q[0], r[0]) - X) / C)), j0 = Math.max(0, Math.floor((Math.min(p[1], q[1], r[1]) - Y) / C)), j1 = Math.min(n - 1, Math.ceil((Math.max(p[1], q[1], r[1]) - Y) / C)), A = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(A) < 1e-8) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X + (i + 0.5) * C, y = Y + (j + 0.5) * C, u = ((q[0] - x) * (r[1] - y) - (r[0] - x) * (q[1] - y)) / A, v = ((r[0] - x) * (p[1] - y) - (p[0] - x) * (r[1] - y)) / A; if (u > -1e-3 && v > -1e-3 && u + v < 1.001) on[j * n + i] = 1; }
  }
  for (let k = 0; k < n * n; k++) { a[k] = on[k] ? 99 : 0; b[k] = on[k] ? 0 : 99; }
  const s2 = Math.SQRT2; for (const d of [a, b]) {
    for (let j = 1; j < n; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - n] + 1, d[k - n - 1] + s2, d[k - n + 1] + s2); }
    for (let j = n - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + n] + 1, d[k + n + 1] + s2, d[k + n - 1] + s2); }
  }
  let d = new Float32Array(n * n); for (let k = 0; k < n * n; k++) d[k] = Math.max(-MAX, Math.min(MAX, (on[k] ? a[k] - 0.5 : 0.5 - b[k]) * C));
  for (let t = 0; t < 2; t++) { const o = d.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; o[k] = (d[k] * 4 + (d[k - 1] + d[k + 1] + d[k - n] + d[k + n]) * 2 + d[k - n - 1] + d[k - n + 1] + d[k + n - 1] + d[k + n + 1]) / 16; } d = o; }
  return (x, y) => { const u = (x - X) / C - 0.5, v = (y - Y) / C - 0.5, i = Math.max(0, Math.min(n - 2, Math.floor(u))), j = Math.max(0, Math.min(n - 2, Math.floor(v))), f = u - i, g = v - j, k = j * n + i; return (d[k] * (1 - f) + d[k + 1] * f) * (1 - g) + (d[k + n] * (1 - f) + d[k + n + 1] * f) * g; };
}
const cutAt = (P, s, side) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], p = (a[2] - s) * side, q = (b[2] - s) * side; if (p >= 0) o.push(a); if ((p > 0 && q < 0) || (p < 0 && q > 0)) { const t = p / (p - q); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, s]); } } return o; };
const RISE = [[0, 0.004], [0.07, 0.008], [0.2, 0.05], [0.5, 0.07], [1.2, 0.108]], rise = (s) => { for (let i = 1; i < RISE.length; i++) if (s < RISE[i][0]) { const t = (s - RISE[i - 1][0]) / (RISE[i][0] - RISE[i - 1][0]); return RISE[i - 1][1] + (RISE[i][1] - RISE[i - 1][1]) * t; } return RISE.at(-1)[1]; };

// A generator: one 20 m tile a step, so that no frame waits for all of it.
// group: the streamed part of the model that holds the sheets. stands: [x, y, r] of the shrubs in them
// maps: the drawn paving; towards the lawn the bark laps over the old margin, along a walk it only tucks under the slab
export function* moundBeds(group, material, stands, maps) {
  let ms = 0, T0 = performance.now(); const sheets = group.children.filter((m) => m.isMesh && MULCH.test(key(m)) && m.geometry.index?.count), tiles = new Map();
  const into = (x, y) => Math.floor(x / TILE) + ',' + Math.floor(y / TILE);
  for (const m of sheets) { const w = world(m), I = m.geometry.index; for (let t = 0; t < I.count; t += 3) { const q = [w(I.getX(t)), w(I.getX(t + 1)), w(I.getX(t + 2))], ks = new Set(); for (const [dx, dy] of [[-PAD, -PAD], [PAD, -PAD], [-PAD, PAD], [PAD, PAD]]) for (const p of q) ks.add(into(p[0] + dx, p[1] + dy)); for (const k of ks) { let l = tiles.get(k); if (!l) tiles.set(k, l = []); l.push(q); } } }
  const lip = [], litter = [], pos = [], uv = [], col = [], ix = [], ids = new Map(), f = new Map();
  const vert = ([x, y, s]) => { const k = Math.round(x * 500) + ',' + Math.round(y * 500); let i = ids.get(k); if (i != null) return i; ids.set(k, i = pos.length / 3); const n = noise(x * 1.9, y * 1.9), big = noise(x * 0.31 + 40, y * 0.31), in_ = Math.min(1, s / 0.45);
    let ao = (0.3 + 0.7 * Math.max(0, Math.min(1, (s - 0.05) / 0.15))) /* the shaded cut */ * (0.78 + 0.5 * big) * (0.86 + 0.28 * n); for (const q of stands) { const e = Math.hypot(q[0] - x, q[1] - y) / q[2]; if (e < 1.3) ao *= 0.5 + 0.5 * Math.max(0, (e - 0.3)); }
    pos.push(x, TER.h(x, y) + rise(s) + (n - 0.5) * 0.05 * in_, -y); uv.push(x / 1.5, y / 1.5); col.push(ao * 1.25, ao * 1.22, ao * 1.18); return i; };
  for (const [k, tris] of tiles) {
    const [tx, ty] = k.split(',').map((v) => v * TILE), sd = field(tris, tx, ty), // cut with a spade: nearly straight; along a walk the slab keeps it straight
      d = (x, y) => { const s = sd(x, y); if (s > 0.9 || s < -0.9) return s + 0.05; const w = maps ? maps.at(x, y)[0] : 9, free = Math.max(0, Math.min(1, (w - 0.3) / 0.35)); if (w < 0.55 && s > -0.5 && s < 0.4) return Math.min(s + 0.5, w + 0.06); /* the first centimetres lie under the kerb; no ribbon of grass between bed and kerb, no bark on the kerb: along a walk the walk's own edge is the line */ return s + 0.05 + free * (0.2 + (noise(x * 0.35, y * 0.35) - 0.5) * 0.12 + (noise(x * 2.1 + 7, y * 2.1) - 0.5) * 0.035) * Math.min(1, (0.9 - s) * 4); }, N = Math.round(TILE / STEP), st = TILE / N; f.set(k, sd);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const V = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const x = tx + (i + a) * st, y = ty + (j + b) * st; return [x, y, d(x, y)]; }); if (V.every((v) => v[2] <= 0)) continue;
      for (const P of (i + j) & 1 ? [[V[0], V[1], V[2]], [V[0], V[2], V[3]]] : [[V[0], V[1], V[3]], [V[1], V[2], V[3]]]) { let q = cutAt(P, 0, 1); for (const s of [0.07, 0.2, 0.5]) { const lo = cutAt(q, s, -1); q = cutAt(q, s, 1); if (lo.length > 2) fan(lo); } if (q.length > 2) fan(q); }
      // tufts along the lip (where it borders lawn) and litter on top
      if (V.some((v) => v[2] <= 0)) { const [cx, cy] = [V[0][0] + st / 2, V[0][1] + st / 2], gx = (V[1][2] + V[2][2] - V[0][2] - V[3][2]) / (2 * st), gy = (V[2][2] + V[3][2] - V[0][2] - V[1][2]) / (2 * st), g2 = Math.hypot(gx, gy); if (g2 > 0.2) for (let e = 0; e < 2; e++) { const o = (hash1(lip.length * 3 + 1) - 0.5) * st, nx = -gx / g2, ny = -gy / g2, x0 = cx - ny * o, y0 = cy + nx * o, t = d(x0, y0) / g2 + 0.015 + 0.07 * hash1(lip.length * 7 + e), x = x0 + nx * t, y = y0 + ny * t; const w = maps ? maps.at(x, y)[0] : 9; if (w > 0.35) lip.push([x, y, nx, ny]); } }
      else if (hash1((tx + i) * 31 + (ty + j) * 1009) < 0.16) { const s = V[0][2]; if (s > 0.55) litter.push([V[0][0], V[0][1], TER.h(V[0][0], V[0][1]) + rise(s) + 0.002]); }
    }
    ms = Math.max(ms, performance.now() - T0); yield; T0 = performance.now();
  }
  function fan(P) { const v = P.map(vert); for (let i = 2; i < v.length; i++) if (v[0] !== v[i - 1] && v[i - 1] !== v[i] && v[0] !== v[i]) ix.push(v[0], v[i - 1], v[i]); }
  for (const m of sheets) m.visible = false;
  // the steel strips that held the sheets go with them: a spaded edge needs none
  for (const m of group.children) { if (!m.isMesh || !/\|gqplain(\||$)/.test(key(m)) || !m.geometry.index) continue; const w = world(m), I = m.geometry.index, c = m.geometry.attributes.color, keep = [], floor = !m.castShadow; for (let t = 0; t < I.count; t += 3) { const a = I.getX(t); if ((floor && m.matrix.elements[13] + m.geometry.attributes.position.getY(a) * m.matrix.elements[0] < TER.h(...w(a)) + 0.14) || [c.getX(a), c.getY(a), c.getZ(a)].every((v, i) => Math.abs(v * 255 - EDGE[i]) < 1.5)) { const [x, y] = w(a), s = f.get(into(x, y)); if (s && Math.abs(s(x, y)) < 1) continue; } keep.push(a, I.getX(t + 1), I.getX(t + 2)); } if (keep.length < I.count) { m.geometry.setIndex(keep); if (!keep.length) m.visible = false; } }
  if (!ix.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  const me = new THREE.Mesh(g, material); me.name = 'planting-quadbeds'; me.receiveShadow = true; group.add(me); return { tris: ix.length / 3, ms: Math.round(ms), lip, litter };
}
// true once the walks have finished with this part of the model (a sheet still waiting for its cut is hidden meanwhile)
export const bedsOf = (root) => root?.children.find((g) => g.isGroup && !g.userData.mounded && g.children.some((m) => m.userData?.l == null && MULCH.test(key(m))));
export const settled = (group) => group.children.every((m) => !m.isMesh || m.visible || !/\|gq(mulch|lime|plain)(\||$)/.test(key(m)) || !m.geometry.index?.count);

// The round bed of the Sacred Heart, from the state's aerial (0.1 m a pixel): four green lobes at north, east, south and west, a strip of bare bark round each, and between them
// a broad X of single round plants in rows 0.4 m apart. What grows there in October is a guess: chrysanthemums, gold with a few rust ones, white towards the statue; the lobes low evergreen cover.
export const RING = [23.76, -134.18, 6.6]; // middle and radius inside the wall
export function statueBed(quad) {
  const [cx, cy, R] = RING, c = Math.cos(0.0412241), s = Math.sin(0.0412241), out = [], H = (i, j) => hash1(i * 7919 + j * 104729 + 11);
  for (let i = quad.length; i--;) if (Math.hypot(quad[i][1] - cx, quad[i][2] - cy) < R + 0.6) quad.splice(i, 1);
  const lobe = (a, b) => Math.min(...[[5.9, 0, 3.0, 2.35], [-5.9, 0, 3.0, 2.35], [0, 5.9, 3.05, 2.7], [0, -5.9, 3.05, 3.1]].map(([x, y, u, v]) => Math.hypot((a - x) / u, (b - y) / v)));
  const put = (t, a, b, k, tall, tint) => { const p = [t, cx + a * c - b * s, cy + a * s + b * c, H(a * 100 | 0, b * 100 | 0) * 6.28, k, tall, tint]; p.moved = true; out.push(p); };
  for (let j = -17; j <= 17; j++) for (let i = -17; i <= 17; i++) { const h = H(i + 40, j + 40), g = H(i + 90, j + 7), a = (i + (j & 1) / 2) * 0.42 + (h - 0.5) * 0.09, b = j * 0.38 + (g - 0.5) * 0.09, r = Math.hypot(a, b), at = Math.max(Math.abs(a), Math.abs(b - 1.9)), e = lobe(a, b); if (r > R - 0.28 || at < 1.15) continue; // the statue stands 1.9 m north of the middle
    if (e > 1.12 && g > 0.05) { const old = H(i + 3, j + 77); put('mum', a, b, 0.62 + 0.30 * h * (0.6 + 0.4 * g), 0.62 + 0.34 * g, at < 1.62 ? 2 : old < 0.13 ? 3 : old < 0.20 ? 7 : 1); }
    else if (e < 0.96) put('cover', a, b, 0.78 + 0.30 * h, 0.62 + 0.30 * g); }
  quad.push(...out);
}
