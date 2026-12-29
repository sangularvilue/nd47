// Windows at middle distance: between the full kits near the camera (windows.js) and the painted facade far away stands a plain unit
// of 20 to 38 triangles: recess, sill, hood, one mullion cross and glass. It shares the near unit's cut-out rule in the wall shader.
import * as THREE from 'three';

const DEPTH = { 0: 0.2, 7: 0.22, 8: 0.15, 9: 0.34, 10: 0.2, 11: 0.12, 12: 0.16, 13: 0.2 }; // as in windows.js
const LIME = [0.52, 0.475, 0.39], LIME2 = [0.44, 0.4, 0.33], BRONZE = [0.05, 0.042, 0.034], WHITE = [0.6, 0.57, 0.5], BUFF = [0.36, 0.28, 0.18];

// rect: the opening inside one bay [x0, y0, x1, y1, rise] as shares of it; bw, fh: size of the bay [m]
export function midKit(kind, rect, bw, fh, pier) {
  if (pier) { // two windows in one bay: the unit twice
    const [a, b] = [[rect[0], 0.5 - pier], [0.5 + pier, rect[2]]].map(([l, r]) => midKit(kind, [l, rect[1], r, rect[3], 0], bw, fh)), join = (p, q) => { const g = new THREE.BufferGeometry(); for (const [n, x] of Object.entries(p.attributes)) { const y = q.attributes[n], d = new Float32Array(x.array.length + y.array.length); d.set(x.array); d.set(y.array, x.array.length); g.setAttribute(n, new THREE.BufferAttribute(d, x.itemSize)); } return g; };
    return { stone: join(a.stone, b.stone), bars: join(a.bars, b.bars), paint: a.paint, glass: join(a.glass, b.glass), tris: a.tris + b.tris };
  }
  const x0 = rect[0] * bw, y0 = rect[1] * fh, x1 = rect[2] * bw, y1 = rect[3] * fh, rise = rect[4] * fh, Z = -DEPTH[kind], w = x1 - x0, xm = (x0 + x1) / 2;
  const p = [], c = [], gp = [], q = (a, b, d, e, k) => { for (const v of [a, b, d, a, d, e]) { p.push(...v); c.push(...k); } }, pane = (a, b, d, e) => gp.push(...a, ...b, ...d, ...a, ...d, ...e);
  const rv = kind === 0 || kind === 9 ? LIME2 : BUFF, bar = kind === 7 || kind === 11 ? BRONZE : kind === 8 ? WHITE : kind === 10 ? [0.115, 0.09, 0.065] : kind === 12 ? [0.27, 0.255, 0.225] : kind === 13 ? [0.50, 0.49, 0.45] : LIME, out = kind === 7 || kind === 8 || kind >= 10 ? Z + 0.06 : -0.06;
  const N = rise ? 4 : 1, arc = (i) => [x0 + w * i / N, y1 + rise * 4 * (i / N) * (1 - i / N)];
  q([x0, y0, 0], [x0, y0, Z], [x0, y1, Z], [x0, y1, 0], rv); q([x1, y0, Z], [x1, y0, 0], [x1, y1, 0], [x1, y1, Z], rv); // jambs
  for (let i = 0; i < N; i++) { const a = arc(i), b = arc(i + 1); q([...a, Z], [...b, Z], [...b, 0], [...a, 0], rv); pane([a[0], y0, Z], [b[0], y0, Z], [...b, Z], [...a, Z]); } // head and glass
  q([x0 - 0.13, y0 - 0.14, 0.08], [x1 + 0.13, y0 - 0.14, 0.08], [x1 + 0.13, y0 - 0.02, 0.09], [x0 - 0.13, y0 - 0.02, 0.09], LIME); q([x0 - 0.13, y0 - 0.02, 0.09], [x1 + 0.13, y0 - 0.02, 0.09], [x1, y0 + 0.02, Z], [x0, y0 + 0.02, Z], LIME); // sill
  if (kind === 0) q([x0 - 0.2, y1 + 0.2, 0.09], [x1 + 0.2, y1 + 0.2, 0.09], [x1 + 0.2, y1 + 0.3, 0.05], [x0 - 0.2, y1 + 0.3, 0.05], LIME); // hood
  // mullions as tall as the head allows; triangles go where the eye finds them, on the faces
  const xs = kind === 0 ? [1 / 3, 2 / 3] : kind === 7 ? [(168 - 82) / 348, (344 - 82) / 348] : kind === 9 ? [0.25, 0.5, 0.75] : kind === 10 || kind === 13 ? [0.035, 0.965] : kind === 12 ? [0.5] : [], h = kind === 7 || kind === 8 || kind >= 10 ? 0.035 : 0.055, ty = kind === 12 ? y0 + (y1 - y0) * 0.38 : kind >= 8 ? (y0 + y1) / 2 + (kind === 8 ? 0.08 : 0) : (1 - (kind === 0 ? 190 : 184) / 512) * fh;
  const cut = p.length; for (const t of xs) { const x = x0 + w * t, top = y1 + rise * 4 * t * (1 - t); q([x - h, y0, out], [x + h, y0, out], [x + h, top, out], [x - h, top, out], bar); }
  q([x0, ty - h, out - 0.005], [x1, ty - h, out - 0.005], [x1, ty + h, out - 0.005], [x0, ty + h, out - 0.005], bar);
  void xm;
  const solid = (p, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }, stone = solid(p.slice(0, cut), c.slice(0, cut)), bars = solid(p.slice(cut), c.slice(cut));
  const n = gp.length / 3, uv = []; for (let i = 0; i < n; i++) uv.push(gp[i * 3] / bw, gp[i * 3 + 1] / fh);
  const glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); glass.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); glass.setAttribute('aTilt', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); glass.setAttribute('aQuarry', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4)); glass.computeVertexNormals();
  return { stone, bars, paint: bar, glass, tris: p.length / 9 + n / 3 };
}

export class MidWindows {
  // kits: { kind: [stone, frame, glass] } of windows.js, whose glass material is shared; budget: most triangles ever drawn
  constructor(kinds, near, scene, { rect, pier = {}, cell, budget, stoneM }) {
    this.kinds = kinds; this.on = true; this.budget = budget; this.kit = {}; this.M = new Float32Array(16); this.hist = new Float64Array(64);
    for (const k of kinds) {
      const g = midKit(k, rect(k), ...cell[k], pier[k]), cap = Math.floor(budget / g.tris), im = [new THREE.InstancedMesh(g.stone, stoneM, cap), new THREE.InstancedMesh(g.glass, near[k][2].material, cap), new THREE.InstancedMesh(g.bars, near[k][1].material, cap)]; // the bars apart, in the paint of each hall like the near ones (c.f)
      im[2].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); im[2].instanceMatrix = im[1].instanceMatrix = im[0].instanceMatrix; for (const q of im) { q.count = 0; q.visible = false; q.frustumCulled = false; q.userData.instances = {}; q.receiveShadow = true; q.castShadow = false; scene.add(q); }
      this.kit[k] = { im, tris: g.tris, cap, paint: g.paint };
    }
  }
  // list: [distance², cell] beyond the near kits, facing the camera; R: wished radius. Returns the radius that fits the budget.
  fit(list, R) {
    const H = this.hist, n = H.length; H.fill(0); for (const [d, c] of list) H[Math.min(n - 1, Math.floor(Math.sqrt(d) / R * n))] += this.kit[c.k].tris;
    let s = 0, i = 0; while (i < n && s + H[i] <= this.budget) s += H[i++]; return R * i / n;
  }
  fill(list, R) {
    const cnt = {}, M = this.M, R2 = R * R; for (const k of this.kinds) cnt[k] = 0;
    for (const [d, c] of list) {
      if (d >= R2) continue; const K = this.kit[c.k], o = cnt[c.k]++ * 16; if (cnt[c.k] > K.cap) { cnt[c.k] = K.cap; continue; }
      const t = Math.min(1, Math.max(0.04, (R - Math.sqrt(d)) / (R * 0.22))) * (c.bare ? 1.004 : 1); // the recess grows out of the flat wall, so paint and unit meet without a jump
      M.set([c.dx * c.sx, 0, c.dz * c.sx, 0, 0, c.sy, 0, 0, -c.dz * t, 0, c.dx * t, c.work ? 1e-5 : 0, c.x, c.y, c.z, 1]); K.im[0].instanceMatrix.array.set(M, o); const T = K.im[2].instanceColor.array; for (let j = 0, i = o / 16 * 3; j < 3; j++) T[i + j] = c.f ? c.f[j] / K.paint[j] : 1;
    }
    this.used = 0; for (const k of this.kinds) { const { im, tris } = this.kit[k], b = im[0].instanceMatrix; for (const q of im) { q.count = cnt[k]; q.visible = cnt[k] > 0; } this.used += cnt[k] * tris; if (cnt[k]) { b.clearUpdateRanges(); b.addUpdateRange(0, cnt[k] * 16); b.needsUpdate = true; const t = im[2].instanceColor; t.clearUpdateRanges(); t.addUpdateRange(0, cnt[k] * 3); t.needsUpdate = true; } }
  }
}
