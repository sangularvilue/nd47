// The square before the Rockne Gate: two low curved brick walls with thick caps, pedestals with five-lantern bronze lamp posts, slatted benches, and
// pale concrete round a dark ring of brick. The bays follow the mapped edge of the square, lamp height and places the lidar; the rest is read off photographs by eye.
// Assumed: how many benches there are and where exactly they stand, and where in the square the ring lies.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { Mesh3 } from './bowl.js';
import { sweep, tube } from './wall.js';
import { claim } from '../walks.js';
import { inPoly } from '../../geo.js';

// mapped edge of the square; the campus walks leave the ground inside it to this file
export const EDGE = [[451.4, -375.1], [451.4, -370.5], [450.2, -369.0], [449.7, -366.5], [449.6, -365.0], [450.6, -364.2], [451.7, -363.3], [452.3, -362.3], [453.3, -360.5], [453.4, -358.8], [452.9, -357.0], [451.9, -355.0], [450.5, -353.6], [449.5, -353.4], [449.4, -349.3], [420.5, -350.7], [420.5, -354.4], [418.3, -354.5], [417.5, -356.6], [416.9, -359.5], [416.9, -361.6], [417.4, -363.4], [418.2, -365.0], [419.0, -366.2], [420.5, -366.4], [420.5, -368.0], [420.7, -369.7], [419.1, -370.9], [419.3, -375.4], [420.9, -375.4], [420.9, -380.1], [427.7, -379.9], [438.5, -379.6], [450.0, -379.7], [449.8, -375.1]];
claim(EDGE);

const TAU = Math.PI * 2, up = [0, 1, 0];
const BAYS = [{ c: [423.7, -360.4], R: 6.9, a: Math.PI, w: 1.02 }, { c: [446.0, -359.9], R: 7.45, a: 0, w: 1.0 }]; // centre, radius, middle direction, half angle

export function buildPlaza({ lite }) {
  const S = () => { const m = new Mesh3(); m.soft = (a, b, c, d, na, nb, nc, nd, hint, col, uv) => { m.quad(a, b, c, d, hint, col, uv); const k = m.n.length - 12; [na, nb, nc, nd].forEach((v, i) => { for (let j = 0; j < 3; j++) m.n[k + i * 3 + j] = v[j]; }); }; return m; };
  const brick = S(), cap = S(), conc = S(), bronze = S(), silver = S(), glass = S(), core = S(), wood = S(), band = S(), field = S(), pale = S(), colliders = [], g = (x, y) => TER.h(x, y);
  // ---- lamp post: octagonal shaft on a flared foot, one lantern on top and four on arms
  const ringed = (M, x, y, prof, n = 8, tw = Math.PI / 8) => { for (let j = 0; j + 1 < prof.length; j++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1]; for (let i = 0; i < n; i++) { const a = tw + i / n * TAU, b = tw + (i + 1) / n * TAU, m = (a + b) / 2, l = Math.hypot(h1 - h0, r1 - r0) || 1, P = (t, r, h) => [x + Math.cos(t) * r, h, -(y + Math.sin(t) * r)]; M.quad(P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), [Math.cos(m) * (h1 - h0) / l, (r0 - r1) / l, -Math.sin(m) * (h1 - h0) / l], 1, [0, 0, 1, 0, 1, 1, 0, 1]); } } };
  const lantern = (x, y, h) => { // eight tapering panes of ribbed glass between silver straps that curl out at both ends, a stepped cup below, a hipped roof with a spire
    ringed(silver, x, y, [[0.03, h - 0.16], [0.052, h - 0.13], [0.052, h - 0.03], [0.078, h - 0.02], [0.078, h + 0.03], [0.1, h + 0.045], [0.112, h + 0.08], [0.1, h + 0.085]]); ringed(glass, x, y, [[0.092, h + 0.08], [0.146, h + 0.43]]); ringed(silver, x, y, [[0.146, h + 0.415], [0.168, h + 0.42], [0.172, h + 0.455], [0.15, h + 0.462], [0.085, h + 0.535], [0.05, h + 0.55], [0.05, h + 0.575], [0.026, h + 0.585], [0.018, h + 0.615], [0.031, h + 0.635], [0.018, h + 0.66], [0.001, h + 0.79]]);
    ringed(silver, x, y, [[0.03, h + 0.09], [0.03, h + 0.16]]); ringed(core, x, y, [[0.03, h + 0.16], [0.045, h + 0.2], [0.045, h + 0.33], [0.02, h + 0.37]]);
    for (let i = 0; i < 8; i++) { const t = Math.PI / 8 + i / 8 * TAU, P = (r, q) => [x + Math.cos(t) * r, h + q, -(y + Math.sin(t) * r)], C = lite ? [[0.104, 0.06], [0.156, 0.45]] : [[0.142, 0.035], [0.13, 0.03], [0.112, 0.06], [0.158, 0.41], [0.172, 0.47], [0.19, 0.515], [0.212, 0.535]]; for (let k = 0; k + 1 < C.length; k++) silver.beam(P(...C[k]), P(...C[k + 1]), k > 3 ? 0.012 : 0.02, 1, k > 3 ? 0.012 : 0.014); }
    if (!lite) for (const [q, r] of [[0.14, 0.104], [0.37, 0.14]]) for (let i = 0; i < 8; i++) { const P = (k) => { const t = Math.PI / 8 + k / 8 * TAU; return [x + Math.cos(t) * r, h + q, -(y + Math.sin(t) * r)]; }; silver.beam(P(i), P(i + 1), 0.01); } };
  const lamp = (x, y, h) => {
    ringed(bronze, x, y, [[0.235, h], [0.235, h + 0.1], [0.21, h + 0.13], [0.16, h + 0.28], [0.125, h + 0.48], [0.105, h + 0.75], [0.078, h + 2.5], [0.06, h + 2.95]]);
    for (let k = 0; k < 4; k++) { const t = Math.PI / 4 + k * Math.PI / 2, A = (r, q) => [x + Math.cos(t) * r, h + q, -(y + Math.sin(t) * r)], C = [[0.06, 2.22], [0.12, 2.34], [0.22, 2.42], [0.33, 2.45], [0.42, 2.45]], X = x + Math.cos(t) * 0.42, Y = y + Math.sin(t) * 0.42; for (let i = 0; i + 1 < C.length; i++) { tube(bronze, A(...C[i]), A(...C[i + 1]), 0.036 - i * 0.004, 0.032 - i * 0.004, lite ? 5 : 8); tube(bronze, A(C[i + 1][0], C[i + 1][1] - 0.012), A(C[i + 1][0], C[i + 1][1] + 0.012), 0.03, 0.03, 6); } ringed(bronze, X, Y, [[0, h + 2.12], [0.03, h + 2.3], [0.012, h + 2.34], [0.034, h + 2.4], [0.034, h + 2.5], [0.02, h + 2.52]]); lantern(X, Y, h + 2.6); }
    lantern(x, y, h + 3.03);
  };
  const box = (x, y, w) => [[x - w, y - w], [x + w, y - w], [x + w, y + w], [x - w, y + w]];
  const pedestal = (x, y) => { const h = Math.min(...box(x, y, 0.7).map((p) => g(...p))) - 0.1, G = g(x, y), t = G + 1.02; sweep(brick, box(x, y, 0.66), [[0, h], [0, G + 0.76]], { closed: true, base: 0 }); sweep(cap, box(x, y, 0.66), [[-0.05, G + 0.74], [0.075, G + 0.745], [0.075, t - 0.02], [0.05, t], [-0.3, t]], { closed: true, base: 0, r: 0.015 }); cap.quad([x - 0.4, t, -y - 0.4], [x + 0.4, t, -y - 0.4], [x + 0.4, t, -y + 0.4], [x - 0.4, t, -y + 0.4], up); lamp(x, y, t); colliders.push({ o: box(x, y, 0.74) }); };
  const bench = (x, y, t) => { // slats on iron ends, looking along t
    const G = g(x, y), f = [Math.cos(t), Math.sin(t)], P = (s, d, h) => [x - f[1] * s + f[0] * d, G + h, -(y + f[0] * s + f[1] * d)], bar = (s0, s1, d, h, w, k) => wood.beam(P(s0, d, h), P(s1, d, h), w, 1, k);
    for (let i = 0; i < 6; i++) bar(-0.92, 0.92, 0.24 - i * 0.082, 0.44 - 0.012 * Math.abs(i - 2.5), 0.062, 0.03); for (let i = 0; i < 5; i++) bar(-0.92, 0.92, -0.235 - i * 0.028, 0.53 + i * 0.085, 0.028, 0.062);
    for (const s of [-0.84, 0, 0.84]) { bronze.beam(P(s, 0.24, 0), P(s, 0.22, 0.42), 0.045); bronze.beam(P(s, -0.26, 0), P(s, -0.22, 0.42), 0.045); bronze.beam(P(s, 0.25, 0.4), P(s, -0.24, 0.4), 0.04); bronze.beam(P(s, -0.235, 0.4), P(s, -0.375, 0.9), 0.04); } for (const s of [-0.88, 0.88]) { bronze.beam(P(s, 0.22, 0.42), P(s, 0.22, 0.64), 0.035); bronze.beam(P(s, 0.26, 0.65), P(s, -0.3, 0.66), 0.045); }
    colliders.push({ o: [[-0.95, 0.28], [0.95, 0.28], [0.95, -0.4], [-0.95, -0.4]].map(([s, d]) => { const p = P(s, d, 0); return [p[0], -p[2]]; }) });
  };
  for (const { c, R, a, w } of BAYS) {
    const at = (t, r) => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r], n = lite ? 12 : 24, e = 0.62 / R, path = Array.from({ length: n + 1 }, (_, i) => at(a - w + e + (2 * w - 2 * e) * i / n, R)), G = Math.min(...path.map((p) => g(...p))), T = Math.max(...path.map((p) => g(...p)));
    sweep(brick, path, [[0.2, G - 0.1], [0.2, T + 0.42]], { base: 0, caps: false }); sweep(brick, path.slice().reverse(), [[0.2, G - 0.1], [0.2, T + 0.42]], { base: 0, caps: false }); sweep(cap, path, [[0, T + 0.4], [0.27, T + 0.42], [0.27, T + 0.54], [0.2, T + 0.58], [-0.2, T + 0.58], [-0.27, T + 0.54], [-0.27, T + 0.42], [0, T + 0.4]], { base: 0, r: 0.02, caps: false });
    for (let i = 0; i < n; i += 3) { const t0 = a - w + (2 * w) * i / n, t1 = a - w + (2 * w) * Math.min(n, i + 3) / n; colliders.push({ o: [at(t0, R + 0.27), at(t1, R + 0.27), at(t1, R - 0.27), at(t0, R - 0.27)] }); }
    for (const s of [-1, 1]) pedestal(...at(a + s * w, R)); for (const s of [-0.45, 0.45]) bench(...at(a + s, R - 1.05), a + s + Math.PI);
  }
  // ---- pale concrete round a dark ring of brick on the axis of the square, saw cuts in it
  const C = [435.2, -361], RI = 3.15, RO = 3.65, lift = 0.048, N = lite ? 32 : 64, inside = (x, y) => inPoly([x, y], EDGE);
  const at = (t, r, dh = 0) => { const x = C[0] + Math.cos(t) * r, y = C[1] + Math.sin(t) * r; return [x, g(x, y) + lift + dh, -y]; };
  { const hole = Array.from({ length: N }, (_, i) => new THREE.Vector2(C[0] + Math.cos(i / N * TAU) * RO, C[1] + Math.sin(i / N * TAU) * RO)), rim = EDGE.map((p) => new THREE.Vector2(...p)), all = [...rim, ...hole];
    const lay = (a, b, c) => { const d = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], m = Math.max(...d); if (m > 1.5) { const [p, q, o] = d[0] === m ? [a, b, c] : d[1] === m ? [b, c, a] : [c, a, b], h = p.clone().lerp(q, 0.5); lay(p, h, o); lay(h, q, o); return; } const Q = [a, b, c, c].map((p) => [p.x, g(p.x, p.y) + lift, -p.y]); conc.quad(...Q, up, 1, Q.flatMap((p) => [p[0], -p[2]])); conc.i.length -= 3; }; // follows the ground in pieces of a metre and a half at most, or the campus ground shows through
    for (const t of THREE.ShapeUtils.triangulateShape(rim, [hole])) lay(...t.map((i) => all[i])); }
  const ring = (M, r0, r1, dh = 0, k = 1, n = N) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, Q = [at(a, r0, dh), at(b, r0, dh), at(b, r1, dh), at(a, r1, dh)]; if (!inside(C[0] + Math.cos(m) * r1, C[1] + Math.sin(m) * r1)) continue; M.quad(...Q, up, k, M === band ? [a * r0, r0, b * r0, r0, b * r0, r1, a * r0, r1].map((v) => v / 1.6) : Q.flatMap((p) => [p[0], -p[2]])); } };
  ring(band, RI, RO, 0.002); for (const r of [4.55, 8.6]) ring(conc, r, r + 0.014, 0.003, 0.28, N * 2);
  for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * TAU, w = 0.007; for (let r = 4.56; r < 26; r += 1.5) { const a = r, b = r + 1.5; if (!inside(C[0] + Math.cos(t) * b, C[1] + Math.sin(t) * b)) break; conc.quad(at(t - w / a, a, 0.003), at(t + w / a, a, 0.003), at(t + w / b, b, 0.003), at(t - w / b, b, 0.003), up, 0.28); } }
  // inside the ring: brick pavers laid in rounds, eight pale spokes and a hub
  { const N2 = lite ? 32 : 64, R = [0.55, 1.2, 1.85, 2.5, RI]; for (let i = 0; i < N2; i++) { const a = i / N2 * TAU, b = (i + 1) / N2 * TAU; for (let j = 0; j + 1 < R.length; j++) { const m = (R[j] + R[j + 1]) / 2, k = 0.92 + 0.16 * (((i >> 3) * 5 + j * 3) % 7) / 6; field.quad(at(a, R[j]), at(b, R[j]), at(b, R[j + 1]), at(a, R[j + 1]), up, k, [a * m, R[j], b * m, R[j], b * m, R[j + 1], a * m, R[j + 1]].map((v) => v / 1.6)); } pale.quad(at(a, 0, 0.002), at(b, 0.0001, 0.002), at(b, 0.55, 0.002), at(a, 0.55, 0.002), up, 1); }
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, w = 0.1; pale.quad(at(t - w / 0.5, 0.5, 0.003), at(t + w / 0.5, 0.5, 0.003), at(t + w / RI, RI, 0.003), at(t - w / RI, RI, 0.003), up, 1); } }
  return {
    colliders,
    group(mm, M) {
      const G = new THREE.Group(); G.name = 'rockne-plaza'; brick.u = brick.u.map((v) => v / 1.6);
      const flat = (m) => { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3; return m; }, add = (q, m, cast = true) => { const o = q.mesh(m, cast); if (o) G.add(o); };
      add(brick, mm.brick); add(cap, mm.cap); add(conc, flat(mm.conc), false); add(band, flat(mm.pave), false); add(field, flat(mm.field), false); add(pale, flat(mm.pale), false);
      add(bronze, M(new THREE.MeshStandardMaterial({ color: 0x3b312a, metalness: 0.45, roughness: 0.5, vertexColors: true, side: THREE.DoubleSide }))); add(silver, M(new THREE.MeshStandardMaterial({ color: 0xc4c9cc, metalness: 0.9, roughness: 0.27, vertexColors: true, side: THREE.DoubleSide })));
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { const v = Math.round(128 + 90 * Math.sin(i / 64 * TAU * 6)); g.fillStyle = `rgb(${v},128,235)`; g.fillRect(i, 0, 1, 64); } const nt = new THREE.CanvasTexture(c); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 4; // ribs
      add(glass, M(new THREE.MeshStandardMaterial({ color: 0xc9d0cf, roughness: 0.16, metalness: 0.1, normalMap: nt, normalScale: new THREE.Vector2(0.7, 0.7), transparent: true, opacity: 0.62, emissive: 0xffe2b0, emissiveIntensity: 0.05, depthWrite: false, side: THREE.DoubleSide })), false); add(core, M(new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.5, emissive: 0xffdca4, emissiveIntensity: 0.9 })), false); add(wood, M(new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.62, vertexColors: true })));
      return G;
    },
  };
}
