// Robed statues built from parametric cloth: a folded gown, a mantle over the shoulders, sleeves, veil, head and hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const curve = (pts, t) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const [a, ...p] = pts[i], [b, ...q] = pts[i + 1], k = ss(a, b, t); return p.map((v, j) => lerp(v, q[j], k)); };
export function surface(nu, nv, f, closed = true) {
  const pos = [], idx = [], uv = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
export function tube(path, rad, nu = 18, nv = 22, fold = 0) {
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(nv, false);
  return surface(nu, nv, (u, v) => { const a = u * Math.PI * 2, j = Math.round(v * nv), p = c.getPoint(v), r = curve(rad, v)[0] * (1 + fold * Math.sin(a * 5 + v * 9)); const n = fr.normals[j], b = fr.binormals[j], x = Math.cos(a) * r, y = Math.sin(a) * r; return [p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y]; });
}
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };

// height in metres to the top of the head; faces +z. arms: 'open' (palms out, low), 'model' (holds something at the chest), 'raised'
export function robedFigure(mat, { height = 2, arms = 'open', crown = false, veil = true, q = 1 } = {}) {
  const parts = [], H = 1.72;
  // gown: contrapposto lean, deep folds that open toward the hem
  const lean = (y) => 0.025 * Math.sin(y * 2.1);
  parts.push(surface(Math.round(96 * q), Math.round(48 * q), (u, v) => {
    const y = v * 1.42, a = u * Math.PI * 2, [rx, rz] = curve([[0, 0.31, 0.27], [0.25, 0.255, 0.215], [0.55, 0.205, 0.165], [0.7, 0.175, 0.14], [0.86, 0.215, 0.135], [0.97, 0.13, 0.095], [1, 0.062, 0.06]], v);
    const k = (1 - ss(0.45, 0.8, v)) * (0.075 * Math.sin(a * 13 + Math.sin(y * 3) * 0.8) + 0.05 * Math.sin(a * 7 + 1.3 + y * 1.1)), knee = 0.05 * Math.exp(-((y - 0.48) ** 2) / 0.02) * Math.exp(-((a - 1.95) ** 2) / 0.12);
    return [Math.cos(a) * rx * (1 + k) + lean(y), y, Math.sin(a) * (rz * (1 + k) + knee)];
  }));
  // mantle: over the shoulders, open at the front, falling to mid-calf behind
  parts.push(surface(Math.round(72 * q), Math.round(40 * q), (u, v) => {
    const a = lerp(2.05, 7.38, u), y = lerp(1.4, 0.24 + 0.16 * Math.abs(Math.sin(u * Math.PI)) ** 0.5 * -1 + 0.1, v), t = (y / 1.42);
    const [rx, rz] = curve([[0, 0.335, 0.295], [0.25, 0.3, 0.25], [0.55, 0.27, 0.205], [0.8, 0.265, 0.17], [0.93, 0.185, 0.13], [1, 0.08, 0.075]], Math.min(1, t));
    const k = 0.06 * v * Math.sin(u * 46 + y * 2) + 0.035 * Math.sin(u * 17 + y * 5) * ss(0.1, 0.5, v);
    return [Math.cos(a) * rx * (1 + k) + lean(y), y, Math.sin(a) * rz * (1 + k)];
  }, false));
  // sleeves and hands
  const A = { pray: [[0.19, 1.27, 0], [0.275, 1.04, 0.07], [0.14, 1.02, 0.2], [0.045, 1.085, 0.235]], open: [[0.19, 1.27, 0], [0.31, 1.07, 0.03], [0.36, 0.93, 0.15], [0.41, 0.85, 0.27]], model: [[0.19, 1.27, 0], [0.29, 1.06, 0.06], [0.2, 1.0, 0.22], [0.09, 1.03, 0.29]], raised: [[0.19, 1.27, 0], [0.34, 1.14, 0.06], [0.42, 1.24, 0.2], [0.46, 1.38, 0.28]] }[arms];
  for (const s of [-1, 1]) {
    const p = A.map(([x, y, z]) => [x * s, y, z]), e = p[3], d = new THREE.Vector3(...p[3]).sub(new THREE.Vector3(...p[2])).normalize();
    parts.push(tube(p, [[0, 0.078], [0.45, 0.07], [0.85, 0.088], [1, 0.1]], 20, 22, 0.06), tube([p[2], e, [e[0] + d.x * 0.05, e[1] + d.y * 0.05, e[2] + d.z * 0.05]], [[0, 0.03], [1, 0.024]], 12, 8));
    const h = [e[0] + d.x * 0.1, e[1] + d.y * 0.1, e[2] + d.z * 0.1]; parts.push(ball(0.042, ...h, 0.62, 0.9, 1.1));
    for (let f = 0; f < 4; f++) { const o = (f - 1.5) * 0.018; parts.push(tube([[h[0] + o * s, h[1], h[2]], [h[0] + d.x * 0.05 + o * 1.1 * s, h[1] + d.y * 0.05, h[2] + d.z * 0.05], [h[0] + d.x * 0.1 + o * s, h[1] + d.y * 0.1 - 0.008, h[2] + d.z * 0.1]], [[0, 0.011], [1, 0.006]], 7, 6)); }
  }
  // neck, head with brow, nose and chin, then the veil or hair around it
  parts.push(tube([[lean(1.4), 1.38, 0], [0, 1.45, 0.005], [0, 1.52, 0.012]], [[0, 0.062], [1, 0.05]], 16, 6));
  parts.push(surface(Math.round(40 * q), Math.round(30 * q), (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, y = -Math.cos(b), r = Math.sin(b), x = Math.cos(a) * r, z = Math.sin(a) * r; const f = Math.max(0, z), nose = 0.022 * Math.exp(-(x * x) / 0.012) * Math.exp(-((y + 0.12) ** 2) / 0.035) * (z > 0 ? 1 : 0), eye = 0.008 * Math.exp(-((Math.abs(x) - 0.36) ** 2) / 0.02) * Math.exp(-((y - 0.1) ** 2) / 0.008) * f, jaw = 1 - 0.2 * ss(0, -1, y); return [x * 0.076 * jaw, 1.605 + y * 0.112, 0.016 + z * 0.09 * (z > 0 ? jaw * 0.5 + 0.5 : 1) + nose - eye]; }));
  if (veil) parts.push(surface(Math.round(56 * q), Math.round(30 * q), (u, v) => {
    const a = lerp(2.35, 7.07, u), q = v * 1.0, top = 1.735, y = top - 0.46 * q ** 1.35, r = q < 0.38 ? Math.sin((q / 0.38) * Math.PI / 2) : 1, sp = 1 + 1.15 * ss(0.45, 1, q), k = 1 + 0.05 * Math.sin(u * 34 + q * 4) * q;
    return [Math.cos(a) * 0.094 * r * sp * k, y, 0.006 + Math.sin(a) * 0.108 * r * (1 + 0.55 * ss(0.45, 1, q)) * k];
  }, false)); else parts.push(ball(0.098, 0, 1.63, -0.012, 0.9, 1.08, 1));
  // plinth, and the crown of twelve stars
  { const c = new THREE.CylinderGeometry(0.33, 0.35, 0.07, 40); c.translate(0, -0.035, 0); parts.push(c); }
  if (crown) {
    parts.push(new THREE.TorusGeometry(0.15, 0.005, 8, 48).rotateX(Math.PI / 2 - 0.12).translate(0, 1.78, -0.01));
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.013 : 0.03, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, g = new THREE.ExtrudeGeometry(st, { depth: 0.006, bevelEnabled: false }); g.rotateY(Math.PI / 2 - a); g.translate(Math.cos(a) * 0.152, 1.795 + Math.sin(a) * 0.017, Math.sin(a) * 0.152 - 0.01); parts.push(g); }
  }
  const geo = mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
  geo.scale(height / H, height / H, height / H);
  const m = mat.clone(); m.side = THREE.DoubleSide; m.userData = {};
  const me = new THREE.Mesh(geo, m); const grp = new THREE.Group(); grp.add(me); return grp;
}

// A coach in bronze: trousers with a break, a jacket that hangs open, one hand on the hip, and a cap if asked.
export function coachFigure(mat, { height = 1.85, cap = false } = {}) {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(tube([[s * 0.095, 0.95, 0], [s * 0.115, 0.52, 0.035], [s * 0.15, 0.09, s * 0.03]], [[0, 0.098], [0.45, 0.076], [0.85, 0.068], [1, 0.078]], 20, 20, 0.035));
    parts.push(surface(20, 12, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, r = Math.sin(b); return [s * 0.155 + Math.cos(a) * r * 0.05, Math.max(0, 0.045 + Math.sin(a) * r * 0.055), s * 0.03 + 0.06 - Math.cos(b) * 0.145]; }));
    const arm = s < 0 ? [[s * 0.2, 1.42, 0], [s * 0.37, 1.18, -0.05], [s * 0.2, 1.0, 0.08]] : [[s * 0.2, 1.42, 0], [s * 0.27, 1.14, 0.02], [s * 0.25, 0.92, 0.14]];
    parts.push(tube(arm, [[0, 0.076], [0.5, 0.062], [1, 0.05]], 18, 18, 0.05), ball(0.05, ...arm[2], 0.8, 1.05, 0.8));
  }
  parts.push(surface(64, 34, (u, v) => { const y = lerp(0.8, 1.5, v), a = u * Math.PI * 2, [rx, rz] = curve([[0, 0.215, 0.165], [0.3, 0.182, 0.138], [0.7, 0.225, 0.142], [0.9, 0.19, 0.105], [1, 0.07, 0.065]], v), front = Math.exp(-((a - Math.PI / 2) ** 2) / 0.02), k = 0.03 * (1 - v) * Math.sin(a * 6 + 1) - front * 0.14 * (1 - 0.4 * v); return [Math.cos(a) * rx * (1 + k), y, Math.sin(a) * rz * (1 + k)]; }));
  parts.push(tube([[0, 1.46, 0], [0, 1.52, 0.008], [0, 1.58, 0.012]], [[0, 0.064], [1, 0.054]], 16, 6));
  parts.push(surface(40, 30, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, y = -Math.cos(b), r = Math.sin(b), x = Math.cos(a) * r, z = Math.sin(a) * r, q = Math.max(0, z), nose = 0.024 * Math.exp(-(x * x) / 0.018 - ((y + 0.08) ** 2) / 0.03) * q, brow = 0.008 * Math.exp(-((y - 0.2) ** 2) / 0.01) * q, jaw = 1 - 0.16 * Math.max(0, -y); return [x * 0.079 * jaw, 1.69 + y * 0.118, z * 0.098 + 0.01 + nose + brow]; }));
  for (const s of [-1, 1]) parts.push(ball(0.022, s * 0.08, 1.685, 0, 0.4, 1.2, 0.8));
  parts.push(ball(0.09, 0, 1.735, -0.012, 0.95, 0.95, 1.1));
  if (cap) { parts.push(ball(0.1, 0, 1.75, 0, 0.95, 0.72, 1.12)); parts.push(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 24, 1, false, -Math.PI / 2, Math.PI).translate(0, 1.745, 0.095)); }
  const geo = mergeGeometries(parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
  geo.scale(height / 1.81, height / 1.81, height / 1.81); const m = new THREE.Mesh(geo, mat), g = new THREE.Group(); g.add(m); return g;
}
