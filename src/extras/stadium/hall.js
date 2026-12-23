// Under the stands: the ground-level concourse between the back of the brick arcade and the lowest rows, its vomitories, and where one can walk.
// Its size follows the lidar bowl above it; the fit-out (columns, stalls, lamps, signs) is a plain reading of a 1930 concrete stadium, not a survey.
import * as THREE from 'three';
import { centroid, rayRing } from '../../geo.js';
import { patch } from '../../materials.js';
import { TER } from '../../terrain.js';
import { Mesh3, runs, steps, WALK, TOP, HOOD, TUN } from './bowl.js';

const TAU = Math.PI * 2, up = [0, 1, 0], down = [0, -1, 0], wrap = (t) => ((t % TAU) + TAU) % TAU, off = (a, b) => wrap(a - b + Math.PI) - Math.PI;
export const HALL = 1.75, CEIL = 8.3; // concourse floor, underside of the slab above it
export const inner = (B, t) => B.r(t, 5.3); // block wall that closes the wedge under the lowest rows

// The bays of the exterior arcade, by the same rule as arcade() in landmarks.js
export function arcadeBays(b) {
  const c = centroid(b.hl[0] || b.o), N = 180, ro = []; for (let i = 0; i <= N; i++) ro.push(rayRing(c, i / N * TAU, b.o));
  const Q = (i, d = 0) => [c[0] + Math.cos(i / N * TAU) * (ro[i] - d), c[1] + Math.sin(i / N * TAU) * (ro[i] - d)], arc = [0]; for (let i = 0; i < N; i++) { const p = Q(i), q = Q(i + 1); arc.push(arc[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const n = Math.round(arc[N] / 8), bw = arc[N] / n;
  const at = (s, d = 0) => { s = Math.min(arc[N] - 1e-6, Math.max(0, s)); let i = 0; while (arc[i + 1] < s) i++; const f = (s - arc[i]) / (arc[i + 1] - arc[i]), p = Q(i, d), q = Q(i + 1, d); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  const find = (x, y) => { const u = wrap(Math.atan2(y - c[1], x - c[0])) / TAU * N, i = Math.min(N - 1, Math.floor(u)), f = u - i; return [arc[i] + (arc[i + 1] - arc[i]) * f, ro[i] + (ro[i + 1] - ro[i]) * f - Math.hypot(x - c[0], y - c[1])]; };
  return { n, bw, at, find, way: (k) => { const r = ((k * 7919) % 97) / 97; return r >= 0.42 && r < 0.72; } };
}

// painted block walls and worn concrete, lit by their own lamps (the light is in the vertex colours). flat: courses follow uv in metres / 2.4
export function paintedBlock(flat = false) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), flat ? 'hallLit' : 'tunLit', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp, vTn; varying vec2 vTu;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTp = position; vTn = normal; vTu = uv * 2.4;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vTp, vTn; varying vec2 vTu; float th(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th(i), th(i + vec2(1., 0.)), f.x), mix(th(i + vec2(0., 1.)), th(i + vec2(1., 1.)), f.x), f.y); } float tRgh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 tw = ${flat ? 'vTu' : 'vec2(abs(vTn.x) > .5 ? vTp.z : vTp.x, vTp.y)'};
        tRgh = .6; if (abs(vTn.y) > .7) { vec2 g = ${flat ? 'abs(fract(vTp.xz / 4.) - .5)' : 'vec2(abs(fract(vTp.z / 3.) - .5))'}; float a = tn(vTp.xz * 1.3) * .5 + tn(vTp.xz * 5.) * .3 + tn(vTp.xz * 22.) * .2, j = smoothstep(.0, .02, max(g.x, g.y) - .488); diffuseColor.rgb *= mix(.62, 1.22, a) * (1. - .55 * j) * (.93 + .14 * th(floor(vTp.xz * 260.))); tRgh = vTn.y > 0. ? mix(.22, .7, smoothstep(.3, .62, a)) : .9; }
        else { vec2 q = tw / vec2(.4, .2); q.x += .5 * mod(floor(q.y), 2.); vec2 f = min(fract(q), 1. - fract(q)) * vec2(.4, .2); float d = min(f.x, f.y), aa = fwidth(tw.y) + fwidth(tw.x), jt = (1. - smoothstep(.004, .006 + aa, d)) / (1. + aa * 60.); // painted block
          diffuseColor.rgb *= (1. - .42 * jt) * (.93 + .1 * th(floor(q))) * mix(.8, 1.06, tn(tw * vec2(.6, 1.6)) * .6 + tn(tw * 7.) * .4); tRgh = .42 + .3 * jt; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRgh;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.62, .56, .47);');
  });
}

export function buildHall(B, A, { gate, axis, ramp, yEnd, yMouth, lite }) {
  const { cx, cy, P, r, vom } = B, m = new Mesh3(), lamp = new Mesh3(), stall = new Mesh3(), sign = new Mesh3(), segs = [], people = [], N = lite ? 144 : 240, NAVY = [0.045, 0.065, 0.13], WHITE = 0.62;
  const X0 = TUN.half + 0.12, [gs] = A.find(gate[0], gate[1] + 0.01), k0 = Math.floor(gs / A.bw);
  const depth = (t, d) => { let q = 118; for (let i = 0; i < 6; i++) q += A.find(cx + Math.cos(t) * q, cy + Math.sin(t) * q)[1] - d; return q; };
  // the arcade room is whole only along the north side; elsewhere the wings and the rim cut into it
  const north = (t) => t > 1.14 && t < 2.11, Rw = (() => { const M = 720, a = Array.from({ length: M + 1 }, (_, i) => { const t = i / M * TAU; return north(t) ? depth(t, 9.65) : B.rim(t)[0] + 0.45; }); return (t) => { const f = wrap(t) / TAU * M, i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); }; })();
  const ang = (k, d) => { const p = A.at((k + 0.5) * A.bw, d); return Math.atan2(p[1] - cy, p[0] - cx); }, bays = []; for (let k = 0; k < A.n; k++) { const t = wrap(ang(k, 0)); if (t > 1.17 && t < 2.08) bays.push(k); }
  const ports = bays.filter((k) => k !== k0 && (A.way(k) || Math.abs(k - k0) === 1)), portA = ports.map((k) => wrap(ang(k, 9.65)));
  const low = vom.filter((v) => v.l === 0), radii = (t) => [inner(B, t) + 4, r(t, 14.5) - 3, Rw(t) - 3];
  const L = (t, q) => { let s = 0; for (const a of radii(t)) s = Math.max(s, Math.exp(-(((q - a) / 5) ** 2))); return 0.42 + 0.5 * s * (0.8 + 0.2 * Math.cos(t * 96)); };
  // points of the hall never enter the tunnel, which crosses it
  const pt = (t, q, h, side) => { const p = P(t, q, h), a = axis(-p[2]); if (Math.sin(t) > 0.9 && Math.abs(p[0] - a) < X0) p[0] = a + side * X0; return p; };
  const mul = (c, k) => (typeof c === 'number' ? [c * k, c * k, c * k] : c.map((v) => v * k));
  const ring = (q0, h0, q1, h1, hint, col, { gaps = [], n = 1, lamps = true } = {}) => { for (const [a, b] of runs(gaps)) { const s = steps(a, b, N); for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < n; j++) {
    const t0 = s[i], t1 = s[i + 1], tm = (t0 + t1) / 2, sd = tm < Math.PI / 2 ? 1 : -1, f0 = j / n, f1 = (j + 1) / n, V = (t, f) => { const u0 = q0(t), v0 = h0(t); return pt(t, u0 + (q1(t) - u0) * f, v0 + (h1(t) - v0) * f, sd); };
    const a0 = V(t0, f0), a1 = V(t1, f0), b1 = V(t1, f1), b0 = V(t0, f1); if (Math.hypot(a0[0] - a1[0], a0[2] - a1[2]) + Math.hypot(b0[0] - b1[0], b0[2] - b1[2]) < 0.05) continue;
    const hn = hint === up || hint === down ? hint : [Math.cos(tm) * hint, 0, -Math.sin(tm) * hint], k = lamps ? [[t0, a0], [t1, a1], [t1, b1], [t0, b0]].map(([t, p]) => mul(col, L(t, Math.hypot(p[0] - cx, -p[2] - cy)) * (hint === down ? 0.8 : 1))) : col, R = q0(tm);
    m.quad(a0, a1, b1, b0, hn, k, hint === up || hint === down ? null : [t0 * R, a0[1], t1 * R, a1[1], t1 * R, b1[1], t0 * R, b0[1]].map((v) => v / 2.4)); } } };
  const K = (v) => () => v, ri = (t) => inner(B, t), rs = (t) => r(t, CEIL + 0.6), dado = (q, hint, top, gaps, sill) => { ring(q, K(HALL), q, K(HALL + 1.25), hint, NAVY, { gaps }); ring(q, K(HALL + 1.25), q, K(HALL + 1.33), hint, [0.5, 0.36, 0.1], { gaps }); ring(q, K(HALL + 1.33), q, K(sill), hint, WHITE, { gaps }); ring(q, K(sill), q, top, hint, WHITE, { n: 2 }); };
  ring(ri, K(HALL), (t) => Rw(t) + 0.2, K(HALL), up, 0.34, { n: 14 });
  ring(ri, K(4.7), rs, K(CEIL), down, 0.42, { n: 3 }); ring(rs, K(CEIL), (t) => Rw(t) + 0.2, K(CEIL), down, 0.42, { n: 10 });
  const vg = low.map((v) => [v.t, v.w * 0.985 / ri(v.t)]), pg = portA.map((t) => [t, 1.6 / Rw(t)]);
  dado(ri, 1, K(4.75), vg, 4.48); dado(Rw, -1, K(11.4), pg, HALL + 3.1);
  { const q0 = Rw(Math.PI / 2), s = runs([...pg, [Math.PI / 2 - (axis(cy + q0) - cx) / q0, TUN.half / q0]]); for (const [a, b] of s) { const q = steps(a, b, 120); for (let i = 0; i + 1 < q.length; i++) { const p = P(q[i], Rw(q[i]), 0), e = P(q[i + 1], Rw(q[i + 1]), 0); segs.push([[p[0], -p[2]], [e[0], -e[2]]]); } } }
  // walls of the tunnel box as they stand in the hall
  for (const s of [-1, 1]) for (let y = cy + ri(Math.PI / 2) - 0.2; y < cy + Rw(Math.PI / 2); y += 4) { const z = Math.min(y + 4, cy + Rw(Math.PI / 2) + 0.2), x = (q) => axis(q) + s * X0, w = (h0, h1, c) => m.quad([x(y), h0, -y], [x(z), h0, -z], [x(z), h1, -z], [x(y), h1, -y], [s, 0, 0], mul(c, 0.75), [y, h0, z, h0, z, h1, y, h1].map((v) => v / 2.4)); w(HALL, HALL + 1.25, NAVY); w(HALL + 1.25, HALL + 1.33, [0.5, 0.36, 0.1]); w(HALL + 1.33, Math.min(CEIL, 4.7 + (y - cy - ri(Math.PI / 2)) * 0.4 + 1.8), WHITE); }
  // vomitories: a ramp from the concourse to the row they open on, inside the wedge under the stands
  const box = (t, q, w, d, h0, h1, c, M = m) => { const p = P(t, q, h0); M.box(p, d, h1 - h0, w, t, c); };
  for (const v of low) { const a = v.out, b = ri(v.t), Q = (s, q, h) => P(v.t + s * v.w / q, q, h); m.quad(Q(-1, a, v.F), Q(1, a, v.F), Q(1, b, HALL), Q(-1, b, HALL), up, 0.24); m.quad(Q(-1, a, v.F + v.H - 0.12), Q(1, a, v.F + v.H - 0.12), Q(1, b, 4.48), Q(-1, b, 4.48), down, 0.3);
    for (const s of [-1, 1]) { const sd = [Math.sin(v.t) * s, 0, Math.cos(v.t) * s]; for (const [h0, h1, c] of [[0, 1.25, NAVY], [1.25, 1.33, [0.5, 0.36, 0.1]], [1.33, 2.5, WHITE]]) m.quad(Q(s, a, v.F + h0), Q(s, b, HALL + h0), Q(s, b, h1 === 2.5 ? 4.48 : HALL + h1), Q(s, a, v.F + (h1 === 2.5 ? 2.38 : h1)), sd, mul(c, 0.8), [a, h0, b, h0, b, h1, a, h1].map((q) => q / 2.4)); } }
  // columns, rakers, lamps
  const cols = [], M = 48; for (let i = 0; i < M; i++) { const t = (i + 0.5) / M * TAU, q1 = ri(t) + 6, q2 = r(t, 14.5) + 0.6, q3 = Rw(t) - 5.6; if (Math.abs(Math.cos(t) * 100) < 6 && t < Math.PI) continue;
    const hs = Math.min(CEIL, 4.7 + (CEIL - 4.7) * (q1 - ri(t)) / (rs(t) - ri(t))); for (const [q, h] of [[q1, hs - 0.5], [q2, CEIL], [q3, CEIL]]) { box(t, q, 0.7, 0.7, HALL, h, 0.42 * L(t, q)); box(t, q, 0.72, 0.72, HALL, HALL + 1.25, NAVY); cols.push([cx + Math.cos(t) * q, cy + Math.sin(t) * q, t]); if (q !== q1) { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [cx + Math.cos(t) * (q + a * 0.35) - Math.sin(t) * b * 0.35, cy + Math.sin(t) * (q + a * 0.35) + Math.cos(t) * b * 0.35]); c.forEach((p, j) => segs.push([p, c[(j + 1) % 4]])); } }
    m.beam(P(t, ri(t), 4.45), P(t, rs(t), CEIL - 0.25), 0.5, 0.26, 0.8); m.beam(P(t, rs(t), CEIL - 0.3), P(t, Rw(t), CEIL - 0.3), 0.5, 0.26, 0.7); }
  for (let i = 0; i < 96; i++) { const t = (i + 0.5) / 96 * TAU; if (Math.abs(Math.cos(t) * 100) < 5 && t < Math.PI) continue; radii(t).forEach((q, j) => { const h = j ? CEIL - 0.9 : Math.min(CEIL, 4.7 + (CEIL - 4.7) * 4 / (rs(t) - ri(t))) - 0.45; box(t, q, 2.2, 0.3, h + 0.05, h + 0.14, 0.3); box(t, q, 2.1, 0.12, h, h + 0.05, 1, lamp); }); }
  // blocks of stalls and washrooms down the middle of the hall, open on both sides, with a way through every third bay
  const D = TAU / M, hatch = [[0.75, 0.55, 0.12], [0.62, 0.6, 0.52], [0.1, 0.16, 0.34]]; let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const label = (t, q, dir, row, w, h, y) => { const c = P(t, q, y), T = [-Math.sin(t) * dir, 0, -Math.cos(t) * dir], V = (a, b) => [c[0] + T[0] * a * w / 2, y + b * h / 2, c[2] + T[2] * a * w / 2], v1 = 1 - row / 8, v0 = v1 - 1 / 8; sign.quad(V(-1, -1), V(1, -1), V(1, 1), V(-1, 1), [Math.cos(t) * dir, 0, -Math.sin(t) * dir], 1, [0, v0, 1, v0, 1, v1, 0, v1]); }; // text runs to the right of whoever faces it
  for (let i = 0; i < M; i += 3) { const t0 = (i + 0.72) * D, t1 = (i + 2.28) * D, tm = (t0 + t1) / 2; if (Math.abs(off(tm, Math.PI / 2)) < 0.17) continue; const qa = (t) => r(t, 14.5) + 1.2, qb = (t) => Rw(t) - 6.2; if (qb(tm) - qa(tm) < 3) continue;
    const n = 6, T = (j) => t0 + (t1 - t0) * j / n, C = [P(t0, qa(t0), 0), P(t1, qa(t1), 0), P(t1, qb(t1), 0), P(t0, qb(t0), 0)].map((p) => [p[0], -p[2]]); C.forEach((p, j) => segs.push([p, C[(j + 1) % 4]]));
    const wall = (a, b, ta, tb, hn) => { const l = Math.hypot(a[0] - b[0], a[2] - b[2]); for (const [h0, h1, c] of [[HALL, HALL + 1.25, NAVY], [HALL + 1.25, HALL + 1.33, [0.5, 0.36, 0.1]], [HALL + 1.33, CEIL, WHITE]]) m.quad([a[0], h0, a[2]], [b[0], h0, b[2]], [b[0], h1, b[2]], [a[0], h1, a[2]], hn, mul(c, 0.72), [ta, h0, ta + l, h0, ta + l, h1, ta, h1].map((v) => v / 2.4)); };
    // straight faces: chords between the ends, so that everything on them is flat
    for (const [q, dir] of [[qa, -1], [qb, 1]]) { const a = P(t0, q(t0), 0), b = P(t1, q(t1), 0), l = Math.hypot(b[0] - a[0], b[2] - a[2]), u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], hn = [Math.cos(tm) * dir, 0, -Math.sin(tm) * dir]; wall(a, b, 0, 0, hn);
      const no = [u[1], -u[0]], sg = no[0] * hn[0] + no[1] * hn[2] > 0 ? 1 : -1, F = (s, h, d) => [a[0] + u[0] * s + no[0] * sg * d, h, a[2] + u[1] * s + no[1] * sg * d], quad = (M2, s0, s1, h0, h1, d, c) => M2.quad(F(s0, h0, d), F(s1, h0, d), F(s1, h1, d), F(s0, h1, d), hn, c);
      const wash = (i / 3 + (dir > 0 ? 1 : 0)) % 3 === 2, ac = Math.atan2(-u[1], u[0]); if (wash) { for (const f of [0.3, 0.7]) { quad(stall, l * f - 0.7, l * f + 0.7, HALL, HALL + 2.3, 0.03, [0.10, 0.10, 0.10]); quad(stall, l * f - 1.3, l * f - 0.72, HALL + 1.5, HALL + 2.1, 0.03, [0.03, 0.05, 0.12]); } }
      else { const w = Math.min(5.2, l * 0.36); for (const f of [0.27, 0.73]) { const c = l * f; quad(stall, c - w / 2, c + w / 2, HALL + 1.08, HALL + 2.6, 0.03, [[0.5, 0.36, 0.2], [0.5, 0.36, 0.2], [1.3, 1.0, 0.62], [1.3, 1.0, 0.62]]); m.box(F(c, HALL + 0.98, 0.22), w + 0.4, 0.09, 0.5, ac, 0.5); for (let e = 0; e < 3; e++) quad(stall, c + (e - 1) * w / 3 - w / 7, c + (e - 1) * w / 3 + w / 7, HALL + 2.72, HALL + 3.3, 0.12, hatch[(e + i) % 3]); for (let e = 0; e < 5; e++) { const s = c + (rnd() - 0.5) * w * 0.9; quad(stall, s - 0.2, s + 0.2, HALL + 1.1, HALL + 1.35 + rnd() * 0.6, 0.05, [0.12 + rnd() * 0.2, 0.09, 0.06]); }
        for (let e = 0; e < 4; e++) { if (rnd() < 0.3) continue; const p = F(c + (rnd() - 0.5) * w * 0.8, HALL, 1 + e * 0.8 + rnd() * 0.3); people.push([p[0], HALL, p[2], Math.atan2(hn[0], hn[2]) + (rnd() - 0.5) * 0.7, 0, 0, -1]); } } }
      for (const e of wash ? [0.3, 0.7] : [0.27, 0.73]) { const p = F(l * e, HALL + 3.85, 0.06), w = 3.6, h = 0.45, row = wash ? 1 : 0, dirx = hn[2] * u[0] - hn[0] * u[1] > 0 ? 1 : -1, V = (x, y) => [p[0] + u[0] * dirx * x * w / 2, p[1] + y * h / 2, p[2] + u[1] * dirx * x * w / 2]; sign.quad(V(-1, -1), V(1, -1), V(1, 1), V(-1, 1), hn, 1, [0, 1 - (row + 1) / 8, 1, 1 - (row + 1) / 8, 1, 1 - row / 8, 0, 1 - row / 8]); } }
    for (const [t, s] of [[t0, -1], [t1, 1]]) wall(P(t, qa(t), 0), P(t, qb(t), 0), 0, 0, [-Math.sin(t) * s, 0, -Math.cos(t) * s]); }
  for (const v of low) label(v.t, ri(v.t) + 0.12, 1, 2, 2.4, 0.3, 4.6 - 0.02); for (const t of portA) { label(t, Rw(t) + 0.22, 1, 2, 3, 0.375, HALL + 3.4); label(t, Rw(t) - 0.12, -1, 3, 3, 0.375, HALL + 3.4); }
  // reveal of each portal, and people between the arcade and the vomitories
  for (const t of portA) for (const s of [-1, 1]) { const a = t + s * 1.6 / Rw(t); m.quad(P(a, Rw(t) - 0.05, HALL), P(a, Rw(t) + 0.2, HALL), P(a, Rw(t) + 0.2, HALL + 3.1), P(a, Rw(t) - 0.05, HALL + 3.1), [Math.sin(t) * s, 0, Math.cos(t) * s], 0.4); }
  for (let i = 0; i < 90; i++) { const t = rnd() * TAU, q = rnd() < 0.7 ? ri(t) + 8 + rnd() * 6 : Rw(t) - 4 + rnd() * 2; if (Math.abs(Math.cos(t) * 100) < 7 || Math.abs(off(t, 1.05)) < 0.03 || Math.abs(off(t, 2.09)) < 0.03) continue; const p = P(t, q, HALL), h = rnd() * TAU; people.push([p[0], HALL, p[2], h, 0, 0, -1]); if (rnd() < 0.6) people.push([p[0] - Math.sin(h) * 0.9, HALL, p[2] - Math.cos(h) * 0.9, h + Math.PI, 0, 0, -1]); }
  // ---- the arcade room itself: collision along the inner face of the brick, columns, the two ends; floor under the open gate bay
  const kA = bays[0] - 0, kB = bays.at(-1) + 1, S = (k) => k * A.bw;
  for (let s = S(kA); s < S(kB) - 0.01; s += A.bw / 2) { const p = A.at(s, 1.15), q = A.at(s + A.bw / 2, 1.15); let a = p, b = q; for (const e of [-1.7, 1.7]) { const x = gate[0] + e, f = (x - a[0]) / (b[0] - a[0]); if (f > 0 && f < 1) { const c = [x, a[1] + (b[1] - a[1]) * f]; if (Math.abs(a[0] - gate[0]) < 1.7) a = c; else b = c; } } if (Math.abs((a[0] + b[0]) / 2 - gate[0]) < 1.65) continue; segs.push([a, b]); }
  for (const k of [kA, kB]) { const a = A.at(S(k), 1.0), b = A.at(S(k), 9.8), n = [gate[0] - a[0], 0, 0], c = (h) => [[a[0], h, -a[1]], [b[0], h, -b[1]]]; segs.push([a, b]); for (const [h0, h1, col] of [[1.4, HALL + 1.25, NAVY], [HALL + 1.25, 10, WHITE]]) m.quad(c(h0)[0], c(h0)[1], c(h1)[1], c(h1)[0], n, mul(col, 0.5), [0, h0, 8.8, h0, 8.8, h1, 0, h1].map((v) => v / 2.4)); }
  for (let k = kA + 1; k < kB; k++) { if (k === k0 || k === k0 + 1) continue; const p = A.at(S(k), 5.4), c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [p[0] + i * 0.36, p[1] + j * 0.36]); c.forEach((q, j) => segs.push([q, c[(j + 1) % 4]])); }
  { const g = ramp(gate[1]) + 0.03, x0 = gate[0] - 4.5, x1 = gate[0] + 4.5, ya = -(gate[1] - 0.2), yb = -(yEnd - 1); for (const [a, b] of [[ya, -gate[1] + 1.2], [-gate[1] + 1.2, -yEnd]]) m.quad([gate[0] - TUN.half, ramp(-a) + 0.015, a], [gate[0] + TUN.half, ramp(-a) + 0.015, a], [gate[0] + TUN.half, ramp(-b) + 0.015, b], [gate[0] - TUN.half, ramp(-b) + 0.015, b], up, 0.2); for (const s of [-1, 1]) m.quad([gate[0] + s * TUN.half, g, ya], [gate[0] + s * 4.5, g, ya], [gate[0] + s * 4.5, g, yb], [gate[0] + s * TUN.half, g, yb], up, 0.2); m.quad([x0, 9.95, ya], [x1, 9.95, ya], [x1, 9.4, yb], [x0, 9.4, yb], down, 0.14); }
  const floorAt = (k) => { let h = 0.02; for (const d of [1, 4, 8]) for (const s of [0.1, 0.5, 0.9]) { const p = A.at((k + s) * A.bw, d); h = Math.max(h, TER.h(p[0], p[1]) - B.base + 0.05); } return B.base + Math.min(1.2, h); }, fl = new Map(bays.map((k) => [k, k === k0 ? ramp(gate[1]) + 0.03 : floorAt(k)]));

  // ---- walkable surfaces above the terrain. Two sheets: what one finds in the stands, and what one finds under them. A sheet that rises 1.2 m over the
  // floor is a wall for whoever stands on that floor and nothing at all for people in the rows above it, which plan-view walls cannot do.
  const pol = (x, y) => [Math.atan2(y - cy, x - cx), Math.hypot(x - cx, y - cy)], near = (t) => { let b = null, d = 1; for (const v of vom) { const e = Math.abs(off(t, v.t)); if (e < d) { d = e; b = v; } } return b; };
  const rows = B.rows.filter((R) => !R.tier), H0 = rows[0].h, rowAt = (t, q) => { let a = 0, b = rows.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (r(t, rows[c].h) <= q) a = c; else b = c - 1; } return rows[a]; };
  const stands = (x, y) => {
    const [t, q] = pol(x, y); if (q < B.wall(t) + 0.3 || q > r(t, 21.6)) return null; if (y > cy && Math.abs(x - TUN.x) < TUN.half && y < yMouth) return null;
    if (q < r(t, H0)) return H0; const w0 = r(t, 12.6), w1 = r(t, 14.5) - 0.05; if (q >= w0 && q < w1 - 0.35) return WALK;
    if (y > cy && Math.abs(x - TUN.x) < TUN.half + 0.3 && y < yMouth + 0.5) return HOOD + 1.7;
    const v = near(t), s = Math.abs(off(t, v.t)) * q, R = q < w0 ? rowAt(t, q) : null, h = R ? R.h : WALK;
    if (q > v.in && q < v.out && s < v.w - 0.3) return v.F; if (!R) return WALK + 1.1; if (q > v.in && q < v.out && s < v.w * 1.12 + 0.3) return h + 0.9;
    for (const a of B.lowA) if (Math.abs(off(t, a)) * q < 0.45 && B.reaches(a, h)) { const h1 = R.last ? WALK : R.h1, e = R.last ? w0 : r(t, R.h1), a0 = r(t, h); return h1 - h > 0.8 ? h + (h1 - h) * Math.min(1, (q - a0) / (e - a0 - 0.05)) : q > e - 0.36 ? (h + h1) / 2 : h; }
    return h + 0.9;
  };
  const under = (x, y) => {
    const [t, q] = pol(x, y); if (q < r(t, 3.35)) return null; const rw = Rw(t), v = near(t), s = Math.abs(off(t, v.t)) * q;
    if (v.l && q > v.out - 0.02 && q < v.out + 2.4 && s < v.w + 0.4) return s < v.w - 0.3 && q < v.out + 1.5 ? v.F : v.F + 1.2;
    if (y > cy + 50 && q < rw + 0.3) { const d = Math.abs(x - axis(y)); if (d < TUN.half - 0.35) return null; if (d < TUN.half) return ramp(y) + 1.2; if (d < TUN.half + 0.6) return HALL + 1.2; }
    if (q > rw) { if (!north(t)) return null; const [sa, d] = A.find(x, y); if (Math.abs(x - axis(y)) < TUN.half) return null; return d > 0.9 ? fl.get(Math.floor(sa / A.bw)) ?? null : null; }
    const a = ri(t); if (q < a + 0.35) { if (v.l === 0 && s < v.w - 0.3) return q < v.out ? null : v.F + (HALL - v.F) * Math.min(1, (q - v.out) / (a - v.out)); return HALL + 1.2; }
    if (q < a + 7) { const i = Math.round(wrap(t) / D - 0.5), c = (i + 0.5) * D; if (Math.abs(off(t, c)) * q < 0.65 && Math.abs(q - a - 6) < 0.65) return HALL + 1.2; }
    return HALL;
  };
  const inHall = (x, y) => { const [t, q] = pol(x, y); return q > ri(t) - 0.1 && q < Rw(t) && !(y > cy && Math.abs(x - axis(y)) < X0); };
  const signs = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#0c1c3c'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#e9e6da'; g.font = 'bold 84px "Liberation Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['FOOD & DRINKS', 'RESTROOMS', 'TO SEATS', 'EXIT', '', '', '', ''].forEach((s, i) => g.fillText(s, 512, i * 128 + 66)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  // one way in for the self-test and the README: north gate, arcade, portal, hall, vomitory, down to the front walk, along it, up the next aisle
  const xy = (t, q) => [cx + Math.cos(t) * q, cy + Math.sin(t) * q], v0 = low.filter((v) => Math.sin(v.t) > 0.5 && Math.cos(v.t) > 0).sort((a, b) => b.t - a.t)[0], k1 = ports.filter((k) => ang(k, 9) < Math.PI / 2).sort((a, b) => ang(b, 9) - ang(a, 9))[0], tp = ang(k1, 9.65), aisle = B.lowA.filter((a) => B.reaches(a, 12)).slice().sort((a, b) => Math.abs(off(a, v0.t)) - Math.abs(off(b, v0.t)))[0];
  const arc = (a, b, q) => { const n = Math.ceil(Math.abs(off(b, a)) / 0.05), o = []; for (let i = 1; i <= n; i++) { const t = a + off(b, a) * i / n; o.push(xy(t, q(t))); } return o; }, fw = (t) => r(t, H0) - 1.2;
  const deg = (t) => t / TAU * 360, tg = Math.round(v0.t / (3 * D)) * 3 * D, route = { aisle: deg(aisle), walkR: Array.from({ length: 61 }, (_, i) => r(aisle + i * TAU / 60, 13.4)), aisles: B.lowA.filter((a) => B.reaches(a, 12)).map((a) => [deg(a), fw(a), r(a, 13.4)]), portals: ports.length, voms: low.map((v) => [Math.round(v.t / TAU * 3600) / 10, v.in]), path: [A.at((k0 + 0.5) * A.bw, 3), A.at((k1 + 0.5) * A.bw, 3), xy(tp, Rw(tp) - 3), ...arc(tp, tg, (t) => Rw(t) - 3), xy(tg, ri(tg) + 10), ...arc(tg, v0.t, (t) => ri(t) + 10), xy(v0.t, ri(v0.t) + 2), xy(v0.t, v0.in)], up: [xy(v0.t, fw(v0.t)), ...arc(v0.t, aisle, fw), xy(aisle, r(aisle, 8)), xy(aisle, r(aisle, 13.4))] };
  return { route, m, lamp, stall, sign, signs, segs, people, ports, Rw, ri, stands, under, inHall };
}
