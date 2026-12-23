// The objects themselves, in metres, feet at y = 0, front towards +z. Shapes of the lamp post, bench, bin, hydrant and hall sign follow
// photographs of the campus: an octagonal pebble-concrete column under a tapered six-sided lantern, plank benches on two steel posts,
// round pebble-concrete bins, red dry-barrel hydrants, varnished timber hall signs.
import * as THREE from 'three';
import { piece, join, tube, rod, lathe, cbox, FIN } from './kit.js';

const part = (g, c, o) => piece(g, c, o), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const GALV = { r: 0.42, m: 0.85, f: FIN.galv }, IRON = { r: 0.42, m: 0.45, f: FIN.paint }, black = '#17181a', zinc = '#a9adb0', AGG = { r: 0.8, f: FIN.aggregate };

export function lamp(l) {
  const conc = '#5c554c', al = '#8e908d', M = { r: 0.38, m: 0.75, f: FIN.galv }, rows = [[0, 0], [0.30, 0], [0.30, 0.13], [0.285, 0.15], [0.255, 0.21], [0.215, 0.31], [0.185, 0.44], [0.168, 0.62], [0.158, 0.85], [0.085, 3.92], [0.085, 3.94]];
  const Y = 4.06, r0 = 0.125, r1 = 0.225, h = 0.56, q = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], A = [0, 1, 2, 3, 4, 5].map((k) => k * Math.PI / 3);
  const shaft = part(lathe(l ? [[0.3, 0], [0.3, 0.13], [0.17, 0.62], [0.085, 3.92]] : rows, 8).rotateY(Math.PI / 8), conc, { ...AGG, flat: true });
  const glass = part(lathe([[r0 - 0.004, Y], [r1 - 0.004, Y + h]], 6), '#d9d4c6', { r: 0.28, f: FIN.glass, flat: true });
  const roof = part(lathe([[r1 + 0.028, Y + h - 0.012], [r1 + 0.03, Y + h + 0.014], [r1 - 0.01, Y + h + 0.03], [0.075, Y + h + 0.155], [0.05, Y + h + 0.17], [0.045, Y + h + 0.205], [0.0, Y + h + 0.21]], 6), al, { ...M, flat: true });
  if (l === 2) return join([part(lathe([[0.3, 0], [0.17, 0.62], [0.085, 4.0]], 4), conc, { ...AGG }), part(lathe([[r0, Y], [r1, Y + h]], 4), '#d9d4c6', { r: 0.28, f: FIN.glass }), part(lathe([[r1, Y + h], [0, Y + h + 0.25]], 4), al, M)]);
  if (l) return join([shaft, glass, roof, part(lathe([[0.09, 3.9], [r0 + 0.02, Y]], 6), al, M)]);
  return join([shaft, glass, roof,
    part(lathe([[0.088, 3.90], [0.102, 3.91], [0.102, 3.95], [0.078, 3.97], [0.075, 4.0], [0.10, 4.03], [r0 + 0.018, 4.045], [r0 + 0.02, 4.07], [r0 - 0.01, 4.075], [0, 4.075]], 24), al, M),
    A.map((a) => [part(rod(q(a, r0 + 0.004, Y), q(a, r1 + 0.004, Y + h), 0.0115, 5), al, M), part(rod(q(a, r1 + 0.02, Y + h + 0.02), q(a, 0.075, Y + h + 0.158), 0.009, 5), al, M), part(rod(q(a, r1 + 0.018, Y + h), q(a, r1 + 0.045, Y + h + 0.075), 0.008, 5, 0.003), al, M)]),
    A.map((a, k) => { const b = A[(k + 1) % 6], y = Y + h * 0.80, r = r0 + (r1 - r0) * 0.80 + 0.002; return [part(rod(q(a, r, y), q(b, r, y), 0.0065, 4), al, M), part(rod(q(a, r1 + 0.012, Y + h - 0.004), q(b, r1 + 0.012, Y + h - 0.004), 0.012, 5), al, M)]; }),
    part(lathe([[0.03, Y + h + 0.2], [0.034, Y + h + 0.225], [0.018, Y + h + 0.245], [0.026, Y + h + 0.268], [0.012, Y + h + 0.29], [0.007, Y + h + 0.36], [0, Y + h + 0.41]], 12), al, M),
    [0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2 + Math.PI / 4; return part(cyl(0.016, 0.016, 0.03, 6), '#4a4640', { x: Math.cos(a) * 0.262, y: 0.165, z: Math.sin(a) * 0.262, ...GALV }); }),
    part(cbox(0.10, 0.20, 0.012, 0.003), '#5a544a', { x: 0, y: 0.80, z: 0.150, r: 0.6, m: 0.3 })]);
}

const plank = (w, h, d, c, x, y, z, rx, l) => { const g = l ? box(w, h, d) : cbox(w, h, d, 0.007); g.rotateX(rx); return part(g, c, { x, y, z, r: 0.82, f: FIN.woodX }); };
export function benchTimber(l) { // weathered planks on two posts, set in a concrete pad
  const w = '#7d6f5e', P = { ...IRON };
  return join([part(l ? box(2.3, 0.2, 1.15) : cbox(2.3, 0.2, 1.15, 0.012), '#a39b8c', { y: -0.075, z: 0.05, r: 0.92, f: FIN.concrete }),
    [0, 1, 2].map((k) => plank(1.83, 0.045, 0.145, w, (k % 2) * 0.004, 0.445 - k * 0.012, 0.235 - k * 0.158, 0.08, l)),
    [0, 1, 2, 3].map((k) => plank(1.83, 0.118, 0.04, w, ((k + 1) % 2) * 0.005, 0.53 + k * 0.131, -0.20 - k * 0.034, -0.255, l)),
    [-0.58, 0.58].map((x) => [part(box(0.075, 0.42, 0.075), black, { x, y: 0.205, z: 0.02, ...P }), part(box(0.05, 0.035, 0.44), black, { x, y: 0.405, z: 0.07, ...P }), (() => { const g = box(0.05, 0.62, 0.03); g.rotateX(-0.255); return part(g, black, { x, y: 0.72, z: -0.268, ...P }); })(),
      l ? null : [part(rod([x, 0.30, 0.02], [x, 0.44, -0.20], 0.016, 6), black, P), part(cbox(0.17, 0.014, 0.17, 0.003), black, { x, y: 0.032, z: 0.02, ...P }), [0, 1, 2].map((k) => part(new THREE.SphereGeometry(0.011, 8, 5), zinc, { x, y: 0.47 - k * 0.012, z: 0.235 - k * 0.158, ...GALV })), [0, 1, 2, 3].map((k) => part(new THREE.SphereGeometry(0.011, 8, 5), zinc, { x, y: 0.536 + k * 0.131, z: -0.178 - k * 0.034, ...GALV }))]])]);
}
export function benchIron(l) { // cast-iron ends with a curved leg and arm, brown slats on a raked back, small plate
  const wood = ['#6d4a2f', '#75502f', '#644429', '#70492d'], bar = (pts, r) => part(tube(pts, r, l ? 5 : 16, l ? 4 : 8), black, IRON);
  return join([part(l ? box(2.35, 0.2, 1.2) : cbox(2.35, 0.2, 1.2, 0.012), '#a39b8c', { y: -0.075, z: -0.04, r: 0.92, f: FIN.concrete }),
    [0, 1, 2, 3, 4].map((k) => plank(1.8, 0.032, 0.078, wood[k % 4], (k % 2) * 0.003, 0.475 - (k === 4 ? 0.012 : 0) - k * 0.002, -0.2 + k * 0.092, 0, l)), [0, 1, 2, 3].map((k) => plank(1.8, 0.082, 0.03, wood[(k + 1) % 4], 0, 0.575 + k * 0.1, -0.255 - k * 0.021, -0.2, l)),
    [-0.78, 0, 0.78].map((x) => [bar([[x, 0.02, 0.23], [x, 0.2, 0.15], [x, 0.38, 0.18], [x, 0.445, 0.2]], 0.021), bar([[x, 0.02, -0.33], [x, 0.22, -0.22], [x, 0.44, -0.24], [x, 0.945, -0.36]], 0.021), bar([[x, 0.45, 0.2], [x, 0.44, 0], [x, 0.45, -0.24]], 0.019), x ? bar([[x, 0.44, 0.19], [x, 0.62, 0.23], [x, 0.695, 0.14], [x, 0.685, -0.28]], 0.018) : null,
      l ? null : [[-1, 1].map((q) => part(cyl(0.034, 0.042, 0.018, 12), black, { x, y: 0.034, z: q > 0 ? 0.23 : -0.33, ...IRON })), x ? part(tube([[x, 0.46, 0.05], [x, 0.53, 0.12], [x, 0.60, 0.06], [x, 0.55, -0.02], [x, 0.52, 0.04]], 0.009, 18, 6), black, IRON) : null, [0, 1, 2, 3, 4].map((k) => part(new THREE.SphereGeometry(0.008, 6, 4), zinc, { x, y: 0.492 - k * 0.002, z: -0.2 + k * 0.092, ...GALV }))]]),
    l ? null : part(cbox(0.15, 0.05, 0.004, 0.001), '#8a6a35', { y: 0.876, z: -0.288, r: 0.35, m: 0.8 })]);
}

export function bin(l, recycling) { // pebble-concrete drum; liner folded over the rim, or a blue lid with a round hole
  const n = l ? 12 : 40, drum = part(lathe(l ? [[0.26, 0], [0.335, 0.7], [0.335, 0.76], [0.28, 0.76]] : [[0.235, 0], [0.262, 0.0], [0.268, 0.02], [0.328, 0.66], [0.345, 0.675], [0.352, 0.70], [0.352, 0.745], [0.343, 0.762], ...(recycling ? [[0.300, 0.762]] : [[0.33, 0.765]])], n), '#8f8473', AGG);
  if (recycling) { const c = '#1c4f8c', o = { r: 0.42, f: FIN.plastic }; return join([drum, part(lathe(l ? [[0.35, 0.76], [0.31, 0.92], [0.12, 1.0]] : [[0.340, 0.755], [0.352, 0.76], [0.354, 0.79], [0.345, 0.80], [0.335, 0.86], [0.30, 0.925], [0.24, 0.968], [0.13, 0.99], [0.105, 0.985], [0.095, 0.965], [0.095, 0.90]], n), c, o), part(new THREE.CircleGeometry(l ? 0.12 : 0.1, 16).rotateX(-Math.PI / 2), '#050505', { y: l ? 0.99 : 0.91, r: 0.9 })]); }
  const bag = lathe([[0.352, 0.60], [0.360, 0.655], [0.362, 0.745], [0.350, 0.772], [0.305, 0.772], [0.288, 0.74], [0.262, 0.55], [0, 0.50]], l ? 12 : 72), p = bag.attributes.position;
  if (!l) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), w = 0.005 * Math.sin(a * 23 + y * 31) + 0.004 * Math.sin(a * 11 - y * 17) + 0.003 * Math.sin(a * 41); if (r < 0.1) continue; const k = (r + w * (r > 0.34 ? 1 : 2.4)) / r; p.setXYZ(i, x * k, y + (y < 0.62 ? 0.022 * Math.sin(a * 7 + 1) + 0.01 * Math.sin(a * 17) : 0), z * k); } bag.computeVertexNormals(); }
  return join([drum, part(bag, '#111213', { r: 0.34, f: FIN.film })]);
}

export function hydrant(l) {
  const red = '#7e1512', o = { r: 0.46, m: 0, f: FIN.paint }, n = l ? 10 : 28, side = (g, s) => { g.rotateZ(-s * Math.PI / 2); return g; };
  const body = lathe(l ? [[0.15, 0], [0.15, 0.05], [0.1, 0.06], [0.1, 0.5], [0.13, 0.52], [0.12, 0.6], [0.05, 0.72], [0, 0.74]] : [[0.150, 0], [0.155, 0.01], [0.155, 0.045], [0.148, 0.055], [0.105, 0.06], [0.100, 0.10], [0.100, 0.30], [0.118, 0.33], [0.122, 0.36], [0.122, 0.46], [0.112, 0.50], [0.138, 0.505], [0.142, 0.515], [0.142, 0.535], [0.136, 0.545], [0.126, 0.55], [0.124, 0.57], [0.110, 0.61], [0.082, 0.65], [0.050, 0.672], [0.047, 0.70], [0.040, 0.712], [0, 0.714]], n);
  const cap = (r, len) => lathe([[0, len + 0.028], [r * 0.42, len + 0.028], [r * 0.5, len + 0.018], [r * 0.95, len + 0.012], [r * 1.02, len], [r * 1.02, len - 0.03], [r * 0.9, len - 0.036], [r * 0.86, 0]].reverse(), l ? 8 : 20);
  const out = [part(body, red, o), ...[-1, 1].map((s) => { const g = side(cap(0.052, 0.18), s); return part(g, red, { y: 0.42, ...o }); }), (() => { const g = cap(0.074, 0.19); g.rotateX(Math.PI / 2); return part(g, red, { y: 0.39, ...o }); })(), part(cyl(0.018, 0.022, 0.05, 5), '#3a2320', { y: 0.735, r: 0.6, m: 0.5 })];
  if (!l) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; for (const [r, y] of [[0.137, 0.062], [0.129, 0.552]]) out.push(part(cyl(0.011, 0.011, 0.024, 6), '#54201a', { x: Math.cos(a) * r, y, z: Math.sin(a) * r, r: 0.6, m: 0.4 })); const b = k * Math.PI / 4; out.push(part(rod([Math.cos(b) * 0.121, 0.575, Math.sin(b) * 0.121], [Math.cos(b) * 0.055, 0.668, Math.sin(b) * 0.055], 0.0075, 5, 0.005), red, o)); }
    for (const s of [-1, 1]) { out.push(part(side(cyl(0.014, 0.016, 0.026, 5), s), '#54201a', { x: s * 0.218, y: 0.42, r: 0.5, m: 0.4 }), part(tube([[s * 0.15, 0.372, 0.01], [s * 0.145, 0.33, 0.03], [s * 0.115, 0.32, 0.05], [s * 0.085, 0.36, 0.088]], 0.0045, 14, 5), '#4a4a4a', GALV)); }
    out.push(part(cyl(0.02, 0.02, 0.026, 5).rotateX(Math.PI / 2), '#54201a', { y: 0.39, z: 0.228, r: 0.5, m: 0.4 }), part(cyl(0.24, 0.25, 0.05, 24), '#9d9587', { y: 0.0, r: 0.92, f: FIN.concrete })); }
  return join(out);
}

export function callPost(l) { // emergency telephone: steel column, speaker and button plate, blue light on top
  const c = '#14233f', o = { r: 0.38, m: 0.25 };
  return join([part(l ? box(0.27, 2.45, 0.2) : cbox(0.27, 2.45, 0.2, 0.012), c, { y: 1.265, ...o }), part(cyl(0.085, 0.085, 0.17, l ? 8 : 24), '#2f6bff', { y: 2.60, r: 0.2, f: FIN.blue }), part(l ? cyl(0.11, 0.11, 0.03, 8) : lathe([[0, 2.685], [0.108, 2.685], [0.108, 2.695], [0.1, 2.712], [0.05, 2.732], [0, 2.735]], 24), c, { y: l ? 2.70 : 0, ...o }), part(box(0.38, 0.09, 0.31), '#9d9587', { y: 0.0, r: 0.92, f: FIN.concrete }),
    l ? null : [part(lathe([[0.1, 2.49], [0.11, 2.495], [0.11, 2.515], [0.088, 2.52]], 24), c, o), [0, 1, 2].map((k) => { const a = k * 2.094 + 0.5; return part(rod([Math.cos(a) * 0.098, 2.5, Math.sin(a) * 0.098], [Math.cos(a) * 0.098, 2.69, Math.sin(a) * 0.098], 0.006, 5), c, o); }),
      part(cbox(0.21, 0.34, 0.012, 0.003), '#a7abad', { y: 1.22, z: 0.104, ...GALV }), part(cyl(0.028, 0.028, 0.02, 20).rotateX(Math.PI / 2), '#a5121a', { y: 1.14, z: 0.116, r: 0.35, f: FIN.plastic }), part(new THREE.TorusGeometry(0.034, 0.005, 6, 24), '#6d7072', { y: 1.14, z: 0.112, ...GALV }), [0, 1, 2, 3, 4, 5].map((k) => part(box(0.11, 0.005, 0.004), '#101214', { y: 1.285 + k * 0.014, z: 0.111, r: 0.8 })), part(cyl(0.007, 0.007, 0.006, 10).rotateX(Math.PI / 2), '#2f6bff', { x: 0.07, y: 1.14, z: 0.112, r: 0.3 }),
      [-1, 1].flatMap((s) => [-1, 1].map((t) => part(cyl(0.006, 0.006, 0.006, 8).rotateX(Math.PI / 2), '#6d7072', { x: s * 0.092, y: 1.22 + t * 0.158, z: 0.111, ...GALV })))]]);
}

export function hallSign(l) { // two timber posts and an arched board, varnished
  const w = '#9a5a2c', s = new THREE.Shape(); s.moveTo(-0.6, 0); s.lineTo(0.6, 0); s.lineTo(0.6, 0.56); s.quadraticCurveTo(0, 0.68, -0.6, 0.56); s.closePath();
  const b = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: !l, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: l ? 4 : 14 });
  return join([part(b, w, { y: 0.68, z: -0.0225, r: 0.42, f: FIN.woodX }), [-0.68, 0.68].map((x) => [part(l ? box(0.14, 1.52, 0.14) : cbox(0.14, 1.52, 0.14, 0.008), w, { x, y: 0.70, r: 0.45, f: FIN.woodY }), part(l ? box(0.175, 0.03, 0.175) : cbox(0.175, 0.032, 0.175, 0.008), w, { x, y: 1.475, r: 0.45, f: FIN.woodX }), l ? null : [-1, 1].map((q) => part(cyl(0.013, 0.013, 0.012, 6).rotateZ(Math.PI / 2), zinc, { x: x + Math.sign(x) * 0.074, y: 0.97 + q * 0.17, ...GALV }))])]);
}
export function panelSign(l) { // low metal name panel on two posts for the academic buildings
  const c = '#16223a', o = { r: 0.40, m: 0.15 };
  return join([part(l ? box(1.5, 0.62, 0.07) : cbox(1.5, 0.62, 0.07, 0.008), c, { y: 0.88, ...o }), [-0.79, 0.79].map((x) => [part(l ? box(0.08, 1.3, 0.09) : cbox(0.08, 1.3, 0.09, 0.006), '#2a2c30', { x, y: 0.60, r: 0.4, m: 0.4 }), part(l ? box(0.1, 0.03, 0.11) : cbox(0.1, 0.03, 0.11, 0.008), '#2a2c30', { x, y: 1.262, r: 0.4, m: 0.4 })]), l ? null : part(cbox(1.5, 0.018, 0.078, 0.004), '#a2814a', { y: 0.60, r: 0.35, m: 0.8 })]);
}
export function pole(h, square) { return (l) => join([part(square ? box(0.045, h, 0.045) : cyl(0.03, 0.03, h, l ? 6 : 14), zinc, { y: h / 2 - 0.05, ...GALV }), l ? null : [part(square ? box(0.052, 0.01, 0.052) : lathe([[0.033, -0.02], [0.033, 0], [0.022, 0.01], [0, 0.012]], 14), zinc, { y: h - 0.045, ...GALV }), square ? Array.from({ length: Math.floor(h / 0.075) - 1 }, (_, k) => part(new THREE.CircleGeometry(0.0055, 7), '#0c0c0c', { y: 0.12 + k * 0.075, z: 0.0231, r: 0.9 })) : null, part(cyl(0.055, 0.075, 0.05, 14), '#8f877a', { y: 0.0, r: 0.92, f: FIN.concrete })]]); }
export function plate(w, h, d = 0.0035, c = '#a9adb0', round = 0.03) { const G = c === '#a9adb0' ? GALV : { r: 0.5, f: FIN.plastic }; return (l) => { if (l) return part(box(w, h, d), c, { ...G }); const s = new THREE.Shape(), X = w / 2, Y = h / 2, r = round; s.moveTo(-X + r, -Y); s.lineTo(X - r, -Y); s.quadraticCurveTo(X, -Y, X, -Y + r); s.lineTo(X, Y - r); s.quadraticCurveTo(X, Y, X - r, Y); s.lineTo(-X + r, Y); s.quadraticCurveTo(-X, Y, -X, Y - r); s.lineTo(-X, -Y + r); s.quadraticCurveTo(-X, -Y, -X + r, -Y); return join([part(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }), c, { z: -d / 2, ...G }), [-1, 1].map((q) => part(cyl(0.008, 0.008, 0.006, 6).rotateX(Math.PI / 2), '#7c8083', { y: q * (h / 2 - 0.05), z: d / 2 + 0.003, ...GALV }))]); }; }
export const octPlate = (l) => part(cyl(0.38 / Math.cos(Math.PI / 8), 0.38 / Math.cos(Math.PI / 8), 0.004, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), zinc, GALV);
export const blade = (l) => part(l ? box(0.92, 0.2, 0.006) : cbox(0.92, 0.2, 0.006, 0.002), '#1c2c4c', { r: 0.4, m: 0.2 });
export const bladeClamp = (l) => join([part(cyl(0.036, 0.036, 0.06, 12), zinc, GALV), part(box(0.07, 0.05, 0.03), zinc, { y: 0.05, ...GALV })]);
export const wayPanel = (l) => join([part(l ? box(1.0, 1.06, 0.05) : cbox(1.0, 1.06, 0.05, 0.008), '#16223a', { y: 1.72, r: 0.4, m: 0.15 }), [-0.53, 0.53].map((x) => [part(cyl(0.04, 0.04, 2.42, l ? 6 : 16), '#1d1e21', { x, y: 1.17, r: 0.4, m: 0.4 }), part(l ? cyl(0.045, 0.045, 0.02, 6) : lathe([[0.048, -0.01], [0.048, 0.012], [0.036, 0.02], [0.02, 0.045], [0, 0.05]], 16), '#1d1e21', { x, y: 2.38, r: 0.4, m: 0.4 })])]);

export function bollard(l) { return join([part(lathe(l ? [[0.1, 0], [0.09, 0.9], [0.05, 1.02], [0, 1.04]] : [[0.142, 0], [0.142, 0.025], [0.13, 0.04], [0.112, 0.05], [0.106, 0.08], [0.098, 0.78], [0.112, 0.80], [0.114, 0.825], [0.110, 0.845], [0.096, 0.855], [0.094, 0.90], [0.088, 0.945], [0.068, 0.99], [0.038, 1.018], [0, 1.026]], l ? 8 : 28), '#1b1c1e', { ...IRON, r: 0.36 })]); }

export function manhole(l) { // cast cover in its frame; raised cells
  const c = '#3b3733', o = { r: 0.5, m: 0.7, f: FIN.iron }, out = [part(lathe([[0.385, -0.02], [0.375, 0.008], [0.312, 0.008], [0.309, 0], [0.303, 0], [0.30, 0.006], [0, 0.006]], l ? 16 : 48), c, o)];
  if (!l) for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = i * 0.037, z = j * 0.037; if (Math.hypot(x, z) < 0.275 && Math.hypot(x, z) > 0.06) out.push(part(new THREE.CylinderGeometry(0.0145, 0.018, 0.006, 4, 1).rotateY(Math.PI / 4), c, { x, y: 0.008, z, ...o })); }
  if (!l) out.push(part(lathe([[0.05, 0.006], [0.045, 0.012], [0, 0.012]], 20), c, o), [-1, 1].map((s) => part(box(0.03, 0.002, 0.012), '#050505', { x: s * 0.285, y: 0.0068, r: 1 }))); return join(out);
}
export function grate(l) { const c = '#35312d', o = { r: 0.55, m: 0.65, f: FIN.iron }; return join([part(box(0.62, 0.02, 0.48), '#050505', { y: -0.008, r: 1 }), [-1, 1].map((s) => [part(box(0.66, 0.03, 0.03), c, { y: 0, z: s * 0.24, ...o }), part(box(0.03, 0.03, 0.5), c, { x: s * 0.32, y: 0, ...o })]), Array.from({ length: l ? 5 : 11 }, (_, k) => part(box(l ? 0.05 : 0.026, 0.028, 0.46), c, { x: -0.265 + k * (l ? 0.1325 : 0.053), y: 0, ...o }))]); }

export function transformer(l) { // pad-mounted electrical cabinet
  const g = '#2f4a36', o = { r: 0.5, m: 0 };
  return join([part(l ? box(1.9, 0.24, 1.75) : cbox(1.9, 0.24, 1.75, 0.02), '#9d9587', { y: 0.0, r: 0.92, f: FIN.concrete }), part(l ? box(1.5, 1.2, 1.35) : cbox(1.5, 1.2, 1.35, 0.015), g, { y: 0.72, ...o }), part(l ? box(1.56, 0.07, 1.42) : cbox(1.56, 0.07, 1.42, 0.02), g, { y: 1.35, ...o }),
    l ? null : [part(box(0.008, 1.1, 0.004), '#0f1511', { y: 0.72, z: 0.676, r: 0.8 }), part(cbox(1.42, 0.05, 0.03, 0.006), g, { y: 0.17, z: 0.685, ...o }), part(cbox(0.05, 0.16, 0.05, 0.006), g, { x: 0.06, y: 0.78, z: 0.70, ...o }), part(cbox(0.045, 0.055, 0.02, 0.004), '#a08a4a', { x: 0.06, y: 0.67, z: 0.722, r: 0.35, m: 0.85 }), part(tube([[0.045, 0.695, 0.722], [0.045, 0.725, 0.722], [0.06, 0.738, 0.722], [0.075, 0.725, 0.722], [0.075, 0.695, 0.722]], 0.004, 14, 6), zinc, GALV),
      [-0.62, 0.62].flatMap((x) => [0.3, 0.72, 1.14].map((y) => part(cyl(0.014, 0.014, 0.12, 10), g, { x: x * 1.18, y, z: 0.672, ...o }))), Array.from({ length: 9 }, (_, k) => [-1, 1].map((s) => part(cbox(0.02, 0.022, 0.9, 0.004), g, { x: s * 0.758, y: 0.42 + k * 0.05, z: 0, ...o })))]]);
}

export function barrier(l) { // steel crowd barrier, 2.3 m
  const o = GALV, W = 1.12, rs = l ? 4 : 8, B = 0.17, H = 1.08, c = 0.1, out = [];
  out.push(part(tube(l ? [[-W, B, 0], [-W, H, 0], [W, H, 0], [W, B, 0]] : [[-W, B, 0], [-W, H - c, 0], [-W + c * 0.3, H - c * 0.3, 0], [-W + c, H, 0], [0, H, 0], [W - c, H, 0], [W - c * 0.3, H - c * 0.3, 0], [W, H - c, 0], [W, B, 0]], 0.019, l ? 12 : 64, rs), zinc, o), part(rod([-W, B, 0], [W, B, 0], 0.016, rs), zinc, o));
  for (let k = 1; k < 15; k++) { const x = -W + k * 2 * W / 15; out.push(part(rod([x, B, 0], [x, H, 0], 0.0075, l ? 3 : 6), zinc, o)); }
  for (const s of [-1, 1]) { const x = s * 0.82; out.push(part(l ? rod([x, 0.02, -0.3], [x, 0.02, 0.3], 0.018, 4) : tube([[x, 0.012, -0.32], [x, 0.03, -0.27], [x, 0.10, -0.08], [x, 0.17, 0], [x, 0.10, 0.08], [x, 0.03, 0.27], [x, 0.012, 0.32]], 0.0165, 28, 8), zinc, o)); if (!l) out.push(part(tube([[s * W, 0.42, 0], [s * (W + 0.045), 0.42, 0], [s * (W + 0.05), 0.36, 0], [s * (W + 0.05), 0.32, 0]], 0.007, 10, 6), zinc, o), part(new THREE.TorusGeometry(0.022, 0.005, 6, 14).rotateX(Math.PI / 2), zinc, { x: s * (W + 0.03), y: 0.86, ...o })); }
  return join(out);
}
export function cone(l) {
  const n = l ? 10 : 30, or = '#d8480f', o = { r: 0.55, f: FIN.plastic }, R = (y) => 0.128 - (y - 0.03) * 0.151, ring = (a, b, c, d, w = 0) => part(lathe([[R(a) + d, a], [R(b) + d, b]], n), c, { r: w ? 0.35 : 0.55, f: FIN.plastic });
  return join([part(l ? box(0.36, 0.03, 0.36) : cbox(0.36, 0.034, 0.36, 0.008), '#17181a', { y: 0.017, r: 0.85, f: FIN.plastic }), l ? null : part(lathe([[0.17, 0.034], [0.150, 0.042], [0.128, 0.06]], n), or, o), part(lathe([[R(0.03), 0.03], [R(0.69), 0.69], [R(0.69) - 0.004, 0.70], [R(0.69) - 0.01, 0.695], [0.012, 0.6]], n), or, o), ring(0.34, 0.44, '#d5d8d9', 0.0022, 1), ring(0.51, 0.61, '#d5d8d9', 0.0022, 1)]);
}
export function chair(l) { // white folding chair with a padded-look seat
  const c = '#dcdad3', o = { r: 0.45, f: FIN.plastic }, T = (pts) => part(tube(pts, 0.0125, l ? 5 : 20, l ? 4 : 7), c, o), W = 0.205;
  return join([[-1, 1].map((s) => [T([[s * W, 0, 0.24], [s * W, 0.42, -0.02], [s * W, 0.60, -0.135], [s * W, 0.86, -0.215]]), T([[s * (W - 0.03), 0, -0.24], [s * (W - 0.03), 0.22, -0.045], [s * (W - 0.03), 0.43, 0.15]]), l ? null : part(cyl(0.017, 0.019, 0.02, 10), '#2a2a2a', { x: s * W, y: 0.01, z: 0.238, r: 0.8 })]),
    part(l ? box(0.38, 0.03, 0.38) : cbox(0.385, 0.032, 0.385, 0.011), c, { y: 0.44, z: 0.01, ...o }), [0, 1].map((k) => { const g = l ? box(0.4, 0.09, 0.016) : cbox(0.4, 0.092, 0.018, 0.006); g.rotateX(-0.3); return part(g, c, { y: 0.67 + k * 0.125, z: -0.158 - k * 0.039, ...o }); }), l ? null : [T([[-W, 0.86, -0.215], [-W + 0.02, 0.88, -0.221], [0, 0.883, -0.222], [W - 0.02, 0.88, -0.221], [W, 0.86, -0.215]]), part(rod([-W + 0.03, 0.12, -0.135], [W - 0.03, 0.12, -0.135], 0.008, 6), c, o), part(rod([-W, 0.14, 0.152], [W, 0.14, 0.152], 0.008, 6), c, o)]]);
}
export function table(l) {
  const c = '#d9d8d2', o = { r: 0.5, f: FIN.plastic }, st = '#6f7376', T = (a, b) => part(rod(a, b, 0.0125, l ? 4 : 8), st, { r: 0.4, m: 0.6 });
  return join([part(l ? box(1.83, 0.045, 0.75) : cbox(1.83, 0.045, 0.75, 0.014), c, { y: 0.72, ...o }), [-1, 1].map((s) => [T([s * 0.68, 0.7, -0.27], [s * 0.72, 0, -0.29]), T([s * 0.68, 0.7, 0.27], [s * 0.72, 0, 0.29]), T([s * 0.717, 0.05, -0.29], [s * 0.717, 0.05, 0.29]), l ? null : T([s * 0.68, 0.45, 0], [s * 0.25, 0.69, 0])]), l ? null : part(cbox(1.70, 0.04, 0.03, 0.004), st, { y: 0.685, z: 0.29, r: 0.4, m: 0.6 })]);
}
export function aBoard(l) { const f = '#4b3422', out = [], lean = (g, s) => { g.rotateX(-s * 0.2); return g; }; for (const s of [-1, 1]) { const pc = (w, h, d, x, y, c, fin) => { const g = l ? box(w, h, d) : cbox(w, h, d, 0.004); g.translate(x, y, 0); lean(g, s); return part(g, c, { y: 0.0, z: s * 0.19, r: 0.6, f: fin }); }; out.push(pc(0.56, 0.86, 0.012, 0, 0.55, '#15181a', FIN.plastic), pc(0.045, 1.02, 0.026, -0.29, 0.51, f, FIN.woodY), pc(0.045, 1.02, 0.026, 0.29, 0.51, f, FIN.woodY), pc(0.56, 0.045, 0.026, 0, 1.0, f, FIN.woodX), pc(0.56, 0.045, 0.026, 0, 0.1, f, FIN.woodX)); } return join(out); }

export function bannerArm(l) { // vertical pennant between two rods clamped to a lamp column; cloth sags a little
  const s = l ? [2, 3] : [10, 26], g = new THREE.PlaneGeometry(0.6, 1.5, ...s), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.3, y = p.getY(i) / 0.75; p.setZ(i, 0.012 * (1 - y * y) * Math.sin(x * 2.2 + y * 1.4) - 0.006 * x * (1 - Math.abs(y))); } g.computeVertexNormals(); const b = g.clone(); b.scale(1, 1, 1); b.index.array.reverse(); b.computeVertexNormals(); b.translate(0, 0, -0.0025);
  const arms = [2.0, 3.53].map((y) => [part(rod([0.09, y, 0], [0.80, y, 0], 0.012, l ? 4 : 10), black, IRON), l ? null : [part(new THREE.SphereGeometry(0.02, 12, 8), black, { x: 0.81, y, ...IRON }), part(cyl(0.142 - (y - 2) * 0.024, 0.146 - (y - 2) * 0.024, 0.045, 16, true), black, { y, ...IRON })]]);
  return join([part(g, '#ffffff', { x: 0.46, y: 2.765, r: 0.85, f: FIN.cloth }), part(b, '#ffffff', { x: 0.46, y: 2.765, r: 0.85, f: FIN.cloth }), arms]);
}

export const hoop = (l) => join([part(tube([[-0.36, 0, 0], [-0.36, 0.45, 0], [-0.35, 0.74, 0], [-0.26, 0.86, 0], [0, 0.88, 0], [0.26, 0.86, 0], [0.35, 0.74, 0], [0.36, 0.45, 0], [0.36, 0, 0]], 0.024, l ? 10 : 44, l ? 5 : 12), '#a2a6a9', { ...GALV }), l ? null : [-0.36, 0.36].map((x) => part(cyl(0.06, 0.06, 0.012, 16), '#a2a6a9', { x, y: 0.006, ...GALV }))]);
export function bike(l) { // city bicycle along x, leaning is set by the instance
  const T = { r: 0.32, m: 0.2, f: FIN.tint }, K = { r: 0.6 }, S = { r: 0.28, m: 0.9 }, R = 0.34, hub = [[-0.52, R, 0], [0.53, R, 0]], bb = [-0.10, 0.28, 0], seat = [-0.24, 0.80, 0], head = [0.36, 0.78, 0], headLow = [0.40, 0.62, 0], n = l ? 5 : 9, fr = (a, b, r) => part(rod(a, b, r, n), '#ffffff', T), out = [];
  for (const [x, y] of hub) { out.push(part(new THREE.TorusGeometry(R - 0.018, 0.018, l ? 4 : 8, l ? 14 : 44), '#141414', { x, y, r: 0.85 })); if (l) continue; out.push(part(new THREE.TorusGeometry(R - 0.042, 0.009, 6, 44), '#b9bcbe', { x, y, ...S }), part(cyl(0.02, 0.02, 0.10, 10).rotateX(Math.PI / 2), '#b9bcbe', { x, y, ...S })); for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9, s = k % 2 ? 0.032 : -0.032, b = a + (k % 4 < 2 ? 0.35 : -0.35); out.push(part(rod([x + Math.cos(b) * 0.018, y + Math.sin(b) * 0.018, s], [x + Math.cos(a) * (R - 0.045), y + Math.sin(a) * (R - 0.045), 0], 0.0013, 3), '#c4c7c9', S)); } }
  out.push(fr(bb, seat, 0.0155), fr(bb, headLow, 0.019), fr([-0.225, 0.755, 0], head, 0.0155), fr(headLow, [0.345, 0.835, 0], 0.019), part(rod(seat, [-0.262, 0.90, 0], 0.012, n), '#b9bcbe', S));
  for (const s of [-1, 1]) out.push(fr([bb[0], bb[1], s * 0.03], [hub[0][0], R, s * 0.055], 0.0095), fr([seat[0], seat[1] - 0.03, s * 0.015], [hub[0][0], R, s * 0.055], 0.008), l ? fr([0.41, 0.60, s * 0.03], [0.53, R, s * 0.05], 0.011) : part(tube([[0.405, 0.615, s * 0.03], [0.445, 0.50, s * 0.045], [0.53, R, s * 0.05]], 0.0115, 10, 7), '#ffffff', T));
  { const g = new THREE.SphereGeometry(1, l ? 7 : 18, l ? 5 : 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 0.075 - 0.05 * Math.min(1, Math.max(0, (x + 0.35) / 1.0)); p.setXYZ(i, x * 0.135, y * (y > 0 ? 0.022 : 0.035) - 0.012 * x * x, z * w); } g.computeVertexNormals(); out.push(part(g, '#17120f', { x: -0.255, y: 0.925, r: 0.55 })); }
  out.push(part(rod([0.345, 0.83, 0], [0.33, 0.93, 0], 0.013, n), '#b9bcbe', S), part(tube([[0.24, 0.965, -0.30], [0.30, 0.965, -0.24], [0.355, 0.94, -0.09], [0.36, 0.93, 0], [0.355, 0.94, 0.09], [0.30, 0.965, 0.24], [0.24, 0.965, 0.30]], 0.011, l ? 8 : 32, n), '#b9bcbe', S));
  if (!l) { for (const s of [-1, 1]) out.push(part(rod([0.215, 0.965, s * 0.315], [0.295, 0.965, s * 0.248], 0.0165, 10), '#141414', K), part(rod([bb[0], bb[1], s * 0.06], [bb[0] + s * 0.12, bb[1] - s * 0.12, s * 0.07], 0.009, 7), '#b9bcbe', S), part(cbox(0.09, 0.02, 0.07, 0.005), '#17181a', { x: bb[0] + s * 0.12, y: bb[1] - s * 0.12, z: s * 0.115, ...K }), part(tube([[hub[s < 0 ? 0 : 1][0] - 0.30, R + 0.16, 0], [hub[s < 0 ? 0 : 1][0] - 0.16, R + 0.325, 0], [hub[s < 0 ? 0 : 1][0] + 0.02, R + 0.36, 0], [hub[s < 0 ? 0 : 1][0] + 0.15, R + 0.325, 0]], 0.012, 20, 5), '#1a1b1c', K));
    out.push(part(new THREE.TorusGeometry(0.088, 0.006, 5, 36), '#6d7072', { x: bb[0], y: bb[1], z: 0.045, ...S }), part(new THREE.TorusGeometry(0.036, 0.006, 5, 20), '#6d7072', { x: hub[0][0], y: R, z: 0.045, ...S }), part(rod([bb[0], bb[1] + 0.088, 0.045], [hub[0][0], R + 0.036, 0.045], 0.005, 4), '#2a2a2a', S), part(rod([bb[0], bb[1] - 0.088, 0.045], [hub[0][0], R - 0.036, 0.045], 0.005, 4), '#2a2a2a', S), part(cyl(0.022, 0.022, 0.012, 14).rotateZ(Math.PI / 2), '#a5121a', { x: -0.33, y: 0.78, r: 0.25 }), part(rod([-0.115, 0.30, 0.03], [-0.02, 0.02, 0.16], 0.007, 6), '#4a4c4e', S)); }
  return join(out);
}
export const railPost = (l) => join([part(cyl(0.021, 0.021, 0.98, l ? 5 : 12), black, { y: 0.45, ...IRON }), l ? null : [part(cyl(0.05, 0.055, 0.012, 14), black, { y: 0.008, ...IRON }), part(new THREE.SphereGeometry(0.021, 12, 6, 0, 6.283, 0, 1.571), black, { y: 0.94, ...IRON })]]);
export const railBar = (l) => join([part(rod([-0.5, 0, 0], [0.5, 0, 0], 0.021, l ? 5 : 12), black, IRON), part(rod([-0.5, -0.40, 0], [0.5, -0.40, 0], 0.014, l ? 5 : 10), black, IRON)]);
