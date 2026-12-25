// What stands where furniture might go, besides the outlines of the survey: porches, stairs and wings as they are really built, stoops and railings of the doors, walls and
// fences, shrubs. Read from the models and colliders that exist when the streetscape is built (after doors, statues and Corby Hall), so it holds for every hall.
import { inPoly } from '../../geo.js';

const C = 4, key = (i, j) => i * 100003 + j;
// half length (local x) and half width (z) of what is moved out of the way; the third number: how much the ground may fall or rise under it
export const SIZE = { lamp: [0.2, 0.2, 0.2], bin: [0.35, 0.35, 0.16], recycle: [0.35, 0.35, 0.16], hydrant: [0.25, 0.25, 0.2], hoop: [0.42, 0.08, 0.2], bike: [0.92, 0.3, 0.3], benchIron: [1.12, 0.5, 0.16], benchTimber: [0.95, 0.35, 0.4], hallSign: [0.8, 0.15, 0.3], panelSign: [0.88, 0.15, 0.3],
  wayPanel: [0.62, 0.12, 0.3], callPost: [0.18, 0.18, 0.25], bollard: [0.15, 0.15, 0.4], streetPole: [0.1, 0.1, 0.4], stop: [0.1, 0.1, 0.4], parkSign: [0.25, 0.1, 0.4], transformer: [0.95, 0.75, 0.3], table: [0.95, 0.42, 0.2], chair: [0.27, 0.3, 0.2], aBoard: [0.35, 0.3, 0.2] };
const TALL = { yew: 0.76, round: 0.65, dome: 0.62, viburnum: 0.7, ball: 0.42, hedge: 0.45, low: 0.36, tip: 0.36, lowTip: 0.3, cone: 0.45, euonymus: 0.5, hydrangea: 0.5 }, LONG = { hedge: 0.72, low: 0.71 }; // radius of a shrub, half length of a piece of hedge

export class Solid {
  constructor(TER) { this.TER = TER; this.g = new Map(); this.n = [0, 0, 0]; }
  put(kind, x0, y0, x1, y1, o) { this.n[kind]++; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const k = key(i, j); let c = this.g.get(k); if (!c) this.g.set(k, c = [[], [], []]); c[kind].push(o); } }
  seg(a, b) { this.put(0, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [a[0], a[1], b[0], b[1]]); }
  ring(o, hl) { for (let i = 0; i < o.length; i++) this.seg(o[i], o[(i + 1) % o.length]); this.area(o, hl); }
  area(o, hl) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of o) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } this.put(1, a, b, c, d, [o, hl || []]); }
  colliders(list) { for (const c of list) if (c.segs) for (const [a, b] of c.segs) this.seg(a, b); else if (c.o) this.ring(c.o, c.hl); }
  shrub(t, x, y, turn, k, long = 1) { const r = TALL[t]; if (!r) return; const h = LONG[t] ? LONG[t] * k * long - r * k : 0, c = Math.cos(turn), s = Math.sin(turn); for (const q of h > 0.1 ? [-1, 0, 1] : [0]) { const X = x + c * h * q, Y = y + s * h * q, R = r * k * (h > 0.1 ? 1 : Math.max(1, long)); this.put(2, X - R, Y - R, X + R, Y + R, [X, Y, R]); } }
  crosses(x0, y0, x1, y1) { return this.hits((x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0) / 2, 0, 9, 0.01, true) !== null; } // is there a wall between two places?
  // a model, cut at shin and hip height over the ground, with the tops of its floors and treads
  mesh(o) {
    const P = o.geometry.attributes.position, ix = o.geometry.index, e = o.matrixWorld.elements, n = ix ? ix.count : P.count, q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t + 2 < n; t += 3) {
      for (let v = 0; v < 3; v++) { const i = ix ? ix.getX(t + v) : t + v, a = P.getX(i), b = P.getY(i), c = P.getZ(i); q[v][0] = e[0] * a + e[4] * b + e[8] * c + e[12]; q[v][1] = -(e[2] * a + e[6] * b + e[10] * c + e[14]); q[v][2] = e[1] * a + e[5] * b + e[9] * c + e[13]; }
      const [A, B, D] = q, G = this.TER.h((A[0] + B[0] + D[0]) / 3, (A[1] + B[1] + D[1]) / 3), lo = Math.min(A[2], B[2], D[2]) - G, hi = Math.max(A[2], B[2], D[2]) - G; if (hi < 0.12 || lo > 2) continue;
      const nz = Math.abs((B[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (B[1] - A[1])), nx = (B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), ny = (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]);
      if (nz > 0.01 && nz > 7 * Math.hypot(nx, ny) && (lo + hi) / 2 > 0.12) { // floors, treads and ramps
        this.area(q.map((p) => [p[0], p[1]])); continue; }
      for (const h of [0.2, 0.5, 0.9, 1.3]) { if (h < lo || h > hi) continue; const p = []; for (let v = 0; v < 3; v++) { const a = q[v], b = q[(v + 1) % 3]; if ((a[2] - G > h) === (b[2] - G > h)) continue; const f = (h + G - a[2]) / (b[2] - a[2]); p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } if (p.length === 2) this.seg(p[0], p[1]); }
    }
  }
  // is a box of half sizes l, w, turned by a, in the way of anything? pad: room to leave round it
  hits(x, y, a, l, w, fall = 9, pad = 0.05, walls = false) {
    const c = Math.cos(a), s = Math.sin(a), L = l + pad, W = w + pad, r = Math.hypot(L, W), seen = new Set();
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((y - r) / C); j <= Math.floor((y + r) / C); j++) { const g = this.g.get(key(i, j)); if (!g) continue;
      for (const o of g[0]) { if (seen.has(o)) continue; seen.add(o); const ax = o[0] - x, ay = o[1] - y, bx = o[2] - x, by = o[3] - y, p = [ax * c + ay * s, ax * s - ay * c], q = [bx * c + by * s, bx * s - by * c]; let t0 = 0, t1 = 1; // clip the segment to the box
        for (const [k, m] of [[0, L], [1, W]]) { const d = q[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) > m) t1 = -1; } else { const u = (-m - p[k]) / d, v = (m - p[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } } if (t0 <= t1) return 'wall'; } if (walls) continue;
      for (const o of g[2]) { const dx = o[0] - x, dy = o[1] - y, u = Math.max(0, Math.abs(dx * c + dy * s) - l), v = Math.max(0, Math.abs(dx * s - dy * c) - w); if (Math.hypot(u, v) < o[2] + 0.16) return 'shrub'; }
      for (const o of g[1]) for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (inPoly([x + c * L * u + s * W * v, y + s * L * u - c * W * v], o[0], o[1])) return 'floor'; }
    if (fall < 9) { let lo = 1e9, hi = -1e9; for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const h = this.TER.h(x + c * l * u + s * w * v, y + s * l * u - c * w * v); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > fall) return 'slope'; }
    return null;
  }
}

export function gather({ data, world, colliders, scene, TER }, beds) {
  const S = new Solid(TER), t0 = performance.now(); S.colliders(world?.colliders || []); S.colliders(colliders);
  for (const b of data.buildings) for (const r of [...(b.bare || []), ...(b.way || [])]) S.area(r); // porches and drives of the halls built by hand
  for (const d of Array.isArray(data.doorKits) ? data.doorKits : []) { const f = d.n ? d.land + d.n * 0.34 : d.pass ? 0.6 : d.land, P = (u, v) => [d.x + d.t[0] * u + d.nx * v, d.y + d.t[1] * u + d.ny * v]; S.ring([P(-d.sw, 0), P(d.sw, 0), P(d.sw, f), P(-d.sw, f)]); }
  const gq = scene.getObjectByName('godquad'); gq?.updateMatrixWorld(true); gq?.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.userData.l !== 3 && o.geometry.attributes.position?.count) S.mesh(o); });
  for (const [x, y, k] of data.trees) { const r = 0.22 + 0.3 * k; S.put(2, x - r, y - r, x + r, y + r, [x, y, r]); }
  scene.getObjectByName('grotto')?.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && /grottoRock/.test(o.material.userData.key || '')) { o.updateWorldMatrix(true, false); S.mesh(o); } if (!o.isInstancedMesh || !o.count) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const R = o.geometry.boundingSphere.radius, M = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) { const e = i * 16, r = 0.8 * R * Math.hypot(M[e], M[e + 1], M[e + 2]), x = M[e + 12], y = -M[e + 14]; if (r > 0.2 && r < 4 && Math.abs(M[e + 13] - TER.h(x, y)) < r + 0.5) S.put(2, x - r, y - r, x + r, y + r, [x, y, r]); } }); // rocks
  if (beds) { for (const [t, x, y, turn, k, long] of beds.plan.plants) S.shrub(t, x, y, turn, k, long); for (const [t, x, y, turn, k] of beds.quad) S.shrub(t, x, y, turn, k); }
  S.ms = Math.round(performance.now() - t0); return S;
}
