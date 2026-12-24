// Roofs: slate, membrane, copper trim and gold leaf by surveyed roof type, plus the metalwork and measured rooftop plant.
// In the campus this swaps the roof materials that world.js made, dresses every surveyed roof (roofs/dress.js) and re-lays the
// slate and gold of the hand-built God Quad halls. Other modules can reuse the metals:
//   import { roofMetals } from './roofs.js';  const { iron, bronze, galvanised, copper, patina, lead, gold } = await roofMetals(ctx);
import * as THREE from 'three';
import { GeoBuilder, W, mulberry } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { makeRoofMaterials, roofPatch, install } from './roofs/materials.js';
import { dressRoof, rooftopUnit, wings } from './roofs/dress.js';
import { buildFitted, facadeOf } from '../buildings.js';
import { IDS as CROSSROADS } from './crossroads/table.js';

let shared = null;
export const roofMetals = (ctx) => (shared || (shared = makeRoofMaterials(ctx)));
export { roofPatch, install as installRoofMaterial };

const dehaze = (hex) => [0, 2, 4].map((i) => Math.min(1, Math.max(0, (parseInt(hex.slice(i, i + 2), 16) - 74) / 165)));
// What a building was roofed with. The aerial photo gives lightness and cast; the split between beds is drawn per building.
export function slateMix(b) {
  const rng = mulberry((b.id | 0) ^ 0x51a7e), t = rng(), c = [0, 0, 0]; let a = 0;
  for (const m of b.m) if (m[6]) { const q = dehaze(m[9]), k = m[2] * m[3]; a += k; q.forEach((v, i) => { c[i] += v * k; }); }
  const [r, g, bl] = c.map((v) => v / (a || 1)), cast = Math.max(-1, Math.min(1, (g - (r + bl) / 2) * 14)), mix = t < 0.45 ? [0.07, 0.05] : t < 0.8 ? [0.22, 0.17] : [0.30, 0.05];
  return { green: Math.max(0.03, mix[0] + cast * 0.12), purple: Math.max(0.02, mix[1] - cast * 0.05), seed: rng() };
}
export function flatType(b, m) { // from the photo: bright is white membrane, black is EPDM, the middle is stone-covered
  const c = dehaze(m[9]), l = (c[0] + c[1] + c[2]) / 3, s = mulberry((b.id | 0) + Math.round(m[5] * 7))();
  return [l > 0.66 ? 1 : l < 0.2 ? 0 : s < 0.62 ? 2 : 3, Math.min(1, l + 0.1), (b.ax || 0) + (s > 0.5 ? Math.PI / 2 : 0), s];
}
// Per-vertex roof data (vRT) from the wing each triangle belongs to
function tag(g, list, flat) {
  const P = g.attributes.position.array, n = P.length / 9, A = new Float32Array(n * 12);
  for (let t = 0; t < n; t++) {
    const x = (P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, y = -(P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3, h = (P[t * 9 + 1] + P[t * 9 + 4] + P[t * 9 + 7]) / 3; let best = null, bd = 1e9;
    for (const e of list) { if (Math.abs(x - e.c[0]) > e.R || Math.abs(y - e.c[1]) > e.R) continue; for (const w of e.w) { const [a, d] = w.L([x, y]), o = Math.max(0, Math.abs(a) - w.hu) + Math.max(0, Math.abs(d) - w.hv), q = o * 8 + Math.abs(h - e.base - w.e - (w.k ? w.r / 2 : 0)) + (!!w.k === flat ? 30 : 0); if (q < bd) { bd = q; best = [e, w]; } } }
    const v = best ? (flat ? best[1].ft : best[1].st) : flat ? [3, 0.5, 0, 0.5] : [0.12, 0.08, 1, 0.37];
    for (let k = 0; k < 3; k++) A.set(v, t * 12 + k * 4);
  }
  g.setAttribute('aRoof', new THREE.BufferAttribute(A, 4));
}
const entry = (b, base) => { const s = slateMix(b), w = wings(b); w.forEach((m, i) => { const c = dehaze(b.m[i][9]), l = (c[0] + c[1] + c[2]) / 3; m.st = [s.green, s.purple, 0.74 + Math.min(0.7, l * 1.25), s.seed]; m.ft = flatType(b, b.m[i]); }); return { b, base, w, c: [(Math.min(...w.map((m) => m.x)) + Math.max(...w.map((m) => m.x))) / 2, (Math.min(...w.map((m) => m.y)) + Math.max(...w.map((m) => m.y))) / 2], R: 8 + Math.max(...w.map((m) => Math.max(m.hu, m.hv))) + Math.max(Math.max(...w.map((m) => m.x)) - Math.min(...w.map((m) => m.x)), Math.max(...w.map((m) => m.y)) - Math.min(...w.map((m) => m.y))) / 2 }; };

// Take the triangles with one of these exact vertex colours out of a merged mesh (the plain boxes this module replaces)
function drop(mesh, cols) {
  const g = mesh.geometry, c = g.attributes.color?.array; if (!c || g.index) return 0; const keep = [], n = c.length / 9;
  for (let t = 0; t < n; t++) { const o = t * 9; if (!cols.some((k) => [1, 0.8].some((f) => Math.abs(c[o] - k[0] * f) + Math.abs(c[o + 1] - k[1] * f) + Math.abs(c[o + 2] - k[2] * f) < 1e-3))) keep.push(t); }
  if (keep.length === n) return 0;
  for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize * 3, d = new a.array.constructor(keep.length * s); keep.forEach((t, i) => d.set(a.array.subarray(t * s, t * s + s), i * s)); g.setAttribute(name, new THREE.BufferAttribute(d, a.itemSize, a.normalized)); }
  g.computeBoundingSphere(); return n - keep.length;
}
// trim needs position, a rough normal and a tint: 20 bytes a vertex instead of 44
function pack(gb) {
  const g = new THREE.BufferGeometry(), n = gb.count, N = new Int8Array(n * 4), C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(gb.nor[i * 3 + k] * 127); C[i * 4 + k] = Math.min(255, Math.round(gb.col[i * 3 + k] * 255)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(gb.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); for (let i = 3; i < C.length; i += 4) C[i] = 255; g.computeBoundingSphere(); return g;
}
const mesh = (scene, g, m, cast = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
// merge into tiles as the buildings are walked, so culling works
class Tiles { constructor(size) { this.s = size; this.m = new Map(); } at(x, y) { const k = Math.floor(x / this.s) + ',' + Math.floor(y / this.s); let g = this.m.get(k); if (!g) this.m.set(k, g = new GeoBuilder()); return g; } }

function guardGeometry() { // cast bronze pad: strap under the slate, a leaning shield with a stiffening rib
  const g = new GeoBuilder(), U = [[0, 0], [1, 0], [1, 1], [0, 1]], q = (a, b, c, d) => g.quad(a, b, c, d, ...U, [1, 1, 1]);
  q([-0.02, 0.006, 0.02], [0.02, 0.006, 0.02], [0.02, 0.006, -0.075], [-0.02, 0.006, -0.075]);
  for (const z of [0, -0.012]) { const w = [[-0.045, 0.004], [0.045, 0.004], [0.052, 0.045], [0.03, 0.075], [-0.03, 0.075], [-0.052, 0.045]].map(([x, y]) => [x, y, z - y * 0.15]); for (let i = 1; i < 5; i++) z ? g.tri(w[0], w[i + 1], w[i], ...U.slice(0, 3)) : g.tri(w[0], w[i], w[i + 1], ...U.slice(0, 3)); }
  q([-0.006, 0.006, -0.012], [-0.006, 0.006, -0.055], [-0.006, 0.06, -0.02], [-0.006, 0.06, -0.02]); q([0.006, 0.006, -0.055], [0.006, 0.006, -0.012], [0.006, 0.06, -0.02], [0.006, 0.06, -0.02]);
  return g.build();
}
function placeGuards(scene, list, geo, mat) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  list.forEach(([x, y, z, nx, nz, s], i) => { const l = Math.hypot(1, s); Z.set(nx / l, -s / l, nz / l); Y.set(nx * s / l, 1 / l, nz * s / l); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z).setPosition(x, y, z); im.setMatrixAt(i, M); });
  im.computeBoundingSphere(); im.receiveShadow = true; scene.add(im); return im;
}

export async function build(ctx) {
  const mats = await roofMetals(ctx);
  if (ctx.stage) return stage(ctx, mats);
  const { scene, data, T, lite, quality } = ctx, t0 = performance.now(), stats = { slate: 0, flat: 0, dropped: 0, units: 0, guards: 0 };
  const units = await fetch(new URL('../../assets/roofs/units.json', import.meta.url)).then((r) => r.json()).catch(() => ({}));
  const special = new Set(['Notre Dame Stadium', 'Joyce Athletic Center', 'Stepan Center']);
  const fitted = data.buildings.filter((b) => b.m && !b.gq && !special.has(b.n) && !(data.libDoor && (b.id === 16109833 || b.id === 1185999646)));
  const list = fitted.map((b) => entry(b, baseOf(b)));
  // --- materials: find the merged roof meshes by the scan (or painted tile) world.js gave them
  const src = (id, k) => new Set([T.scan?.[id]?.map?.source, T.roof?.[k]?.map?.source].filter(Boolean));
  const slate = new Set([...src('roof_slates_03', 'slate'), ...src('grey_roof_01', 'shingle')]), clay = src('clay_roof_tiles_02', 'tile'), copper = src('', 'copper'), conc = src('concrete_pavement', 'flat');
  const found = [], seams = [];
  for (const o of scene.children) {
    const m = o.isMesh && o.material, s = m?.map?.source; if (!m || Array.isArray(m)) continue;
    if (m.vertexColors && s && o.geometry.attributes.position && !o.geometry.index) {
      const k = slate.has(s) ? 'slate' : clay.has(s) ? 'clay' : copper.has(s) ? 'patina' : conc.has(s) && (Math.abs(m.map.repeat.x - 1.2) < 1e-6 || s === T.roof?.flat?.map?.source) ? 'flat' : null; if (k) { found.push([o, k]); continue; }
    }
    if (m.vertexColors && !s) seams.push(o);
  }
  for (const [o, k] of found) { if (k !== 'patina') tag(o.geometry, list, k === 'flat'); o.material = mats[k]; stats[k] = (stats[k] || 0) + 1; }
  // --- metalwork
  const GONE = [[0.3, 0.32, 0.34], [0.2, 0.21, 0.22]], PLANT = [[0.6, 0.61, 0.62]];
  if (found.length) for (const o of seams) stats.dropped += drop(o, Object.keys(units).length ? [...GONE, ...PLANT] : GONE);
  const metal = new Tiles(260), plant = new Tiles(260), guards = [];
  for (const { b, base } of list) {
    const kind = facadeOf(b), modern = kind === 7 || b.k !== 0, g = !lite && quality !== 'low' ? [] : null;
    if (!CROSSROADS.has(b.id)) dressRoof(b, metal.at(b.c[0], b.c[1]), base, { guards: g, modern, fine: !lite }); if (g?.length) guards.push(g);
    for (const r of units[b.id] || []) { rooftopUnit(plant.at(b.c[0], b.c[1]), r, b.ax, base); stats.units++; }
  }
  let tris = 0; for (const g of metal.m.values()) if (g.count) { mesh(scene, pack(g), mats.flash); tris += g.count / 3; } for (const g of plant.m.values()) if (g.count) { mesh(scene, pack(g), mats.unit, true); tris += g.count / 3; }
  const gg = guardGeometry(), GI = guards.map((l) => placeGuards(scene, l, gg, mats.bronze)); stats.guards = guards.reduce((s, l) => s + l.length, 0);
  // --- God Quad: same slate and leaf on the hand-built halls, laid out from their true-scale UVs. Mirror flips are handled in the shader.
  const GQ = { slate2: ['slate', [2.222, 2.222], [0.13, 0.09, 0.98, 0.41]], slate: ['slate', [3.4, 3.35], [0.06, 0.08, 0.86, 0.13]], slateBand: ['slate', [2.4, 4.8], [0.09, 0.07, 1.05, 0.77]], slateK: ['slate', [3.6, 2.4], [0.09, 0.07, 1.0, 0.61]], gold: ['gold', [1.95, 2.13], [0, 0, 1, 0.3]] }, done = new Set();
  scene.getObjectByName('godquad')?.traverse((o) => { const m = o.material, k = m?.userData?.key?.match(/^\|gq(\w+)$/)?.[1]; if (!k || !GQ[k] || done.has(m)) return; done.add(m); const [kind, uv, tone] = GQ[k]; roofPatch(m, kind, { uv, tone }); m.needsUpdate = true; });
  stats.gq = done.size; stats.tris = tris; stats.ms = Math.round(performance.now() - t0); console.log('roofs', JSON.stringify(stats));
  let acc = 1; const R = quality === 'ultra' ? 75 : 50;
  return { stats, update(dt, cam) { acc += dt; if (acc < 0.25) return; acc = 0; for (const g of GI) { const s = g.boundingSphere; g.visible = cam.distanceTo(s.center) < s.radius + R; } } };
}

// ---- the test sample: an L of two gabled wings with a dormer, a chimney and a flat link, built by the campus rules
function stage(ctx, mats) {
  const { scene, T } = ctx, X = 25, Y = -300, base = TER.h(X, Y), GB = () => new GeoBuilder(), S = T.scan?.set;
  const b = { n: 'sample', id: 4411, k: 0, ax: 0, bt: 'dormitory', m: [[0, 0, 5, 3, 0, 3.1, 1, 3.2, 0, '6a7278'], [3.2, -3.4, 5.4, 2.6, 1, 3.1, 1, 2.75, 0, '6a7278'], [-8, 0.4, 3, 2.6, 0, 3.6, 0, 0, 0, '8b8a86']], w: [[-5, -3, 0.6, -3, 0, 3.1, 0], [0.6, -8.8, 5.8, -8.8, 0, 3.1, 2.75], [5.8, -8.8, 5.8, 2, 0, 3.1, 0], [0.6, -3, 0.6, -8.8, 0, 3.1, 0], [-5, 3, -5, -3, 0, 3.1, 3.2], [-11, -2.2, -5, -2.2, 0, 3.6, 0], [-11, 3, -11, -2.2, 0, 3.6, 0]], rf: [[1, 0, -2.4, -1.75, 1.7, 6.0], [2, 0, -4.0, 0.9, 1.0, 0.8, 7.5]] };
  for (const m of b.m) { m[0] += X; m[1] += Y; } for (const w of b.w) { w[0] += X; w[2] += X; w[1] += Y; w[3] += Y; } b.c = [X, Y];
  const roofs = { slate: GB(), tile: GB(), copper: GB(), shingle: GB(), flat: GB(), lead: GB() }, gbs = { walls: Array.from({ length: 9 }, GB), roofs, trim: GB(), units: GB(), plain: GB(), plainRed: GB(), siding: GB(), bay: Array.from({ length: 9 }, () => [99, 3.4]), cells: [], base };
  buildFitted(b, gbs, [1, 0.98, 0.95]);
  const put = (gb, m, dy = base) => { if (!gb.count) return null; const o = mesh(scene, gb.build(), m, true); o.position.y = dy; install(m); return o; };
  const brick = new THREE.MeshStandardMaterial(S ? S('yellow_brick', 0.82, { vertexColors: true, color: 0xb59d7c }) : { color: 0xa89068, vertexColors: true }); put(gbs.plain, brick);
  const tr = put(gbs.trim, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); drop(tr, [[0.3, 0.32, 0.34], [0.2, 0.21, 0.22]]); put(gbs.units, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1 }));
  const e = entry(b, 0); for (const [g, m, f] of [[roofs.slate, mats.slate, false], [roofs.flat, mats.flat, true]]) { const o = put(g, m); if (o) tag(o.geometry, [e], f); }
  const metal = GB(), guards = []; dressRoof(b, metal, base, { guards }); rooftopUnit(metal, [X - 8.4, Y + 1, 2.2, 1.5, 0, 3.6, 1.35], 0, base); put(metal, mats.flash, 0); placeGuards(scene, guards, guardGeometry(), mats.bronze); install(mats.bronze);
  // panels: clay, copper brown, copper green; flat roof types at waist height
  const panel = (k, x, y, w, l, pitch, tone) => { const g = GB(), a = Math.cos(pitch) * l, h = Math.sin(pitch) * l, z = TER.h(x, y) + 0.5; g.quad(W([x, y], z), W([x + w, y], z), W([x + w, y + a], z + h), W([x, y + a], z + h), [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]); const bg = g.build(); if (tone) { const A = new Float32Array(24); for (let i = 0; i < 6; i++) A.set(tone, i * 4); bg.setAttribute('aRoof', new THREE.BufferAttribute(A, 4)); } install(mats[k]); mesh(scene, bg, mats[k], true); };
  panel('clay', X + 12, Y - 6, 3.4, 4, 0.6, [0, 0, 1, 0.3]); panel('copper', X + 16, Y - 6, 3.4, 4, 0.6); panel('patina', X + 20, Y - 6, 3.4, 4, 0.6);
  [0, 1, 2, 3].forEach((t, i) => panel('flat', X + 12 + i * 3, Y - 12, 2.8, 4, 0.03, [t, [0.1, 0.8, 0.5, 0.5][i], 0, 0.3]));
  // a quarter of the Dome at full size, ribs and all
  const dome = new THREE.SphereGeometry(6, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), uv = dome.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 37.7 / 1.95, uv.getY(i) * 18.85 / 2.13);
  install(mats.gold); const D = mesh(scene, dome, mats.gold, true); D.scale.y = 1.15; D.position.set(X + 36, TER.h(X + 36, Y) + 0.6, -Y);
  // balls and bars for the small metals, and a 1.78 m figure for scale
  ['iron', 'bronze', 'galvanised', 'lead', 'flash'].forEach((k, i) => { const m = k === 'flash' ? mats.copper && mats.bronze : mats[k]; install(m); if (k === 'flash') return; const x = X - 3 + i * 1.1, z = TER.h(x, Y - 12), s = mesh(scene, new THREE.SphereGeometry(0.4, 48, 32), m, true); s.position.set(x, z + 1.3, 12 - Y); const c = mesh(scene, new THREE.CylinderGeometry(0.05, 0.07, 0.9, 20), m, true); c.position.set(x, z + 0.45, 12 - Y); });
  const man = mesh(scene, new THREE.CapsuleGeometry(0.22, 1.34, 6, 16), new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.9 }), true); man.position.set(X - 1.5, TER.h(X - 1.5, Y - 5) + 0.89, 5 - Y);
  return { stats: { guards: guards.length } };
}
