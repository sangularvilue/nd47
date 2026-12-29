// Real windows near the camera. Far walls keep their painted facade texture; within a radius the wall shader cuts the opening
// out and an instanced unit (recessed glass, mullions, sash bars, reveals, sill, hood mould) stands in the hole.
// Wall shader and instance list use the same rule on the same snapshot of the camera position, so they always agree.
import * as THREE from 'three';
import { patch, limestone } from './materials.js';
import { homeAt, treeOpposite } from './opposite.js';
import { GLASS_GLSL, ROOM_GLSL, glassUniforms } from './masonry.js';
import { MidWindows } from './midwindows.js';

const PX = 512;
// opening in facade-texture pixels (y down): [x0, y0, x1, y1, arch rise]; must match src/pbr.js
export const OPEN = { 0: [124, 84, 388, 384, 0], 7: [82, 102, 430, 376, 0], 8: [164, 100, 348, 416, 34], 9: [112, 139, 400, 389, 61], 10: [164, 100, 348, 416, 0], 11: [82, 112, 430, 357, 0], 12: [164, 100, 348, 416, 0], 13: [164, 100, 348, 416, 0] }; // 10: the plain sash of src/signature/sash.js, 12: two lights and a cross bar, 13: small panes in pale bars; far away both are the sash part of facade 8
export const PIER = { 11: 33 / PX }; // half the brick pier between two windows that share a bay
export const uSnap = { value: new THREE.Vector4(0, -1e5, 0, 0) }; // camera snapshot, radius
export const CELL = { 0: [3.4, 3.9], 7: [4.4, 4.1], 8: [2.9, 3.9], 9: [4.8, 9.6], 10: [2.9, 3.9], 11: [3.3, 3.6], 12: [2.9, 3.9], 13: [2.9, 3.9] };
export const openRect = (k) => { const [x0, y0, x1, y1, a] = OPEN[k]; return [x0 / PX, 1 - y1 / PX, x1 / PX, 1 - y0 / PX, a / PX]; };

const LIME = [0.52, 0.475, 0.39], LIME2 = [0.44, 0.4, 0.33], LEAD = [0.045, 0.045, 0.045], BRONZE = [0.05, 0.042, 0.034], WHITE = [0.6, 0.57, 0.5], BUFF = [0.36, 0.28, 0.18], SASH = [0.085, 0.074, 0.058];
class Kit {
  constructor() { this.p = []; this.c = []; this.u = []; this.e = []; }
  quad(a, b, c, d, col) { for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.c.push(...col); this.u.push((q[0] + q[2]) / 2, (q[1] + q[2]) / 2); this.e.push(0, 0, 0, 0); } }
  // with rounded edges: fl as in GeoBuilder.face
  face(a, b, c, d, col, fl) { this.quad(a, b, c, d, col); const l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), w = l(a, b), h = l(a, d), u = fl[0] ? 0 : 100, v = fl[2] ? 0 : 100, W = w + u + (fl[1] ? 0 : 100), H = h + v + (fl[3] ? 0 : 100); this.e.length -= 24; for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, 0], [w, h], [0, h]]) this.e.push(u + x, v + y, W, H); }
  // vertical or horizontal bar from a 2-D profile [[across, out], ...] running from the left edge to the right edge of the bar
  vert(x, y0, y1, prof, col) { for (let i = 0; i + 1 < prof.length; i++) { const [a, b] = prof[i], [c, d] = prof[i + 1]; this.quad([x + a, y0, b], [x + c, y0, d], [x + c, y1, d], [x + a, y1, b], col); } }
  horz(y, x0, x1, prof, col, ends = false) { for (let i = 0; i + 1 < prof.length; i++) { const [a, b] = prof[i], [c, d] = prof[i + 1]; this.quad([x0, y + a, b], [x1, y + a, b], [x1, y + c, d], [x0, y + c, d], col); }
    if (ends) for (let i = 1; i + 1 < prof.length; i++) { const P = (k, x) => [x, y + prof[k][0], prof[k][1]]; this.quad(P(0, x1), P(i, x1), P(i + 1, x1), P(i + 1, x1), col); this.quad(P(i + 1, x0), P(i, x0), P(0, x0), P(0, x0), col); } }
  box(x0, x1, y0, y1, z0, z1, col) { this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, [1, 1, 1, 1]); this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, [0, 1, 1, 1]); this.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, [1, 0, 1, 1]); this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, [1, 1, 1, 0]); this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, [1, 1, 0, 1]); }
  reveal(x0, x1, y0, y1, z, col, top = true) { this.quad([x0, y0, 0], [x0, y0, z], [x0, y1, z], [x0, y1, 0], col); this.quad([x1, y0, z], [x1, y0, 0], [x1, y1, 0], [x1, y1, z], col); if (top) this.quad([x0, y1, z], [x1, y1, z], [x1, y1, 0], [x0, y1, 0], col); this.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, z], [x0, y0, z], col); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (this.e.some((x) => x)) g.setAttribute('aEd', new THREE.Float32BufferAttribute(this.e, 4)); g.computeVertexNormals(); return g; }
}
const chamfer = (w, z0, z1, c) => [[-w, z0], [-w, z1 - c], [-w + c, z1], [w - c, z1], [w, z1 - c], [w, z0]];
const SILL = [[-0.14, 0], [-0.14, 0.07], [-0.12, 0.085], [-0.02, 0.095], [0.02, -0.16]];
const HOOD = [[0, 0], [0.005, 0.05], [0.03, 0.09], [0.075, 0.09], [0.11, 0]];

function makeKit(kind) {
  const [bw, fh] = CELL[kind], m = (x) => x / PX * bw, h = (y) => (1 - y / PX) * fh, [px0, py0, px1, py1] = OPEN[kind];
  const x0 = m(px0), x1 = m(px1), y0 = h(py1), y1 = h(py0), S = new Kit(), F = new Kit(), GL = [];
  const pane = (a, b, c, d, z, tilt = 0) => GL.push([a, b, c, d, z, tilt]);
  if (kind === 0) {
    // limestone surround laid in blocks, quoins toothed into the brick, chamfered jambs, hood mould with stops, sloping sill
    const Z = -0.2, w = x1 - x0; S.reveal(x0, x1, y0, y1, Z, LIME2);
    const bl = (a, b, c, d, z, k) => S.box(a, b, c, d, -0.01, z, LIME.map((v) => v * k));
    for (let i = 0, y = y0; y < y1 - 0.05; i++) { const y2 = Math.min(y1, y + 0.36), t = i % 2 ? 0.13 : 0.27; bl(x0 - t, x0, y + 0.004, y2 - 0.004, 0.018, 0.95 + (i * 37 % 11) * 0.009); bl(x1, x1 + t, y + 0.004, y2 - 0.004, 0.018, 0.95 + (i * 53 % 11) * 0.009); y = y2; }
    for (let i = 0; i < 3; i++) bl(x0 - 0.13 + (w + 0.26) * i / 3 + 0.003, x0 - 0.13 + (w + 0.26) * (i + 1) / 3 - 0.003, y1, y1 + 0.2, 0.018, 0.97 + i * 0.02);
    S.horz(y1 + 0.2, x0 - 0.2, x1 + 0.2, HOOD, LIME, true); for (const x of [x0 - 0.2, x1 + 0.1]) S.box(x, x + 0.1, y1 - 0.02, y1 + 0.2, 0, 0.075, LIME);
    S.horz(y0, x0 - 0.16, x1 + 0.16, SILL, LIME, true);
    const mull = chamfer(0.055, Z - 0.03, -0.045, 0.045), ty = h(184 + 6), lw = w / 3;
    for (const i of [1, 2]) S.vert(x0 + lw * i, y0, y1, mull, LIME); S.horz(ty, x0, x1, chamfer(0.05, Z - 0.03, -0.055, 0.04).map(([a, b]) => [a, b]), LIME);
    // each light: steel casement frame and leaded panes
    for (let i = 0; i < 3; i++) for (const [a, b] of [[y0, ty - 0.05], [ty + 0.05, y1]]) {
      const l = x0 + lw * i + (i ? 0.055 : 0), r = x0 + lw * (i + 1) - (i < 2 ? 0.055 : 0), z = Z + 0.012, t = 0.022;
      F.box(l, l + t, a, b, Z, z + 0.02, LEAD); F.box(r - t, r, a, b, Z, z + 0.02, LEAD); F.box(l, r, a, a + t, Z, z + 0.02, LEAD); F.box(l, r, b - t, b, Z, z + 0.02, LEAD);
      const nx = 2, ny = Math.max(2, Math.round((b - a) / 0.27)); // the leads themselves are drawn by the glass shader: at 12 mm they would only flicker as geometry
      for (let u = 0; u < nx; u++) for (let v = 0; v < ny; v++) pane(l + (r - l) * u / nx, a + (b - a) * v / ny, l + (r - l) * (u + 1) / nx, a + (b - a) * (v + 1) / ny, Z, 1);
    }
  } else if (kind === 9) {
    const Z = -0.34, rise = 61 / PX * fh, w = x1 - x0, arc = (t, o = 0) => [x0 - o + (w + 2 * o) * t, y1 + (rise + o * 0.5) * 4 * t * (1 - t) + o * 0.7], N = 16; S.reveal(x0, x1, y0, y1, Z, LIME2, false);
    const bl = (a, b, c, d, k) => S.box(a, b, c, d, -0.01, 0.025, LIME.map((v) => v * k));
    for (let i = 0, y = y0; y < y1 - 0.05; i++) { const y2 = Math.min(y1, y + 0.4), t = i % 2 ? 0.2 : 0.38; bl(x0 - t, x0, y + 0.004, y2 - 0.004, 0.95 + (i * 37 % 11) * 0.009); bl(x1, x1 + t, y + 0.004, y2 - 0.004, 0.95 + (i * 53 % 11) * 0.009); y = y2; }
    const strip = (P, Q, z0, z, col) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b, c, d] = [P[i], P[i + 1], Q[i + 1], Q[i]]; S.quad([...a, z], [...b, z], [...c, z], [...d, z], col); S.quad([...a, z0], [...b, z0], [...b, z], [...a, z], col); S.quad([...d, z], [...c, z], [...c, z0], [...d, z0], col); } };
    const line = (o) => Array.from({ length: N + 1 }, (_, i) => arc(i / N, o)); strip(line(0), line(0.24), 0, 0.025, LIME); strip(line(0.24), line(0.36), 0, 0.10, LIME); strip(line(-0.001), line(0), Z, 0, LIME2);
    S.horz(y0, x0 - 0.2, x1 + 0.2, SILL, LIME, true);
    const lw = w / 4, prof = (h2) => chamfer(h2, Z - 0.03, -0.10, h2 * 0.75), ty = y0 + (y1 - y0) * 0.5, top = (x) => y1 + rise * 4 * ((x - x0) / w) * (1 - (x - x0) / w);
    for (const i of [1, 2, 3]) S.vert(x0 + lw * i, y0, top(x0 + lw * i), prof(i === 2 ? 0.075 : 0.055), LIME); for (const y of [ty, y1 - 0.12]) S.horz(y, x0, x1, prof(0.055), LIME);
    for (let i = 0; i < 4; i++) for (const y of [ty - 0.34, y1 - 0.46]) { const a = x0 + lw * i + 0.05, b = a + lw - 0.1, m2 = (a + b) / 2, P = [], Q = []; for (let k = 0; k <= 6; k++) { const t = k / 6, x = a + (b - a) * t, h2 = 0.29 * (1 - Math.abs(2 * t - 1) ** 1.8); P.push([x, y + h2 - 0.0]); Q.push([x, y + 0.36]); } void m2; strip(P, Q, Z, -0.14, LIME); } // cusped heads
    for (const s of [0, 1]) { const a = x0 + lw * 2 * s, P = [], Q = []; for (let k = 0; k <= 10; k++) { const t = k / 10, x = a + lw * 2 * t, h2 = Math.min(top(x) - y1, rise * 0.78 * (1 - Math.abs(2 * t - 1) ** 2.2)); P.push([x, y1 + h2 - 0.04]); Q.push([x, y1 + h2 + 0.04]); } strip(P, Q, Z, -0.12, LIME); }
    for (let i = 0; i < 4; i++) { const l = x0 + lw * i + 0.05, r = l + lw - 0.1, ny = 14;
      for (const [a, b] of [[l, (l + r) / 2], [(l + r) / 2, r]]) { for (let k = 0; k < ny; k++) pane(a, y0 + (y1 - y0) * k / ny, b, y0 + (y1 - y0) * (k + 1) / ny, Z, 1); } }
    for (let i = 0; i < N; i++) { const [a, ya] = arc(i / N), [b, yb2] = arc((i + 1) / N); pane(a, y1, b, Math.max(ya, yb2), Z, 1); }
  } else if (kind === 11) {
    // two narrow double-hung windows with a brick pier between them: thin plain stone sill and lintel, small panes in the upper sash
    const Z = -0.12, pw = PIER[11] * bw, c = (x0 + x1) / 2, t = 0.05, my = (y0 + y1) / 2 + 0.02;
    for (const [a, b] of [[x0, c - pw], [c + pw, x1]]) {
      S.reveal(a, b, y0, y1, Z, BUFF); S.horz(y0, a - 0.09, b + 0.09, [[-0.12, 0], [-0.12, 0.045], [-0.015, 0.06], [0.015, Z]], LIME, true); S.box(a - 0.09, b + 0.09, y1, y1 + 0.13, -0.01, 0.012, LIME);
      const bar = (p, q, r, s, z) => F.box(p, q, r, s, Z - 0.02, Z + z, SASH); bar(a, a + t, y0, y1, 0.06); bar(b - t, b, y0, y1, 0.06); bar(a, b, y1 - t, y1, 0.06); bar(a, b, y0, y0 + 0.07, 0.03); bar(a + t, b - t, my - 0.028, my + 0.028, 0.045);
      const m1 = (a + b) / 2; F.vert(m1, y0 + 0.07, y1 - t, [[-0.011, Z], [-0.006, Z + 0.024], [0.006, Z + 0.024], [0.011, Z]], SASH); for (const y of [my + (y1 - t - my) * 0.5, y0 + 0.07 + (my - y0 - 0.07) * 0.5]) F.horz(y, a + t, b - t, [[-0.011, Z], [-0.006, Z + 0.022], [0.006, Z + 0.022], [0.011, Z]], SASH);
      pane(a, y0, m1, my, Z, 0.5); pane(m1, y0, b, my, Z, 0.5); pane(a, my, m1, y1, Z + 0.012, 0.5); pane(m1, my, b, y1, Z + 0.012, 0.5);
    }
  } else if (kind === 7) {
    const Z = -0.22; S.reveal(x0, x1, y0, y1, Z, BUFF);
    for (let i = 0; i < 4; i++) { const a = x0 - 0.1 + (x1 - x0 + 0.2) * i / 4, b = x0 - 0.1 + (x1 - x0 + 0.2) * (i + 1) / 4; S.box(a + 0.003, b - 0.003, y1, y1 + 0.31, -0.01, 0.02, LIME.map((v) => v * (0.96 + (i * 31 % 7) * 0.01))); }
    S.horz(y0, x0 - 0.1, x1 + 0.1, [[-0.2, 0], [-0.2, 0.045], [-0.02, 0.06], [0.015, Z]], LIME, true);
    const bar = (a, b, c, d, z = 0.05) => F.box(a, b, c, d, Z - 0.02, Z + z, BRONZE), ty = h(184), e = 0.055;
    bar(x0, x0 + e, y0, y1); bar(x1 - e, x1, y0, y1); bar(x0, x1, y0, y0 + e); bar(x0, x1, y1 - e, y1); for (const p of [84 + 84, 84 + 260]) bar(m(p) - 0.035, m(p) + 0.035, y0, y1, 0.075); bar(x0, x1, ty - 0.035, ty + 0.035, 0.07);
    const xs = [x0, m(168), m(344), x1]; for (let i = 0; i < 3; i++) { pane(xs[i], y0, xs[i + 1], ty, Z, 0.35); pane(xs[i], ty, xs[i + 1], y1, Z, 0.35); if (i !== 1) { const a = xs[i] + 0.04, b = xs[i + 1] - 0.04; F.box(a + 0.03, a + 0.06, y0 + 0.08, ty - 0.06, Z, Z + 0.035, BRONZE); F.box(b - 0.06, b - 0.03, y0 + 0.08, ty - 0.06, Z, Z + 0.035, BRONZE); } }
  } else if (kind === 12) {
    // halls of the 1990s: a plain opening, stone sill, two lights and a cross bar low down in a pale metal frame
    const Z = -0.16, FR = [0.27, 0.255, 0.225], ty = y0 + (y1 - y0) * 0.38, xm = (x0 + x1) / 2, f = 0.055; S.reveal(x0, x1, y0, y1, Z, BUFF); S.horz(y0, x0 - 0.08, x1 + 0.08, [[-0.17, 0], [-0.17, 0.06], [-0.02, 0.07], [0.015, Z]], LIME, true);
    const bar = (a, b, c, d, z = 0.05) => F.box(a, b, c, d, Z - 0.02, Z + z, FR); bar(x0, x0 + f, y0, y1); bar(x1 - f, x1, y0, y1); bar(x0 + f, x1 - f, y0, y0 + f); bar(x0 + f, x1 - f, y1 - f, y1); bar(xm - 0.03, xm + 0.03, y0 + f, y1 - f, 0.04); bar(x0 + f, x1 - f, ty - 0.03, ty + 0.03, 0.045);
    for (const [a, b] of [[x0, xm], [xm, x1]]) { pane(a, y0, b, ty, Z, 0.4); pane(a, ty, b, y1, Z, 0.4); }
  } else if (kind === 10 || kind === 13) { // 13: pale bars and frame, a stone head
    // a plain opening in brick: flat head, thin stone sill, two sashes of small panes in a brown frame
    const Z = -0.2, pale = kind === 13, FR = pale ? [0.50, 0.49, 0.45] : [0.115, 0.09, 0.065], BAR = pale ? [0.55, 0.54, 0.50] : [0.20, 0.175, 0.145], my = (y0 + y1) / 2; S.reveal(x0, x1, y0, y1, Z, BUFF); S.horz(y0, x0 - 0.07, x1 + 0.07, [[-0.16, 0], [-0.16, 0.05], [-0.02, 0.06], [0.015, Z]], LIME, true);
    if (pale) S.box(x0 - 0.12, x1 + 0.12, y1, y1 + 0.2, 0, 0.03, LIME);
    const f = 0.07; F.box(x0, x0 + f, y0, y1, Z - 0.02, Z + 0.08, FR); F.box(x1 - f, x1, y0, y1, Z - 0.02, Z + 0.08, FR); F.box(x0 + f, x1 - f, y0, y0 + 0.1, Z - 0.02, Z + 0.05, FR); F.box(x0 + f, x1 - f, y1 - 0.09, y1, Z - 0.02, Z + 0.08, FR); F.box(x0 + f, x1 - f, my - 0.035, my + 0.035, Z - 0.02, Z + 0.05, FR);
    const a = x0 + f, w = x1 - x0 - 2 * f, pr = (k) => [[-0.011, Z], [-0.011, Z + k], [0.011, Z + k], [0.011, Z]]; for (const t of [1 / 3, 2 / 3]) F.vert(a + w * t, y0 + 0.1, y1 - 0.09, pr(0.025), BAR); for (const [lo, hi] of [[y0 + 0.1, my - 0.035], [my + 0.035, y1 - 0.09]]) for (const t of [1 / 3, 2 / 3]) F.horz(lo + (hi - lo) * t, a, x1 - f, pr(0.024), BAR);
    pane(x0, y0, x1, my, Z, 0.5); pane(x0, my, x1, y1, Z, 0.5);
  } else {
    // segmental brick arch over a double-hung sash
    const Z = -0.17, rise = 34 / PX * fh, w = x1 - x0, arc = (t, o = 0) => [x0 - o + (w + 2 * o) * t, y1 + (rise + o * 0.6) * 4 * t * (1 - t) + o * 0.35], N = 12; S.reveal(x0, x1, y0, y1, Z, BUFF, false);
    for (let i = 0; i < N; i++) {
      const [ax, ay] = arc(i / N), [bx, by] = arc((i + 1) / N); S.quad([ax, ay, Z], [bx, by, Z], [bx, by, 0], [ax, ay, 0], BUFF);
      const g = 0.0025, [cx, cy] = arc(i / N, 0.26), [dx, dy] = arc((i + 1) / N, 0.26), k = LIME.map((v) => v * (0.9 + (i * 29 % 13) * 0.011)), z = 0.022; // voussoirs
      S.quad([ax + g, ay, z], [bx - g, by, z], [dx - g, dy, z], [cx + g, cy, z], k); S.quad([ax, ay, 0], [bx, by, 0], [bx, by, z], [ax, ay, z], k); S.quad([cx, cy, z], [dx, dy, z], [dx, dy, 0], [cx, cy, 0], k);
      const t = 0.07, [ex, ey] = [ax, ay - t], [fx, fy] = [bx, by - t]; F.quad([ex, ey, Z + 0.07], [fx, fy, Z + 0.07], [bx, by, Z + 0.07], [ax, ay, Z + 0.07], WHITE); F.quad([ex, ey, Z], [fx, fy, Z], [fx, fy, Z + 0.07], [ex, ey, Z + 0.07], WHITE);
      pane(ax, y1 - 0.02, bx, Math.min(ay, by), Z + 0.02, 0);
    }
    S.horz(y0, x0 - 0.15, x1 + 0.15, [[-0.15, 0], [-0.15, 0.08], [-0.02, 0.095], [0.02, Z]], LIME, true);
    const f = 0.07, my = (y0 + y1) / 2 + 0.08, c = (x0 + x1) / 2;
    F.box(x0, x0 + f, y0, y1 + 0.02, Z - 0.02, Z + 0.07, WHITE); F.box(x1 - f, x1, y0, y1 + 0.02, Z - 0.02, Z + 0.07, WHITE);
    F.box(x0 + f, x1 - f, y0, y0 + 0.1, Z - 0.02, Z + 0.03, WHITE); F.box(x0 + f, x1 - f, my - 0.03, my + 0.03, Z - 0.02, Z + 0.055, WHITE);
    F.box(x0 + f, x0 + f + 0.045, y0, my, Z - 0.02, Z + 0.03, WHITE); F.box(x1 - f - 0.045, x1 - f, y0, my, Z - 0.02, Z + 0.03, WHITE); F.box(x0 + f, x0 + f + 0.045, my, y1 + 0.03, Z - 0.02, Z + 0.05, WHITE); F.box(x1 - f - 0.045, x1 - f, my, y1 + 0.03, Z - 0.02, Z + 0.05, WHITE);
    F.vert(c, y0, my, [[-0.012, Z], [-0.006, Z + 0.024], [0.006, Z + 0.024], [0.012, Z]], WHITE); F.vert(c, my, y1 + rise - 0.03, [[-0.012, Z], [-0.006, Z + 0.044], [0.006, Z + 0.044], [0.012, Z]], WHITE);
    pane(x0, y0, c, my, Z, 0.5); pane(c, y0, x1, my, Z, 0.5); pane(x0, my, c, y1, Z + 0.02, 0.5); pane(c, my, x1, y1, Z + 0.02, 0.5);
  }
  const p = [], uv = [], t = [], qd = []; GL.forEach(([a, b, c, d, z, k], i) => { const j = [Math.sin(i * 12.9) * k, Math.sin(i * 78.2) * k]; for (const [x, y] of [[a, b], [c, b], [c, d], [a, b], [c, d], [a, d]]) { p.push(x, y, z); uv.push(x / bw, y / fh); t.push(...j); qd.push(x - a, y - b, c - a, k === 1 ? d - b : 0); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aQuarry', new THREE.Float32BufferAttribute(qd, 4)); g.setAttribute('aTilt', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals();
  return { stone: S.build(), frame: F.build(), glass: g };
}

export function glassMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0 }), r = openRect(kind);
  return patch(m, 'unitGlass' + kind, (sh) => {
    sh.uniforms.uCell = { value: new THREE.Vector3(...CELL[kind], kind === 9 ? 12 : 5.5) }; sh.uniforms.uRect = { value: new THREE.Vector4(r[0], r[1], r[2], r[3] + r[4]) }; glassUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aTilt; attribute vec4 aQuarry; varying vec4 vQuarry; varying vec2 vCell, vTilt; varying vec3 vGW, vGN; varying float vSeed, vOpp, vHome;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 gw = instanceMatrix * vec4(transformed, 1.0); vGW = (modelMatrix * gw).xyz; vGN = normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)); vCell = uv; vTilt = aTilt; vQuarry = aQuarry;
        vOpp = dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz) > 1.004 ? 0.0 : 1.0; // a depth four parts in a thousand too great: no tree opposite
        vHome = instanceMatrix[2].w > 0.0 ? 0.0 : 1.0; // a millionth in the bottom row, which moves nothing: offices and classrooms
        vSeed = mod(floor(dot(instanceMatrix[3].xyz, vec3(3.17, 5.31, 4.73)) + 0.25), 997.0);`)
      // the wall is cut open for the eye only, its shadow is whole: the pane asks for the sun a hand's breadth before the wall, or no blind would ever stand in the sun
      .replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\n worldPosition.xyz += normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)) * 0.5;\n#endif\n#include <shadowmap_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vQuarry; varying vec2 vCell, vTilt; varying vec3 vGW, vGN; varying float vSeed, vOpp, vHome; uniform vec3 uCell; uniform vec4 uRect;` + GLASS_GLSL + ROOM_GLSL)
      .replace('#include <map_fragment>', `vec3 gV = normalize(vGW - cameraPosition), gW = normalize(vGN), roomCol; vec4 cover; float fine = 1.0 - smoothstep(0.008, 0.03, length(fwidth(vCell)));
        float sd = floor(vSeed + 0.5); rmCurt = vHome * 2.0 - 1.0; roomLook(vCell, gV, gW, sd, uRect, fine, roomCol, cover); diffuseColor.rgb = cover.rgb * cover.a;
        float lead = 0.0; if (vQuarry.w > 0.0) { vec2 e = min(vQuarry.xy, vQuarry.zw - vQuarry.xy), px = max(fwidth(vQuarry.xy), vec2(1e-5)), k = clamp((0.006 - e) / px + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.012 / px + 0.0); lead = max(k.x, k.y); }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045), lead);`)
      .replace('#include <normal_fragment_maps>', `// hand-set panes never sit in one plane
        vec2 sash = vTilt + winTilt(sd); vec3 paneN = paneNormal(vGW, gW, sash, ${kind === 7 ? '0.45' : '1.0'}); normal = normalize((viewMatrix * vec4(paneN, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        glTree = vOpp; vec4 gl = glassAt(vGW, gV, paneN, gW); ${kind === 8 || kind === 10 || kind === 12 ? 'float scr = flyScreen(vCell, uRect, sd); gl.a *= 1.0 - 0.62 * scr; roomCol = mix(roomCol, vec3(0.024), 0.4 * scr);' : ''} totalEmissiveRadiance += (roomCol * (1.0 - cover.a) * (1.0 - gl.a) + gl.rgb * gl.a) * (1.0 - lead);`);
  });
}

// what the frames of each kit are painted; a hall with a colour of its own (`frame` in halls.js, c.f of its cells) gets it by the instance
const PAINT = { 7: BRONZE, 8: WHITE, 10: [0.115, 0.09, 0.065], 11: SASH, 12: [0.27, 0.255, 0.225], 13: [0.50, 0.49, 0.45] };
// cells: { k: facade kind, x, y, z: lower left corner, dx, dz: direction along the wall, sx, sy: stretch to the real bay, cx, cy, cz: centre }
export function buildWindows(cells, scene, { radius = 70, max = 2600, lime = null, cast = false, mid = 0, budget = 150000 }) {
  const kinds = [0, 7, 8, 9, 10, 11, 12, 13], kits = {}, N = cells.length; for (const c of cells) { c.bare = !treeOpposite(c.cx, -c.cz, -c.dz, -c.dx); c.work = !homeAt(c.cx, -c.cz); }
  const stoneM = limestone(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...(lime || {}) }), true), frameM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  for (const k of kinds) {
    const g = makeKit(k), glass = glassMaterial(k), im = [[g.stone, stoneM], [g.frame, frameM], [g.glass, glass]].map(([a, b], i) => { const q = new THREE.InstancedMesh(a, b, max); q.frustumCulled = false; q.userData.instances = {}; q.count = 0; q.receiveShadow = true; q.castShadow = cast && i === 0; scene.add(q); return q; });
    im[1].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); im[1].instanceMatrix = im[2].instanceMatrix = im[0].instanceMatrix; kits[k] = im;
  }
  const far = mid > radius ? new MidWindows(kinds, kits, scene, { rect: openRect, pier: PIER, cell: CELL, budget, stoneM }) : null, rest = [];
  const last = new THREE.Vector3(1e9, 0, 0), M = new Float32Array(16); let was = -1;
  function update(cam, on = true) {
    const R = on ? radius : 0; if (last.distanceToSquared(cam) < 9 && was === R) return; last.copy(cam); was = R; const far2 = far && far.on && R ? mid * mid : 0; rest.length = 0;
    const n = { 0: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0, 13: 0 }, cand = [], R2 = (R + 0.6) ** 2;
    let r2 = R2;
    if (R) for (let i = 0; i < N; i++) { const c = cells[i], dx = c.cx - cam.x, dy = c.cy - cam.y, dz = c.cz - cam.z, d = dx * dx + dy * dy + dz * dz; if (d < R2) cand.push([d, c, dx, dz]); else if (d < far2 && dx * -c.dz + dz * c.dx <= 5) rest.push([d, c]); }
    if (cand.length > max) { cand.sort((a, b) => a[0] - b[0]); r2 = cand[max - 1][0]; }
    for (const [d, c, dx, dz] of cand) {
      if (far2 && d > r2 && dx * -c.dz + dz * c.dx <= 5) rest.push([d, c]);
      if (d > r2 || dx * -c.dz + dz * c.dx > 5) continue;                      // turned away from the camera
      const im = kits[c.k][0], a = im.instanceMatrix.array, o = n[c.k]++ * 16; if (n[c.k] > max) { n[c.k] = max; continue; }
      const z = c.bare ? 1.004 : 1; M.set([c.dx * c.sx, 0, c.dz * c.sx, 0, 0, c.sy, 0, 0, -c.dz * z, 0, c.dx * z, c.work ? 1e-5 : 0, c.x, c.y, c.z, 1]); a.set(M, o); { const t = kits[c.k][1].instanceColor.array, q = o / 16 * 3, B = PAINT[c.k]; t[q] = c.f && B ? c.f[0] / B[0] : 1; t[q + 1] = c.f && B ? c.f[1] / B[1] : 1; t[q + 2] = c.f && B ? c.f[2] / B[2] : 1; }
    }
    for (const k of kinds) { for (const q of kits[k]) { q.count = n[k]; q.visible = n[k] > 0; } const b = kits[k][0].instanceMatrix; b.clearUpdateRanges(); b.addUpdateRange(0, n[k] * 16); b.needsUpdate = true; const t = kits[k][1].instanceColor; t.clearUpdateRanges(); t.addUpdateRange(0, n[k] * 3); t.needsUpdate = true; }
    let cut = R ? Math.sqrt(r2) - 0.6 : 0;
    if (far) { const F = far2 ? far.fit(rest, mid) : 0; far.fill(rest, F); if (F - 0.6 > cut) cut = F - 0.6; }
    uSnap.value.set(cam.x, cam.y, cam.z, cut);
    return n;
  }
  return { update, cells, kits, far, get counts() { return kinds.map((k) => kits[k][0].count); }, tris: kinds.map((k) => kits[k].reduce((s, q) => s + q.geometry.attributes.position.count / 3, 0)) };
}
