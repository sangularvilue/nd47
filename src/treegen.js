// Tree growth. Broadleaves: twig ends are spread evenly in the outer shell of a species-shaped crown and joined back to the stems on short ways, so the crown is closed by leaves
// and the wood inside is bare. Conifers: whorls on a straight leader.
// Every tree gives wood tubes and leaf cards (small leafy sprays from assets/tex/sprays.webp) in two levels of detail.
import * as THREE from 'three';
import { mulberry } from './geo.js';

export const KEEP = 0.55, GROW = 1.22, CAST = 0.3;             // the simplified level keeps this share of the sprays and enlarges them; shadows are cast by the share CAST, larger still
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// h height, cb crown base, r crown radius, prof(t) radius along the crown (0 base .. 1 top), rt trunk radius, tw spray size, n sprays
const dome = (a, b) => (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.94 + 0.06), a)), b);
// Broadleaves: fine length of a growth step, shell distance between twig ends, leaders stems the trunk divides into, fork height of the first division (share of cb), out how far
// the stems lean out, vase they rise first and arch over later, droop of the lowest twigs, open extra gaps, lean of the trunk, imp pixels of one far view
export const VARIANTS = [
  { id: 'mapleS', sp: 'maple', h: 6.5, cb: 1.6, r: 2.5, prof: dome(0.8, 0.6), rt: 0.095, tw: 0.44, cells: [0, 1], bark: 'maple', fine: 0.26, shell: 0.64, leaders: 2, fork: 0.7, lean: 0.03, imp: 80 },
  { id: 'mapleM', sp: 'maple', h: 13, cb: 2.8, r: 5.3, prof: dome(0.74, 0.54), rt: 0.22, tw: 0.5, cells: [0, 1], bark: 'maple', fine: 0.32, shell: 0.86, leaders: 3, fork: 0.92, lean: 0.02, imp: 144 },
  { id: 'mapleM2', sp: 'maple', h: 13.6, cb: 2.7, r: 5.1, prof: dome(0.66, 0.6), rt: 0.23, tw: 0.5, cells: [1, 0], bark: 'maple', fine: 0.32, shell: 0.86, leaders: 2, fork: 0.58, lean: 0.1, seed: 5311, imp: 128 },
  { id: 'mapleL', sp: 'maple', h: 20, cb: 3.6, r: 8.2, prof: dome(0.74, 0.52), rt: 0.38, tw: 0.61, cells: [0, 1], bark: 'maple', fine: 0.42, shell: 1.18, leaders: 4, imp: 160 },
  { id: 'mapleL2', sp: 'maple', h: 20.6, cb: 4.4, r: 7.4, prof: dome(0.86, 0.56), rt: 0.4, tw: 0.61, cells: [1, 0], bark: 'maple', fine: 0.42, shell: 1.18, leaders: 3, fork: 1.0, lean: 0.09, seed: 7703, imp: 160 },
  // wide, with low limbs that leave the trunk almost level
  { id: 'oakM', sp: 'oak', h: 14, cb: 3.0, r: 6.1, prof: dome(0.68, 0.5), rt: 0.28, tw: 0.56, cells: [2, 3], bark: 'oak', fine: 0.34, shell: 0.95, leaders: 3, fork: 0.85, out: 1.45, droop: 0.09, lean: 0.05, imp: 144 },
  { id: 'oakL', sp: 'oak', h: 23, cb: 4.2, r: 8.9, prof: dome(0.72, 0.48), rt: 0.5, tw: 0.66, cells: [2, 3], bark: 'oak', fine: 0.44, shell: 1.26, leaders: 4, fork: 0.9, out: 1.4, droop: 0.1, lean: 0.03, imp: 160 },
  // a vase: steep stems from one height that arch over at the top, the outermost twigs hanging
  { id: 'elmM', sp: 'elm', h: 14, cb: 4.0, r: 5.0, prof: dome(1.45, 0.72), rt: 0.23, tw: 0.52, cells: [4], bark: 'oak', fine: 0.32, shell: 0.85, leaders: 4, fork: 0.8, vase: 1, droop: 0.12, lean: 0.03, imp: 144 },
  { id: 'elmL', sp: 'elm', h: 22, cb: 6.2, r: 8.2, prof: dome(1.5, 0.72), rt: 0.42, tw: 0.62, cells: [4], bark: 'oak', fine: 0.44, shell: 1.2, leaders: 5, fork: 0.8, vase: 1, droop: 0.12, lean: 0.02, imp: 160 },
  // dense and oval, one stem to the top
  { id: 'lindenS', sp: 'linden', h: 6.5, cb: 1.9, r: 2.5, prof: dome(0.58, 0.62), rt: 0.085, tw: 0.42, cells: [6], bark: 'maple', fine: 0.26, shell: 0.64, leaders: 1, droop: 0.08, lean: 0.02, imp: 80 },
  { id: 'lindenM', sp: 'linden', h: 15, cb: 2.9, r: 5.0, prof: dome(0.58, 0.62), rt: 0.24, tw: 0.52, cells: [6], bark: 'maple', fine: 0.32, shell: 0.9, leaders: 1, droop: 0.13, lean: 0.02, imp: 128 },
  { id: 'sycamoreL', sp: 'sycamore', h: 23, cb: 5.2, r: 8.5, prof: dome(0.85, 0.5), rt: 0.45, tw: 0.7, cells: [7], bark: 'smooth', fine: 0.46, shell: 1.3, leaders: 3, fork: 1.0, out: 1.2, lean: 0.06, imp: 160 },
  // feathery and open, the top broad and flat
  { id: 'locustM', sp: 'locust', h: 13.5, cb: 3.2, r: 6.2, prof: dome(1.15, 0.55), rt: 0.2, tw: 0.6, cells: [8], bark: 'oak', fine: 0.34, shell: 1.0, leaders: 3, fork: 0.8, out: 1.2, lean: 0.07, open: 0.1, imp: 128 },
  { id: 'birchM', sp: 'birch', h: 11.5, cb: 2.9, r: 2.85, prof: dome(0.66, 0.75), rt: 0.12, tw: 0.46, cells: [9], bark: 'smooth', tint: 0xf6f2ea, fine: 0.28, shell: 0.66, leaders: 1, droop: 0.13, lean: 0.05, open: 0.04, imp: 128 },
  { id: 'beechM', sp: 'beech', h: 12, cb: 2.3, r: 5.6, prof: dome(0.66, 0.58), rt: 0.2, tw: 0.52, cells: [5], bark: 'smooth', fine: 0.32, shell: 0.96, leaders: 2, fork: 1.0, droop: 0.09, lean: 0.03, imp: 128 },
  { id: 'multiS', sp: 'multi', h: 5, cb: 1.15, r: 2.6, prof: dome(0.95, 0.55), rt: 0.075, tw: 0.38, cells: [5], bark: 'maple', stems: 5, fine: 0.22, shell: 0.62, leaders: 5, fork: 0.08, out: 0.9, droop: 0.06, imp: 80 },
  { id: 'weepL', sp: 'weep', con: 1, h: 23, cb: 2.6, r: 7.2, rt: 0.42, tw: 0.56, n: 11000, cells: [12], bark: 'pine', gap: 0.8, pow: 0.55, rise: 0.5, needle: 1 },
  { id: 'pineM', sp: 'pine', con: 1, h: 14, cb: 2.4, r: 3.4, rt: 0.2, tw: 0.5, n: 2700, cells: [10, 11], bark: 'pine', gap: 0.8, pow: 0.7, rise: 0.35, needle: 1 },
  { id: 'pineL', sp: 'pine', con: 1, h: 23, cb: 6.0, r: 4.8, rt: 0.34, tw: 0.55, n: 4600, cells: [10, 11], bark: 'pine', gap: 1.1, pow: 0.6, rise: 0.3, needle: 1 },
  { id: 'spruceS', sp: 'spruce', con: 1, h: 7, cb: 0.25, r: 1.9, rt: 0.09, tw: 0.3, n: 5600, cells: [12, 13], bark: 'pine', gap: 0.28, pow: 0.95, rise: -0.1, needle: 1 },
  { id: 'spruceM', sp: 'spruce', con: 1, h: 15, cb: 0.7, r: 3.1, rt: 0.2, tw: 0.44, n: 10000, cells: [12, 13], bark: 'pine', gap: 0.5, pow: 0.9, rise: -0.15, needle: 1 },
  { id: 'bspruceM', sp: 'bspruce', con: 1, h: 10, cb: 0.12, r: 2.75, rt: 0.17, tw: 0.36, n: 11000, cells: [13], bark: 'pine', gap: 0.36, pow: 1.02, rise: -0.08, needle: 1 },
  { id: 'hemlockM', sp: 'hemlock', con: 1, h: 15, cb: 2.6, r: 4.2, rt: 0.2, tw: 0.42, n: 10000, cells: [12], bark: 'pine', gap: 0.5, pow: 0.78, rise: -0.02, needle: 1 },
];

const vnoise = (() => {                             // smooth 3D value noise 0..1
  const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, f = (t) => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), w = f(z - k);
    return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); };
})();

// Trees with shell: planned from the outside in. Twig ends stand evenly, a set distance apart, in the outer layer of the crown where the light is,
// and the few steep stems the trunk forks into send limbs, branches and twigs out to reach every one of them.
// So every twig carries leaves, the outline is closed by leaves and not by masses, and the wood inside is bare and rises steeply, as on a maple in a lawn.
function outsideIn(s, rng) {
  const cH = s.h - s.cb, R = s.r, D = s.fine, sd = rng() * 50, lean = rng() * 6.283, N = [], add = (x, y, z, k) => N.push({ x, y, z, to: -1, w: 1, ...k }) - 1;
  const env = (a, t) => R * s.prof(t) * (1 + 0.44 * (vnoise(Math.cos(a) * 1.6 + sd, t * 3.4, Math.sin(a) * 1.6 + sd) - 0.5) + 0.4 * (vnoise(Math.cos(a) * 4 + sd, t * 9, Math.sin(a) * 4) - 0.5) + (0.07 + (s.lean || 0)) * Math.cos(a - lean));
  // trunk, and the stems it forks into one above the other
  let last = -1; const stem = [], put = (x, y, z, p) => { const i = add(x, y, z, { stem: 1 }); N[i].to = p; stem.push(i); return i; }, fork = s.cb * (s.fork ?? 0.82), tilt = (y) => (s.lean || 0) * Math.min(y, s.cb * 1.5) * Math.min(1, y), top = s.cb + cH * 0.86, foot = [];
  for (let y = 0; y < fork + (s.leaders - 2) * D * 1.3 + 0.01; y += D) { const k = y / s.h; last = put(Math.cos(lean) * tilt(y) + Math.cos(lean) * R * 0.05 * Math.sin(k * 9) + (vnoise(y * 0.5, sd, 1) - 0.5) * R * 0.11 * Math.min(1, k * 5), y, Math.sin(lean) * tilt(y) + Math.sin(lean) * R * 0.05 * Math.sin(k * 9) + (vnoise(y * 0.5, 3, sd) - 0.5) * R * 0.11 * Math.min(1, k * 5), last); foot.push(last); }
  for (let k = 0; k < s.leaders; k++) {      // no pole to the top: the trunk itself divides, and every stem leans out before it turns up; one of them, chance decides which, stays steeper
    const a = lean + 2 + k * (6.283 / s.leaders) + (rng() - 0.5) * 0.7, b = foot[Math.min(foot.length - 1, foot.length - s.leaders + 1 + Math.min(k, s.leaders - 2))], steep = k === s.leaders - 2 ? 0.55 : 1, L = (top - N[b].y) * (0.8 + 0.18 * rng()) / (steep < 1 ? 0.95 : 1); let p = b, x = N[b].x, y = N[b].y, z = N[b].z;
    for (let d = 0; d < L; d += D) { const f = d / L, out = (s.leaders < 2 ? 0.07 : s.vase ? 0.2 + 0.75 * f * f : 0.8 * (1 - f) * (s.out || 1) + 0.2) * (0.8 + 0.4 * rng()) * steep, l = Math.hypot(out, 1), aa = a + 0.9 * (vnoise(d * 0.6, k * 9, sd) - 0.5); x += Math.cos(aa) * out / l * D; z += Math.sin(aa) * out / l * D; y += D / l; if (Math.hypot(x, z) > 0.62 * env(aa, (y - s.cb) / cH)) break; p = put(x, y, z, p); }
  }
  // twig ends
  const ends = [], cs = s.shell, G = new Map(), key = (x, y, z) => Math.floor(x / cs) * 73856093 ^ Math.floor(y / cs) * 19349663 ^ Math.floor(z / cs) * 83492791;
  for (let i = 0, miss = 0; i < 60000 && miss < 2600; i++) {
    const t = 0.01 + 0.985 * Math.pow(rng(), 0.92), a = rng() * 6.283, f = Math.sqrt(rng()), m = s.prof(t); if (rng() > m + 0.06) continue; const q = env(a, t) * f, x = Math.cos(a) * q, z = Math.sin(a) * q, y = s.cb + t * cH - (s.droop || 0.13) * f * f * cH * (1 - t) ** 2;
    const deep = Math.max(f, 1.08 - (s.h - y) / (0.28 * cH)), room = cs * (deep > 0.72 ? 1 : 1 + 1.5 * (0.72 - deep)); if (deep < 0.3 && y < s.cb + 0.5 * cH) continue;
    if (vnoise(x / (R * 0.24) + sd, y / (R * 0.2), z / (R * 0.24)) < 0.26 + (s.open || 0) || vnoise(x / 0.8, y / 0.7 + sd, z / 0.8) < 0.2) continue;       // here one sees through: a few wide gaps, many small ones
    if (rng() < 0.3 * Math.max(0, (f - 0.9) * 10) + 0.35 * Math.max(0, (t - 0.72) / 0.28)) continue;       // the rim and the top are bare first
    let ok = true; for (let u = -1; u <= 1 && ok; u++) for (let v = -1; v <= 1 && ok; v++) for (let w = -1; w <= 1 && ok; w++) for (const e of G.get(key(x + u * cs, y + v * cs, z + w * cs)) || []) if ((e[0] - x) ** 2 + (e[1] - y) ** 2 * 1.5 + (e[2] - z) ** 2 < Math.min(1, room * room / cs / cs) * cs * cs * 0.8 || rng() < (room / cs - 1) * 0.5) { ok = false; break; }
    if (!ok) { miss++; continue; } miss = 0; const k = key(x, y, z); (G.get(k) || G.set(k, []).get(k)).push([x, y, z]); ends.push(add(x, y, z, { end: 1, deep }));
  }
  // from the stems outwards, nearest first: every twig end springs from the wood that reaches it on the shortest way without a sharp turn, so twigs share branches and branches limbs
  const W = [], len = new Map(), to = (i) => { const n = N[i], q = N[n.to]; if (!q) return [0, 1, 0]; const l = Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z) || 1; return [(n.x - q.x) / l, (n.y - q.y) / l, (n.z - q.z) / l]; };
  for (const j of stem) { len.set(j, 0); if (N[j].y > fork) W.push({ i: j, d: to(j), L: 0, k: 0 }); }
  const far = (i) => { let m = 1e9; for (const j of stem) { const q = N[j], p = N[i]; if (q.y < fork) continue; m = Math.min(m, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)); } return m; };
  for (const [i] of ends.map((i) => [i, far(i)]).sort((a, b) => a[1] - b[1])) {
    const n = N[i]; let b = null, bd = 1e9;
    for (const w of W) { const q = N[w.i], x = n.x - q.x, y = n.y - q.y, z = n.z - q.z, l2 = x * x + y * y + z * z; if (l2 >= bd * bd) continue; const l = Math.sqrt(l2), c = (x * w.d[0] + y * w.d[1] + z * w.d[2]) / (l || 1), rise = y / (l || 1), cost = (l + 0.05) * (1 + 2.2 * Math.max(0, 0.62 - c) + 0.8 * Math.max(0, -0.15 - rise)) + 0.3 * w.L + w.k * 0.35; if (cost < bd) { bd = cost; b = w; } }
    const q = N[b.i], l = Math.hypot(n.x - q.x, n.y - q.y, n.z - q.z), m = Math.max(1, Math.round(l / D)), c = [q.x + b.d[0] * l * 0.4, q.y + b.d[1] * l * 0.4, q.z + b.d[2] * l * 0.4]; b.k++; let p = b.i, L = b.L;
    // thin wood never runs straight: it turns a little at every bud, sags under its leaves and lifts its tip
    const hx = n.z - q.z, hz = q.x - n.x, hl = Math.hypot(hx, hz) || 1, zig = Math.min(0.055, 0.03 * l + 0.012), vz = rng() - 0.5, sag = 0.1 * l * Math.min(1, hl / (l || 1));
    for (let k = 1; k <= m; k++) { const t = k / m, u = 1 - t, x = u * u * q.x + 2 * u * t * c[0] + t * t * n.x, y = u * u * q.y + 2 * u * t * c[1] + t * t * n.y, z = u * u * q.z + 2 * u * t * c[2] + t * t * n.z, e = k === m ? 0 : ((k >> 1) % 2 ? 1 : -1) * zig * (0.6 + 0.8 * rng()), j = k === m ? i : add(x, y, z, { zx: hx / hl * e, zy: vz * e - sag * Math.sin(Math.PI * t ** 1.6), zz: hz / hl * e }); N[j].to = p; L += l / m; W.push({ i: j, d: to(j), L, k: 0 }); p = j; }
  }
  // parents first
  const kids = N.map(() => []); N.forEach((n, i) => { if (n.to >= 0) kids[n.to].push(i); }); const nodes = [], st = [[0, -1]];
  while (st.length) { const [i, p] = st.pop(), n = N[i], at = nodes.length; nodes.push({ x: n.x, y: n.y, z: n.z, p, kids: kids[i].length, end: n.end, deep: n.deep, zx: n.zx || 0, zy: n.zy || 0, zz: n.zz || 0 }); for (const k of kids[i]) st.push([k, at]); }
  // a stem ends where its last branch leaves it
  const has = nodes.map((n) => !!n.end); for (let i = nodes.length; i--;) if (has[i] && nodes[i].p >= 0) has[nodes[i].p] = true; const map = new Int32Array(nodes.length).fill(-1), out = []; nodes.forEach((n, i) => { if (!has[i]) return; map[i] = out.length; out.push({ ...n, p: n.p < 0 ? -1 : map[n.p] }); }); return out;
}
// Sprigs of a few large leaves: one ends the twig, the others stand in opposite pairs down the last half metre, each pair turned against the next
function sprigs(s, nodes, rng, share, cards) {
  const d = V3(0, 0, 0), n = V3(0, 0, 0), u = V3(0, 0, 0), v = V3(0, 0, 0), e = V3(0, 0, 0), rd = () => rng() * 2 - 1, cy = s.cb + 0.42 * (s.h - s.cb);
  nodes.forEach((q) => {
    if (!q.end || rng() > share) return; const a = nodes[q.p], b = a.p >= 0 ? nodes[a.p] : a, L1 = Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z), on = (t) => (t < L1 ? [q.x + (a.x - q.x) * t / L1, q.y + (a.y - q.y) * t / L1, q.z + (a.z - q.z) * t / L1] : (t = Math.min(1, (t - L1) / (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) || 1)), [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t]));
    d.set(q.x - b.x, q.y - b.y, q.z - b.z).normalize(); e.set(q.x, (q.y - cy) * 0.9, q.z).normalize(); u.set(-d.z, 0, d.x); if (u.lengthSq() < 0.02) u.set(1, 0, 0); u.normalize(); v.crossVectors(d, u);
    const roll = rng() * 0.6 - 0.3, bx = rd() * 0.45, by = rd() * 0.4, bz = rd() * 0.45, pairs = q.deep > 0.62 ? 3 : 2;
    for (let k = 0; k <= pairs * 2; k++) {
      const i = k ? (k + 1) >> 1 : 0, side = k % 2 ? 1 : -1, sz = s.tw * (0.82 + 0.36 * rng()) * (k ? 1 : 1.05), pt = on(i * s.shell * 0.3 - (i ? s.shell * 0.12 : 0) + rng() * 0.05), tw = roll + (i % 2 ? 0.1 : 0.55) * (rng() < 0.5 ? 1 : -1), out = k ? 0.75 + 0.45 * rng() : 0;
      const D2 = d.clone().multiplyScalar(Math.cos(out)).addScaledVector(u, side * Math.sin(out) * Math.cos(tw)).addScaledVector(v, side * Math.sin(out) * Math.sin(tw)); D2.y -= k ? 0.22 + 0.3 * rng() : 0.05 + 0.2 * rng(); D2.x += rd() * 0.15; D2.z += rd() * 0.15; D2.normalize();      // leaves are heavy: the last wood bows
      n.set(e.x * 0.75 + bx + rd() * 0.35, e.y * 0.5 + 0.55 + by + rd() * 0.35, e.z * 0.75 + bz + rd() * 0.35); n.addScaledVector(D2, -n.dot(D2)); if (n.lengthSq() < 0.03) n.set(rd(), rd(), rd()).addScaledVector(D2, 0); n.normalize();
      cards.push({ x: pt[0] - D2.x * sz * 0.02, y: pt[1] - D2.y * sz * 0.02, z: pt[2] - D2.z * sz * 0.02, d: D2.toArray(), n: n.toArray(), sz, cell: s.cells[(rng() * s.cells.length) | 0], flip: rng() < 0.5, rank: 0 });
    }
  });
}
function conifer(s, rng) {
  const nodes = [], add = (x, y, z, p) => nodes.push({ x, y, z, p, kids: 0 }) - 1, D = s.gap / 2, spine = []; let last = -1;
  for (let y = 0; y <= s.h - 0.1; y += D) { last = add((vnoise(y * 0.3, 1, 2) - 0.5) * 0.25, y, (vnoise(y * 0.3, 7, 2) - 0.5) * 0.25, last); if (last) nodes[last - 1].kids++; spine.push(last); }
  for (let y = s.cb, w = 0; y < s.h - (s.sp === 'pine' ? 0.35 : 0.2); y += s.gap * (0.8 + rng() * 0.4) * (s.sp === 'pine' ? 1 : 1 - 0.6 * ((y - s.cb) / (s.h - s.cb)) ** 3), w++) {
    const t = (y - s.cb) / (s.h - s.cb), n = Math.round((s.sp === 'pine' ? 4 : 5.5) + rng() * 2), a0 = rng() * 6.28, bole = spine[Math.min(spine.length - 1, Math.round(y / D))];
    for (let k = 0; k < n; k++) {
      if (s.sp === 'pine' && rng() < 0.2) continue;
      const a = a0 + k / n * 6.283 + (rng() - 0.5) * 0.5, L = (s.r * Math.pow(1 - t, s.pow) * (t < 0.12 ? 0.72 + t * 2.3 : 1) + 0.09) * (s.sp === 'pine' ? 0.72 + rng() * 0.42 : 0.62 + rng() * 0.55), st = Math.max(0.2, L / 9), ux = Math.cos(a), uz = Math.sin(a); let p = bole, b = nodes[bole], x = b.x, yy = b.y, z = b.z;
      const slope = s.rise + 0.55 * t + (rng() - 0.5) * 0.15;
      for (let d = 0, i = 0; d < L; d += st, i++) {
        const f = d / L, up = slope - (s.sp === 'weep' ? 1.1 * f * f : /spruce/.test(s.sp) ? 0.55 * (1 - f) * (1 - t) - 0.45 * f : 0.25 * Math.sin(f * 3.1) - 0.2 * f); x += ux * st; z += uz * st; yy += up * st; nodes[p].kids++; p = add(x, yy, z, p); nodes[p].out = f;
        if (i > 0) for (const sd of [-1, 1]) { const sl = (L - d) * 0.42 * (0.7 + rng() * 0.5); if (sl < 0.14 || (s.sp === 'pine' && f < 0.35)) continue; const aa = a + sd * (0.8 + rng() * 0.25), m = Math.max(1, Math.round(sl / st)); let q = p, X = x, Y = yy, Z = z; for (let j = 0; j < m; j++) { X += Math.cos(aa) * sl / m; Z += Math.sin(aa) * sl / m; Y += (s.sp === 'weep' ? -1.15 : /spruce/.test(s.sp) ? -0.12 : 0.18) * sl / m; nodes[q].kids++; q = add(X, Y, Z, q); nodes[q].out = f; } }
      }
    }
  }
  return nodes;
}

function radii(nodes, rt, straight) {
  const E = 2.35, r0 = 0.012, a = nodes.map(() => 0), kid = nodes.map(() => -1);
  for (let i = nodes.length; i--;) { if (!a[i]) a[i] = r0 ** E; const p = nodes[i].p; if (p >= 0) a[p] += a[i]; }
  const rb = a[0] ** (1 / E), pw = Math.log(rt / 0.008) / Math.log(rb / r0);
  nodes.forEach((n, i) => { n.r = rt * Math.pow(a[i] ** (1 / E) / rb, pw); });
  for (let i = 1; i < nodes.length; i++) { const p = nodes[i].p; if (kid[p] < 0 || nodes[kid[p]].r < nodes[i].r) kid[p] = i; }
  for (let k = 0; k < (straight ? 4 : 3); k++) { const q = nodes.map((n, i) => (n.p < 0 || kid[i] < 0 || n.y < 0.8 ? null : [n, nodes[n.p], nodes[kid[i]]])); const w = q.map((t) => t && ['x', 'y', 'z'].map((c) => t[0][c] * 0.5 + (t[1][c] + t[2][c]) * 0.25)); nodes.forEach((n, i) => { if (w[i]) [n.x, n.y, n.z] = w[i]; }); }
  if (!straight) for (const n of nodes) { // limbs are never straight: they kink and bow between forks
    const a = Math.min(1, Math.max(0, (n.y - 1.2) * 0.6)) * Math.min(1, 0.05 / n.r + 0.15), w = (k, f, o) => vnoise(n.x * f + o, n.y * f + k, n.z * f - o) - 0.5;
    n.dx = a * (0.3 * w(3, 1.1, 7) + 0.13 * w(9, 3.1, 1)); n.dy = a * (0.22 * w(17, 1.1, 4) + 0.12 * w(23, 3.1, 8)); n.dz = a * (0.3 * w(31, 1.1, 2) + 0.13 * w(37, 3.1, 5));
  }
  if (!straight) for (const n of nodes) { const k = Math.min(1, 0.02 / n.r); n.x += n.dx + n.zx * k; n.y += n.dy + n.zy * k; n.z += n.dz + n.zz * k; }
  return kid;
}

function wood(nodes, kid, lod, seed, low = 1.4, minR = lod ? 0.022 : 0.0085, thrift = false) {      // thrift: thin wood in few long pieces
  const pos = [], nor = [], uv = [], idx = [], done = new Uint8Array(nodes.length), forks = new Uint8Array(nodes.length), order = nodes.map((_, i) => i).filter((i) => i === 0 || kid[nodes[i].p] !== i);
  if (thrift && !lod) nodes.forEach((n, i) => { if (n.p >= 0 && kid[n.p] !== i) forks[n.p] = 1; });      // where something branches off, the long pieces must pass through
  // roots: a few buttresses of unequal strength at unequal distances, each running out into the ground
  const roots = [], rq = mulberry(Math.round(seed * 100) + 5); if (thrift) for (let k = 0, n = 4 + Math.floor(rq() * 2.4), a = rq() * 6.283; k < n; k++) { roots.push([a, 0.17 + 0.15 * rq(), 1.0 + 1.3 * rq(), 0.9 + 1.2 * rq()]); a += 6.283 / n * (0.65 + 0.7 * rq()); }
  const flare = (an, y, r) => { let f = 0.1 * Math.exp(-Math.max(0, y) / (r * 1.7)) + 0.07 * Math.max(0, 1 - y / 3); for (const [a, w, st, hi] of roots) { const d = Math.atan2(Math.sin(an - a), Math.cos(an - a)), t = Math.max(0, y) / (r * hi); f += st * Math.exp(-((d / (w * (1 + 0.5 * t))) ** 2)) * (0.72 * Math.exp(-t * 3) + 0.28 * Math.exp(-t * 1.0)) * (1 + 0.6 * Math.max(0, -y)); } return f; };
  let cut = -1; if (thrift && !lod) for (let i = 0; i >= 0; i = kid[i]) if (nodes[i].y > 3.2 && nodes[i].r < nodes[0].r * 0.8) { cut = i; order.push(i); break; }      // above the fork the trunk's many sides are not needed
  const X = V3(0, 0, 0), T = V3(0, 0, 0), U = V3(0, 0, 0), W = V3(0, 0, 0), q = V3(0, 0, 0);
  for (const s0 of order) build(s0);
  function build(s0) {
    const r0 = nodes[s0].r; if (r0 < minR) return;
    const ch = []; if (s0) { const p = nodes[nodes[s0].p]; ch.push([p.x, p.y, p.z, s0 === cut ? r0 * 1.02 : Math.min(r0 * 1.7, p.r)]); }
    for (let i = s0, k = 0; i >= 0 && nodes[i].r >= minR * 0.8; i = kid[i], k++) { const n = nodes[i], end = kid[i] < 0 || nodes[kid[i]].r < minR * 0.8, skip = thrift && !lod ? (n.r < 0.018 ? 2 : n.r < 0.045 ? 3 : n.r < 0.09 ? 2 : 1) : n.r < 0.03 ? (lod ? 3 : 2) : lod ? 2 : 1; if (s0 === 0 && n.y < low) continue; if (i === cut && s0 !== cut) { ch.push([n.x, n.y, n.z, n.r]); break; } if (forks[i] || (k % skip === 0 && !(thrift && !lod && s0 && k === 0 && n.r < 0.025)) || end) ch.push([n.x, n.y, n.z, end ? n.r * 0.5 : n.r]); }
    if (s0 === 0) { const b = nodes[0], hi = ch[0]; for (const y of (lod ? [1.0, 0.45, 0.15, 0.02, -0.4] : thrift ? [1.2, 0.85, 0.6, 0.42, 0.29, 0.19, 0.11, 0.04, -0.03, -0.12, -0.4] : [1.25, 0.9, 0.62, 0.42, 0.26, 0.13, 0.02, -0.12, -0.5])) { if (y > low * 0.9) continue; const f = Math.max(0, y) / Math.max(low, hi[1]); ch.unshift([b.x + (hi[0] - b.x) * f, y, b.z + (hi[2] - b.z) * f, b.r]); } }
    if (ch.length > 1) tube(ch, s0, r0);
  }
  // roots that break the surface: each leaves a buttress, winds out through the turf and dives half a metre to a metre from the trunk
  if (thrift) for (const [a, w, st, hi] of roots) {
    const r0 = nodes[0].r, b = nodes[0], L = (0.6 + 0.35 * st * rq()) * Math.min(1.25, (r0 / 0.3) ** 0.6), bend = (rq() - 0.5) * 1.3, ch = [], m = lod ? 3 : 7;
    for (let i = 0; i <= m; i++) { const t = i / m, d = r0 * 0.75 + t * (r0 * 0.75 + L), an = a + bend * t * t + (i ? (rq() - 0.5) * 0.16 : 0), r = r0 * (0.2 + 0.09 * st) * (1 - t) ** 0.65 + 0.018, up = 0.075 + r0 * 0.9 * hi * (1 - t) ** 3 + 0.085 * (1 - t) * (0.6 + 0.7 * rq()) - 0.05 * t * t; ch.push([b.x + Math.cos(an) * d, up - r, b.z - Math.sin(an) * d, r]); }
    tube(ch, -1, r0 * 0.4, lod ? 4 : 7);
  }
  function tube(ch, s0, r0, n) {
    const sides = n || (thrift && !lod ? (s0 === 0 ? 36 : r0 > 0.12 ? 9 : r0 > 0.05 ? 6 : r0 > 0.03 ? 4 : r0 > 0.022 ? 3 : 1) : r0 > 0.12 ? (lod ? 8 : 28) : r0 > 0.05 ? (lod ? 5 : 10) : r0 > 0.02 ? (lod ? 3 : 4) : 3), rep = Math.max(1, Math.round(6.283 * r0 / 0.8)), tile = 6.283 * r0 / rep, base = pos.length / 3, u0 = (s0 * 0.37) % 1; let v = (s0 * 0.71) % 1;
    U.set(1, 0, 0);
    const P = ch.map((c, i) => {
      const a = ch[Math.max(0, i - 1)], b = ch[Math.min(ch.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.addScaledVector(T, -U.dot(T)); if (U.lengthSq() < 1e-4) U.set(0, 0, 1).addScaledVector(T, -T.z); U.normalize(); W.crossVectors(T, U);
      const ring = []; for (let k = 0; k <= sides; k++) { const an = k / sides * (sides < 2 ? 3.14159 : 6.28319); let r = c[3];
        if (s0 === 0 && thrift) r *= 1 + flare(an, c[1], r0) + 0.05 * Math.sin(an * 3 + c[1] * 0.9 + seed); else if (s0 === 0) { const y = Math.max(0, c[1]), fl = Math.exp(-y / (r0 * 1.5)); r *= 1 + fl * (0.42 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(an * 5 + seed + Math.sin(an * 2 + seed) * 0.9), 1.6)) + 0.05 * Math.sin(an * 3 + y * 0.9 + seed); }
        if (c[3] > 0.05) r *= 1 + 0.2 * (vnoise(Math.cos(an) * 1.6 + seed, c[1] * 1.7, Math.sin(an) * 1.6 + s0) - 0.5) + (lod ? 0 : 0.09 * (vnoise(Math.cos(an) * 4 + seed, c[1] * 3.1, Math.sin(an) * 4 + s0) - 0.5)); // swellings and flutes
        ring.push([c[0] + (U.x * Math.cos(an) + W.x * Math.sin(an)) * r, c[1] + (U.y * Math.cos(an) + W.y * Math.sin(an)) * r, c[2] + (U.z * Math.cos(an) + W.z * Math.sin(an)) * r]); }
      return ring; });
    P.forEach((ring, i) => {
      if (i) v += Math.hypot(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1], ch[i][2] - ch[i - 1][2]) / tile;
      const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)];
      ring.forEach((p, k) => { const l = ring[sides < 2 ? 0 : k ? k - 1 : sides - 1], m = ring[sides < 2 ? 1 : k < sides ? k + 1 : 1]; X.set(m[0] - l[0], m[1] - l[1], m[2] - l[2]); T.set(B[k][0] - A[k][0], B[k][1] - A[k][1], B[k][2] - A[k][2]); q.crossVectors(T, X).normalize(); if (q.lengthSq() < 0.5) q.set(p[0] - ch[i][0], p[1] - ch[i][1], p[2] - ch[i][2]).normalize(); if (q.x * (p[0] - ch[i][0]) + q.y * (p[1] - ch[i][1]) + q.z * (p[2] - ch[i][2]) < 0) q.negate(); pos.push(...p); nor.push(q.x, q.y, q.z); uv.push(u0 + k / sides * rep, v); });
      if (i) for (let k = 0; k < sides; k++) { const a = base + (i - 1) * (sides + 1) + k, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return g;
}

// Leafy sprays on the thin wood
function sprays(s, nodes, kid, rng, share) {
  const cards = [], tips = [], N = Math.round(s.n * share), thr = s.con ? 0.016 : 0.02, d = V3(0, 0, 0), n = V3(0, 0, 0), o = V3(0, 0, 0);
  nodes.forEach((q, i) => { if (q.p < 0 || q.y < s.cb * 0.7) return; if (s.con ? q.out > (s.sp === 'pine' ? 0.4 : 0.1) || (q.out === undefined && kid[i] < 0) : q.r < thr) { tips.push(i); if (kid[i] < 0) tips.push(i, i); } });
  for (let i = tips.length; i--;) { const j = (rng() * (i + 1)) | 0; [tips[i], tips[j]] = [tips[j], tips[i]]; }
  const top = s.h, cy = (s.cb + top) / 2;
  if (s.shell) sprigs(s, nodes, rng, share, cards);
  else for (let c = 0; c < N && tips.length; c++) {
    const q = nodes[tips[c % tips.length]], p = nodes[q.p], f = rng(); d.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize();
    const sz = s.tw * (0.72 + rng() * 0.55) * (s.needle ? 1 - 0.5 * Math.max(0, (p.y - s.cb) / (s.h - s.cb)) ** 2 : 1), off = s.con ? 0 : s.fine ? sz * 0.3 : sz * 0.9, px = p.x + (q.x - p.x) * f + (rng() - 0.5) * off, py = p.y + (q.y - p.y) * f + (rng() - 0.5) * off, pz = p.z + (q.z - p.z) * f + (rng() - 0.5) * off;
    o.set(px, (py - cy) * 0.6, pz).normalize(); const rd = () => rng() * 2 - 1;
    if (s.sp === 'weep') { d.set(rd() * 0.35, -1, rd() * 0.35).normalize(); n.set(rd(), 0, rd()); }
    else if (s.needle) { // shoots along the branch lie flat, more or less; spruces also let twigs hang below it, which close the crown from the side and leave gaps between the whorls
      const hang = s.sp === 'spruce' ? c % 5 < 3 : s.sp === 'bspruce' ? c % 4 === 0 : s.sp === 'hemlock' ? c % 3 === 0 : 0, up = { pine: 0.75, bspruce: 0.16, hemlock: -0.22 }[s.sp] ?? -0.1, w = { pine: 0.6, bspruce: 0.62 }[s.sp] || 0.38;
      if (hang) { d.multiplyScalar(0.45).add(o.set(rd() * 0.3, s.sp === 'spruce' ? -0.95 : -0.6, rd() * 0.3)).normalize(); n.set(rd(), 0.15, rd()); } else { d.multiplyScalar(0.85).add(o.set(rd() * w, rd() * w * 0.6 + up, rd() * w)).normalize(); n.set(rd() * 0.6, s.sp === 'pine' ? rd() * 0.6 : s.sp === 'bspruce' ? 0.45 : 0.9, rd() * 0.6); }
    }
    else if (s.con) { d.multiplyScalar(0.8).add(o.set(rd(), rd() * 0.5 + (s.sp === 'pine' ? 0.35 : /^(spruce|hemlock)/.test(s.sp) ? -0.55 : -0.05), rd()).multiplyScalar(0.55)).normalize(); /spruce/.test(s.sp) ? n.set(rd(), 0.5, rd()) : s.sp === 'hemlock' ? n.set(rd(), 0.8, rd()) : n.set(rd() * 0.9, 1, rd() * 0.9); }  // spruce shoots stand all round the branch, so the crown is closed from the side as well
    else { d.multiplyScalar(0.55).addScaledVector(o, 0.5).add(o.set(rd(), rd() + 0.1 - (s.droop || 0.12), rd()).multiplyScalar(0.75)).normalize(); n.set(rd(), rd() * 0.7 + 0.12, rd()); }
    n.addScaledVector(d, -n.dot(d)).normalize(); if (n.lengthSq() < 0.5) continue;
    cards.push({ x: px - d.x * sz * 0.08, y: py - d.y * sz * 0.08, z: pz - d.z * sz * 0.08, d: d.toArray(), n: n.toArray(), sz, slim: s.slim, cell: s.cells[(rng() * s.cells.length) | 0], flip: rng() < 0.5, rank: 0 });
  }
  if (s.needle && s.sp !== 'weep') { // the top: closed whorls round a leader that stands clear
    const top = nodes.filter((q) => q.out === undefined && q.p >= 0).slice(-1)[0], len = Math.min(1.6, s.h * 0.11), m = Math.round(26 + 60 * s.tw);
    for (let i = 0; i < m; i++) { const f = (i + 0.5) / m, a = i * 2.39996, tilt = 0.12 + 1.05 * (1 - f) ** 0.8, sz = s.tw * (0.42 + 0.5 * (1 - f)) * (0.9 + 0.2 * rng()); d.set(Math.cos(a) * tilt, 1, Math.sin(a) * tilt).normalize(); n.set(-Math.sin(a), 0.2, Math.cos(a)).addScaledVector(d, -(d.y * 0.2)).normalize();
      cards.push({ x: top.x, y: top.y - len * (1 - f), z: top.z, d: d.toArray(), n: n.toArray(), sz, cell: s.cells[i % s.cells.length], flip: i % 2 > 0, rank: 0 }); }
  }
  // light reaching each spray: march a coarse density grid towards the sky
  const cs = s.r / 6.5, G = new Map(), key = (x, y, z) => ((x + 64) << 14) | ((y + 8) << 7) | (z + 64), at = (v) => Math.floor(v / cs);
  for (const c of cards) { c.cx = c.x + c.d[0] * c.sz * 0.5; c.cy = c.y + c.d[1] * c.sz * 0.5; c.cz = c.z + c.d[2] * c.sz * 0.5; const k = key(at(c.cx), at(c.cy), at(c.cz)); G.set(k, (G.get(k) || 0) + c.sz * c.sz); }
  const dirs = [[0, 1, 0, 1.4]]; for (let i = 0; i < 6; i++) dirs.push([Math.cos(i * 1.047) * 0.88, 0.47, Math.sin(i * 1.047) * 0.88, 1]); for (let i = 0; i < 4; i++) dirs.push([Math.cos(i * 1.57 + 0.4) * 0.94, -0.34, Math.sin(i * 1.57 + 0.4) * 0.94, 0.45]);
  const wsum = dirs.reduce((a, b) => a + b[3], 0), sd = rng() * 90;
  for (const c of cards) {
    let a = 0; for (const [x, y, z, w] of dirs) { let m = 0; for (let k = 1; k <= 7; k++) m += G.get(key(at(c.cx + x * cs * k), at(c.cy + y * cs * k), at(c.cz + z * cs * k))) || 0; a += w * Math.exp(-m * 0.42 * share ** -1 / (cs * cs)); }
    c.ao = Math.min(1, 0.12 + 1.15 * a / wsum);
    const t = (c.cy - s.cb) / (s.h - s.cb), out = Math.min(1.1, Math.hypot(Math.hypot(c.cx, c.cz) / s.r, (c.cy - cy) / (top - cy)));   // colour turns first at the top and on the outside, and works its way in
    c.mix = Math.min(1, Math.max(0, 0.42 * t + 0.55 * out * out + 0.24 * (vnoise(c.cx / s.r * 1.3 + sd, c.cy / s.r * 1.3, c.cz / s.r * 1.3) - 0.5) + (rng() - 0.5) * 0.1));
  }
  if (s.shell) for (const c of cards) { const q = s.r * 0.42, patch = vnoise(c.cx / q + sd, c.cy / q, c.cz / q + 7) * 0.7 + 0.3 * vnoise(c.cx / q * 2.7, c.cy / q * 2.7 + sd, c.cz / q * 2.7); c.mix = Math.min(1, Math.max(0, 0.45 * c.mix + 0.3 + 2.0 * (patch - 0.5))); }      // whole boughs turn before others
  // the simplified level keeps an even sample: shuffle, then rank by order
  for (let i = cards.length; i--;) { const j = (rng() * (i + 1)) | 0; [cards[i], cards[j]] = [cards[j], cards[i]]; } cards.forEach((c, i) => { c.rank = (i + 0.5) / cards.length; });
  return cards;
}
// How much sun gets through the rest of the crown to each spray, for a sun at its real height standing in each of the tree's own four quarters
// (instances are turned, the shader mixes the two nearest). A fine grid, read between cells, so that leaf masses shade each other softly.
function sunDepth(s, cards, sunY) {
  const cs = Math.max(s.r / 11, (s.h - s.cb) / 40), N = 48, g = new Float32Array(N * N * N), y0 = s.cb - 2 * cs, ix = (v) => v / cs + N / 2, at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= N || y >= N || z >= N ? 0 : g[(y * N + z) * N + x]);
  const each = (c, fn) => { const x = ix(c.cx) - 0.5, y = (c.cy - y0) / cs - 0.5, z = ix(c.cz) - 0.5, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); for (let k = 0; k < 8; k++) { const a = X + (k & 1), b = Y + (k >> 1 & 1), d = Z + (k >> 2), w = (k & 1 ? x - X : 1 - x + X) * (k >> 1 & 1 ? y - Y : 1 - y + Y) * (k >> 2 ? z - Z : 1 - z + Z); if (a >= 0 && b >= 0 && d >= 0 && a < N && b < N && d < N) fn((b * N + d) * N + a, w); } };
  for (const c of cards) each(c, (i, w) => { g[i] += c.sz * c.sz * w; });
  const ch = Math.sqrt(1 - sunY * sunY), P = { cx: 0, cy: 0, cz: 0 }, k = (s.shell ? 0.15 : 0.13 * Math.min(1, 5200 / cards.length * (s.r / 5) ** 2 * (0.58 / s.tw) ** 2)) / (cs * cs), soft = s.shell ? 0.35 : 0.88;       // shell: leaf area 0.3 of the card, half of it across the ray
  const ray = (X, Y, Z) => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => { let m = 0; for (let q = 1; q <= 13; q++) { const l = cs * (q + 0.1); P.cx = X + a * ch * l; P.cy = Y + sunY * l; P.cz = Z + b * ch * l; each(P, (i, w) => { m += g[i] * w; }); } return Math.exp(-m * k); });
  for (const c of cards) { const e = c.sz * 0.45; c.sun0 = ray(c.cx - c.d[0] * e, c.cy - c.d[1] * e, c.cz - c.d[2] * e); c.sun = ray(c.cx + c.d[0] * e, c.cy + c.d[1] * e, c.cz + c.d[2] * e); }     // at the foot and at the tip
  // light changes gently through a crown: spread every value over the sprays within about 2 m, and set the brightest tenth to 1
  const hs = Math.max(0.6, s.r / 5.5, (s.h - s.cb) / 18), M = 24, H = new Float32Array(M * M * M * 6), B = new Float32Array(M * M * M * 6), near = (c, fn) => { const x = c.cx / hs + M / 2 - 0.5, y = (c.cy - s.cb) / hs + 2.5, z = c.cz / hs + M / 2 - 0.5, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); for (let k = 0; k < 8; k++) { const a = X + (k & 1), b = Y + (k >> 1 & 1), d = Z + (k >> 2); if (a >= 0 && b >= 0 && d >= 0 && a < M && b < M && d < M) fn(((b * M + d) * M + a) * 6, (k & 1 ? x - X : 1 - x + X) * (k >> 1 & 1 ? y - Y : 1 - y + Y) * (k >> 2 ? z - Z : 1 - z + Z)); } };
  for (const c of cards) near(c, (i, w) => { for (let q = 0; q < 4; q++) H[i + q] += w * (c.sun[q] + c.sun0[q]) / 2; H[i + 4] += w * c.ao; H[i + 5] += w; });
  for (const st of [6, M * 6, M * M * 6]) { B.set(H); for (let i = st; i < H.length - st; i++) H[i] = B[i] * 0.5 + (B[i - st] + B[i + st]) * 0.25; }
  const read = (x, y, z) => { const v = [0, 0, 0, 0, 0, 0]; near({ cx: x, cy: y, cz: z }, (i, w) => { for (let q = 0; q < 6; q++) v[q] += H[i + q] * w; }); return v.map((q) => q / (v[5] || 1)); };
  for (const c of cards) { const e = c.sz * 0.45, a = read(c.cx - c.d[0] * e, c.cy - c.d[1] * e, c.cz - c.d[2] * e), b = read(c.cx + c.d[0] * e, c.cy + c.d[1] * e, c.cz + c.d[2] * e); c.ao = 0.75 * b[4] + 0.25 * c.ao; for (let q = 0; q < 4; q++) { c.sun0[q] = soft * a[q] + (1 - soft) * c.sun0[q]; c.sun[q] = soft * b[q] + (1 - soft) * c.sun[q]; } }
  const all = cards.flatMap((c) => c.sun).sort((a, b) => a - b), hi = all[Math.floor(all.length * 0.9)] || 1; for (const c of cards) for (const v of [c.sun, c.sun0]) for (let q = 0; q < 4; q++) v[q] = Math.min(1, v[q] / hi);
}
// The darkest tenth of the sprays, deep in the crown, is never seen: leave it out
const seen = (cards) => { const a = cards.map((c) => c.ao).sort((x, y) => x - y)[Math.floor(cards.length * 0.12)]; const k = cards.filter((c) => c.ao >= a); k.forEach((c, i) => { c.rank = (i + 0.5) / k.length; }); return k; };
export function cardGeometry(cards, crown, fold) {
  const n = cards.length, nv = fold ? 6 : 4, pos = new Float32Array(n * nv * 3), nor = new Int8Array(n * nv * 4), uv = new Float32Array(n * nv * 2), aC = new Float32Array(n * nv * 4), aV = new Uint8Array(n * nv * 4), aS = cards[0]?.sun && new Uint8Array(n * nv * 4), aD = aS && new Int8Array(n * nv * 4), aN = aS && new Int8Array(n * nv * 4), idx = new Uint32Array(n * (fold ? 12 : 6)), e = V3(0, 0, 0), N = V3(0, 0, 0), D = V3(0, 0, 0), b = V3(0, 0, 0); let v = 0, ii = 0;
  cards.forEach((c) => {
    D.fromArray(c.d); N.fromArray(c.n); e.crossVectors(D, N); const w = c.sz * 0.5 * (c.slim || 1), base = v, u0 = (c.cell % 4) / 4, v0 = 1 - Math.floor(c.cell / 4) / 4 - 0.25, m = 0.004, lift = fold ? 0.16 : 0;
    const col = fold ? [[-1, lift], [0, -lift], [1, lift]] : [[-1, 0], [1, 0]];
    for (const [a, l] of col) for (const h of [0, 1]) {
      const x = c.x + D.x * c.sz * h + e.x * w * a + N.x * w * l, y = c.y + D.y * c.sz * h + e.y * w * a + N.y * w * l - (h ? c.sz * 0.05 : 0), z = c.z + D.z * c.sz * h + e.z * w * a + N.z * w * l;
      pos.set([x, y, z], v * 3); b.set((x - crown.x) / crown.r, (y - crown.y) / crown.ry, (z - crown.z) / crown.r).normalize(); nor.set([b.x * 127, b.y * 127, b.z * 127, 0], v * 4);
      uv.set([u0 + m + (0.25 - 2 * m) * ((c.flip ? -a : a) * 0.5 + 0.5), v0 + m + (0.25 - 2 * m) * h], v * 2); aC.set([c.cx, c.cy, c.cz, c.rank], v * 4); aV.set([c.mix * 255, c.ao * 255, (c.rank * 7919 % 1) * 255, 0], v * 4); if (aS) { aS.set((h > 0.5 ? c.sun : c.sun0).map((q) => q * 255), v * 4); aD.set([D.x * 127, D.y * 127, D.z * 127, 0], v * 4); aN.set([N.x * 127, N.y * 127, N.z * 127, 0], v * 4); } v++;
    }
    if (fold) { idx.set([base, base + 2, base + 3, base, base + 3, base + 1, base + 2, base + 4, base + 5, base + 2, base + 5, base + 3], ii); ii += 12; } else { idx.set([base, base + 2, base + 3, base, base + 3, base + 1], ii); ii += 6; }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4)); g.setAttribute('aV', new THREE.BufferAttribute(aV, 4, true)); if (aS) { g.setAttribute('aS', new THREE.BufferAttribute(aS, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(aD, 4, true)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 4, true)); } g.setIndex(new THREE.BufferAttribute(n * nv > 65535 ? idx : new Uint16Array(idx), 1));
  return g;
}

export function growTree(s, i, share = 1, sunY = 0.5) {
  const rng = mulberry(s.seed || 1013 + i * 77), nodes = s.con ? conifer(s, rng) : outsideIn(s, rng), kid = radii(nodes, s.rt, s.con), all = sprays(s, nodes, kid, rng, share); if (s.fine || s.needle) sunDepth(s, all, sunY); const cards = s.fine || s.needle ? seen(all) : all;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = 0, z0 = 1e9, z1 = -1e9; for (const c of cards) { x0 = Math.min(x0, c.cx); x1 = Math.max(x1, c.cx); y0 = Math.min(y0, c.cy); y1 = Math.max(y1, c.cy); z0 = Math.min(z0, c.cz); z1 = Math.max(z1, c.cz); }
  const crown = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: (x1 - x0 + z1 - z0) / 4 + s.tw * 0.4, ry: (y1 - y0) / 2 + s.tw * 0.4 };
  // the last twigs are 8 mm thick: on broadleaved trees they are drawn too, or the sprays at the edge of the crown hang in the air
  return { ...s, baked: !!(s.fine || s.needle), i, crown, top: y1 + s.tw * 0.3, wood0: wood(nodes, kid, 0, i * 1.7, s.stems ? 0.12 : 1.4, s.con ? 0.0085 : 0.0079, !!s.shell), wood1: wood(nodes, kid, 1, i * 1.7, s.stems ? 0.12 : 1.4, 0.022, !!s.shell), leaf0: cardGeometry(cards, crown, false), leaf1: cardGeometry(cards.filter((c) => c.rank < KEEP), crown, false), nodes: nodes.length };
}

// A clipped shrub as a shell of sprays, 1 m high: outer leaves over a darker layer that hides the middle
export function shrubCards(n, size, cells, seed, loose = 0) {
  const rng = mulberry(seed), out = [], d = V3(0, 0, 0), nn = V3(0, 0, 0), o = V3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const y = 1 - 1.72 * ((i + 0.5) / n), a = i * 2.39996, e = Math.sqrt(Math.max(0, 1 - y * y)), inner = i % 4 === 0, sq = 1 / Math.max(0.78, Math.max(e, Math.abs(y))) ** 0.55, k = (inner ? 0.62 : 0.84 + rng() * 0.12) * (1 + loose * (rng() - 0.4)) * sq;
    o.set(Math.cos(a) * e, y, Math.sin(a) * e); const x = o.x * 0.5 * k, yy = 0.44 + o.y * 0.42 * k, z = o.z * 0.5 * k; if (yy < 0.03) continue;
    d.copy(o).add(nn.set(rng() - 0.5, rng() * 0.7, rng() - 0.5).multiplyScalar(1.5)).normalize(); nn.copy(o).add(V3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(1.1)); nn.addScaledVector(d, -nn.dot(d)).normalize();
    const sz = size * (0.8 + rng() * 0.45); out.push({ x: x - d.x * sz * 0.5, y: Math.max(0.01, yy - d.y * sz * 0.5), z: z - d.z * sz * 0.5, d: d.toArray(), n: nn.toArray(), sz, cx: x, cy: yy, cz: z, cell: cells[(rng() * cells.length) | 0], flip: rng() < 0.5, rank: (i + 0.5) / n, mix: Math.min(1, Math.max(0, 0.3 + 0.5 * yy + (rng() - 0.5) * 0.5)), ao: inner ? 0.2 : 0.42 + 0.58 * Math.min(1, yy) });
  }
  return out;
}
