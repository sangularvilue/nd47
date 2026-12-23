// A fenced yard: chain link woven on a small tile (colour, coverage and normals), galvanised posts and rails, and a lifting barrier.
// Used by the research-building compound in src/landmarks.js. Everything follows the ground.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { piece, join, rod, lathe, cbox, FIN, furnitureMaterial } from './kit.js';

const GALV = { r: 0.42, m: 0.85, f: FIN.galv }, zinc = '#8f9497';

// 2 inch mesh of 3.8 mm wire; the tile is four diamonds each way. Each wire bulges, and passes over one neighbour and under the next.
function linkTiles(lite) {
  const N = lite ? 128 : 256, D = N / 4, c = document.createElement('canvas'), n = document.createElement('canvas'); c.width = c.height = n.width = n.height = N;
  const g = c.getContext('2d'), k = n.getContext('2d'), P = g.createImageData(N, N), Q = k.createImageData(N, N), w = 0.053, wrap = (v) => v - Math.round(v);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / D, v = y / D, a = wrap(u + v), b = wrap(u - v), i = (y * N + x) * 4, over = Math.sin((u - v) * Math.PI) * Math.sin((u + v) * Math.PI) > 0; // distances to the two families of wires, in diamonds
    const da = Math.abs(a) / Math.SQRT2, db = Math.abs(b) / Math.SQRT2, first = da < w * 1.25 && (db >= w * 1.25 || over), d = first ? da : db, s = first ? Math.sign(a) : Math.sign(b), t = Math.min(1, d / w), h = Math.sqrt(1 - t * t);
    const nx = s * t * Math.SQRT1_2, ny = first ? -s * t * Math.SQRT1_2 : s * t * Math.SQRT1_2, l = 120 + 85 * h - 26 * (da < w * 2.4 && db < w * 2.4 ? 1 : 0);
    P.data.set([l, l + 2, l + 4, 255 * Math.max(0, Math.min(1, (w - d) * D * 0.9 + 0.5))], i); Q.data.set([(nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, (h * 0.5 + 0.5) * 255, 255], i);
  }
  for (let i = 0; i < P.data.length; i += 4) if (!P.data[i + 3]) P.data.set([150, 153, 156], i); // so the small mip levels keep the wire's colour
  g.putImageData(P, 0, 0); k.putImageData(Q, 0, 0);
  return [c, n].map((q, i) => { const t = i ? new THREE.CanvasTexture(q) : new THREE.DataTexture(new Uint8Array(P.data.buffer), N, N); if (!i) { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; } t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
}

// runs: [[a, b], ...] in plan; H: height of the fabric
export function chainLink(runs, H, { lite = false, bay = 3 } = {}) {
  const g = new THREE.Group(), parts = [], plain = [], p = [], n = [], uv = [], ix = [], [map, normalMap] = linkTiles(lite), T = 0.2032, sides = lite ? 6 : 12;
  for (const [a, b] of runs) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / bay)), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (i) => { const x = a[0] + d[0] * L * i / k, y = a[1] + d[1] * L * i / k; return [x, TER.h(x, y), -y]; }, o = p.length / 3, off = [-d[1] * 0.034, -d[0] * 0.034];
    for (let i = 0; i <= k; i++) {
      const q = at(i), end = i === 0 || i === k, r = end ? 0.044 : 0.03, s = L * i / k;
      parts.push(piece(lathe([[r, -0.3], [r, H + 0.03], [r + 0.006, H + 0.032], [r + 0.006, H + 0.055], [r * 0.7, H + 0.085], [0, H + 0.1]], sides), zinc, { ...GALV, x: q[0], y: q[1], z: q[2] }));
      plain.push(piece(lathe([[r, 0], [r, H + 0.05], [0, H + 0.08]], 6), zinc, { ...GALV, x: q[0], y: q[1], z: q[2] }));
      if (!lite) for (let j = 0; j < (end ? 6 : 4); j++) parts.push(piece(new THREE.CylinderGeometry(r + 0.004, r + 0.004, end ? 0.022 : 0.007, 10, 1, true), '#a5a9ab', { ...GALV, x: q[0], y: q[1] + 0.2 + (H - 0.4) * j / (end ? 5 : 3), z: q[2] })); // bands and ties
      for (const y of [0.03, H]) { p.push(q[0] + off[0], q[1] + y, q[2] + off[1]); n.push(-d[1], 0, -d[0]); uv.push(s / T, y / T); }
      if (i < k) {
        const e = at(i + 1), up = (v, y) => [v[0], v[1] + y, v[2]], m = piece(rod(up(q, H), up(e, H), 0.021, 4), zinc, GALV); plain.push(m); parts.push(piece(rod(up(q, H), up(e, H), 0.021, lite ? 5 : 8), zinc, GALV), piece(rod(up(q, 0.07), up(e, 0.07), 0.004, 4), zinc, GALV));
        if (i === 0 || i === k - 1) { const [u, v] = i === 0 ? [q, e] : [e, q]; parts.push(piece(rod(up(u, H * 0.55), up(v, H * 0.55), 0.021, lite ? 5 : 8), zinc, GALV), piece(rod(up(u, H * 0.52), up(v, 0.1), 0.006, 5), zinc, GALV)); } // braced end bays
        const f = o + i * 2; ix.push(f, f + 2, f + 1, f + 1, f + 2, f + 3);
      }
    }
  }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setIndex(ix);
  const link = new THREE.Mesh(f, new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.45, metalness: 0.7, transparent: true, side: THREE.DoubleSide, depthWrite: false })); link.name = 'chain link'; link.receiveShadow = true;
  // posts and rails in two levels round the middle of the yard, and none of it past 420 m
  const steel = new THREE.LOD(), mat = furnitureMaterial(lite), [cx, cz] = [0, 2].map((k) => runs.reduce((s, r) => s + (k ? -r[0][1] : r[0][0]), 0) / runs.length), cy = TER.h(cx, -cz); steel.name = 'fence posts'; steel.position.set(cx, cy, cz);
  for (const [l, d] of [[lite ? plain : parts, 0], [plain, lite ? 1 : 95]]) { const m = new THREE.Mesh(join(l).translate(-cx, -cy, -cz), mat); m.castShadow = m.receiveShadow = true; steel.addLevel(m, d); }
  steel.addLevel(new THREE.Object3D(), 420); g.add(steel, link); return g;
}

// A lifting barrier across a gap, a (cabinet) to b (rest)
export function barrierArm(a, b, lite) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(6, Math.round(L / 0.6)), list = [], h0 = TER.h(...a), h1 = TER.h(...b), P = { r: 0.45, m: 0.1 }, y0 = 0.98, y1 = 0.98 + h1 - h0;
  list.push(piece(cbox(0.42, 0.12, 0.42, 0.01), '#a29c90', { y: 0.02, r: 0.9, f: FIN.concrete }), piece(cbox(0.32, 1.02, 0.34, 0.014), '#c8c9c5', { y: 0.58, ...P }), piece(cbox(0.36, 0.05, 0.38, 0.01), '#3a3d40', { y: 1.11, ...P }), piece(cbox(0.2, 0.5, 0.008, 0.003), '#b5b6b2', { y: 0.5, z: 0.174, ...P }), piece(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 16).rotateX(Math.PI / 2), '#45484b', { y: y0, z: 0.21, r: 0.4, m: 0.7 }));
  const arm = (s, t, c, w = 0.09) => { const e = (q) => [q, y0 + (y1 - y0) * q / L, 0.255], g = cbox(t - s, w, 0.045, 0.008), u = e((s + t) / 2); g.rotateZ(Math.atan2(y1 - y0, L)); return piece(g, c, { x: u[0], y: u[1], z: u[2], r: 0.4 }); };
  list.push(arm(-0.75, -0.3, '#2e3033', 0.2)); for (let i = 0; i < n; i++) list.push(arm(-0.3 + (L + 0.2) * i / n, -0.3 + (L + 0.2) * (i + 1) / n, i % 2 ? '#dedcd4' : '#a51a1c'));
  list.push(piece(rod([L - 0.16, h1 - h0, 0.255], [L - 0.16, y1 - 0.06, 0.255], 0.03, 10), zinc, GALV), ...[-0.04, 0.04].map((z) => piece(cbox(0.05, 0.13, 0.012, 0.003), zinc, { x: L - 0.16, y: y1 - 0.01, z: 0.255 + z, ...GALV })));
  const m = new THREE.Mesh(join(list), furnitureMaterial(lite)); m.name = 'barrier'; m.castShadow = m.receiveShadow = true; m.position.set(a[0], h0, -a[1]); m.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]); return m;
}
