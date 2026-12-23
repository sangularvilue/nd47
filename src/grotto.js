// The Grotto of Our Lady of Lourdes, modelled from photographs: mortared fieldstone face with a ring of long radial
// stones round the mouth, smoke-dark cave, niche with Our Lady, ivy, candle racks, wrought-iron rail and red kneelers.
// Overall profile, position and orientation come from the lidar. Local frame: +z out of the rock (west), +x to the south.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry } from './geo.js';
import { TER } from './terrain.js';
import { robedFigure } from './figures.js';
import { patch } from './materials.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.2;

const PROF = [[-14, 1.4], [-12.2, 2.8], [-9.2, 3.7], [-6.2, 4.6], [-3.2, 5.5], [0, 6.2], [2.8, 7.2], [5.8, 7.5], [7.4, 7.0], [8.8, 6.0], [11.8, 3.9], [14, 1.6]];
const topAt = (x) => { for (let i = 1; i < PROF.length; i++) if (x <= PROF[i][0]) { const [a, b] = PROF[i - 1], [c, d] = PROF[i]; return lerp(b, d, ss(0, 1, (x - a) / (c - a)) * 0.4 + 0.6 * clamp((x - a) / (c - a))); } return 1.4; };
const HW = 4.15, HH = 4.05, PX = 2.3, PY = 2.0, rho = (x, y) => Math.pow(Math.abs(x / HW) ** PX + Math.max(0, y / HH) ** PY, 1 / 2.15);
const mouth = (a) => { const c = Math.cos(a), s = Math.sin(a), k = 1 / rho(c * HW, s * HH); return [c * HW * k, s * HH * k]; };
const NX = 5.25, NY = 4.3, NW = 0.62, NH = 2.3;

export function buildGrotto(p, scene, world, facing, T) {
  const g = new THREE.Group(), rng = mulberry(1896), lite = T.lite, floorY = TER.h(-104, p[1]) + 0.04;
  const scan = T.scan?.rock_boulder_dry, avg = scan?.avg;
  const rockMat = (hex, rep) => new THREE.MeshStandardMaterial(scan ? { ...T.scan.set('rock_boulder_dry', rep), vertexColors: true, color: new THREE.Color(hex).multiply(new THREE.Color(1 / avg.r, 1 / avg.g, 1 / avg.b)), normalScale: new THREE.Vector2(1.3, 1.3), metalness: 0, side: THREE.DoubleSide } : { vertexColors: true, color: hex, roughness: 1, side: THREE.DoubleSide });

  // ---------- the stones: an anisotropic cell pattern over the unrolled face ----------
  const seeds = [], bins = new Map(), B = 1.3, bk = (x, y) => Math.floor(x / B) * 997 + Math.floor(y / B);
  const seed = (x, y, a, b, rot, ring = 0) => { const s = { x, y, a, b, c: Math.cos(rot), s: Math.sin(rot), ring, h: 0.045 + rng() * 0.1, tx: (rng() - 0.5) * 0.42, ty: (rng() - 0.3) * 0.36, fx: rng() * 6.283, fk: 0.1 + rng() * 0.35, fo: (rng() - 0.3) * 0.16, k: rng(), v: rng() }; seeds.push(s); const q = bk(x, y); (bins.get(q) || bins.set(q, []).get(q)).push(s); };
  { // long voussoir stones standing radially round the mouth
    let a = 0.16; while (a < Math.PI - 0.12) { const w = 0.3 + rng() * 0.2, [x, y] = mouth(a), [x2, y2] = mouth(a + 0.01), L = Math.hypot(x2 - x, y2 - y) / 0.01, rad = Math.atan2(x2 - x, -(y2 - y)), len = 0.42 + rng() * 0.2, n = [-(y2 - y), x2 - x], m = -Math.hypot(...n); seed(x + n[0] / m * len * 0.95, y + n[1] / m * len * 0.95, len * 1.25, w * 0.52, Math.atan2(n[1] / m, n[0] / m), 1); void rad; a += w / L; }
    // the general walling: coursed very loosely, bigger toward the foot and the right-hand end
    for (let y = 0.1; y < 14; ) { const rowH = 0.27 + rng() * 0.17; let x = -14.4 + rng() * 0.5; while (x < 14.4) { const big = 1 + 0.5 * ss(8, 11, x) + 0.25 * ss(2.4, 0, y), w = (0.3 + rng() * rng() * 0.95) * big; const px = x + w / 2 + (rng() - 0.5) * 0.12, py = y + rowH * (rng() * 1.5 - 0.25), r = rho(px, py); if (!(py < HH + 1.2 && r < 1.27)) { const huge = rng() < 0.14 ? 1.75 : 1; seed(px, py, w * 0.56 * huge, rowH * (0.55 + rng() * 0.5) * big * huge, (rng() - 0.5) * 1.3); }; x += w; } y += rowH; }
  }
  const cell = (x, y) => {
    let d1 = 9, d2 = 9, s1 = null; const i = Math.floor(x / B), j = Math.floor(y / B);
    for (let p2 = -1; p2 <= 1; p2++) for (let q = -1; q <= 1; q++) for (const s of bins.get((i + p2) * 997 + j + q) || []) { const dx = x - s.x, dy = y - s.y, u = (dx * s.c + dy * s.s) / s.a, v = (-dx * s.s + dy * s.c) / s.b, d = Math.sqrt(u * u + v * v); if (d < d1) { d2 = d1; d1 = d; s1 = s; } else if (d < d2) d2 = d; }
    return [s1, (d2 - d1) * (s1 ? Math.min(s1.a, s1.b) : 0.3) * 0.62];
  };
  // one stone's colour and relief at (u, s): shared by the mesh and by the baked masonry maps
  const TONES = [[1, 0.975, 0.93], [0.93, 0.95, 0.965], [1.03, 0.93, 0.85], [0.86, 0.85, 0.84], [1.0, 0.9, 0.85], [0.74, 0.735, 0.73]];
  const stone = (u, s) => {
    const [c, e] = cell(u, s); if (!c) return [0, 0, null, 0];
    const dx = u - c.x, dy = s - c.y, m = 0.88 * ss(0.006, 0.034, e) + 0.12 * ss(0.03, 0.09, e), a = fbm(u * 4 + c.k * 40, s * 4) - 0.5, b = fbm(u * 12 + c.k * 40, s * 12) - 0.5;
    return [m, m * (c.h + (c.ring ? 0.1 : 0) + c.tx * dx + c.ty * dy + a * 0.1 + b * 0.04 - c.fk * Math.max(0, dx * Math.cos(c.fx) + dy * Math.sin(c.fx) - c.fo * 0.6)), c, e, a, b];
  };
  // smooth carrier surface: battered face, rounded brow, then back over the bank
  const base = (u, s) => {
    const H = topAt(u) + 0.35 * (fbm(u * 0.7 + 9, 2) - 0.5), R = 0.75, L = R * Math.PI / 2, s0 = H - R; let y, z, ph = 0;
    if (s < s0) { y = s; z = -0.1 * s; } else if (s < s0 + L) { ph = (s - s0) / R; y = s0 + R * Math.sin(ph); z = -0.1 * s0 - R * (1 - Math.cos(ph)); } else { ph = Math.PI / 2; y = H - 0.02 * (s - s0 - L); z = -0.1 * s0 - R - (s - s0 - L); }
    z -= 0.045 * Math.max(0, Math.abs(u + 0.5) - 8) ** 2; z += 0.35 * (fbm(u * 0.35, s * 0.4) - 0.5);
    return [u, y, z, ph];
  };
  const niche = (x, y) => { const dx = Math.abs(x - NX) - NW, dy = Math.max(NY - y, y - NY - NH + 0.35 * (x - NX) ** 2), d = Math.max(dx, dy); return ss(0.07, -0.07, d); };
  const ivy = (u, s) => fbm(u * 0.8 + 3, s * 0.85 + 1) * 1.45 - 0.13 + 0.6 * ss(3.2, -4.5, u) + 0.4 * ss(topAt(u) - 1.5, topAt(u) + 0.4, s) + 0.18 * ss(7, 11, u) - 0.28 * ss(2.4, 4.4, u) * ss(9, 6.5, u) - 0.25 * ss(1.4, 0, s);
  const face = (u, s) => {
    const [x, y0, z0, ph] = base(u, s), [m, sh, c] = stone(u, s), r = ph < 0.4 ? rho(x, y0) : 9; let h = -0.03, col = [1, 1, 1];
    if (c) { h += sh; col = [1, 1, 1];
      const moss = ss(0.55, 0.75, fbm(u * 1.1 + 5, s * 1.1 + 8)) * ss(0.4, 1.5, ph + y0 * 0.12) * (1 - m * 0.55); col = [lerp(1, 0.52, moss), lerp(1, 0.62, moss), lerp(1, 0.34, moss)];
    }
    const ni = ph < 1.2 ? niche(x, y0) : 0; h = h * (1 - ni * 0.8);
    if (Math.abs(x - NX) < 0.8 && y0 > NY - 0.42 && y0 < NY + 0.02) h += 0.3 * ss(0.8, 0.6, Math.abs(x - NX)) * ss(NY - 0.42, NY - 0.2, y0);
    if (r < 1.1) { const soot = ss(1.1, 0.98, r) * 0.45; col = col.map((q) => q * (1 - soot)); }
    { const v = ss(0.86, 1.0, ivy(u, s)) * (r > 1.02 ? 1 : 0); col = [lerp(col[0], 0.13, v), lerp(col[1], 0.17, v), lerp(col[2], 0.08, v)]; }
    const N = [0, Math.sin(ph), Math.cos(ph)]; let P = [x, y0 + N[1] * h, z0 + N[2] * h];
    if (r < 1 && y0 < HH) { const a = Math.atan2(y0 / HH, x / HW), [mx, my] = mouth(a), t = 1 - r; P = [mx + (x === 0 ? 0 : 0) - Math.cos(a) * h * 0.5, y0 < 0.02 ? 0 : my - Math.sin(a) * h * 0.5, z0 + h * ss(0.12, 0, t) - t * 3.2]; col = col.map((q) => q * (1 - 0.55 * ss(0, 0.2, t))); }
    return [P, col, ni > 0.55 ? 0 : r, N];
  };
  const grid = (nu, nv, f, keep) => {
    const pos = [], col = [], uv = [], ok = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [P, c, t, k] = f(i / nu, j / nv); pos.push(...P); col.push(...c); uv.push(...t); ok.push(k); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (keep && !(ok[a] && ok[b] && ok[c] && ok[d])) continue; idx.push(a, b, d, a, d, c); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); return G;
  };
  const SM = 13.6, faceMat = (() => {
    const W = lite ? 768 : 1664, H = Math.round(W * SM / 28), hs = new Float32Array(W * H), mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, ca = mk(), cn = mk(), ga = ca.getContext('2d'), gn = cn.getContext('2d'), A = ga.createImageData(W, H), N = gn.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = -14 + 28 * (i + 0.5) / W, s = SM * (1 - (j + 0.5) / H), [m, h, c, e, a, b] = stone(u, s), k = (j * W + i) * 4; hs[j * W + i] = h; let q = [84, 77, 67]; if (c) { const t = TONES[Math.min(5, Math.floor(c.k * c.k * 1.15 * 6))] || TONES[0], v = (0.82 + 0.4 * c.v) * (1 + a * 0.75 + b * 0.7) * lerp(0.78, 1, ss(0.01, 0.045, e)), f = ss(0.004, 0.016, e); q = t.map((z, n) => lerp(q[n], [182, 171, 154][n] * z * v, f)); } for (let n = 0; n < 3; n++) A.data[k + n] = q[n]; A.data[k + 3] = 255; }
    const d = 28 / W; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const at = (x, y) => hs[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)], nx = (at(i - 1, j) - at(i + 1, j)) / d * 0.45, ny = (at(i, j + 1) - at(i, j - 1)) / d * 0.45, l = Math.hypot(nx, ny, 1), k = (j * W + i) * 4; N.data[k] = (nx / l * 0.5 + 0.5) * 255; N.data[k + 1] = (ny / l * 0.5 + 0.5) * 255; N.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; N.data[k + 3] = 255; }
    ga.putImageData(A, 0, 0); gn.putImageData(N, 0, 0); const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const m = new THREE.MeshStandardMaterial({ map: tx(ca, true), normalMap: tx(cn), vertexColors: true, roughness: 0.93, side: THREE.DoubleSide });
    // the scanned rock adds grain to every stone up close
    return scan ? patch(m, 'grottoFace', (sh) => { sh.uniforms.tRock = { value: scan.map }; sh.uniforms.cRock = { value: avg }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRock; uniform vec3 cRock;').replace('#include <map_fragment>', '#include <map_fragment>\n { vec3 g = texture2D(tRock, vMapUv * vec2(24.0, 11.7)).rgb / cRock; diffuseColor.rgb *= mix(vec3(1.0), g, 0.55); }'); }) : m;
  })();
  const st = lite ? 0.12 : 0.06, U0 = -14, U1 = 14;
  const wall = new THREE.Mesh(grid(Math.round((U1 - U0) / st), Math.round(SM / st), (a, b) => { const u = lerp(U0, U1, a), s = b * SM, [P, c, r] = face(u, s); return [P, c, [(u + 14) / 28, s / SM], r > 0.8]; }, true), faceMat);
  g.add(wall);

  // ---------- the cave: a rough vault of flat stones laid on their beds, blackened by a century of candles ----------
  const cell3 = (x, y, z) => { const S = [0.74, 0.3, 0.6], q = [x / S[0], y / S[1], z / S[2]], i = q.map(Math.floor); let d1 = 9, d2 = 9, k = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const I = i[0] + a, J = i[1] + b, K = i[2] + c, d = Math.hypot(I + 0.15 + 0.7 * hash(I, J, K) - q[0], J + 0.2 + 0.6 * hash(J, K, I + 3) - q[1], K + 0.15 + 0.7 * hash(K, I, J + 9) - q[2]); if (d < d1) { d2 = d1; d1 = d; k = hash(I * 3 + 1, J, K); } else if (d < d2) d2 = d; } return [d2 - d1, k]; };
  const D = 4.3, cave = new THREE.Mesh(grid(lite ? 110 : 230, lite ? 60 : 120, (a, b) => {
    const [mx, my] = mouth(Math.PI * a), t = b * Math.PI / 2, k = Math.max(0.001, Math.cos(t)) ** 0.5, x = mx * k, y = my * k, z = -0.55 - D * Math.sin(t), [e, r] = cell3(x, y, z), h = ss(0.02, 0.3, e) * (0.1 + 0.16 * r) + (fbm(x * 6 + z * 5, y * 6) - 0.5) * 0.08, l = Math.hypot(x, y * 1.2, 1.2), v = lerp(0.22, 0.6 + r * 0.55, ss(0, 0.16, e)) * lerp(0.8, 0.55, b);
    return [[x - x / l * h * 0.9, Math.max(0, y - y / l * h * 0.9), z + h * Math.sin(t)], [v * 1.0, v * 0.96, v * 0.9], [a * 9, b * 5], 1];
  }), rockMat('#6f675c', 0.6)); g.add(cave);
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 4.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial(T.scan?.concrete_pavement ? T.scan.set('concrete_pavement', 3, { color: 0x9a9488 }) : { color: 0x77726a })); f.position.set(0, 0.012, -2.62); g.add(f); }

  { // the niche: a tall dark alcove with a rock ledge
    const z0 = base(NX, NY)[2], pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, y = t < 0.4 ? t / 0.4 * (NH - 0.45) : t > 0.6 ? (1 - t) / 0.4 * (NH - 0.45) : NH - 0.45 + 0.4 * Math.sin((t - 0.4) / 0.2 * Math.PI), x = t < 0.4 ? -1 : t > 0.6 ? 1 : -Math.cos((t - 0.4) / 0.2 * Math.PI); pts.push([x * (NW + 0.05), y - 0.05]); }
    const nic = new THREE.Mesh(grid(72, 34, (a, b) => { const f = a * 24, i = Math.min(23, Math.floor(f)), px = lerp(pts[i][0], pts[i + 1][0], f - i), py = lerp(pts[i][1], pts[i + 1][1], f - i), t = Math.min(1, b / 0.7), k = b > 0.7 ? 1 - (b - 0.7) / 0.3 : 1, z = 0.22 - 1.15 * t, x = px * k, y = lerp(NH * 0.45, py, k), [e, q] = cell3(x * 1.3 + 9, y * 1.1, z * 1.3), h = ss(0.02, 0.25, e) * (0.04 + 0.09 * q) * (b < 0.04 ? 0 : 1), v = lerp(0.35, 0.8 + q * 0.4, ss(0, 0.14, e)) * lerp(1, 0.55, t); return [[NX + x - Math.sign(x) * h * k, NY + y - (y > 1.6 ? h : 0), z0 + z + (1 - k) * h], [v, v * 0.96, v * 0.9], [a * 4, b * 2], 1]; }), rockMat('#8d857a', 0.6)); g.add(nic);
    for (const [x, w, y, d] of [[-0.42, 0.62, 0.02, 0.5], [0.16, 0.56, 0.05, 0.58], [0.6, 0.42, 0, 0.44]]) { const q = new THREE.IcosahedronGeometry(1, 2), a = q.attributes.position, c = new Float32Array(a.count * 3).fill(0.95); for (let i = 0; i < a.count; i++) { const l = 1 / Math.max(Math.abs(a.getX(i)), Math.abs(a.getY(i)), Math.abs(a.getZ(i))), f = 0.35 * l + 0.65; a.setXYZ(i, a.getX(i) * f * w * 0.56, a.getY(i) * f * 0.17, a.getZ(i) * f * d); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.computeVertexNormals(); const m = new THREE.Mesh(q, rockMat('#b3aa9c', 0.8)); m.position.set(NX + x, NY - 0.1 + y, z0 - 0.12); g.add(m); }
  }

  // ---------- ivy: Boston ivy, thick over the left side and the brow, turning in October ----------
  {
    const out = [[0, 0], [0.16, -0.06], [0.42, 0.06], [0.34, 0.24], [0.52, 0.5], [0.24, 0.5], [0, 0.98], [-0.24, 0.5], [-0.52, 0.5], [-0.34, 0.24], [-0.42, 0.06], [-0.16, -0.06]], pos = [], nor = [];
    for (let i = 1; i < out.length - 1; i++) for (const q of [out[0], out[i], out[i + 1]]) { pos.push(q[0], -q[1], 0.1 * Math.abs(q[0]) - 0.16 * q[1] * q[1]); nor.push(q[0] * 0.5, 0.2, 1); }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaf.computeBoundingSphere();
    const want = lite ? 7000 : 30000, im = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), want), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Color(); let n = 0;
    const G1 = ['#5a7d2c', '#6d9236', '#7c9c3e', '#4a6c28', '#93a548'], R1 = ['#8e2f1c', '#a8441f', '#b8662a', '#7a2620'];
    for (let tries = 0; tries < want * 8 && n < want; tries++) {
      const u = lerp(-13.6, 12.4, rng()), s = rng() * 12, cov = ivy(u, s); if (cov < 0.8 + rng() * 0.16) continue;
      const [P, , r, N] = face(u, s); if (r < 1.03 || (Math.abs(u - NX) < NW + 0.25 && s > NY - 0.4 && s < NY + NH + 0.1)) continue;
      Z.set((rng() - 0.5) * 0.9, N[1] + (rng() - 0.2) * 0.7, N[2] + 0.15).normalize(); Y.set((rng() - 0.5) * 0.8, 1, N[1] > 0.6 ? -1.2 : 0); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); const k = (lite ? 0.24 : 0.128) * (0.65 + rng() * 0.7);
      m.makeBasis(X.multiplyScalar(k), Y.multiplyScalar(k), Z.multiplyScalar(k)); m.setPosition(P[0], P[1] + N[1] * 0.07 + 0.05, P[2] + N[2] * (0.04 + rng() * 0.13)); im.setMatrixAt(n, m);
      const turn = fbm(u * 0.8 + 20, s * 0.8) + (rng() - 0.5) * 0.25; const L = turn > 0.73 ? R1 : G1; im.setColorAt(n++, c.set(L[(rng() * L.length) | 0]).multiplyScalar(0.8 + rng() * 0.5));
    }
    im.count = n; g.add(im);
  }

  // ---------- Our Lady: white, hands joined, blue sash ----------
  const white = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.55, side: THREE.DoubleSide }), blue = new THREE.MeshStandardMaterial({ color: 0x4f8fc4, roughness: 0.6, side: THREE.DoubleSide });
  { const z = base(NX, NY)[2] - 0.32, H = 1.78, k = H / 1.72, mary = new THREE.Group(); { const f = robedFigure(white, { height: H, arms: 'pray' }); mary.add(f); }
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.182 * k, 0.186 * k, 0.07 * k, 40, 1, true).scale(1, 1, 0.84), blue); belt.position.y = 1.0 * k; mary.add(belt);
    for (const [x, len, w] of [[-0.03, 0.66, 0.075], [0.04, 0.56, 0.065]]) { const pts = [], N2 = 14, pg = new THREE.PlaneGeometry(w * k, len * k, 2, N2), q = pg.attributes.position; for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i) / (len * k); q.setZ(i, (0.182 + 0.05 * t + 0.045 * t * t + 0.006 * Math.sin(t * 9)) * k); q.setX(i, q.getX(i) * (0.8 + 0.5 * t) + x * k * (1 + t)); } void pts; pg.computeVertexNormals(); const rb = new THREE.Mesh(pg, blue); rb.position.y = (1.0 - len / 2) * k; mary.add(rb); }
    mary.scale.set(0.84, 1, 0.9); mary.position.set(NX, NY + 0.06, z); g.add(mary); }
  // Saint Bernadette kneeling below, looking up at the niche
  { const b = new THREE.Group(), f = robedFigure(white, { height: 1.6, arms: 'pray' }); f.position.y = -0.42; b.add(f); const tr = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 18).scale(0.85, 0.8, 1.5), white); tr.position.set(0, 0.08, -0.32); b.add(tr); const pl = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 1.05), new THREE.MeshStandardMaterial({ color: 0x8e8a82, roughness: 0.9 })); pl.position.set(0, -0.2, -0.15); b.add(pl); b.scale.setScalar(0.78); b.position.set(3.1, 0.24, 1.9); b.rotation.y = Math.PI - 0.55; g.add(b); }

  // ---------- candles: clear glass votives on stepped black racks ----------
  const iron = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.6, roughness: 0.5 }), steel = [], cands = [], V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const box = (w, h, d, x, y, z, ry = 0, o = [0, 0, 0]) => steel.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z).rotateY(ry).translate(...o));
  const rack = (cx, cz, ry, w, rows, y0 = 0.45, dy = 0.115, dz = 0.12) => { const n = Math.floor(w / 0.118);
    for (let r = 0; r < rows; r++) { const y = y0 + r * dy, z = -r * dz; box(w, 0.014, dz * 0.95, 0, y - 0.007, z, ry, [cx, 0, cz]); box(w, 0.034, 0.008, 0, y + 0.008, z + dz * 0.48, ry, [cx, 0, cz]); for (let i = 0; i < n; i++) { V.set((i + 0.5 - n / 2) * 0.118, y, z).applyAxisAngle(up, ry); cands.push([cx + V.x, V.y, cz + V.z]); } }
    for (const s of [-1, 1]) { const top = y0 + rows * dy; box(0.035, y0, 0.035, s * w / 2, y0 / 2, 0, ry, [cx, 0, cz]); box(0.035, top - dy, 0.035, s * w / 2, (top - dy) / 2, -(rows - 1) * dz, ry, [cx, 0, cz]); steel.push(new THREE.BoxGeometry(0.03, Math.hypot(rows * dy, rows * dz), 0.03).rotateX(-Math.atan2(dz, dy)).translate(s * w / 2, y0 + (rows - 1) * dy / 2, -(rows - 1) * dz / 2).rotateY(ry).translate(cx, 0, cz)); } };
  rack(-1.95, -2.35, 0.22, 1.85, 9); rack(0.02, -2.6, 0, 1.75, 9); rack(1.98, -2.35, -0.22, 1.85, 9);
  rack(-5.9, 1.55, 0.62, 2.5, 8); rack(6.2, 1.35, -0.62, 2.5, 8);
  for (let t = 0; t < 8; t++) { const r = 1.0 - t * 0.122, y = 0.36 + t * 0.105, n = Math.max(3, Math.round(6.283 * r / 0.12)); steel.push(new THREE.CylinderGeometry(r + 0.055, r + 0.055, 0.014, 40).translate(0.35, y - 0.007, -0.75)); steel.push(new THREE.TorusGeometry(r + 0.055, 0.008, 5, 48).rotateX(Math.PI / 2).translate(0.35, y + 0.02, -0.75)); for (let i = 0; i < n; i++) cands.push([0.35 + Math.cos(i / n * 6.283) * r, y, -0.75 + Math.sin(i / n * 6.283) * r]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; steel.push(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6).translate(0.35 + Math.cos(a) * 0.95, 0.18, -0.75 + Math.sin(a) * 0.95)); }
  const lathe = (r, n) => new THREE.LatheGeometry(r.map(([a, b]) => new THREE.Vector2(a, b)), n), seg = lite ? 7 : 12;
  const N = cands.length, glassI = new THREE.InstancedMesh(lathe([[0.034, 0], [0.041, 0.012], [0.043, 0.09], [0.039, 0.09]], seg), new THREE.MeshStandardMaterial({ color: 0x9fb0b0, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 0.4, side: THREE.DoubleSide, depthWrite: false }), N);
  const waxI = new THREE.InstancedMesh(lathe([[0, 0.004], [0.035, 0.004], [0.036, 0.05], [0, 0.047]], seg), new THREE.MeshStandardMaterial({ color: 0x35261a, roughness: 0.6 }), N), flameI = new THREE.InstancedMesh(lathe([[0, 0], [0.007, 0.007], [0.009, 0.018], [0.004, 0.036], [0, 0.046]], 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 0.24) }), N);
  waxI.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.36, 0.06) * 1.1 * step(0.8, vColor.r);'); };
  { const m = new THREE.Matrix4(), c = new THREE.Color(); cands.forEach(([x, y, z], i) => { const lit = rng() < 0.8, w = 0.4 + rng() * 0.6; m.makeTranslation(x, y, z); glassI.setMatrixAt(i, m); waxI.setMatrixAt(i, m.makeScale(1, w, 1).setPosition(x, y, z)); waxI.setColorAt(i, lit ? c.setRGB(0.95, 0.84, 0.66) : c.setRGB(0.62, 0.6, 0.56)); flameI.setMatrixAt(i, lit ? m.makeScale(1, 0.8 + rng() * 0.5, 1).setPosition(x, y + 0.05 * w, z) : m.makeScale(0, 0, 0)); }); }
  const glow = new THREE.PointLight(0xffb274, 9, 12, 1.4); glow.position.set(0.2, 2.3, -1.2); g.add(glow);

  // ---------- wrought-iron rail with spear heads and ringed crosses; padded red kneelers along the outside ----------
  const FZ = 3.75, bars = [];
  for (const [x0, x1] of [[-9.2, -5.3], [-4.1, 4.1], [5.3, 9.2]]) {
    const L = x1 - x0, mid = (x0 + x1) / 2; for (const [y, h, d] of [[0.12, 0.035, 0.03], [0.62, 0.02, 0.03], [0.98, 0.03, 0.075]]) bars.push(new THREE.BoxGeometry(L, h, d).translate(mid, y, FZ));
    const n = Math.round(L / 0.135); for (let i = 0; i <= n; i++) { const x = x0 + L * i / n, post = i % 16 === 0 || i === n, med = i % 16 === 8; if (post) { bars.push(new THREE.BoxGeometry(0.05, 1.12, 0.05).translate(x, 0.56, FZ), new THREE.SphereGeometry(0.042, 10, 8).translate(x, 1.16, FZ)); continue; } bars.push(new THREE.CylinderGeometry(0.0085, 0.0085, 1.0, 5).translate(x, 0.5, FZ), new THREE.ConeGeometry(0.02, 0.085, 4).translate(x, 1.12, FZ), new THREE.CylinderGeometry(0.0085, 0.0085, 0.1, 5).translate(x, 1.03, FZ));
      if (med) { bars.push(new THREE.TorusGeometry(0.13, 0.011, 6, 28).translate(x, 0.8, FZ), new THREE.BoxGeometry(0.26, 0.018, 0.018).translate(x, 0.8, FZ)); for (const s of [-1, 1]) for (const v of [-1, 1]) bars.push(new THREE.TorusGeometry(0.07, 0.008, 5, 16, 4.4).rotateZ(s * v * 0.6).translate(x + s * 0.2, 0.36 + v * 0.1, FZ)); } }
  }
  const pads = [], red = new THREE.MeshStandardMaterial({ color: 0xa82a2c, roughness: 0.55 });
  for (let i = 0; i < 6; i++) { const x = -7.55 + i * 3.02, w = 2.86; pads.push(new THREE.CapsuleGeometry(0.062, w - 0.12, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.75, 1.75).translate(x, 0.25, FZ + 0.5)); bars.push(new THREE.BoxGeometry(w, 0.03, 0.2).translate(x, 0.2, FZ + 0.5)); for (const s of [-1, 0, 1]) bars.push(new THREE.BoxGeometry(0.035, 0.2, 0.035).translate(x + s * (w / 2 - 0.2), 0.1, FZ + 0.5), new THREE.TorusGeometry(0.075, 0.012, 6, 18, 4.6).rotateY(Math.PI / 2).translate(x + s * (w / 2 - 0.2), 0.09, FZ + 0.62), new THREE.BoxGeometry(0.025, 0.025, 0.5).translate(x + s * (w / 2 - 0.2), 0.16, FZ + 0.25)); }
  const flat = (l) => mergeGeometries(l.map((q) => (q.index ? q.toNonIndexed() : q)));
  g.add(new THREE.Mesh(flat(steel.concat(bars)), iron), new THREE.Mesh(flat(pads), red));
  // bronze plaques: one on a slanted stand, one let into the wall beside the niche
  { const bz = new THREE.MeshStandardMaterial({ color: 0x5a4a30, metalness: 0.75, roughness: 0.45 }), a = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.5), bz); a.position.set(1.9, 0.86, 1.1); a.rotation.x = 0.6; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.84, 10), iron); l.position.set(1.9, 0.42, 1.05); const w = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.05), new THREE.MeshStandardMaterial({ color: 0x9a978e, roughness: 0.7 })); w.position.set(7.35, 4.0, base(7.35, 4)[2] + 0.2); g.add(a, l, w); }

  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(waxI, glassI, flameI);
  g.rotation.y = facing; g.position.set(p[0], floorY, -p[1]); scene.add(g);
  const th = facing, Q = (x, z) => [p[0] + x * Math.cos(th) + z * Math.sin(th), p[1] - (-x * Math.sin(th) + z * Math.cos(th))], solid = (...r) => world.colliders.push({ o: r.map(([x, z]) => Q(x, z)).reverse(), hl: [], n: 'Grotto' });
  solid([-13, 0.2], [-4.1, 0.2], [-4.1, -5], [-13, -5]); solid([4.1, 0.2], [12.5, 0.2], [12.5, -5], [4.1, -5]); solid([-4.1, -2.2], [4.1, -2.2], [4.1, -5], [-4.1, -5]);
  for (const [a, b] of [[-9.2, -5.3], [-4.1, 4.1], [5.3, 9.2]]) solid([a, FZ + 0.1], [b, FZ + 0.1], [b, FZ - 0.1], [a, FZ - 0.1]);
  // votives that can still be lit: nearest one within r of a visitor, seen from the front
  const M4 = new THREE.Matrix4(), lit = new Uint8Array(N), at = cands.map(([x, , z]) => Q(x, z)); for (let i = 0; i < N; i++) { flameI.getMatrixAt(i, M4); lit[i] = M4.elements[5] > 0 ? 1 : 0; }
  const candles = {
    unlit(x, y, r) { let b = -1, bd = r * r; for (let i = 0; i < N; i++) { if (lit[i]) continue; const d = (at[i][0] - x) ** 2 + (at[i][1] - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; },
    light(i) { const [x, y, z] = cands[i]; waxI.getMatrixAt(i, M4); const w = M4.elements[5]; lit[i] = 1; flameI.setMatrixAt(i, M4.makeScale(1, 1.1, 1).setPosition(x, y + 0.05 * w, z)); flameI.instanceMatrix.needsUpdate = true; waxI.setColorAt(i, new THREE.Color(0.95, 0.84, 0.66)); waxI.instanceColor.needsUpdate = true; },
  };
  return { x: p[0], y: p[1], candles };
}
