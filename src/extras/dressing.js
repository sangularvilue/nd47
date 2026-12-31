// Game-day dressing for God Quad: the things people have put down, are putting up or have forgotten. The list is in dressing/places.js.
// Six draws at most: solid things close up (with shadows) and in a light copy further off, loose leaves in two copies, and what lies flat.
import { small } from '../small.js';
import * as THREE from 'three';
import { mulberry } from '../geo.js';
import { installMaterial } from '../materials.js';
import { Bake, Q, merge, loadSurfaces, solidMaterial, leafMaterial, flatMaterial } from './dressing/kit.js';
import { loadCloth, street as street0 } from './dressing/models.js';
import { printSheet, groundSheet, cell } from './dressing/sheets.js';
import { PLACES, SCUFFS } from './dressing/places.js';

// spots to keep free of standing people: [x, y, radius]
export const CLEAR = PLACES.filter((v) => v.keep).map((v) => [v.x, v.y, v.keep]);
const NEAR = 25, FAR = 72, CUTS = 14;

const LEAF = ['#ffffff', '#f3d9a8', '#e8b27a', '#d9c98e', '#c98a5a', '#b58d62'];
Bake.prototype.leaves = function (n, place, seed) { // loose leaves, each a bent quad from the walks' leaf atlas
  const r = mulberry(seed * 77 + 5), k = Q.hi ? 1 : 0.3, N = Math.max(1, Math.round(n * k)), big = Q.hi ? 1 : 1.55, P = new Float32Array(N * 18), U = new Float32Array(N * 12), Nn = new Float32Array(N * 18), C = new Uint8Array(N * 24), I = new Uint32Array(N * 12), c = new THREE.Color(), E = new THREE.Euler(), m = new THREE.Matrix4(), v = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const [x, z, y] = place(r), [px, py] = this.plan(x, z), h = this.h(px, py) - this.o[1], s = (0.034 + 0.030 * r()) * big, cu = (0.10 + 0.55 * r()) * s * (r() < 0.7 ? 1 : -1), q = Math.floor(r() * 16), u0 = (q % 4) / 4 + 0.004, v0 = Math.floor(q / 4) / 4 + 0.004, w = 0.242; m.makeRotationFromEuler(E.set((r() - 0.5) * 0.8, r() * 6.283, (r() - 0.5) * 0.8)); c.set(LEAF[Math.floor(r() * LEAF.length)]); const sh = 0.72 + 0.35 * r();
    for (let k = 0; k < 6; k++) { const a = (k % 2) * 2 - 1, b = (k >> 1) - 1; v.set(a * s, b ? cu : 0, b * s).applyMatrix4(m); const o = i * 6 + k; P[o * 3] = px - this.o[0] + v.x; P[o * 3 + 1] = h + y + 0.006 + Math.max(-0.004, v.y) + (cu < 0 ? -cu * 0.6 : 0); P[o * 3 + 2] = -py - this.o[2] + v.z; up.set(0, 1, -b * cu / s * 0.8).applyMatrix4(m); if (up.y < 0) up.negate(); up.normalize(); Nn[o * 3] = up.x; Nn[o * 3 + 1] = up.y; Nn[o * 3 + 2] = up.z; U[o * 2] = u0 + (k % 2) * w; U[o * 2 + 1] = v0 + (k >> 1) * w / 2; C[o * 4] = c.r * 204 * sh; C[o * 4 + 1] = c.g * 204 * sh; C[o * 4 + 2] = c.b * 204 * sh; C[o * 4 + 3] = 255; }
    for (let k = 0; k < 2; k++) { const o = i * 6 + k * 2; I.set([o, o + 2, o + 1, o + 1, o + 2, o + 3], i * 12 + k * 6); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); this.leaf.push(g); return this;
};
Bake.prototype.flatten = function (name, w, d, x, z, a = 0, rough = 0.95, k = 1) { // chalk, water: a sheet that follows the ground
  const n = Q.hi ? 8 : 2, g = new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2), u = g.attributes.uv, [u0, v0, u1, v1] = cell(name), C = new Uint8Array(u.count * 4); for (let i = 0; i < u.count; i++) { u.setXY(i, u0 + (u1 - u0) * u.getX(i), v0 + (v1 - v0) * u.getY(i)); C[i * 4] = rough * 255; C[i * 4 + 1] = k * 255; }
  g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.userData.flat = 1; return this.add(g, x, z, a, { y: 0.013, drape: true });
};

// grass stands aside: blades under cloth and tubs, fallen leaves where the lawn has been raked
const uA = { value: Array.from({ length: CUTS }, () => new THREE.Vector4()) }, uB = { value: Array.from({ length: CUTS }, () => new THREE.Vector4()) }, uN = { value: 0 };
function partGrass(scene) {
  const g = scene.getObjectByName('turf'); if (!g) return 0; let n = 0;
  g.traverse((o) => { const m = o.material; if (!m?.userData?.patches || m.userData.dressed) return; m.userData.dressed = true; const leaf = /leaves/.test(m.userData.key || ''); m.userData.key += '|dressing'; n++;
    m.userData.patches.push((sh) => { Object.assign(sh.uniforms, { uDrA: uA, uDrB: uB, uDrN: uN }); const s = sh.vertexShader, k = s.search(/if \(on < 0\.0?[25]+\) transformed = vec3\(wp\.x, -900\.0, wp\.y\);/); if (k < 0) return; const e = s.indexOf(';', s.indexOf('-900.0', k)) + 1;
      sh.vertexShader = (s.slice(0, e) + `\nfor (int i = 0; i < ${CUTS}; i++) { if (i >= uDrN) break; vec2 d = wp - uDrA[i].xy, q = abs(vec2(dot(d, uDrA[i].zw), dot(d, vec2(-uDrA[i].w, uDrA[i].z)))); if (${leaf ? '' : 'uDrB[i].z < 0.5 && '}q.x < uDrB[i].x && q.y < uDrB[i].y) transformed = vec3(wp.x, -900.0, wp.y); }\n` + s.slice(e)).replace('#include <common>', `#include <common>\nuniform vec4 uDrA[${CUTS}], uDrB[${CUTS}]; uniform int uDrN;`); }); m.needsUpdate = true; });
  return n;
}

export async function build(ctx) {
  const { scene, TER, quality, lite, stage } = ctx, few = lite || quality === 'low', at = (f) => new URL('../../assets/' + f, import.meta.url).href;
  const [surf, , leafTex] = await Promise.all([loadSurfaces(lite), loadCloth(), new THREE.TextureLoader().loadAsync(at('walks/' + (small(lite) ? '512/' : '') + 'leaves.webp'))]); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  const mats = { solid: solidMaterial(surf, printSheet(lite), lite), leaf: leafMaterial(leafTex), flat: flatMaterial(groundSheet(lite)) }, stats = { places: 0, left: [], moved: [], near: 0, far: 0 };
  const foot = ctx.footing, ground = (x, y) => (foot && foot(x, y)) ?? TER.h(x, y) + (few ? 0.02 : 0) /* the coarse lawn cuts corners */, street = (ctx.live || []).find((e) => e.name === 'streetscape')?.items || [], list = [], used = new Set();
  for (const p of PLACES) {
    if (few && !p.few) continue; const v = { ...p };
    if (p.on) { let best = 3, it = null; for (const i of street) if (i.t === p.on) { const d = Math.hypot(i.x - p.x, i.y - p.y); if (d < best) { best = d; it = i; } } if (!it && stage && !street.length) { it = p; v.build = (b) => { const g = b.add(street0(p.on), 0, 0); p.build(b); return g; }; } if (!it) { let far = 45; for (const i of street) if (i.t === p.on && !used.has(i) && Math.hypot(i.x - 5, i.y + 100) < 125) { const d = Math.hypot(i.x - p.x, i.y - p.y); if (d < far) { far = d; it = i; } } } /* the walks agent moves furniture about: the next free one of its kind will do */ if (!it) { stats.left.push(p.id); continue; } used.add(it); v.x = it.x; v.y = it.y; if (p.on !== 'lamp') v.a = it.a || 0; if (best > 0.05) stats.moved.push([p.id, +it.x.toFixed(2), +it.y.toFixed(2)]); }
    const e = { v, g: {} };
    for (const hi of few ? [false] : [true, false]) { Q.hi = hi; Q.d = hi ? 1 : 0.42; const b = new Bake(v, v.step ? (x, y) => TER.h(x, y) + v.step : ground); b.stage = stage; b.near = (t, x, y, m) => { let n = null; for (const i of street) { const d = Math.hypot(i.x - x, i.y - y); if (i.t === t && d < m) { m = d; n = i; } } return n; }; try { v.build(b); } catch (err) { console.warn('dressing: ' + v.id, err); continue; } const l = hi ? 0 : 1; e.o = b.o; e.g[l] = { solid: merge(b.solid), leaf: merge(b.leaf), flat: l && !few ? null : merge(b.flat) }; stats[hi ? 'near' : 'far'] += ['solid', 'leaf', 'flat'].reduce((s, k) => s + (e.g[l][k]?.index.count || 0) / 3, 0); }
    if (!e.o) continue; stats.each ||= {}; stats.each[v.id] = [v.x, v.y, ...[0, 1].map((l) => ['solid', 'leaf', 'flat'].reduce((s, k) => s + (e.g[l]?.[k]?.index.count || 0) / 3, 0))];
    list.push(e); stats.places++; if (stats.places % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    const F = new Bake(v, ground); if (p.hit) { const [x, z, a, d] = p.hit; ctx.colliders.push({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => F.plan(x + a * i, z + d * j)), low: true }); }
    e.cuts = [...(p.cut || []).map((c) => [c, 0]), ...(p.rake || []).map((c) => [c, 1])].map(([[x, z, a, d, t = 0], kind]) => { const [X, Y] = F.plan(x, z), w = (v.a || 0) + t; return [X, -Y, Math.cos(w), -Math.sin(w), a, d, kind]; });
  }
  const pads = street.filter((i) => /^bench/.test(i.t) && i.x > -145 && i.x < 135 && i.y > -265 && i.y < 65).map((i) => { const o = i.t === 'benchIron' ? -0.04 : 0.05, c = Math.cos(i.a || 0), s = Math.sin(i.a || 0); return [i.x + s * o, -(i.y - c * o), c, -s, 1.16, 0.585, 0]; }); // no grass through the slabs the benches stand on
  const sets = []; // one batched mesh per kind and distance
  for (const [kind, l, shadow] of [['solid', 0, true], ['solid', 1, false], ['leaf', 0, false], ['leaf', 1, false], ['flat', 0, false], ['flat', 1, false]]) {
    const own = list.filter((e) => e.g[l]?.[kind]); if (!own.length) continue; let nv = 0, ni = 0; for (const e of own) { nv += e.g[l][kind].attributes.position.count; ni += e.g[l][kind].index.count; }
    const b = new THREE.BatchedMesh(own.length, nv, ni, mats[kind]), m = new THREE.Matrix4(); b.name = 'dressing ' + kind + (l ? ' far' : ''); b.castShadow = shadow; b.receiveShadow = true; b.sortObjects = false; b.frustumCulled = false; if (kind === 'flat') b.renderOrder = 2;
    own.forEach((e) => { const id = b.addInstance(b.addGeometry(e.g[l][kind])); b.setMatrixAt(id, m.makeTranslation(...e.o)); b.setVisibleAt(id, false); (e.on ||= []).push([b, id, kind === 'flat' ? 2 : l]); e.g[l][kind].dispose(); }); scene.add(b); sets.push(b);
  }
  for (const e of list) delete e.g; if (stage) for (const m of Object.values(mats)) installMaterial(m, null);
  const maps = ctx.world?.maps || ctx.maps; if (maps?.near1) { for (const [x0, y0, x1, y1, w] of SCUFFS) maps.near1([x0, y0], [x1, y1], w + 0.9, (k, d, t) => { const v = 225 * Math.min(1, Math.max(0, (w + 0.9 - d) / 0.9)) * (0.8 + 0.2 * Math.sin(t * 20)); if (v > maps.B[k * 4 + 3]) maps.B[k * 4 + 3] = v; }); maps.texB.needsUpdate = true; }
  stats.scuffs = !!maps?.near1; stats.grass = partGrass(scene); let lx = 1e9, ly = 1e9, K = lite ? 0.6 : 1;
  return { stats, sets, list, update(dt, cam) {
    const x = cam.x, y = -cam.z; if (Math.hypot(x - lx, y - ly) < 1.5) return; lx = x; ly = y; const cuts = [];
    for (const e of list) { const d = Math.hypot(e.v.x - x, e.v.y - y), up = cam.y - e.o[1] > 60, near = d < NEAR && !few && !up, far = !near && d < FAR * K && !up; for (const [b, id, l] of e.on) b.setVisibleAt(id, l === 0 ? near : l === 1 ? far : near || far); if (d < 45) for (const c of e.cuts) cuts.push([d, c]); }
    for (const c of pads) { const d = Math.hypot(c[0] - x, c[1] + y); if (d < 30) cuts.push([d, c]); }
    cuts.sort((a, b) => a[0] - b[0]); uN.value = Math.min(CUTS, cuts.length); for (let i = 0; i < uN.value; i++) { const c = cuts[i][1]; uA.value[i].set(c[0], c[1], c[2], c[3]); uB.value[i].set(c[4], c[5], c[6], 0); }
    if (!stats.grass) stats.grass = partGrass(scene);
  } };
}
