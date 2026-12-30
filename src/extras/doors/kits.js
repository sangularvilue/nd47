// The entrances themselves. kit(name, lod) -> { stone, wood, metal, glass } Geo objects in the local frame (x right, y up from the threshold, z out).
// lod 0: carved, for the last 40 m. lod 1: the same silhouette and shadow lines with a tenth of the triangles.
import * as THREE from 'three';
import { Geo, archPath, archAt, circle, foil, extrude } from './geo.js';

export const LIME = [0.50, 0.455, 0.37], STEP = [0.40, 0.375, 0.325], IRON = [0.022, 0.022, 0.024], BRONZE = [0.036, 0.029, 0.023], STEEL = [0.62, 0.61, 0.59], PAINT = [0.56, 0.53, 0.46], DARK = [0.012, 0.011, 0.01];
const OAK = [1, 1, 1], M_IRON = [0.25, 0.5, 0, 0], M_BRONZE = [0.75, 0.36, 0, 0], M_STEEL = [1, 0.27, 0, 0], M_PAINT = [0, 0.42, 0, 0], M_FLAT = [0, 0.95, 0, 0];
const iron = { c: IRON, e: M_IRON }, bronze = { c: BRONZE, e: M_BRONZE }, steel = { c: STEEL, e: M_STEEL }, paint = { c: PAINT, e: M_PAINT }, void_ = { c: DARK, e: M_FLAT }, glow = (k) => ({ c: [0.9, 0.62, 0.3], e: [0, 0.6, k, 0] });
const stone = { c: LIME, arris: 1.07 }, shade = (o, k) => ({ ...o, c: o.c.map((v) => v * k) });
const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cz + r * Math.sin(t)]; });
const hollow = (a, z, r, n) => arc(a, z + r, r, -90, 0, n);          // cavetto from (a, z) to (a + r, z + r)
const roll = (a, z, r, n) => arc(a + r, z + r, r, 205, 75, n);       // three-quarter bead whose outer edge touches (a, z)

// moulded string along the wall from x1 to x0 (profile: up, out)
const course = (g, x0, x1, y, prof, o = stone, L = 1.1) => g.sweep([[x1, y], [x0, y]], prof, o, { L, caps: true });
const STRING = (Z, p = 0.075) => [[-0.075, Z], [-0.07, Z + p * 0.35], ...arc(-0.03, Z + p * 0.35, 0.038, 180, 90, 3).map(([a, z]) => [a, z]), [0.0, Z + p], [0.018, Z + p * 0.96], [0.075, Z + 0.004]];
// weathering: a slope from (yb, zb) back up to (yt, zt)
function slope(g, x0, x1, yb, zb, yt, zt, o) { g.quad([x0, yb, zb], [x1, yb, zb], [x1, yt, zt], [x0, yt, zt], shade(o, 1.04)); g.quad([x0, yb, zt], [x0, yb, zb], [x0, yt, zt], [x0, yt, zt], o); g.quad([x1, yb, zb], [x1, yb, zt], [x1, yt, zt], [x1, yt, zt], o); }
function ashlar(x0, x1, y0, y1, H = 0.38, L = 0) { const e = (x, y) => (L ? [x / L, L, y / H, H] : [0.5, 9, y / H, H]); return [e(x0, y0), e(x1, y0), e(x1, y1), e(x0, y1)]; }

// shape with a pointed scroll end for a strap hinge, u from the knuckle to the tip
function strapShape(L, h) {
  const s = new THREE.Shape(), t = h * 0.42, a = L - 0.17; s.moveTo(0, -h); s.lineTo(a, -t);
  s.bezierCurveTo(a + 0.02, -0.05, a - 0.005, -0.085, a + 0.045, -0.088); s.bezierCurveTo(a + 0.078, -0.086, a + 0.075, -0.045, a + 0.05, -0.05); s.bezierCurveTo(a + 0.062, -0.068, a + 0.03, -0.068, a + 0.04, -t * 0.9);
  s.lineTo(a + 0.085, -t * 0.6); s.bezierCurveTo(a + 0.10, -0.036, a + 0.13, -0.03, L, 0); s.bezierCurveTo(a + 0.13, 0.03, a + 0.10, 0.036, a + 0.085, t * 0.6); s.lineTo(a + 0.04, t * 0.9);
  s.bezierCurveTo(a + 0.03, 0.068, a + 0.062, 0.068, a + 0.05, 0.05); s.bezierCurveTo(a + 0.075, 0.045, a + 0.078, 0.086, a + 0.045, 0.088); s.bezierCurveTo(a - 0.005, 0.085, a + 0.02, 0.05, a, t); s.lineTo(0, h); s.closePath(); return s;
}
const at = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
const dome = (g, x, y, z, r, o) => g.add(new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), o, at(x, y, z, 1, 1, 0.6));

function strap(g, x, y, z, dir, L) {
  g.add(extrude(strapShape(L, 0.034), 0.009, 0.0025, 1, 5), iron, at(x, y, z, dir)); g.tube([[x - dir * -0.004, y - 0.055, z + 0.012], [x + dir * 0.004, y + 0.055, z + 0.012]], 0.014, iron, 8);
  dome(g, x + dir * -0.0, y + 0.055, z + 0.012, 0.014, iron); for (const u of [0.05, 0.19, 0.33, L - 0.2, L - 0.05]) dome(g, x + dir * u, y, z + 0.009, 0.0115, iron);
}
function ring(g, x, y, z) {
  const s = new THREE.Shape(); for (let i = 0; i <= 32; i++) { const t = i / 32 * Math.PI * 2, r = 0.05 * (1 + 0.22 * Math.cos(4 * t)); i ? s.lineTo(Math.cos(t) * r, Math.sin(t) * r) : s.moveTo(r, 0); }
  g.add(extrude(s, 0.008, 0.002), iron, at(x, y, z)); dome(g, x, y + 0.012, z + 0.007, 0.018, iron);
  g.tube(circle(x, y - 0.052, 0.058, 20).map(([a, b], i) => [a, b, z + 0.017 + 0.012 * Math.max(0, (y - b) / 0.11)]), Array.from({ length: 20 }, (_, i) => 0.0062 + 0.0022 * Math.cos(i / 20 * Math.PI * 2 - Math.PI / 2) ** 2), iron, 7, true);
  const k = new THREE.Shape(); k.absarc(0, 0.055, 0.021, 0, Math.PI, false); k.absarc(0, -0.045, 0.021, Math.PI, Math.PI * 2, false); g.add(extrude(k, 0.006, 0.002), iron, at(x, y - 0.24, z)); g.add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 14).rotateX(Math.PI / 2), steel, at(x, y - 0.215, z + 0.008)); // lock
}
// six-sided lantern hung from a scrolled bracket; (x, y) is the bracket plate on a face at z
export function lantern(g, x, y, z, lod = 0) {
  const cz = z + 0.21, R = 0.085, H = 0.27, y0 = y - 0.40, P = (r, k, yy) => { const t = k / 6 * Math.PI * 2 + Math.PI / 6; return [x + Math.cos(t) * r, yy, cz + Math.sin(t) * r]; };
  for (let k = 0; k < 6; k++) { const a = P(R * 0.72, k + 1, y0), b = P(R * 0.72, k, y0), c = P(R, k, y0 + H), d = P(R, k + 1, y0 + H); g.quad(a, b, c, d, glow(0.85)); if (!lod) { g.tube([P(R * 0.75, k, y0), P(R * 1.03, k, y0 + H)], 0.0055, iron, 5); g.tube([P(R * 0.88, k, y0 + H * 0.52), P(R * 0.88, k + 1, y0 + H * 0.52)], 0.0035, iron, 4); } }
  for (const [r0, y00, r1, y1] of [[R * 0.35, y0 - 0.03, R * 0.82, y0], [R * 0.82, y0, R * 0.80, y0 + 0.012], [R * 1.22, y0 + H, R * 1.24, y0 + H + 0.016], [R * 1.24, y0 + H + 0.016, R * 0.55, y0 + H + 0.075], [R * 0.55, y0 + H + 0.075, R * 0.32, y0 + H + 0.085], [R * 0.32, y0 + H + 0.085, 0.004, y0 + H + 0.135]]) for (let k = 0; k < 6; k++) g.quad(P(r0, k + 1, y00), P(r0, k, y00), P(r1, k, y1), P(r1, k + 1, y1), iron);
  for (let k = 0; k < 6; k++) g.quad(P(R * 0.8, k + 1, y0 + H), P(R * 0.8, k, y0 + H), P(R * 1.22, k, y0 + H), P(R * 1.22, k + 1, y0 + H), iron);
  if (lod) { g.box(x - 0.012, x + 0.012, y - 0.02, y + 0.01, z, cz, iron); return; }
  g.box(x - 0.035, x + 0.035, y - 0.17, y + 0.09, z, z + 0.012, iron, 0.004);
  const S = []; for (let i = 0; i <= 14; i++) { const t = i / 14; S.push([x, y + 0.05 + 0.035 * Math.sin(t * Math.PI), z + 0.01 + (cz - z - 0.01) * t]); } S.push([x, y + 0.03, cz + 0.02], [x, y + 0.012, cz + 0.012], [x, y + 0.012, cz - 0.004]); g.tube(S, 0.008, iron, 6);
  const Q = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = -Math.PI * 0.5 + t * Math.PI * 2.1, r = 0.075 * (1 - t * 0.72); Q.push([x, y - 0.055 + Math.sin(a) * r * 0.95 - 0.02, z + 0.085 + Math.cos(a) * r * 0.9]); } Q.unshift([x, y - 0.15, z + 0.01]); g.tube(Q, 0.006, iron, 5);
  g.tube([[x, y + 0.02, cz], [x, y0 + H + 0.13, cz]], 0.004, iron, 5); g.tube(circle(0, 0, 0.012, 8).map(([a, b]) => [x + a, y0 + H + 0.145 + b, cz]), 0.003, iron, 4, true);
}

// vertical oak boards with a V at every joint, cut to the arch; hole = [x0, x1, y0, y1] lined up with board edges
function boards(K, x0, x1, n, top, z, y0, hole, lod) {
  const g = K.wood, w = (x1 - x0) / n, t = lod > 1 ? 0 : 0.0045 /* 2: the closed back of a leaf that opens */, cut = (a, b, ya, yb, i) => {
    const m = lod ? 2 : 4, u = (x, y) => [x + i * 0.37, y + (i * 7 % 5) * 0.23], c = (0.82 + (i * 31 % 7) * 0.05) * (i === 0 || i === n - 1 ? 0.92 : 1), o = { c: [c, c, c] };
    for (let k = 0; k < m; k++) { const p = a + t + (b - a - 2 * t) * k / m, q = a + t + (b - a - 2 * t) * (k + 1) / m, yp = yb ?? top(p), yq = yb ?? top(q); g.quad([p, ya, z], [q, ya, z], [q, yq, z], [p, yp, z], { ...o, u: [u(p, ya), u(q, ya), u(q, yq), u(p, yp)] }); }
    if (!lod) for (const [e, f, s] of [[a, a + t, 1], [b - t, b, 0]]) { const y = yb ?? Math.min(top(e), top(f)); g.quad([e, ya, z - s * t], [f, ya, z - (1 - s) * t], [f, y, z - (1 - s) * t], [e, y, z - s * t], { c: o.c.map((v) => v * 0.55), u: [u(e, ya), u(f, ya), u(f, y), u(e, y)] }); }
  };
  for (let i = 0; i < n; i++) { const a = x0 + w * i, b = a + w, mid = (a + b) / 2; if (hole && mid > hole[0] && mid < hole[1]) { cut(a, b, y0, hole[2], i); cut(a, b, hole[3], null, i); } else cut(a, b, y0, null, i); }
}
const rectPath = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];   // clockwise: "across" points inwards
function light(K, x0, x1, y0, y1, z, lod, pat = [2, 0.085, 0.12, 1]) {           // small leaded light in a moulded oak frame
  K.wood.sweep(rectPath(x0, x1, y0, y1), lod ? [[-0.03, z], [-0.03, z + 0.022], [0.02, z + 0.022], [0.02, z - 0.02]] : [[-0.035, z], [-0.035, z + 0.014], [-0.028, z + 0.022], [-0.006, z + 0.024], [0.006, z + 0.016], [0.012, z + 0.006], [0.018, z + 0.004], [0.018, z - 0.022]], { c: [0.8, 0.8, 0.8] }, { closed: true });
  K.glass.quad([x0 + 0.018, y0 + 0.018, z - 0.02], [x1 - 0.018, y0 + 0.018, z - 0.02], [x1 - 0.018, y1 - 0.018, z - 0.02], [x0 + 0.018, y1 - 0.018, z - 0.02], { c: [1, 1, 1], e: pat });
}

function gothic(grand, lod, open) {
  const K = { stone: new Geo(), wood: new Geo(), metal: new Geo(), glass: new Geo() }, S = K.stone, N = lod ? 1 : 1;
  const w = grand ? 1.05 : 0.62, ys = grand ? 1.98 : 1.92, rise = grand ? 0.68 : 0.56, Z = grand ? 0.46 : 0.30, seg = lod ? 5 : 14, path = archPath(w, -0.05, ys, rise, grand ? 0.4 : 0.25, grand ? 60 : 50, seg), top = (x) => archAt(path, Math.abs(x)), zd = 0.055;
  // jamb and arch mould in one sweep: plain reveal, bead, hollow, fillet, bead, hollow, face
  const f = Z - 0.05, prof = lod ? [[0, 0], [0, 0.13], [0.09, 0.17], [0.17, Z - 0.17], [0.30, Z], [0.33, Z], [0.33, f]]
    : grand ? [[0, 0], [0, 0.10], ...roll(0.004, 0.10, 0.026, 6), [0.052, 0.148], ...hollow(0.06, 0.155, 0.075, 5), [0.135, 0.245], [0.152, 0.245], ...roll(0.152, 0.25, 0.034, 7), [0.216, 0.31], ...hollow(0.222, 0.318, 0.066, 5), [0.288, Z - 0.035], ...arc(0.312, Z - 0.022, 0.022, 180, 90, 3), [0.33, Z], [0.336, Z - 0.008], [0.336, f]]
      : [[0, 0], [0, 0.09], ...roll(0.004, 0.09, 0.022, 5), [0.046, 0.132], ...hollow(0.052, 0.138, 0.085, 6), [0.137, 0.232], ...arc(0.165, Z - 0.03, 0.026, 180, 90, 3), [0.20, Z - 0.004], [0.206, f]];
  if (!grand) { const e = prof[prof.length - 1]; e[0] = 0.206; e[1] = f; }
  S.sweep(path, prof, stone, { L: 0.36, s0: 0.05 });
  const ex = prof[prof.length - 1][0], X = grand ? 1.5 : w + 0.46, cap = grand ? 3.25 : ys + rise + 0.42, E = archPath(w + ex, 0, ys, 0, 0.1, 10, 2) && path.map(([x, y], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); return i === 0 || i === path.length - 1 ? [x + Math.sign(x) * ex, y] : [x + ty / l * ex, y - tx / l * ex]; });
  // face of the frontispiece around the arch, in courses
  const fo = shade(stone, 0.97);
  for (const s of [1, -1]) { const a = s > 0 ? w + ex : -X, b = s > 0 ? X : -w - ex; S.quad([a, -1.3, f], [b, -1.3, f], [b, ys, f], [a, ys, f], { ...fo, e: ashlar(a, b, -1.3, ys) }); }
  for (let i = 1; i + 2 < E.length; i++) { const p = E[i], q = E[i + 1]; if (p[0] - q[0] < 1e-4) continue; S.quad([q[0], q[1], f], [p[0], p[1], f], [p[0], cap, f], [q[0], cap, f], { ...fo, e: [[q[0] / 0.75, 0.75, q[1] / 0.38, 0.38], [p[0] / 0.75, 0.75, p[1] / 0.38, 0.38], [p[0] / 0.75, 0.75, cap / 0.38, 0.38], [q[0] / 0.75, 0.75, cap / 0.38, 0.38]] }); }
  for (const s of [1, -1]) { const a = s > 0 ? w + ex : -X, b = s > 0 ? X : -w - ex; S.quad([a, ys, f], [b, ys, f], [b, cap, f], [a, cap, f], { ...fo, e: ashlar(a, b, ys, cap) }); }
  if (grand) {
    // square label over sunk spandrels, each with a cusped roundel
    const lx = 1.425, ly = 3.10, lab = lod ? [[0, f], [0, f + 0.09], [0.05, f + 0.09], [0.075, f]] : [[-0.01, f], [-0.012, f + 0.03], ...hollow(-0.012, f + 0.03, 0.022, 3).map(([a, z]) => [a, z]), [0.012, f + 0.075], [0.022, f + 0.088], [0.04, f + 0.09], [0.075, f]];
    S.sweep([[lx, ys - 0.12], [lx, ly], [-lx, ly], [-lx, ys - 0.12]], lab, stone, { L: 0.9 });
    for (const s of [1, -1]) { S.box(s * lx - 0.045 + s * 0.03, s * lx + 0.045 + s * 0.03, ys - 0.22, ys - 0.11, f, f + 0.10, stone, 0.03); if (lod) continue;
      const cx = s * 1.19, cy = 2.875, r = 0.155; S.sweep(circle(cx, cy, r, 24), [[-0.028, f], [-0.026, f + 0.03], [-0.012, f + 0.04], [0.004, f + 0.036], [0.018, f + 0.016], [0.02, f - 0.0]], stone, { closed: true });
      S.sweep(foil(cx, cy, r * 0.93, 4, 6, 0), [[-0.014, f], [-0.01, f + 0.024], [0.004, f + 0.026], [0.012, f + 0.012], [0.012, f]], stone, { closed: true }); S.add(new THREE.OctahedronGeometry(0.028, 1), stone, at(cx, cy, f + 0.005));
      for (const [mx, my, mr, rot] of [[s * 0.95, 2.985, 0.062, Math.PI / 2], [s * 1.335, 2.60, 0.058, Math.PI / 2]]) S.sweep(foil(mx, my, mr, 3, 6, rot), [[-0.012, f], [-0.008, f + 0.022], [0.004, f + 0.022], [0.01, f]], stone, { closed: true }); }
    course(S, -X, X, 3.27, STRING(f, 0.10));
    // panelled parapet
    const y0 = 3.34, y1 = 3.80, d = f - 0.045, cw = 2 * X / 5; S.quad([-X, y0, d], [X, y0, d], [X, y1, d], [-X, y1, d], shade(stone, 0.72));
    for (let i = 0; i < 5; i++) { const a = -X + cw * i, b = a + cw, cx = (a + b) / 2, cy = (y0 + y1) / 2; S.sweep(rectPath(a, b, y0, y1), lod ? [[0, f], [0.05, f], [0.06, d]] : [[0, f], [0.03, f], [0.04, f - 0.008], [0.052, d + 0.012], [0.056, d]], stone, { closed: true });
      if (i === 2) { const h = new THREE.Shape(); h.moveTo(-0.13, 0.15); h.quadraticCurveTo(0, 0.12, 0.13, 0.15); h.bezierCurveTo(0.135, 0, 0.11, -0.10, 0, -0.17); h.bezierCurveTo(-0.11, -0.10, -0.135, 0, -0.13, 0.15); S.add(extrude(h, 0.05, 0.014, lod ? 1 : 3, lod ? 3 : 8), stone, at(cx, cy, d - 0.002)); }
      else if (!lod) { S.sweep(foil(cx, cy, 0.165, 4, 7, Math.PI / 4), [[-0.03, d], [-0.027, d + 0.032], [-0.016, d + 0.04], [0.002, d + 0.036], [0.014, d + 0.014], [0.014, d]], stone, { closed: true }); S.add(new THREE.OctahedronGeometry(0.036, 1), stone, at(cx, cy, d + 0.004)); }
      else S.box(cx - 0.1, cx + 0.1, cy - 0.1, cy + 0.1, d, d + 0.03, stone, 0.02, 'b'); }
    course(S, -X, X, 3.87, [[-0.08, f - 0.02], [-0.07, f + 0.02], [-0.03, f + 0.05], [0.02, f + 0.055], [0.045, f + 0.02], [0.07, 0.0], [0.07, -0.02]]);
    for (const [a, b, h] of [[-1.5, -1.12, 4.16], [-0.78, -0.42, 4.16], [-0.3, 0.3, 4.34], [0.42, 0.78, 4.16], [1.12, 1.5, 4.16]]) { S.box(a, b, 3.9, h, 0.02, f, { ...stone, e: [0.5, 9, 0.5, 9] }, 0.012, 'b'); const p = [[-0.005, f], [0.005, f + 0.03], [0.04, f + 0.035], [0.105, 0.24], [0.04, -0.0]]; course(S, a - 0.03, b + 0.03, h, p, stone, 9); S.box(a - 0.03, b + 0.03, h, h + 0.04, 0, f + 0.032, stone, 0, 'fb'); }
    // buttresses with set-offs, gablets and pinnacles
    for (const s of [1, -1]) { const m = s * 1.68, bx = (h, y0b, y1b, z, b = 0.014) => S.box(m - h, m + h, y0b, y1b, -0.05, z, { ...stone, e: M_NONE }, b, 'b');
      const lift = (h, a, b, z) => { const n = Math.max(1, Math.round((b - a) / 0.42)); for (let i = 0; i < n; i++) S.box(m - h, m + h, a + (b - a) * i / n, a + (b - a) * (i + 1) / n - (lod ? 0 : 0.003), -0.05, z, shade(stone, 0.95 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 0.025), lod ? 0 : 0.008, 'b'); };
      bx(0.205, -1.3, 0.36, 0.70); slope(S, m - 0.205, m + 0.205, 0.36, 0.70, 0.43, 0.655, stone); lift(0.18, 0.36, 1.98, 0.655); slope(S, m - 0.195, m + 0.195, 1.98, 0.68, 2.16, 0.585, stone); S.box(m - 0.195, m + 0.195, 1.94, 1.98, -0.05, 0.68, stone, 0.01); lift(0.165, 1.98, 3.22, 0.58);
      S.box(m - 0.19, m + 0.19, 3.20, 3.30, -0.05, 0.62, stone, 0.03); lift(0.14, 3.30, 3.92, 0.54);
      if (!lod) { const a = m - 0.075, b = m + 0.075; S.sweep(archPath(0.075, 3.42, 3.66, 0.085, 0.03, 40, 6).map(([x, y]) => [x + m, y]), [[-0.004, 0.515], [0, 0.541], [0.012, 0.548], [0.02, 0.54]], stone, {}); void a; void b; }
      const gz = 0.56, g0 = 3.92, g1 = 4.12; S.quad([m - 0.155, g0, gz], [m + 0.155, g0, gz], [m, g1, gz], [m, g1, gz], stone); for (const q of [1, -1]) S.quad([m + q * 0.155, g0, q > 0 ? gz : 0], [m + q * 0.155, g0, q > 0 ? 0 : gz], [m, g1, q > 0 ? 0 : gz], [m, g1, q > 0 ? gz : 0], shade(stone, 0.95));
      const pz = 0.40, py = 4.0, P = (r, k, y) => { const t = k / 4 * Math.PI * 2 + Math.PI / 4; return [m + Math.cos(t) * r * 1.414, y, pz + Math.sin(t) * r * 1.414]; }, tier = (r0, a, r1, b, k2 = 1) => { for (let k = 0; k < 4; k++) S.quad(P(r0, k + 1, a), P(r0, k, a), P(r1, k, b), P(r1, k + 1, b), shade(stone, k2)); };
      tier(0.085, py, 0.085, py + 0.24); tier(0.085, py + 0.24, 0.105, py + 0.26, 0.8); tier(0.105, py + 0.26, 0.105, py + 0.285); tier(0.105, py + 0.285, 0.014, py + 0.70);
      if (!lod) { for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) { const r = 0.092 - 0.02 * j, q = P(r, k, py + 0.34 + j * 0.085); S.add(new THREE.OctahedronGeometry(0.019 - j * 0.002, 0), stone, at(...q)); } S.add(new THREE.OctahedronGeometry(0.034, 1), stone, at(m, py + 0.735, pz, 1, 0.8, 1)); S.add(new THREE.OctahedronGeometry(0.016, 1), stone, at(m, py + 0.775, pz, 1, 1.4, 1)); }
    }
    for (const s of [1, -1]) lantern(K.metal, s * 1.68, 1.86 + 0.30, 0.585, lod);
  } else {
    // drip mould following the arch, dropped ends on carved stops; the block's own edges quoined into the brick
    const hood = path.map((p, i) => { const e = E[i], k = (ex + 0.025) / ex; return [p[0] + (e[0] - p[0]) * k, i === 0 || i === path.length - 1 ? ys - 0.06 : p[1] + (e[1] - p[1]) * k]; });
    S.sweep(hood, lod ? [[0, f], [0, f + 0.07], [0.06, f + 0.07], [0.09, f]] : [[0, f], [0.004, f + 0.03], ...hollow(0.004, f + 0.03, 0.022, 3), [0.03, f + 0.07], [0.055, f + 0.078], [0.095, f]], stone, { L: 0.5 });
    for (const s of [1, -1]) { const c = s * (w + ex + 0.07); S.box(c - 0.055, c + 0.055, ys - 0.16, ys - 0.055, f, f + 0.09, stone, 0.028); if (!lod) S.add(new THREE.OctahedronGeometry(0.036, 1), stone, at(c, ys - 0.108, f + 0.09)); }
    for (let y = -1.3, i = 0; y < cap - 0.02; i++) { const h = Math.min(0.38, cap - y), t = i % 2 ? 0.0 : 0.16; for (const s of [1, -1]) S.box(s > 0 ? X - 0.02 : -X - t, s > 0 ? X + t : -X + 0.02, y + 0.002, y + h - 0.002, -0.05, f - 0.001, shade(stone, 0.95 + (i * 37 % 7) * 0.012), lod ? 0 : 0.008, 'b'); y += h; }
    course(S, -X - 0.05, X + 0.05, cap + 0.02, STRING(f, 0.075), stone, 0.9); S.box(-X - 0.05, X + 0.05, cap + 0.02, cap + 0.10, -0.05, f, stone, 0, 'b'); slope(S, -X - 0.05, X + 0.05, cap + 0.095, f, cap + 0.20, 0.0, stone);
    lantern(K.metal, w + 0.98, 2.22, 0, lod);
  }
  // ---- doors
  if (!open) K.metal.quad([-w, -0.02, 0.012], [w, -0.02, 0.012], [w, ys + rise, 0.012], [-w, ys + rise, 0.012], void_); S.box(-w - 0.02, w + 0.02, -0.12, 0.012, 0, 0.16, shade(stone, 0.86), 0.01); // threshold
  const leaf = (a, b, dir, K) => { // a..b left to right, dir +1: hinged at a
    const g = 0.005, L = b - a, n = Math.round(L / 0.172), pw = (L - 2 * g) / n, c0 = Math.floor((n - 2) / 2), hx0 = a + g + pw * c0, hx1 = hx0 + pw * 2, hole = [hx0, hx1, 1.34, 1.88];
    boards(K, a + g, b - g, n, (x) => top(x) - 0.006, zd, 0.018, hole, lod); light(K, hx0 + 0.004, hx1 - 0.004, 1.344, 1.876, zd, lod);
    const h = dir > 0 ? a + 0.03 : b - 0.03, sl = Math.min(L * 0.66, 0.68); for (const y of [0.36, 1.15, Math.min(2.03, top(h) - 0.07)]) lod ? K.metal.box(Math.min(h, h + dir * sl), Math.max(h, h + dir * sl), y - 0.022, y + 0.022, zd, zd + 0.008, iron) : strap(K.metal, h, y, zd, dir, sl);
    if (!lod) { ring(K.metal, dir > 0 ? b - 0.12 : a + 0.12, 1.10, zd); K.metal.box(a + 0.03, b - 0.03, 0.03, 0.21, zd, zd + 0.004, { c: [0.16, 0.11, 0.06], e: [1, 0.38, 0, 0] }, 0.002); for (let i = 0; i < 6; i++) for (const y of [0.05, 0.19]) dome(K.metal, a + 0.06 + (L - 0.12) * i / 5, y, zd + 0.004, 0.006, { c: [0.2, 0.14, 0.08], e: [1, 0.3, 0, 0] });
      for (const y of [0.62, 0.90]) for (let i = 0; i < n; i++) dome(K.metal, a + g + pw * (i + 0.5), y, zd, 0.012, iron); }
  };
  const A = open ? parts() : K, B = open && grand ? parts() : K;
  if (grand) { leaf(-w, 0, 1, A); leaf(0, w, -1, B); A.wood.box(-0.032, 0.032, 0.018, ys + rise - 0.03, zd, zd + 0.018, { c: [0.8, 0.8, 0.8] }, 0.008); } else leaf(-w, w, 1, A);
  return open ? opened(K, grand ? [A, B] : [A], w, ys + rise, zd - 0.045, top) : K;
}
const M_NONE = [0, 0, 0, 0];
const parts = () => ({ stone: new Geo(), wood: new Geo(), metal: new Geo(), glass: new Geo() });
// what a kit gives when its door is to open (doors/opening.js): the frame without leaves, each leaf by itself, and the opening: half its width, its height, its head over x, the plane of the leaves' backs
const opened = (frame, leaves, half, high, z, top = () => high) => ({ frame, leaves, half, high, z, top });


// Old College halls: brick era, round-shouldered stone head, panelled leaves under a transom light, painted frame
function sash(lod, open) {
  const K = { stone: new Geo(), wood: new Geo(), metal: new Geo(), glass: new Geo() }, S = K.stone, w = 0.96, ys = 2.52, rise = 0.24, Z = 0.24, R = (w * w + rise * rise) / (2 * rise), th = Math.asin(w / R), n = lod ? 6 : 16;
  const A = Array.from({ length: n + 1 }, (_, i) => { const t = th - 2 * th * i / n; return [Math.sin(t) * R, ys + rise - R + Math.cos(t) * R]; }), path = [[w, -0.05], ...A, [-w, -0.05]], top = (x) => ys + rise - R + Math.sqrt(R * R - x * x);
  S.sweep(path, lod ? [[0, 0], [0, 0.2], [0.03, Z], [0.24, Z], [0.24, -0.02]] : [[0, 0], [0, 0.185], [0.012, 0.19], ...hollow(0.012, 0.19, 0.03, 4), [0.05, Z - 0.012], [0.06, Z], [0.225, Z], [0.24, Z - 0.012], [0.24, -0.02]], stone, { L: 0.40 });
  const kx = 0.13, ky = ys + rise; const kg = new THREE.Shape(); kg.moveTo(-kx * 0.72, -0.02); kg.lineTo(kx * 0.72, -0.02); kg.lineTo(kx, 0.36); kg.lineTo(-kx, 0.36); kg.closePath(); S.add(extrude(kg, Z + 0.055, 0.014, lod ? 1 : 2), stone, at(0, ky, 0));
  const hood = A.map(([x, y]) => [x * (R + 0.25) / R, (y - (ys + rise - R)) * (R + 0.25) / R + ys + rise - R]); S.sweep([[hood[0][0], ys + 0.12], ...hood, [-hood[0][0], ys + 0.12]].filter((p, i, a) => i === 0 || i === a.length - 1 || p[1] > ys + 0.1), lod ? [[0, 0], [0, 0.3], [0.06, 0.3], [0.09, 0]] : [[0, 0], [0.0, Z + 0.01], ...hollow(0.0, Z + 0.015, 0.03, 3), [0.036, Z + 0.06], [0.065, Z + 0.066], [0.10, 0]], stone, { L: 0.6 });
  for (const s of [1, -1]) S.box(s * (w + 0.12) - 0.15, s * (w + 0.12) + 0.15, -1.3, 0.34, -0.05, Z + 0.035, shade(stone, 0.95), 0.014, 'b');
  S.box(-w - 0.02, w + 0.02, -0.12, 0.012, 0, 0.2, shade(stone, 0.84), 0.01); K.metal.quad([-w, open ? 2.16 : 0, 0.006], [w, open ? 2.16 : 0, 0.006], [w, ys + rise, 0.006], [-w, ys + rise, 0.006], void_);
  const fr = 0.085, ty = 2.16, z = 0.05; const fp = [[w, 0], ...A, [-w, 0]]; K.metal.sweep(fp, lod ? [[-fr, 0.02], [-fr, 0.09], [0, 0.09]] : [[-fr, 0.02], [-fr, 0.055], [-fr + 0.012, 0.062], [-fr + 0.022, 0.082], [-fr + 0.03, 0.095], [-0.01, 0.10], [0, 0.10]], paint); K.metal.box(-w + fr - 0.01, w - fr + 0.01, ty, ty + 0.09, 0, 0.10, paint, 0.008);
  { const pts = Array.from({ length: n + 1 }, (_, i) => -w + fr + (2 * w - 2 * fr) * i / n); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; K.glass.quad([a, ty + 0.09, 0.045], [b, ty + 0.09, 0.045], [b, top(b) - fr + 0.012, 0.045], [a, top(a) - fr + 0.012, 0.045], { c: [1, 1, 1], e: [0, 1, 1, 1] }); } for (const x of [-0.29, 0.29]) K.metal.box(x - 0.012, x + 0.012, ty + 0.08, top(x) - fr + 0.02, 0.03, 0.065, paint, 0.005); }
  const dk = { c: [0.82, 0.8, 0.8] }, leaf = (a, b, dir, K) => {
    const W = K.wood, st = 0.115, g = 0.004; a += g; b -= g; const u = (x, y, r) => (r ? [y * 1, x + 0.31] : [x + a, y]);
    const slab = (x0, x1, y0, y1, r) => { const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; W.quad(...q.map((p) => [...p, z]), { ...dk, u: q.map((p) => u(p[0], p[1], r)) }); };
    slab(a, a + st, 0.015, ty); slab(b - st, b, 0.015, ty); const R2 = [[0.015, 0.25], [0.86, 0.98], [ty - 0.125, ty]]; for (const [p, q] of R2) slab(a + st, b - st, p, q, 1);
    // raised panel below, glazed panel above
    W.sweep(rectPath(a + st, b - st, 0.25, 0.86), lod ? [[0, z], [0.02, z - 0.018], [0.07, z - 0.004], [0.36, z - 0.004]] : [[0, z], [0.004, z + 0.004], [0.012, z + 0.002], [0.02, z - 0.012], [0.026, z - 0.02], [0.034, z - 0.02], [0.085, z - 0.003], [0.09, z - 0.001]], dk, { closed: true }); W.quad([a + st + 0.088, 0.338, z - 0.001], [b - st - 0.088, 0.338, z - 0.001], [b - st - 0.088, 0.772, z - 0.001], [a + st + 0.088, 0.772, z - 0.001], dk);
    W.sweep(rectPath(a + st, b - st, 0.98, ty - 0.125), lod ? [[0, z], [0.02, z - 0.02]] : [[0, z], [0.004, z + 0.005], [0.012, z + 0.003], [0.02, z - 0.008], [0.022, z - 0.024]], dk, { closed: true }); K.glass.quad([a + st, 0.98, z - 0.022], [b - st, 0.98, z - 0.022], [b - st, ty - 0.12, z - 0.022], [a + st, ty - 0.12, z - 0.022], { c: [1, 1, 1], e: [0, 1, 1, 0.35] });
    if (lod) return; const hx = dir > 0 ? b - 0.058 : a + 0.058, br = { c: [0.42, 0.30, 0.13], e: [1, 0.33, 0, 0] }; K.metal.box(hx - 0.026, hx + 0.026, 0.86, 1.16, z, z + 0.005, br, 0.002); K.metal.tube([[hx, 0.92, z], [hx, 0.92, z + 0.045], [hx, 0.95, z + 0.055], [hx, 1.05, z + 0.055], [hx, 1.08, z + 0.045], [hx, 1.08, z]], 0.008, br, 8); K.metal.add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14).rotateX(Math.PI / 2), br, at(hx, 1.125, z + 0.008));
    for (const y of [0.3, 1.1, 1.95]) K.metal.tube([[dir > 0 ? a : b, y - 0.05, z + 0.004], [dir > 0 ? a : b, y + 0.05, z + 0.004]], 0.008, br, 6); K.metal.box(a + 0.02, b - 0.02, 0.03, 0.22, z, z + 0.003, br, 0.001);
  };
  const LA = open ? parts() : K, LB = open ? parts() : K; leaf(-w + fr, 0, 1, LA); leaf(0, w - fr, -1, LB); LA.wood.box(-0.022, 0.022, 0.015, ty, z, z + 0.012, dk, 0.005); lantern(K.metal, w + 0.72, 2.3, 0, lod);
  return open ? opened(K, [LA, LB], w - fr, ty, z - 0.045) : K;
}

// Modern halls: limestone portal, bronze-anodised storefront, full-height glass
function modern(grand, lod, open) {
  const K = { stone: new Geo(), wood: new Geo(), metal: new Geo(), glass: new Geo() }, S = K.stone, M = K.metal, w = grand ? 1.62 : 0.98, hd = 2.34, H = grand ? 3.06 : 2.42, Z = 0.36, J = grand ? 0.46 : 0.34, b = lod ? 0 : 0.012;
  for (const s of [1, -1]) { const x0 = s > 0 ? w : -w - J, x1 = x0 + J; S.box(x0 - 0.03, x1 + 0.03, -1.3, 0.30, -0.05, Z + 0.03, shade(stone, 0.93), b, 'b'); for (let i = 0, k = grand ? 6 : 5, y0 = 0.30, y1 = H; i < k; i++) S.box(x0, x1, y0 + (y1 - y0) * i / k + (lod ? 0 : 0.002), y0 + (y1 - y0) * (i + 1) / k - (lod ? 0 : 0.002), -0.05, Z, shade(stone, 0.96 + (i * 5 + (s > 0 ? 2 : 0)) % 4 * 0.02), lod ? 0 : 0.006, 'b'); }
  const n = grand ? 4 : 3, LW = 2 * (w + J) + 0.04; for (let i = 0; i < n; i++) S.box(-LW / 2 + LW * i / n + 0.002, -LW / 2 + LW * (i + 1) / n - 0.002, H, H + 0.40, -0.05, Z + 0.02, shade(stone, 0.98 + (i * 3 % 4) * 0.015), lod ? 0 : 0.006, 'b'); course(S, -LW / 2 - 0.03, LW / 2 + 0.03, H + 0.44, [[-0.05, Z + 0.02], [-0.04, Z + 0.06], [0.015, Z + 0.07], [0.04, 0.0]]); S.box(-w - 0.02, w + 0.02, -0.12, 0.008, 0, 0.3, shade(STEPO, 0.95), 0.008);
  const hole = grand ? [0.98, 2.34] : [w - 0.05, H - 0.05], back = (x0, x1, y0, y1) => M.quad([x0, y0, 0.01], [x1, y0, 0.01], [x1, y1, 0.01], [x0, y1, 0.01], void_); if (!open) back(-w, w, 0, H); else { back(-w, -hole[0], 0, H); back(hole[0], w, 0, H); back(-hole[0], hole[0], hole[1], H); }
  const z = 0.10, t = 0.05, fr = (x0, x1, y0, y1, d = 0.05) => M.box(x0, x1, y0, y1, z - 0.06, z + d, bronze, lod ? 0 : 0.003, 'b'), pane = (x0, x1, y0, y1, zz = z, G = K, M = G.metal) => { G.glass.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], { c: [1, 1, 1], e: [0, 1, 1, 0.08] }); if (!lod) M.sweep(rectPath(x0, x1, y0, y1), [[0, zz + 0.012], [0.006, zz + 0.010], [0.007, zz]], { c: [0.02, 0.02, 0.02], e: M_FLAT }, { closed: true }); };
  fr(-w, -w + t, 0, H); fr(w - t, w, 0, H); fr(-w, w, H - t, H); const dw = grand ? 0.98 : w - t; if (grand) { for (const s of [1, -1]) { fr(s * (dw + t / 2) - t / 2, s * (dw + t / 2) + t / 2, 0, H); const a = s > 0 ? dw + t : -w + t, c = s > 0 ? w - t : -dw - t; fr(a, c, 0, 0.10); fr(a, c, 1.02, 1.06, 0.03); pane(a, c, 0.10, 1.02); pane(a, c, 1.06, hd); pane(a, c, hd + t, H - t); } fr(-w, w, hd, hd + t); pane(-dw, dw, hd + t, H - t); }
  const top = grand ? hd : H - t, pair = open ? [parts(), parts()] : [K, K]; for (const s of [1, -1]) { const G = pair[s > 0 ? 1 : 0], M = G.metal; const a = s > 0 ? 0.003 : -dw + 0.003, c = s > 0 ? dw - 0.003 : -0.003, st = 0.062, zf = 0.028; const f2 = (x0, x1, y0, y1) => M.box(x0, x1, y0, y1, z - 0.02, z + zf, bronze, lod ? 0 : 0.003); f2(a, a + st, 0.012, top - 0.004); f2(c - st, c, 0.012, top - 0.004); f2(a + st, c - st, 0.012, 0.20); f2(a + st, c - st, top - 0.085, top - 0.004); pane(a + st, c - st, 0.20, top - 0.085, z + 0.004, G);
    const px = s > 0 ? a + st / 2 : c - st / 2; if (!lod) { M.tube([[px, 0.72, z + 0.075], [px, 1.52, z + 0.075]], 0.0125, steel, 10); for (const y of [0.82, 1.42]) M.tube([[px, y, z + zf], [px, y, z + 0.075]], 0.008, steel, 8); M.add(new THREE.CylinderGeometry(0.0145, 0.0145, 0.006, 16).rotateX(Math.PI / 2), steel, at(px, 1.62, z + zf + 0.002)); M.tube([[a + st, 1.0, z - 0.055], [c - st, 1.0, z - 0.055]], 0.016, steel, 6); for (const y of [0.15, 1.15, top - 0.16]) M.tube([[s > 0 ? c : a, y - 0.06, z + zf], [s > 0 ? c : a, y + 0.06, z + zf]], 0.009, bronze, 6); } else M.box(px - 0.012, px + 0.012, 0.72, 1.52, z + 0.06, z + 0.085, steel); }
  if (!lod) { M.box(-dw, dw, 0.008, 0.016, 0.02, 0.24, { c: [0.20, 0.19, 0.17], e: [0.2, 0.8, 0, 0] }, 0.003); /* worn dull: a bright sill took the blue of the sky */ const cx = w + J * 0.5; M.box(cx - 0.04, cx + 0.04, 1.02, 1.15, Z, Z + 0.018, { c: [0.03, 0.03, 0.033], e: [0, 0.35, 0, 0] }, 0.004); dome(M, cx, 1.125, Z + 0.018, 0.004, { c: [0.9, 0.1, 0.05], e: [0, 0.5, 1.2, 0] }); } // card reader
  if (grand) { const y = H + 0.02, D = 1.55, W2 = w + J - 0.06; M.box(-W2, W2, y + 0.06, y + 0.20, Z, D, bronze, lod ? 0 : 0.01); for (let i = 0; i < 6; i++) { const x0 = -W2 + 0.06 + (2 * W2 - 0.12) * i / 6; M.quad([x0 + 0.01, y + 0.058, Z + 0.04], [x0 + (2 * W2 - 0.12) / 6 - 0.01, y + 0.058, Z + 0.04], [x0 + (2 * W2 - 0.12) / 6 - 0.01, y + 0.058, D - 0.05], [x0 + 0.01, y + 0.058, D - 0.05], { c: [0.17, 0.10, 0.05], e: M_PAINT }); }
    if (!lod) for (const x of [-1.05, 0, 1.05]) M.add(new THREE.CircleGeometry(0.055, 18).rotateX(Math.PI / 2), { c: [1, 0.8, 0.55], e: [0, 0.6, 2.2, 0] }, at(x, y + 0.055, 0.95)); for (const s of [1, -1]) M.tube([[s * (W2 - 0.25), y + 0.20, D - 0.2], [s * (W2 - 0.25), y + 0.75, 0.02]], 0.011, bronze, lod ? 4 : 8); }
  return open ? opened(K, pair, dw, top, z - 0.02) : K;
}
const STEPO = { c: STEP, arris: 1.08 };

// a rubber mat with bars before the leaves, on the landing (0.02 under the threshold)
function mat(M, w, z0, z1) { const y = -0.02; M.box(-w, w, y, y + 0.014, z0, z1, { c: [0.035, 0.034, 0.033], e: [0, 0.9, 0, 0] }, 0.004, 'b'); for (let z = z0 + 0.05; z < z1 - 0.04; z += 0.055) M.quad([-w + 0.05, y + 0.016, z + 0.022], [w - 0.05, y + 0.016, z + 0.022], [w - 0.05, y + 0.016, z], [-w + 0.05, y + 0.016, z], { c: [0.068, 0.065, 0.062], e: [0, 0.75, 0, 0] }); }
const MAT = { gothicGrand: [0.92, 0.62, 1.32], gothic: [0.56, 0.38, 1.02], sash: [0.78, 0.34, 1.0], modernGrand: [0.92, 0.42, 1.25], modern: [0.8, 0.42, 1.15] };
export const KITS = { gothicGrand: { make: (l, o) => gothic(true, l, o), hw: 1.95, depth: 0.70, top: 4.45, half: 1.80, room: [5.5, 3.3, 7, 4] }, gothic: { make: (l, o) => gothic(false, l, o), hw: 1.25, depth: 0.30, right: 1.80, top: 3.2, half: 1.05, room: [4.2, 3.0, 6, 5] }, sash: { make: sash, hw: 1.25, depth: 0.28, right: 1.85, top: 3.2, half: 1.15, room: [4.6, 3.4, 7, 5] },
  modernGrand: { make: (l, o) => modern(true, l, o), hw: 2.1, depth: 0.40, top: 3.6, half: 2.02, room: [10, 3.5, 8, 6] }, modern: { make: (l, o) => modern(false, l, o), hw: 1.35, depth: 0.40, top: 2.95, half: 1.28, room: [6, 3.0, 7, 6] } };
for (const [k, [w, a, b]] of Object.entries(MAT)) { const make = KITS[k].make; KITS[k].make = (lod, open) => { const K = make(lod, open); if (!lod) mat((open ? K.frame : K).metal, w, a, b); return K; }; }

// Landing and flight: top of the landing at y = -0.02, n risers of h down to the walk. Wrought-iron rails when there is something to fall off.
export function stoop({ hw, land, n, h = 0.15, tread = 0.34, low, rails }) {
  const S = new Geo(), M = new Geo(), L = hw > 1.6 ? hw * 2 / 3 : hw, e = (x0, x1) => { const q = (x) => [(x + hw) / L, L, 0.5, 9]; return [q(x0), q(x1), q(x1), q(x0)]; };
  let z0 = -0.02;
  for (let i = 0; i < Math.max(1, n); i++) {
    const y = -0.02 - i * h, z1 = land + i * tread, b = y - (i === n - 1 || !n ? low : h + 0.05), c = 0.95 + (i * 5 % 4) * 0.025, o = { c: STEP.map((v) => v * c), arris: 1.1 }, bv = 0.014;
    for (let j = 0, G = [-hw, -hw * 0.62, 0, hw * 0.62, hw], K = i ? [0.86, 0.97, 1.13, 0.97, 0.86] : [0.9, 1, 1.1, 1, 0.9]; j < 4; j++) S.quad([G[j], y, z1 - bv], [G[j + 1], y, z1 - bv], [G[j + 1], y, z0], [G[j], y, z0], { ...o, k: [K[j], K[j + 1], K[j + 1] * 0.88, K[j] * 0.88], e: e(G[j], G[j + 1]) }); // trodden pale in the middle, grey to the sides and into the corner
     S.quad([-hw, y - bv, z1], [hw, y - bv, z1], [hw, y, z1 - bv], [-hw, y, z1 - bv], { ...o, c: o.c.map((v) => v * 1.12), e: e(-hw, hw) }); S.quad([-hw, b, z1], [hw, b, z1], [hw, y - bv, z1], [-hw, y - bv, z1], { ...o, k: [0.55, 0.55, 0.95, 0.95], e: e(-hw, hw) });
    for (const s of [1, -1]) { const x = s * hw, A = [x, -0.02 - n * h - low, s > 0 ? z1 : z0], B = [x, A[1], s > 0 ? z0 : z1], C = [x, y, B[2]], D = [x, y, A[2]]; S.quad(A, B, C, D, { ...o, k: [0.6, 0.6, 1, 1] }); }
    z0 = z1;
  }
  if (rails) for (const s of [1, -1]) {
    const x = s * (hw - 0.09), zt = land - 0.16, zb = land + (n - 1) * tread + 0.12, yt = -0.02, yb = -0.02 - n * h, k = (yb - yt) / (zb - zt), Y = (z) => (z <= zt ? yt : yt + (z - zt) * k), back = 0.78, P = (z, d) => [x, Y(z) + d, z];
    M.tube([P(back, 0.92), P(zt - 0.03, 0.92), P(zt + 0.03, 0.905), P(zb, 0.90), P(zb + 0.12, 0.885), [x, yb + 0.82, zb + 0.20], [x, yb + 0.75, zb + 0.19], [x, yb + 0.745, zb + 0.14]], 0.021, iron, 8);
    for (const d of [0.80, 0.11]) M.tube([P(back, d), P(zt, d), P(zb, d)], 0.009, iron, 5); for (const z of [back, zt, zb]) { M.box(x - 0.016, x + 0.016, Y(z) - 0.02, Y(z) + 0.90, z - 0.016, z + 0.016, iron); M.box(x - 0.045, x + 0.045, Y(z) - 0.01, Y(z) + 0.012, z - 0.045, z + 0.045, iron, 0.005); }
    const N = Math.round((zb - back) / 0.115); for (let i = 1; i < N; i++) { const z = back + (zb - back) * i / N; if (Math.abs(z - zt) < 0.04) continue; M.tube([P(z, 0.11), P(z, 0.80)], 0.0065, iron, 4); if (i % 4 === 2) M.tube(circle(0, 0, 0.034, 10).map(([a, b]) => [x, Y(z) + 0.60 + b, z + a]), 0.005, iron, 4, true); }
  }
  return { stone: S, metal: M };
}
