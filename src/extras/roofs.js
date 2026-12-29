// Roofs: slate, membrane, copper trim and gold leaf by surveyed roof type, plus the metalwork and measured rooftop plant.
// In the campus this swaps the roof materials that world.js made, dresses every surveyed roof (roofs/dress.js) and re-lays the
// slate and gold of the hand-built God Quad halls. Other modules can reuse the metals:
//   import { roofMetals } from './roofs.js';  const { iron, bronze, galvanised, copper, patina, lead, gold } = await roofMetals(ctx);
import * as THREE from 'three';
import { onDeck } from '../signature/mainroof.js';
import { GeoBuilder, W, mulberry } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { makeRoofMaterials, roofPatch, install } from './roofs/materials.js';
import { dressRoof, rooftopUnit, roofFittings, wings } from './roofs/dress.js';
import { buildFitted, facadeOf } from '../buildings.js';
import { IDS as CROSSROADS } from './crossroads/table.js';
import { HALLS } from '../halls.js';
import { weldHalls } from '../slim.js';

let shared = null;
export const roofMetals = (ctx) => (shared || (shared = makeRoofMaterials(ctx)));
export { roofPatch, install as installRoofMaterial };

const dehaze = (hex) => [0, 2, 4].map((i) => Math.min(1, Math.max(0, (parseInt(hex.slice(i, i + 2), 16) - 74) / 165)));
// What a building was roofed with. The aerial photo gives lightness and cast; the split between beds is drawn per building.
export function slateMix(b) {
  const known = HALLS[b.id]?.roof; if (known) return { green: known[0], purple: known[1], light: known[2], seed: mulberry((b.id | 0) ^ 0x51a7e)() };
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
const entry = (b, base) => { const s = slateMix(b), w = wings(b); w.forEach((m, i) => { const c = dehaze(b.m[i][9]), l = (c[0] + c[1] + c[2]) / 3; m.st = b.wood ? [-1, b.wood[2], 1, s.seed] : [s.green, s.purple, s.light ?? 0.74 + Math.min(0.7, l * 1.25), s.seed]; m.ft = flatType(b, b.m[i]); }); return { b, base, w, c: [(Math.min(...w.map((m) => m.x)) + Math.max(...w.map((m) => m.x))) / 2, (Math.min(...w.map((m) => m.y)) + Math.max(...w.map((m) => m.y))) / 2], R: 8 + Math.max(...w.map((m) => Math.max(m.hu, m.hv))) + Math.max(Math.max(...w.map((m) => m.x)) - Math.min(...w.map((m) => m.x)), Math.max(...w.map((m) => m.y)) - Math.min(...w.map((m) => m.y))) / 2 }; };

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
  const g = new THREE.BufferGeometry(), n = gb.count, N = new Int8Array(n * 4), C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(gb.nor.a[i * 3 + k] * 127); C[i * 4 + k] = Math.min(255, Math.round(gb.col.a[i * 3 + k] * 255)); }
  g.setAttribute('position', new THREE.BufferAttribute(gb.pos.take(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); for (let i = 3; i < C.length; i += 4) C[i] = 255; g.computeBoundingSphere(); return g;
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

// God Quad halls (src/godquad.js), whose materials are named by class. Slate is laid out facet by facet in world metres. Bands counted and colours measured on photographs:
// Main Building about five broad bands of green-grey and purple-grey between eave and deck, Washington Hall five warm grey to five red-purple; St Edward's is plain and pale.
const DECK = [[0.111, 0.118, 0.138], [0.160, 0.151, 0.150]].map((c) => `distance(vColor, vec3(${c.join(', ')})) < 0.02`).join(' || '); // the baked colours of the flat roofs among the untextured parts
// generic fittings on the two open decks, at least 0.75 m clear of everything modelled: [0 hatch, 1 fan, 2 vent, 3 drain; plan x, y; height]. Kinds and places are assumed
const FIT = [[0,16.63,19.88,25.4],[0,-17.63,4.38,25.4],[1,26.38,-9.63,25.39],[1,56.38,10.38,25.4],[1,6.13,5.13,25.4],[1,30.13,8.38,25.4],[1,61.88,4.13,25.4],[1,49.63,9.63,25.4],[2,-26.63,2.13,25.4],[2,-19.38,-1.88,25.4],[2,52.38,6.13,25.4],[2,32.63,-16.63,25.4],[2,61.88,8.13,25.4],[2,2.63,10.38,25.4],[2,14.88,-7.63,25.39],[2,3.38,3.13,25.4],[2,17.13,15.38,25.4],[2,32.63,3.88,25.4],[2,14.38,17.63,25.4],[2,-15.88,11.63,25.4],[2,30.38,14.13,25.4],[2,19.63,-9.63,25.39],[2,-4.88,-1.63,25.4],[2,-16.13,8.38,25.4],[3,24.38,15.88,25.4],[3,29.63,-23.63,25.4],[3,5.88,-2.38,25.4],[3,44.38,14.63,25.4],[3,-13.38,-1.88,25.4],[3,-7.88,12.38,25.4],[3,10.38,-20.13,25.39],[3,26.88,-19.13,25.39],[3,49.13,-2.63,25.4],[0,98.88,36.13,19.59],[1,69.88,35.63,19.59],[1,69.88,48.88,19.59],[1,73.63,66.38,19.59],[2,71.88,56.13,19.59],[2,72.63,36.88,19.59],[2,93.88,36.88,19.59],[2,74.63,45.38,19.59],[2,89.63,40.63,19.59],[2,73.63,58.88,19.59],[2,74.38,34.38,19.59],[3,105.38,38.13,19.59],[3,84.38,39.38,19.59],[3,70.13,42.88,19.59],[3,69.38,61.63,19.59],[3,74.63,51.88,19.59]];
// the four stacks of the Main Building: centre, height of the deck, underside of the stone cap; 2.40 x 1.40 m, turned with the hall
const STACK = [[-2.12, 0.64], [-2.41, 7.63], [38.455, 2.31], [38.16, 9.305]], TURN = 0.0412241;
async function dressHalls(scene, data, mats, stats, { lite, quality }) {
  const root = scene.getObjectByName('godquad'); stats.gq = 0; if (!root) return;
  const se = data.buildings.find((b) => b.id === 16214784), X = se?.o.map((p) => p[0]), Y = se?.o.map((p) => p[1]), pale = se && [Math.min(...X) - 1.5, Math.max(...X) + 1.5, -Math.max(...Y) - 1.5, -Math.min(...Y) + 1.5];
  const GQ = { slate2: ['slate', { tone: [0.13, 0.09, 0.98, 0.41], pale, tint: 0.86 }], slate: ['slate', { tone: [0.06, 0.08, 1, 0.13], band: { n: 6, light: [0.136, 0.160, 0.143], dark: [0.078, 0.066, 0.080] } }], slateBand: ['slate', { tone: [0.09, 0.07, 1.05, 0.77], band: { n: 5, light: [0.152, 0.147, 0.143], dark: [0.078, 0.066, 0.071] } }], slateK: ['slate', { tone: [0.09, 0.07, 1, 0.61] }],
    plain: ['flat', { tone: [0, 0.42, TURN, 0.23], when: `vGN.y > 0.93 && (${DECK})` }] }, done = new Set();
  root.traverse((o) => { const m = o.material, k = m?.userData?.key?.match(/^\|gq(\w+)/)?.[1]; if (!k || !GQ[k] || done.has(m)) return; done.add(m); const [kind, more] = GQ[k]; roofPatch(m, kind, { hall: true, ...more }); m.needsUpdate = true; });
  stats.gq = done.size; if (lite || quality === 'low') return;
  const gb = new GeoBuilder(), box = (gb, x, y, hu, hv, z0, z1, col, turn = TURN) => { const c = Math.cos(turn), s = Math.sin(turn), Q = ([a, d], z) => W([x + a * c - d * s, y + a * s + d * c], z), P = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]]; P.forEach((q, i) => { const n = P[(i + 1) % 4], w = i % 2 ? hv * 2 : hu * 2; gb.quad(Q(q, z0), Q(n, z0), Q(n, z1), Q(q, z1), [0, z0], [w, z0], [w, z1], [0, z1], col); }); gb.quad(...P.map((q) => Q(q, z1)), ...P, col); gb.quad(...P.map((q) => Q(q, z0)).reverse(), ...P, col); };
  FIT.forEach(([k, x, y, h0], i) => { const h = onDeck(x, y, h0); if (h === null) return; const g = 0.55 + 0.3 * Math.abs(Math.sin(i * 7.3)); if (k === 0) { box(gb, x, y, 0.60, 0.46, h, h + 0.32, [0.28, 0.28, 0.29]); box(gb, x, y, 0.66, 0.52, h + 0.32, h + 0.40, [g, g, g]); } else pipe(gb, x, y, h, k === 1 ? [[0.36, 0], [0.36, 0.16], [0.26, 0.17], [0.26, 0.46], [0.41, 0.49], [0.40, 0.58], [0.18, 0.66], [0, 0.68]] : k === 2 ? [[0.17, 0.005], [0.09, 0.09], [0.06, 0.10], [0.06, 0.52], [0.042, 0.52], [0.042, 0.46]] : [[0.30, 0.004], [0.17, 0.006], [0.15, 0.09], [0.08, 0.14], [0, 0.15]], k === 3 ? [0.09, 0.09, 0.09] : [g, g, g]); });
  const co = new GeoBuilder(), hue = [0.97, 0.93, 0.85].map((v) => Math.sqrt(v / 4)); // corbelled courses under the caps, dressed lead round the feet
  for (const [x, y] of STACK) { box(co, x, y, 1.245, 0.745, 29.34, 29.50, hue); box(co, x, y, 1.245, 0.745, 29.56, 29.71, hue); box(co, x, y, 1.29, 0.79, 29.71, 29.865, hue); box(gb, x, y, 1.225, 0.725, 24.8, 25.3, [0.36, 0.37, 0.39]); }
  const f = mesh(scene, pack(gb), mats.unit, true), c = co.build(), n = co.count, uv = c.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) / 2.1333, uv.getY(i) / 2.032);
  c.setAttribute('aRough', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.88), 1)); c.setAttribute('aMetal', new THREE.Float32BufferAttribute(new Float32Array(n), 1));
  f.name = 'hall-roof-fittings'; mesh(scene, c, await root.userData.matOf('brick'), true); stats.hallBits = FIT.length;
}
function pipe(gb, x, y, h, prof, col, n = 12) { const at = (r, z, i) => W([x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r], h + z), U = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1]; if (r1 < 0.001) gb.tri(at(r0, z0, i), at(r0, z0, i + 1), at(0, z1, 0), ...U.slice(0, 3), col); else gb.quad(at(r0, z0, i), at(r0, z0, i + 1), at(r1, z1, i + 1), at(r1, z1, i), ...U, col); } }

// Halls were cut anew after the machines had been measured: each one is set down on the flat roof that lies under its middle now. One whose place is a slope or no roof at all is left out
function standing(b, l) {
  if (!l.length) return l; const M = wings(b), out = [];
  for (const r of l) { let e = -99, flat = false; for (const m of M) { const z = m.z([r[0], r[1]]); if (z > e) { e = z; flat = !m.k; } } if (!flat || e < 2.4) continue; const d = r[5] - e; out.push(Math.abs(d) < 0.02 ? r : [...r.slice(0, 5), e, Math.abs(d) < 1.3 && r[6] + d > 0.5 ? r[6] + d : r[6]]); }
  return out;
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
  const metal = new Tiles(260), plant = new Tiles(260), bits = new Tiles(110), guards = [];
  for (const { b, base } of list) {
    const kind = facadeOf(b), modern = kind === 7 || b.k !== 0, g = !lite && quality !== 'low' ? [] : null;
    if (!CROSSROADS.has(b.id)) dressRoof(b, metal.at(b.c[0], b.c[1]), base, { guards: g, modern, fine: !lite }); if (g?.length) guards.push(g);
    const all = standing(b, (units[b.id] || []).filter((r) => !b.noUnit?.(r))), close = !lite && quality !== 'low'; // on the roof as it is drawn now
    for (const r of all) { rooftopUnit(plant.at(b.c[0], b.c[1]), r, b.ax, base, close ? bits.at(b.c[0], b.c[1]) : null); stats.units++; }
    if (close) stats.fittings = (stats.fittings || 0) + roofFittings(bits.at(b.c[0], b.c[1]), b, base, all);
  }
  const made = [], put = (g, m, c) => { const o = mesh(scene, pack(g), m, c); made.push(o.geometry); return o; };
  let tris = 0; for (const g of metal.m.values()) if (g.count) { put(g, mats.flash).userData.sight = { mirror: false }; tris += g.count / 3; } for (const g of plant.m.values()) if (g.count) { put(g, mats.unit, true); tris += g.count / 3; }
  const BI = []; for (const g of bits.m.values()) if (g.count) { const o = mesh(scene, pack(g), mats.unit, true); o.visible = false; BI.push(o); stats.bits = (stats.bits || 0) + g.count / 3; }
  const gg = guardGeometry(), GI = guards.map((l) => placeGuards(scene, l, gg, mats.bronze)); stats.guards = guards.reduce((s, l) => s + l.length, 0);
  // --- God Quad: the same slate and membrane on the hand-built halls
  await dressHalls(scene, data, mats, stats, { lite, quality });
  if (lite) { const s = weldHalls(scene, made); console.log('halls', JSON.stringify(s)); }
stats.tris = tris; stats.ms = Math.round(performance.now() - t0); console.log('roofs', JSON.stringify(stats));
  let acc = 1; const R = quality === 'ultra' ? 75 : 50;
  return { stats, update(dt, cam) { acc += dt; if (acc < 0.25) return; acc = 0; for (const g of GI) { const s = g.boundingSphere; g.visible = cam.distanceTo(s.center) < s.radius + R; } for (const o of BI) { const s = o.geometry.boundingSphere; o.visible = cam.distanceTo(s.center) < s.radius + (quality === 'ultra' ? 190 : 90); } } };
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
