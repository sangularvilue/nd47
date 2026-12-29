// The two stair turrets beside the tower: octagonal brick shaft on a square foot, painted lantern with a gablet on every face, slate spire with ribs, leaf finial.
// turrets(lod) -> { brick, stone, metal, slate } Geo objects in the building frame. Heights come from the LiDAR survey (cornice 20.7, gablets 24.3, top of the leaves 32.6 m).
// The axis is the surveyed one; basilica_carve.js moves the aisle windows of the model clear of it.
import * as THREE from 'three';
import { Geo, foil, circle } from './geo.js';
import { lancet, lobed, plate } from './basilica_leaf.js';
import { BUFF, COPE, PALE, rock, TAN, TANDK, VOID, mulc, T, slab, rect, prism, finial, lathe } from './basilica_shapes.js';
import { flipInto } from './basilica_portal.js';

const FEET = { rows: [-0.3, 0.2, 0.5, 0.76, 0.97], step: 0.15, c: PALE };
export const AXIS = [10.05, 41.85], FOOT = 1.56, A0 = 1.50, A1 = 1.40; // axis (u, v); half width of the foot; apothem of the shaft below and above the string course
const K8 = Math.tan(Math.PI / 8), R8 = (a) => a / Math.cos(Math.PI / 8), oct = (l) => l.map(([a, y]) => [R8(a), y]), o = (c) => ({ c }), YB = 3.45, YS = 16.15, YC = 19.92, ROOF = 12.4;
const GLASS = { c: [0.030, 0.036, 0.047], e: [0, 0.13, 0, 0] }, LEAD = { c: [0.02, 0.02, 0.022], e: [0.3, 0.5, 0, 0] };

function brickFace(g, w0, y0, y1, z, holes, shift) { const s = new THREE.ShapeGeometry(new THREE.Shape(rect(-w0, w0, y0, y1).map((p) => new THREE.Vector2(...p))), 1); if (holes.length) { const sh = new THREE.Shape(rect(-w0, w0, y0, y1).map((p) => new THREE.Vector2(...p))); sh.holes = holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); s.copy(new THREE.ShapeGeometry(sh, 6)); }
  const p = s.toNonIndexed().attributes.position.array; for (let i = 0; i < p.length; i += 3) g.vert([p[i], p[i + 1], z], [0, 0, 1], [1, 1, 1], [(p[i] + shift) * 0.46875, p[i + 1] * 0.49213], [0, 0, 0, 0]); }

// slim lancet: moulded brick reveal, leaded glass, key and shoulder stones, sill
const light = (y0, h, hw = 0.24) => ({ y0, ys: y0 + h - hw * 2, hw, rise: hw * 2 }), hole = (w, n) => lancet(0, w.hw, w.y0, w.ys, w.rise, n);
function lightKit(K, w, z, lod) {
  const n = lod ? 3 : 8, h = hole(w, n), { hw, y0, ys, rise } = w, top = ys + rise, S = K.stone, q = z - 0.24;
  S.sweep(h, lod ? [[-0.05, q], [0, z]] : [[-0.07, q - 0.01], [-0.07, q + 0.05], [-0.045, q + 0.08], [-0.02, z - 0.10], [-0.02, z - 0.035], [0.0, z - 0.01], [0.015, z + 0.012], [0.035, z + 0.004]], o([0.42, 0.33, 0.20]), {});
  slab(K.metal, h, [], q, GLASS.c); for (let e = K.metal.e.length - 4; e >= 0 && K.metal.e[e + 1] === 0; e -= 4) K.metal.e.splice(e, 4, ...GLASS.e);
  if (!lod) { const c = 0.13, inr = (x, y) => Math.abs(x) < hw && y > y0 && (y < ys || Math.hypot(Math.abs(x) + hw * 1.5, y - ys) < hw * 2.5); for (const s of [-1, 1]) for (let k = -30; k < 40; k++) { let a = null, b = null; for (let t = 0; t <= 60; t++) { const x = -hw + 2 * hw * t / 60, y = y0 + k * c + s * x * 1.5; if (inr(x, y)) { a ??= [x, y]; b = [x, y]; } } if (a && b[0] - a[0] > 0.03) { const d = 0.006; K.metal.quad([a[0], a[1] - d, q + 0.006], [b[0], b[1] - d, q + 0.006], [b[0], b[1] + d, q + 0.006], [a[0], a[1] + d, q + 0.006], LEAD); } } }
  S.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.07, top + 0.02], [0.07, top + 0.02], [0.17, top + 0.24], [0, top + 0.32], [-0.17, top + 0.24]].map((p) => new THREE.Vector2(...p))), { depth: 0.06, bevelEnabled: false }), o(COPE), T(0, 0, z - 0.03)); for (const s of [-1, 1]) S.box(s > 0 ? hw + 0.015 : -hw - 0.24, s > 0 ? hw + 0.24 : -hw - 0.015, ys - 0.05, ys + 0.09, z - 0.05, z + 0.03, o(BUFF), 0.008, 'b');
  S.sweep([[hw + 0.13, y0 - 0.07], [-hw - 0.13, y0 - 0.07]], [[-0.08, z], [-0.07, z + 0.09], [0.0, z + 0.11], [0.05, z + 0.09], [0.09, z - 0.22]], o(COPE), { caps: true });
}

// windows of the east turret by face: 0 = south, 1 = south-east, 2 = east ... 7 = south-west
const LIGHTS = { 0: [light(17.35, 1.75), light(9.4, 1.8)], 1: [light(6.05, 1.95)], 2: [light(17.35, 1.75), light(12.85, 1.75)], 7: [light(12.85, 1.75)], 4: [light(17.35, 1.75)] };

function shaft(K, lod) {
  const n = lod ? 3 : 8; for (let k = 0; k < 8; k++) { const b = new Geo(), q = { stone: new Geo(), metal: new Geo() }, back = k === 5 || k === 6, L = LIGHTS[k] || [], lo = L.filter((w) => w.y0 < YS), hi = L.filter((w) => w.y0 > YS); // the west and north-west sides are inside the church up to the roof
    brickFace(b, A0 * K8, back ? ROOF : YB - 0.15, YS, A0, back ? [] : lo.map((w) => hole(w, n)), k * 1.24); brickFace(b, A1 * K8, YS, YC, A1, hi.map((w) => hole(w, n)), k * 1.24); for (const w of lo) lightKit(q, w, A0, lod); for (const w of hi) lightKit(q, w, A1, lod); const m = T(0, 0, 0, k * Math.PI / 4); K.brick.merge(b, m); K.stone.merge(q.stone, m); K.metal.merge(q.metal, m); }
  // string course: weathered moulding over a pale band
  prism(K.stone, 0, 0, oct([[A0, 15.66], [A0 + 0.022, 15.67], [A0 + 0.022, 15.95]]), 8, o(PALE)); prism(K.stone, 0, 0, oct([[A0 + 0.022, 15.95], [A0 + 0.06, 15.97], [A0 + 0.075, 16.02], [A0 + 0.13, 16.08], [A0 + 0.13, 16.15], [A1, 16.34]]), 8, o(COPE));
  // square foot: brick over rough limestone, sloping stones where its corners die into the octagon
  const f = FOOT, w = light(1.15, 1.95, 0.31); for (const [k, x0, x1] of [[0, -f, f], [2, -f, f], [4, -0.45, f], [6, -f, -0.0]]) { const b = new Geo(), q = { stone: new Geo(), metal: new Geo() }, has = k === 0 || k === 2; if (k === 4 || k === 6) { const a = k === 4 ? [-f, 0.45] : [0.75, f]; b.quad([a[0], 0.9, f], [a[1], 0.9, f], [a[1], YB, f], [a[0], YB, f], { c: [1, 1, 1], u: rect(a[0], a[1], 0.9, YB).map(([s, t]) => [s * 0.46875, t * 0.49213]) }); q.stone.box(a[0], a[1], -0.6, 1.0, f - 0.3, f + 0.07, o(PALE), 0.03); if (!lod) rock(q.stone, [a[0], f + 0.07], [a[1], f + 0.07], k * 9, FEET); }
    else { brickFace(b, f, 0.9, YB, f, [hole(w, n)], 0.2); lightKit(q, w, f, lod); q.stone.box(-f - 0.07, f + 0.07, -0.6, 1.0, f - 0.3, f + 0.07, o(PALE), 0.03); if (!lod) rock(q.stone, [-f - 0.07, f + 0.07], [f + 0.07, f + 0.07], k * 9, FEET); } void x0; void x1; void has;
    q.stone.quad([-f, YB, f], [f, YB, f], [f, YB + 0.16, A0 - 0.01], [-f, YB + 0.16, A0 - 0.01], o(COPE)); const m = T(0, 0, 0, k * Math.PI / 4); K.brick.merge(b, m); K.stone.merge(q.stone, m); K.metal.merge(q.metal, m); }
  for (const k of [1, 3, 7]) { const g = new Geo(), c = f * Math.SQRT2, e = (f - 0.56) / Math.SQRT2, d = (f + 0.56) / Math.SQRT2, st = (y0, a0, y1, a1) => { const p = (a, s) => { const t = (c - a) / (c - d); return [s * e * t, 0, a]; }, A = p(a0, -1), B = p(a0, 1), C = p(a1, 1), D = p(a1, -1); g.quad([A[0], y0, a0], [B[0], y0, a0], [C[0], y1, a1], [D[0], y1, a1], o(BUFF)); }; // two weatherings, one above the other
    st(YB, c, YB + 0.42, c - 0.36); g.quad([-0.36, YB + 0.42, c - 0.36], [0.36, YB + 0.42, c - 0.36], [0.36, YB + 0.62, c - 0.36], [-0.36, YB + 0.62, c - 0.36], o(COPE)); g.quad([-0.36, YB + 0.62, c - 0.36], [0.36, YB + 0.62, c - 0.36], [0.62, YB + 1.05, A0], [-0.62, YB + 1.05, A0], o(BUFF)); for (const s of [-1, 1]) { const t = [[s * 0.36, YB + 0.62, c - 0.36], [s * 0.36, YB, c - 0.36], [s * 0.62, YB, A0 - 0.02], [s * 0.62, YB + 1.05, A0]]; g.quad(...(s > 0 ? t : t.slice().reverse()), o(COPE)); } K.stone.merge(g, T(0, 0, 0, k * Math.PI / 4)); }
}

function lantern(K, lod) {
  const M = K.metal, a = 1.34, w = a * K8, n = lod ? 4 : 8, F = 20.76;
  prism(M, 0, 0, oct([[A1, 19.90], [A1 + 0.05, 19.93], [A1 + 0.05, 20.01], [A1 + 0.02, 20.04], [A1 + 0.05, 20.17], [A1 + 0.13, 20.32], [A1 + 0.20, 20.39], [A1 + 0.27, 20.42], [A1 + 0.27, 20.58], [A1 + 0.23, 20.64], [a - 0.02, F], [0.01, F]]), 8, TAN);
  prism(M, 0, 0, oct([[0.01, 22.98], [a - 0.1, 22.99]]).reverse(), 8, { c: mulc(TANDK.c, 0.5), e: TANDK.e }); // boarded ceiling
  const ys = 22.12, hw = 0.355, op = lancet(0, hw, 21.30, ys, 0.66, n), tip = 24.32, val = 23.22, X = w + 0.05;
  for (let k = 0; k < 8; k++) { const g = new Geo(), wall = [[-w, F], [w, F], [w, val], [0, tip - 0.14], [-w, val]], big = lancet(0, hw + 0.075, F + 0.05, ys, 0.78, n);
    if (lod) { slab(g, wall, [op], a, TAN.c); slab(g, wall, [op], a - 0.16, mulc(TAN.c, 0.6), 0, 0, true); }
    else { plate(g, wall, [big], a - 0.10, 0.10, TAN, 0); g.sweep(big, [[-0.075, a - 0.13], [-0.06, a - 0.09], [-0.03, a - 0.055], [-0.012, a - 0.012], [0.01, a + 0.012], [0.045, a + 0.022], [0.06, a]], TAN, {}); // arch and its moulding
      const cusp = [...lobed(lancet(0, hw - 0.01, ys - 0.30, ys, 0.62, 10), 5, 0.10).filter(([, y]) => y > ys - 0.29)], hole2 = [[hw - 0.01, 21.30], ...cusp, [-hw + 0.01, 21.30]]; plate(g, [...lancet(0, hw + 0.07, F + 0.02, ys, 0.76, n)], [hole2, foil(-0.185, 21.01, 0.155, 4, 5, 0), foil(0.185, 21.01, 0.155, 4, 5, 0)], a - 0.17, 0.055, TAN, 0.008); // cusped head and pierced parapet in one sheet
      g.box(-hw - 0.05, hw + 0.05, 21.20, 21.28, a - 0.19, a - 0.06, TAN, 0.015); g.box(-hw - 0.05, hw + 0.05, F, F + 0.07, a - 0.19, a - 0.05, TAN, 0.012);
      g.sweep([[w * 0.80, val + 0.02], [0, tip - 0.36], [-w * 0.80, val + 0.02]], [[-0.018, a], [-0.012, a + 0.02], [0.012, a + 0.02], [0.018, a]], TAN, {}); }
    // gablet: a moulded coping, its little roof running back into the spire
    g.sweep([[X, val - 0.03], [0, tip], [-X, val - 0.03]], lod ? [[-0.12, a], [-0.06, a + 0.13], [0.03, a + 0.13], [0.03, 0.72]] : [[-0.13, a - 0.01], [-0.12, a + 0.03], [-0.07, a + 0.06], [-0.055, a + 0.115], [0.02, a + 0.135], [0.035, a + 0.12], [0.035, 0.72]], TAN, { caps: true });
    M.merge(g, T(0, 0, 0, k * Math.PI / 4));
    // colonnette on the corner, with base, leafy bell and abacus
    const t = (k + 0.5) * Math.PI / 4, r = R8(a) + 0.015, x = Math.sin(t) * r, z = Math.cos(t) * r, sg = lod ? 5 : 10; lathe(M, x, z, lod ? [[0.075, F], [0.075, 21.95], [0.15, 22.14], [0.01, 22.2]] : [[0.115, F], [0.115, F + 0.10], [0.095, F + 0.13], [0.10, F + 0.17], [0.068, F + 0.21], [0.062, 21.86], [0.085, 21.875], [0.085, 21.905], [0.066, 21.92], [0.075, 22.0], [0.125, 22.09], [0.115, 22.105]], TAN, sg);
    if (!lod) { const q = new Geo(); q.box(-0.145, 0.145, 22.10, 22.17, -0.16, 0.145, TAN, 0.012); for (let i = -2; i <= 2; i++) { const b = i * 0.7, P = (rr, y, s) => [Math.sin(b + s) * rr, y, Math.cos(b + s) * rr]; q.quad(P(0.07, 21.93, -0.25), P(0.07, 21.93, 0.25), P(0.135, 22.05, 0.22), P(0.135, 22.05, -0.22), TAN); q.quad(P(0.135, 22.05, -0.22), P(0.135, 22.05, 0.22), P(0.15, 22.01, 0.1), P(0.15, 22.01, -0.1), TANDK); } M.merge(q, T(x, 0, z, t)); } }
}

const SP = (y) => 1.17 - (y - 23.15) * 0.1165; // apothem of the spire at height y
function spire(K, lod) {
  const M = K.metal, y0 = 23.0, y1 = 30.05, cuts = [y0, 26.9, y1], sl = Math.hypot(1, 0.1165);
  for (let k = 0; k < 8; k++) { const m = T(0, 0, 0, k * Math.PI / 4), g = new Geo(); for (let i = 0; i < 2; i++) { const a = cuts[i], b = cuts[i + 1], p = (y, s) => [s * SP(y) * K8, y, SP(y)], v = (y) => 0.02 + (y - a) * sl * 0.222, off = k * 0.37 + i * 0.21; g.quad(p(a, -1), p(a, 1), p(b, 1), p(b, -1), { c: [1, 1, 1], u: [[off - SP(a) * K8 * 0.222, v(a)], [off + SP(a) * K8 * 0.222, v(a)], [off + SP(b) * K8 * 0.222, v(b)], [off - SP(b) * K8 * 0.222, v(b)]] }); } K.slate.merge(g, m);
    const t = (k + 0.5) * Math.PI / 4, q = (y) => [Math.sin(t) * (R8(SP(y)) + 0.008), y, Math.cos(t) * (R8(SP(y)) + 0.008)]; M.tube([q(y0), q(y1)], 0.042, TAN, lod ? 4 : 6); }
  // flared cap, neck with a collar, leaves and spike
  prism(M, 0, 0, oct([[0.33, 29.98], [0.40, 30.0], [0.45, 30.05], [0.45, 30.15], [0.41, 30.20], [0.31, 30.42], [0.235, 30.72], [0.215, 30.74], [0.145, 31.42], [0.15, 31.46], [0.235, 31.50], [0.245, 31.60], [0.15, 31.66], [0.085, 31.70], [0.065, 31.74]]), 8, TAN); finial(M, 0, 31.70, 0, 1.28, TAN, lod);
}

export function turrets(lod = 0) {
  const E = { brick: new Geo(), stone: new Geo(), metal: new Geo(), slate: new Geo() }; shaft(E, lod); lantern(E, lod); spire(E, lod); for (let e = 0; e < E.metal.e.length; e += 4) if (E.metal.e[e] === 0 && E.metal.e[e + 1] === 0) E.metal.e[e + 1] = 0.7;
  const out = {}; for (const [k, g] of Object.entries(E)) { const q = (out[k] = new Geo()), m = T(AXIS[0], 0, AXIS[1]); q.merge(g, m); flipInto(q, g, new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m), true); } return out;
}
void circle; void VOID;
