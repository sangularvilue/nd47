// The quad's bench: heavy cast-aluminium ends in dark grey paint, slats of recycled plastic lumber, a small bronze plate, bolted down on a concrete pad of its
// own. Metres, top of the pad at y = 0, front towards +z. Proportions by eye. The words on the plate are only strokes: the real ones are private dedications.
import * as THREE from 'three';
import { piece, join, lathe, cbox, FIN } from './kit.js';

const X = 0.885, W = 0.024, CAST = { r: 0.5, m: 0.12, f: FIN.cast }, GREY = '#4b4f56', LUMBER = '#8e6c52';
export const PAD = { w: 2.2, back: -0.46, front: 0.94, top: 0.022 }; // top: above the turf's soil line, a hair under the walk's slabs
const jit = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
// side view, [z, y]
const POST = [[-0.408, 0.868], [-0.350, 0.70], [-0.292, 0.55], [-0.250, 0.43], [-0.246, 0.33], [-0.278, 0.17], [-0.330, 0.045], [-0.342, 0.0]], RAIL = [[-0.245, 0.432], [-0.10, 0.412], [0.08, 0.413], [0.228, 0.412]], LEG = [[0.128, 0.365], [0.190, 0.265], [0.230, 0.14], [0.234, 0.0]], APRON = [[-0.225, 0.340], [-0.03, 0.362], [0.145, 0.338]];
const ARM = [[-0.305, 0.598], [-0.215, 0.640], [-0.07, 0.668], [0.09, 0.668], [0.180, 0.655], [0.221, 0.640], [0.238, 0.612], [0.224, 0.587], [0.198, 0.586], [0.188, 0.606], [0.201, 0.617]], ESS = [[0.196, 0.612], [0.156, 0.590], [0.134, 0.553], [0.152, 0.508], [0.178, 0.472], [0.170, 0.438]], BACK = [[-0.432, 0.80], [-0.380, 0.66], [-0.322, 0.53], [-0.275, 0.425], [-0.20, 0.392], [0, 0.386], [0.19, 0.386]];

const run = (pts, n, warp = (t) => t) => { const c = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), out = []; for (let i = 0; i <= n; i++) { const p = c.getPointAt(warp(i / n)), t = c.getTangentAt(warp(i / n)); out.push({ z: p.z, y: p.y, nz: t.y, ny: -t.z, t: warp(i / n) }); } return out; };
class Buf {
  p = []; n = []; e = []; i = [];
  v(x, y, z, nx, ny, nz, e) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.e.push(e); return this.e.length - 1; }
  q(a, b, c, d) { // wound to agree with the normals
    const P = this.p, g = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], A = g(a), B = g(b), C = g(c), u = B.map((v, k) => v - A[k]), w = C.map((v, k) => v - A[k]), N = this.n, s = (u[1] * w[2] - u[2] * w[1]) * N[3 * a] + (u[2] * w[0] - u[0] * w[2]) * N[3 * a + 1] + (u[0] * w[1] - u[1] * w[0]) * N[3 * a + 2];
    if (s >= 0) this.i.push(a, b, c, a, c, d); else this.i.push(a, c, b, a, d, c);
  }
  strip(loop, o0, x0, n0, o1, x1, n1, e, x, closed) { // between two lines that follow a loop: offset along its normal, distance across; n: [along the normal, across]
    const m = loop.length, id = loop.map((q) => [[o0, x0, n0], [o1, x1, n1]].map(([o, d, k]) => this.v(x + d, q.y + q.ny * o, q.z + q.nz * o, k[1], q.ny * k[0], q.nz * k[0], e)));
    for (let i = 0; i + (closed ? 0 : 1) < m; i++) { const j = (i + 1) % m; this.q(id[i][0], id[i][1], id[j][1], id[j][0]); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); g.userData.arris = Uint8Array.from(this.e); return g; }
}
const ROUND = 255, HOLLOW = 70; // what the paint does there
// a cast member: a thin web, and round its whole outline a flange, so that both sides show a deep channel
function member(b, pts, n, D, x, w = W, cap = 3, f = 0.010, web = 0.006) {
  const c = run(pts, n), side = (s) => c.map((q) => { const d = D(q.t); return { z: q.z + q.nz * s * d, y: q.y + q.ny * s * d, nz: q.nz * s, ny: q.ny * s }; }), turn = (q, s, d) => Array.from({ length: cap }, (_, k) => { const a = (k + 1) / (cap + 1) * Math.PI, C = Math.cos(a) * s, T = Math.sin(a) * s, nz = q.nz * C - q.ny * T, ny = q.ny * C + q.nz * T; return { z: q.z + nz * d, y: q.y + ny * d, nz, ny }; });
  const L = side(1), R = side(-1), loop = [...L, ...turn(c[n], 1, D(1)), ...R.slice().reverse(), ...turn(c[0], -1, D(0))], r = 0.004, wi = w - 0.001;
  b.strip(loop, 0, -w + r, [1, 0], 0, w - r, [1, 0], 0, x, true);
  for (const s of [-1, 1]) { b.strip(loop, 0, s * (w - r), [1, 0.15 * s], -f, s * w, [0.1, s], ROUND, x, true); b.strip(loop, -f, s * wi, [-1, 0.2 * s], -f - 0.003, s * web, [-1, 0.5 * s], HOLLOW, x, true);
    const id = c.map((q) => { const d = D(q.t) - f; return [1, -1].map((k) => b.v(x + s * web, q.y + q.ny * k * d, q.z + q.nz * k * d, s, 0, 0, HOLLOW)); }); for (let i = 0; i < n; i++) b.q(id[i][0], id[i][1], id[i + 1][1], id[i + 1][0]); }
}
// a solid bar with eased edges, bent along a line; w across, d in its own plane
function bar(b, pts, n, w, d, x, r = 0.005, warp) {
  const c = run(pts, n, warp), lp = c.map((q) => ({ ...q, w: w(q.t), d: d(q.t) }));
  const ring = (q) => { const { w: a, d: k } = q; return [[k, -a + r, 1, 0], [k, a - r, 1, 0], [k - r, a, 0, 1], [-k + r, a, 0, 1], [-k, a - r, -1, 0], [-k, -a + r, -1, 0], [-k + r, -a, 0, -1], [k - r, -a, 0, -1]]; };
  const id = lp.map((q) => ring(q).map(([o, a, no, na], i) => b.v(x + a, q.y + q.ny * o, q.z + q.nz * o, na, q.ny * no, q.nz * no, i === 0 || i === 1 ? 120 : 0)));
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) b.q(id[i][k], id[i][(k + 1) % 8], id[i + 1][(k + 1) % 8], id[i + 1][k]);
  for (const [i, s] of [[0, -1], [n, 1]]) { const q = lp[i], tz = q.ny * -s, ty = q.nz * s, v = ring(q).map(([o, a]) => b.v(x + a, q.y + q.ny * o, q.z + q.nz * o, 0, ty, tz, 0)); b.q(v[0], v[1], v[2], v[7]); b.q(v[7], v[2], v[3], v[6]); b.q(v[6], v[3], v[4], v[5]); }
}
// one length of lumber: h along the face, t thick, corners rounded (lower face corner by R), grooves cut in the face; face towards +z, h along y
function board(h, t, r, L, arc, { R = r, grooves = [], caps = true } = {}) {
  const P = [], H = h / 2, T = t / 2, corner = (cy, cz, a0, q) => { for (let k = 0; k <= arc; k++) { const a = a0 + k / arc * Math.PI / 2; P.push([cy + Math.sin(a) * q, cz + Math.cos(a) * q, Math.sin(a), Math.cos(a)]); } };
  corner(H - r, T - r, 0, r); corner(H - r, -T + r, Math.PI / 2, r); corner(-H + r, -T + r, Math.PI, r); corner(-H + R, T - R, Math.PI * 1.5, R);
  for (const g of grooves) P.push([g - 0.0055, T, 0, 1], [g - 0.0055, T, -0.8, 0.6], [g - 0.003, T - 0.006, -0.6, 0.8], [g + 0.003, T - 0.006, 0.6, 0.8], [g + 0.0055, T, 0.8, 0.6], [g + 0.0055, T, 0, 1]);
  const b = new Buf(), id = P.map(([y, z, ny, nz]) => [-L / 2, L / 2].map((x) => b.v(x, y, z, 0, ny, nz, 0))); for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) > 1e-5) b.q(id[i][0], id[i][1], id[j][1], id[j][0]); }
  if (caps) for (const s of [-1, 1]) { const v = [[-H + r, -T], [H - r, -T], [H - r, T], [-H + r, T]].map(([y, z]) => b.v(s * L / 2, y, z, s, 0, 0, 0)); b.q(...v); } return b.geo();
}
const put = (g, rx, y, z, x = 0) => g.rotateX(rx).translate(x, y, z);

export function benchIron(l, v = 0) { // l 0 near, 2 middle, 1 far; v: another copy
  const out = [], tone = (k) => { const c = new THREE.Color(LUMBER), s = 1 + 0.07 * jit(k, v + 3); return c.multiplyScalar(v === 1 && k === 6 ? 0.86 : s); };
  const post = run(POST, 60), at = (y) => post.reduce((a, q) => (Math.abs(q.y - y) < Math.abs(a.y - y) ? q : a)), L = 2 * (X - 0.007);
  // back: four wide slats between the posts, lying on the posts' curve; seat: four, one with two grooves, the front one well rounded
  const backs = [0.816, 0.709, 0.604, 0.502].map((y) => at(y)), seat = [[-0.150, 0.099], [-0.043, 0.100], [0.073, 0.118], [0.194, 0.110]];
  backs.forEach((q, k) => { const i = post.indexOf(q), d = post[Math.max(0, i - 2)], e = post[i + 2], t = Math.atan2(d.z - e.z, d.y - e.y), z = q.z + 0.004, bow = l ? 0 : jit(k, v + 11) * 0.002; out.push(piece(put(l === 1 ? new THREE.BoxGeometry(L, 0.092, 0.034) : board(0.092, 0.036, 0.007, L, l ? 1 : 3, { caps: !l }), t, q.y + bow, z), tone(k), { r: 0.86, f: FIN.lumber })); q.rx = t; });
  seat.forEach(([z, w], k) => { const y = 0.4215 - (k === 3 ? 0.001 : 0); out.push(piece(put(l === 1 ? new THREE.BoxGeometry(L, w, 0.034) : board(w, 0.036, 0.007, L, l ? 1 : 4, { R: k === 3 ? 0.019 : 0.007, grooves: k === 2 && !l ? [-0.018, 0.018] : [], caps: !l }), -Math.PI / 2, y, z), tone(k + 4), { r: 0.84, f: FIN.lumber })); });
  if (l === 1) { const b = new Buf(), K = (k) => () => k; for (const x of [-X, X]) { bar(b, [POST[0], POST[2], POST[4], POST[7]], 3, K(W), K(0.03), x); bar(b, [RAIL[0], RAIL[3]], 1, K(W), K(0.05), x); bar(b, [LEG[0], LEG[2], LEG[3]], 2, K(W), K(0.025), x); bar(b, [ARM[0], ARM[2], ARM[5], ESS[2], ESS[5]], 4, K(W), K(0.011), x); } out.push(piece(b.geo(), GREY, CAST)); return join(out); }
  const b = new Buf(), N = (n) => (l ? Math.max(3, Math.round(n / 3)) : n), cap = l ? 1 : 4;
  for (const x of [-X, X]) {
    const o = Math.sign(x);
    member(b, POST, N(16), (t) => 0.033 + 0.004 * Math.cos(t * 9), x, W, cap); member(b, RAIL, N(7), () => 0.034, x, W + 0.002, cap); member(b, LEG, N(9), (t) => 0.026 + 0.004 * t, x, W, l ? 0 : 1);
    if (!l) member(b, APRON, 8, () => 0.020, x, 0.017, 2); else bar(b, APRON, 2, () => 0.015, () => 0.02, x);
    bar(b, ARM, l ? 7 : 19, (t) => 0.031 - 0.006 * Math.max(0, t - 0.75) * 4 - 0.006 * Math.max(0, 0.2 - t) * 5, (t) => 0.0115 - 0.004 * Math.max(0, t - 0.8) * 5, x, 0.006, (t) => (t < 0.36 ? t * 0.70 / 0.36 : 0.70 + (t - 0.36) * 0.30 / 0.64)); bar(b, ESS, N(11), (t) => 0.013 + 0.009 * Math.sin(t * Math.PI), (t) => 0.011 + 0.003 * Math.cos(t * 6.28), x);
    if (!l) bar(b, [[-0.275, 0.606], [-0.18, 0.640], [-0.05, 0.657], [0.09, 0.657], [0.185, 0.640]], 5, () => 0.007, () => 0.011, x, 0.002); // rib under the arm
    for (const [z, y] of [[-0.205, 0.334], [0.133, 0.330]]) { // bosses: a stepped ring round a bolt
      const rows = l ? [[0.043, -0.02], [0.043, 0.030], [0.024, 0.026], [0, 0.03]] : [[0.040, -0.028], [0.043, -0.02], [0.043, 0.026], [0.040, 0.030], [0.034, 0.030], [0.0325, 0.022], [0.026, 0.022], [0.0245, 0.027], [0.018, 0.027], [0.0165, 0.021], [0, 0.021]];
      out.push(piece(lathe(rows, l ? 8 : 20).rotateZ(-o * Math.PI / 2).translate(x, y, z), GREY, CAST)); if (!l) out.push(piece(new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 6).rotateZ(Math.PI / 2).translate(x + o * 0.027, y, z), '#15161a', { r: 0.45, m: 0.6 }));
    }
    for (const [z, s] of [[0.234, -1], [-0.342, 1]]) { // feet: a shoe, an anchor lug towards the middle, the bolt left standing out of its nut
      out.push(piece(cbox(0.056, 0.016, 0.078, 0.004).translate(x, 0.008, z), GREY, CAST)); if (l) continue; const q = z + s * 0.062;
      out.push(piece(new THREE.CylinderGeometry(0.023, 0.026, 0.014, 14).translate(x, 0.007, q), GREY, CAST), piece(cbox(0.040, 0.013, 0.05, 0.003).translate(x, 0.0065, z + s * 0.045), GREY, CAST), piece(new THREE.CylinderGeometry(0.0125, 0.0125, 0.011, 6).translate(x, 0.0195, q), '#77787a', { r: 0.5, m: 0.7, f: FIN.galv }), piece(new THREE.CylinderGeometry(0.0062, 0.0066, 0.036, 8).translate(x, 0.034, q), '#4a4643', { r: 0.6, m: 0.6, f: FIN.iron }));
    }
    if (!l) { // lugs and bolt ends in the channels, one pair a slat
      const bolt = (y, z, rx) => out.push(piece(put(cbox(0.016, 0.017, 0.017, 0.003), rx, y, z, x + o * 0.012), GREY, CAST), piece(new THREE.CylinderGeometry(0.0052, 0.0052, 0.011, 6).rotateZ(Math.PI / 2).translate(x + o * 0.0245, y, z), '#1b1c1f', { r: 0.5, m: 0.5 }));
      backs.forEach((q) => bolt(q.y, q.z, q.rx)); seat.slice(0, 3).forEach(([z]) => bolt(0.413, z, 0));
    }
  }
  for (const x of [-0.3, 0.3]) bar(b, BACK, N(11), () => 0.017, (t) => 0.010 + 0.008 * Math.sin(t * Math.PI), x); // two inner supports
  out.push(piece(b.geo(), GREY, CAST));
  if (!l) { // dark bolt heads in the slats over each support, and the plate
    const dome = () => new THREE.SphereGeometry(0.0055, 8, 3, 0, 6.283, 0, 1.571).scale(1, 0.4, 1); for (const x of [-0.3, 0.3]) { backs.forEach((q) => out.push(piece(put(dome().rotateX(Math.PI / 2).translate(0, 0, 0.0218), q.rx, q.y, q.z, x), '#17181b', { r: 0.4, m: 0.5 }))); seat.forEach(([z]) => out.push(piece(dome().translate(x, 0.4393, z), '#17181b', { r: 0.4, m: 0.5 }))); }
  }
  const q = backs[1], P = (g, x, y, z, c, o) => piece(put(g.translate(x, y, z + 0.022), q.rx, q.y, q.z), c, o); out.push(P(cbox(0.098, 0.072, 0.005, 0.001), 0, 0, 0.0025, '#1d1611', { r: 0.62, m: 0.2, f: FIN.iron }));
  if (!l) for (let k = 0; k < 6; k++) { let x = -0.034 + 0.012 * Math.abs(jit(k, v + 5)); const end = 0.036 - 0.014 * Math.abs(jit(k, v + 8)); for (let j = 0; x < end - 0.004; j++) { const w = Math.min(end - x, 0.007 + 0.007 * Math.abs(jit(k * 7 + j, v + 2))); out.push(P(new THREE.PlaneGeometry(w, 0.0024), x + w / 2, 0.0245 - k * 0.0098, 0.0056, '#6f6048', { r: 0.6, m: 0.3 })); x += w + 0.0028; } } // raised strokes, no words
  return join(out);
}

// Its pad: a broom-finished slab poured against the walk's edge, a cold joint in front, turf creeping over the back and sides
export function benchPad(l, v = 0) {
  const d = PAD.front - PAD.back, z = (PAD.front + PAD.back) / 2, out = [piece((l ? new THREE.BoxGeometry(PAD.w, 0.22, d) : cbox(PAD.w, 0.22, d, 0.009)).translate(0, -0.11, z), '#c2b7a4', { r: 0.93, f: FIN.pad }), piece(new THREE.BoxGeometry(PAD.w, 0.1, 0.07).translate(0, -0.062, PAD.front + 0.033), '#2b251c', { r: 1, f: FIN.sod })];
  if (l) return join(out);
  const p = [], n = [], ix = [], tint = []; const blade = (x, z, dx, dz, len, w) => { const o = p.length / 3, a = Math.hypot(dx, dz) || 1, ux = dx / a, uz = dz / a; for (let k = 0; k < 3; k++) { const t = k / 2, r = len * t, y = -0.012 + len * (0.95 * t - 0.72 * t * t); for (const s of k < 2 ? [-1, 1] : [0]) { p.push(x + ux * r - uz * s * w * (1 - t * 0.5), Math.max(y, k ? 0.003 : -0.02), z + uz * r + ux * s * w * (1 - t * 0.5)); n.push(ux * 0.3, 0.95, uz * 0.3); tint.push(0); } } for (const [i, j, k] of [[0, 1, 2], [1, 3, 2], [2, 3, 4]]) ix.push(o + i, o + j, o + k, o + i, o + k, o + j); };
  const H = PAD.w / 2, lots = [[], [], []]; for (let i = 0; i < 330; i++) { const a = Math.abs(jit(i, v + 21)), c = jit(i, v + 33), len = 0.035 + 0.05 * Math.abs(jit(i, 5)), clump = 0.5 + 0.5 * Math.sin(a * 23 + v * 2 + (i % 3)), k = i % 3; if (Math.abs(jit(i, 9)) > 0.35 + 0.65 * clump) continue; lots[k].push(i % 5 < 3 ? [(a * 2 - 1) * H, PAD.back - 0.012, c * 0.8, 1, len * (0.7 + 0.6 * clump)] : [(c > 0 ? 1 : -1) * (H + 0.012), PAD.back + a * (d - 0.12), c > 0 ? -1 : 1, jit(i, 3), len * 0.75]); }
  lots.forEach((list, k) => { p.length = n.length = ix.length = 0; for (const [x, z, dx, dz, len] of list) blade(x, z, dx, dz, len, 0.0021); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex([...ix]); out.push(piece(g, ['#5f7a2c', '#718838', '#8d8a4a'][k], { r: 0.7, f: FIN.sod })); });
  return join(out);
}
