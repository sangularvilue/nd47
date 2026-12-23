// CC BY props (grills, folding table, wheelie bin, bicycle) -> one packed file. Their textures are plain finishes, so each
// vertex just carries colour + [roughness, metalness, finish]; the shader adds wear.  node gear.mjs SRC OUT
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { glb, locals, worlds, write, bbox } from './lib.mjs';
const [, , SRC, OUT] = process.argv, v = new THREE.Vector3(), lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b].map((q) => Math.round(Math.sqrt(q) * 255)); };
// finish: 0 plain, 1 wood, 3 takes the instance colour
const M = { Plastic: ['#17181a', 0.62, 0, 0], Chrome: ['#b9bcc0', 0.24, 1, 0], Grill_Metal: ['#8f9195', 0.34, 1, 0], Black_Metal: ['#ffffff', 0.22, 0, 3], Black_Metal_2: ['#1b1c1e', 0.3, 0.2, 0], Wood: ['#8a5a34', 0.6, 0, 1], TrashCanGrey: ['#ffffff', 0.55, 0, 3], Circle__0: ['#1c1c1c', 0.6, 0, 0],
  'Material.001': ['#ffffff', 0.2, 0, 3], 'Material.005': ['#33251c', 0.7, 0, 0], 'Material.002': ['#c6c8ca', 0.25, 0.9, 0], 'Material.006': ['#17181a', 0.85, 0, 0], 'Material.004': ['#202124', 0.8, 0, 0], 'Material.007': ['#2b2c2e', 0.4, 0.8, 0] };
const jobs = [
  { name: 'table', f: 'ftable', keep: () => true, h: 0.74, lods: [2600, 800, 260], fin: (p, b) => (p[1] > b[4] - 0.055 ? ['#e6e5df', 0.55, 0, 0] : ['#6d7175', 0.4, 0.7, 0]) },
  { name: 'kettle', f: 'grills', keep: (b) => b[3] < -4, h: 1.06, lods: [2600, 900, 300] }, { name: 'gas', f: 'grills', keep: (b) => b[0] > -4, h: 1.18, lods: [2200, 800, 240] },
  { name: 'bin', f: 'trash', keep: (b, m) => m === 'TrashCanGrey', h: 1.07, lods: [980, 160] },
  { name: 'bike', f: 'bike2', keep: (b, m, n) => !/^Cube\.007/.test(n), h: 1.05, yaw: -0.192, lods: [9000, 1500, 260] },
];
const arrays = [], info = {};
for (const J of jobs) {
  const G = glb(`${SRC}/glb/${J.f}.glb`), W = worlds(G, locals(G)), pos = [], nor = [], col = [], mat = [], idx = [];
  G.j.nodes.forEach((n, i) => { if (n.mesh == null) return; for (const p of G.j.meshes[n.mesh].primitives) {
    const P = G.acc(p.attributes.POSITION), N = G.acc(p.attributes.NORMAL), _ = J.yaw && !W[i].turned && (W[i].premultiply(new THREE.Matrix4().makeRotationY(J.yaw)), W[i].turned = true), nm = new THREE.Matrix3().getNormalMatrix(W[i]), q = [], r = []; for (let k = 0; k < P.length; k += 3) { q.push(...v.fromArray(P, k).applyMatrix4(W[i]).toArray()); r.push(...v.fromArray(N, k).applyMatrix3(nm).normalize().toArray()); }
    const mn = G.j.materials[p.material].name, b = bbox(q); if (!J.keep(b, mn, G.j.meshes[n.mesh].name)) continue; const base = pos.length / 3;
    for (let k = 0; k < q.length; k += 3) { const [c, ro, me, fi] = J.fin ? J.fin([q[k], q[k + 1], q[k + 2]], b) : M[mn] || ['#777777', 0.6, 0, 0]; pos.push(q[k], q[k + 1], q[k + 2]); nor.push(r[k], r[k + 1], r[k + 2]); col.push(...lin(c), 255); mat.push(Math.round(ro * 255), Math.round(me * 255), fi * 40, 0); }
    for (const t of G.acc(p.indices)) idx.push(t + base); } });
  let b = bbox(pos); const s = J.h ? J.h / (b[4] - b[1]) : J.w / Math.max(b[3] - b[0], b[5] - b[2]), c = [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2]; for (let k = 0; k < pos.length; k++) pos[k] = (pos[k] - c[k % 3]) * s; b = bbox(pos);
  const Pf = new Float32Array(pos), At = new Float32Array(nor.length); At.set(nor); const full = new Uint32Array(idx);
  const Lv = J.lods.map((t, l) => { if (full.length / 3 <= t) return full; let [ix] = MeshoptSimplifier.simplifyWithAttributes(full, Pf, 3, At, 3, [0.3, 0.3, 0.3], null, t * 3, 1, ['Permissive', 'Prune']); if (ix.length > t * 3 * 1.5) [ix] = MeshoptSimplifier.simplifySloppy(full, Pf, 3, null, t * 3, 0.2); return ix; });
  const order = new Int32Array(pos.length / 3).fill(-1); let n = 0; for (const l of [...Lv].reverse()) for (const i of l) if (order[i] < 0) order[i] = n++;
  const Pq = new Int16Array(n * 3), Nq = new Int8Array(n * 4), C = new Uint8Array(n * 4), X = new Uint8Array(n * 4); order.forEach((o, i) => { if (o < 0) return; for (let k = 0; k < 3; k++) { Pq[o * 3 + k] = Math.round(pos[i * 3 + k] * 10000); Nq[o * 4 + k] = Math.round(nor[i * 3 + k] * 127); } for (let k = 0; k < 4; k++) { C[o * 4 + k] = col[i * 4 + k]; X[o * 4 + k] = mat[i * 4 + k]; } });
  info[J.name] = { at: arrays.length, lods: Lv.length, size: b.map((q) => +q.toFixed(2)) }; arrays.push(Pq, Nq, C, X, ...Lv.map((l) => Uint16Array.from(l, (i) => order[i])));
  console.log(J.name, 'verts', n, Lv.map((l) => l.length / 3).join('/'), b.map((q) => q.toFixed(2)).join(' '));
}
write(`${OUT}/gear.bin`, { gear: info }, arrays);
