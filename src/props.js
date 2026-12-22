// Street furniture. Everything except campus lamp posts comes from real OSM nodes;
// lamp posts follow the main campus walks at approximate spacing (the real ones aren't mapped).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry } from './geo.js';
import { TER } from './terrain.js';
import { Field, piece, join, tube, rod, flagCloth } from './gear.js';

const campusLike = (x, y) => x > -690 && x < 1070 && y > -1010 && y < 1030;

function instanced(geo, mat, items, scene, { shadow = true } = {}) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  items.forEach((it, i) => im.setMatrixAt(i, m4.compose(p.set(it.x, (it.z || 0) + TER.h(it.x, it.y), -it.y), q.setFromAxisAngle(up, it.a || 0), s.setScalar(it.s || 1))));
  im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere();
  scene.add(im); return im;
}
const IRON = { r: 0.38, m: 0.55 }, STEEL = { r: 0.36, m: 0.85 }, iron = '#141517';
const part = (g, c, x = 0, y = 0, z = 0, o = {}) => piece(g, c, { ...o, x, y, z });

export function buildProps(data, scene, gear = null, { lite = false, quality = 'ultra' } = {}) {
  const byK = (k) => data.props.filter((p) => p.k === k), F = [], K = lite ? 0.45 : quality === 'ultra' ? 1 : 0.7, add = (lods, items, o = {}) => { if (items.length) F.push(new Field(lods, items, scene, o)); }, rng = mulberry(77);

  // Benches: cast-iron ends with a curved leg and arm, oiled slats on a raked back
  const wood = ['#8a6340', '#946942', '#7d5838', '#8f6845'], rb = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, 0.009), bar3 = (pts, r, lo) => piece(tube(pts, r, lo ? 5 : 14, lo ? 4 : 8), iron, IRON);
  const bench = (lo) => join([
    ...[0, 1, 2, 3, 4].map((k) => part(lo ? new THREE.BoxGeometry(1.8, 0.032, 0.078) : rb(1.8, 0.032, 0.078), wood[k % 4], (k % 2) * 0.003, 0.45 - (k === 4 ? 0.012 : 0) - k * 0.002, -0.2 + k * 0.092, { f: 1, r: 0.55 })),
    ...[0, 1, 2, 3].map((k) => { const g = lo ? new THREE.BoxGeometry(1.8, 0.082, 0.03) : rb(1.8, 0.082, 0.03); g.rotateX(-0.2); return part(g, wood[(k + 1) % 4], 0, 0.55 + k * 0.1, -0.255 - k * 0.021, { f: 1, r: 0.55 }); }),
    ...[-0.78, 0, 0.78].flatMap((x) => [bar3([[x, 0, 0.23], [x, 0.18, 0.15], [x, 0.36, 0.18], [x, 0.42, 0.2]], 0.02, lo), bar3([[x, 0, -0.33], [x, 0.2, -0.22], [x, 0.42, -0.24], [x, 0.92, -0.36]], 0.02, lo), bar3([[x, 0.425, 0.2], [x, 0.415, 0], [x, 0.425, -0.24]], 0.018, lo),
      ...(x ? [bar3([[x, 0.42, 0.19], [x, 0.6, 0.23], [x, 0.67, 0.14], [x, 0.66, -0.28]], 0.017, lo)] : []), ...(lo ? [] : [-1, 1].map((q) => part(new THREE.CylinderGeometry(0.035, 0.04, 0.018, 12), iron, x, 0.009, q > 0 ? 0.23 : -0.33, IRON)))]),
    ...(lo ? [] : [-0.78, 0, 0.78].flatMap((x) => [0, 1, 2, 3, 4].map((k) => part(new THREE.SphereGeometry(0.008, 6, 4), '#6d6f72', x, 0.467 - k * 0.002, -0.2 + k * 0.092, STEEL)))),
  ]);
  add([bench(false), bench(true)], byK('bench').map((p) => ({ ...p, a: p.a + Math.PI / 2, tint: undefined, k: 0 })), { dist: [25 * K], cull: 320 * K });

  // Lamp posts in ND style: fluted black pole, lantern head with frosted panes
  const turn = (rows, n, c, o = IRON) => piece(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), n), c, o);
  const shaftOf = (lo) => { const g = new THREE.CylinderGeometry(0.052, 0.075, 2.55, lo ? 8 : 48, 1, true); if (!lo) { const q = g.attributes.position; for (let k = 0; k < q.count; k++) { const a = Math.atan2(q.getZ(k), q.getX(k)), f = 1 - 0.1 * (0.5 + 0.5 * Math.cos(a * 12)); q.setX(k, q.getX(k) * f); q.setZ(k, q.getZ(k) * f); } g.computeVertexNormals(); } return g; };
  const lampOf = (lo) => join([
    turn([[0.24, 0], [0.24, 0.07], [0.2, 0.1], [0.19, 0.42], [0.21, 0.45], [0.2, 0.5], [0.13, 0.58], [0.1, 0.72], [0.12, 0.76], [0.085, 0.82]], lo ? 8 : 20, iron), part(shaftOf(lo), iron, 0, 2.08, 0, IRON),
    turn([[0.055, 3.32], [0.09, 3.36], [0.09, 3.4], [0.055, 3.44], [0.06, 3.54], [0.13, 3.64], [0.16, 3.7], [0.155, 3.74], [0, 3.74]], lo ? 6 : 20, iron),
    ...(lo ? [] : [0, 1, 2, 3, 4, 5].map((k) => { const a = k / 6 * 6.2832; return piece(rod([Math.cos(a) * 0.142, 3.74, Math.sin(a) * 0.142], [Math.cos(a) * 0.193, 4.25, Math.sin(a) * 0.193], 0.009, 5), iron, IRON); })),
    turn([[0.215, 4.25], [0.235, 4.27], [0.225, 4.31], [0.15, 4.42], [0.07, 4.5], [0.05, 4.54], [0.035, 4.56], [0.045, 4.6], [0.02, 4.66], [0, 4.72]], 6, iron),
  ]), lampGlass = turn([[0.14, 3.74], [0.19, 4.25]], 6, '#ffffff', {});
  // the lamps are just coming on: a warm core behind frosted glass, far dimmer than the sunlit paving
  const lampGlow = new THREE.MeshPhysicalMaterial({ color: 0xb9b4a6, roughness: 0.22, clearcoat: 0.6, side: THREE.DoubleSide, emissive: 0xffc987, emissiveIntensity: 1 });
  lampGlow.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLy = position.y;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= 0.22 + 1.5 * exp(-pow((vLy - 3.98) * 7.5, 2.0));'); }; lampGlow.customProgramCacheKey = () => 'lampGlow';
  const lamps = [];
  const occupied = new Set();
  for (const r of data.roads) {
    if (!r.f || r.gq || r.w < 2.4) continue;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1];
      const L = Math.hypot(bx - ax, by - ay); if (L < 4) continue;
      const nx = -(by - ay) / L, ny = (bx - ax) / L;
      for (let s = 10; s < L; s += 27) {
        const x = ax + (bx - ax) * s / L + nx * (r.w / 2 + 0.6), y = ay + (by - ay) * s / L + ny * (r.w / 2 + 0.6);
        if (!campusLike(x, y)) continue;
        const k = Math.round(x / 14) + ',' + Math.round(y / 14);
        if (occupied.has(k)) continue; occupied.add(k);
        const ld = data.libDoor; if (ld) { const dx = x - ld.face[0], dy = y - ld.face[1], u = dx * ld.dir[0] + dy * ld.dir[1], v = dx * ld.out[0] + dy * ld.out[1]; if (Math.abs(u) < 10 && v > -2 && v < 90) continue; } // photographs show none on the mural's axis
        lamps.push({ x, y, a: rng() * 6 });
      }
    }
  }
  add([lampOf(false), lampOf(true)], lamps, { dist: [30 * K], cull: 1400 * K }); add([lampGlass], lamps.map((q) => ({ ...q })), { mat: lampGlow, cull: 1400 * K, shadow: false });

  // Crosswalks: continental stripes across the road
  const stripes = [];
  for (const c of byK('crossing')) {
    const w = Math.max(4, c.w || 7), dir = [Math.cos(c.a), Math.sin(c.a)], nrm = [-dir[1], dir[0]];
    for (let t = -w / 2 + 0.3; t < w / 2 - 0.2; t += 0.9) stripes.push({ x: c.x + nrm[0] * t, y: c.y + nrm[1] * t, a: -c.a, z: 0.085 });
  }
  const stripeG = new THREE.PlaneGeometry(3.0, 0.45).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
  instanced(stripeG, new THREE.MeshStandardMaterial({ color: '#e9e7df', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), stripes, scene, { shadow: false });

  // Traffic signals: pole with mast arm; three heads with lenses and visors
  const lens = (x, y, c, k) => [part(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 14).rotateX(Math.PI / 2), c, x, y, 0.16, { r: 0.2 }), part(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 12, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), '#121211', x, y, 0.23, { r: 0.7 })];
  const sig = join([part(new THREE.CylinderGeometry(0.1, 0.13, 6, 12), '#7b7f83', 0, 3, 0, STEEL), part(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 12), '#7b7f83', 0, 0.06, 0, STEEL), part(new THREE.CylinderGeometry(0.045, 0.075, 5, 10).rotateZ(-Math.PI / 2), '#7b7f83', 2.5, 5.8, 0, STEEL),
    ...[1.8, 3.8].flatMap((x) => [part(rb(0.34, 0.98, 0.26), '#1a1a18', x, 5.3, 0, { r: 0.55 }), ...lens(x, 5.62, '#7a1010'), ...lens(x, 5.3, '#5a3a08'), ...lens(x, 4.98, '#0a7a4a')])]);
  add([sig], byK('traffic_signals').map((p) => ({ x: p.x + Math.sin(p.a) * (p.w / 2 + 1.5), y: p.y - Math.cos(p.a) * (p.w / 2 + 1.5), a: p.a })), { cull: 700 });

  // Stop signs, bollards, flagpoles, lift gates, bus stop signs, bike racks
  const oct = (r, c, z, o) => { const g = new THREE.CircleGeometry(r, 8, Math.PI / 8); return part(g, c, 0, 2.2, z, o); };
  add([join([part(new THREE.CylinderGeometry(0.03, 0.03, 2.55, 8), '#9a9da0', 0, 1.27, 0, STEEL), part(new THREE.CylinderGeometry(0.38, 0.38, 0.004, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), '#9a9da0', 0, 2.2, 0.034, STEEL), oct(0.38, '#e8e6e0', 0.0375, { r: 0.4 }), oct(0.355, '#a5121a', 0.039, { r: 0.4 })])], byK('stop').map((p) => ({ x: p.x + Math.sin(p.a) * (p.w / 2 + 1), y: p.y - Math.cos(p.a) * (p.w / 2 + 1), a: -p.a })), { cull: 400 });
  add([join([part(new THREE.CylinderGeometry(0.09, 0.1, 0.95, 16), '#1d1e20', 0, 0.475, 0, IRON), part(new THREE.SphereGeometry(0.09, 16, 6, 0, 6.2832, 0, 1.571), '#1d1e20', 0, 0.95, 0, IRON), part(new THREE.CylinderGeometry(0.108, 0.108, 0.03, 16), '#1d1e20', 0, 0.84, 0, IRON), part(new THREE.CylinderGeometry(0.13, 0.14, 0.04, 16), '#1d1e20', 0, 0.02, 0, IRON)])], byK('bollard').map((p) => ({ x: p.x, y: p.y, a: p.a })), { cull: 260 * K });
  const poles = byK('flagpole').map((p) => ({ x: p.x, y: p.y, k: 0.9 })); add([join([part(new THREE.CylinderGeometry(0.045, 0.09, 12, 14), '#c9ccce', 0, 6, 0, STEEL), part(new THREE.SphereGeometry(0.11, 14, 10), '#c9a24a', 0, 12.08, 0, { r: 0.25, m: 0.9 }), part(new THREE.CylinderGeometry(0.2, 0.26, 0.14, 16), '#c9ccce', 0, 0.07, 0, STEEL), piece(rod([0.08, 1.1, 0], [0.06, 11.7, 0], 0.005, 4), '#dcdcd6', { r: 0.8 })])], poles, { cull: 1200 });
  { const g = flagCloth(2.44, 1.52, 26); g.translate(0.07, 10.2, 0); add([g], poles.map((p) => ({ ...p, a: -0.35 })), { cloth: true, cull: 900 }); }
  add([join([part(rb(0.3, 1.0, 0.3), '#e4e4e0', 0, 0.5, 0, { r: 0.5 }), part(rb(4.5, 0.1, 0.05), '#e6e5df', 2.3, 0.95, 0, { r: 0.5 }), ...[0, 1, 2, 3, 4].map((k) => part(new THREE.BoxGeometry(0.42, 0.102, 0.052), '#b5161d', 0.7 + k * 0.86, 0.95, 0, { r: 0.5 }))])], byK('lift_gate').map((p) => ({ x: p.x, y: p.y, a: p.a })), { cull: 300 });
  add([join([part(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8), '#9a9da0', 0, 1.3, 0, STEEL), part(rb(0.45, 0.6, 0.02), '#1d4f91', 0, 2.3, 0.03, { r: 0.4 }), part(new THREE.BoxGeometry(0.4, 0.13, 0.002), '#e8e8e4', 0, 2.12, 0.041, { r: 0.4 })])], byK('bus_stop').map((p) => ({ x: p.x, y: p.y, a: p.a })), { cull: 300 });
  // racks: galvanised hoops, with bicycles leaning on most of them
  const hoop = join([piece(tube([[-0.36, 0, 0], [-0.36, 0.45, 0], [-0.35, 0.74, 0], [-0.26, 0.86, 0], [0, 0.88, 0], [0.26, 0.86, 0], [0.35, 0.74, 0], [0.36, 0.45, 0], [0.36, 0, 0]], 0.024, 40, 10), '#a5a9ac', { r: 0.42, m: 0.9 }), ...[-0.36, 0.36].map((x) => part(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 14), '#a5a9ac', x, 0.006, 0, STEEL))]), hoops = [], bikes = [];
  for (const p of byK('bicycle_parking')) { const a = p.a || 0, c = Math.cos(a), s = Math.sin(a); for (let k = -3; k <= 3; k++) { const x = p.x - s * k * 0.95, y = p.y + c * k * 0.95; hoops.push({ x, y, a }); for (const q of [-1, 1]) if (rng() < 0.62) bikes.push({ x: x - s * q * 0.2 + c * (rng() - 0.5) * 0.3, y: y + c * q * 0.2 + s * (rng() - 0.5) * 0.3, a: a + (rng() < 0.5 ? Math.PI : 0) + (rng() - 0.5) * 0.12, s: 0.96 + rng() * 0.1, tint: ['#24262a', '#7c1f1f', '#1f3d66', '#2f5a45', '#b9bcbd', '#b08c3e', '#4f7f97'][(rng() * 7) | 0] }); } }
  add([hoop], hoops, { cull: 200 * K }); if (gear?.bike) add(gear.bike, bikes, { dist: [11 * K, 34 * K], cull: 160 * K });

  let lx = 1e9, ly = 0;
  return { lamps: lamps.length, benches: byK('bench').length, crossings: stripes.length, bikes: bikes.length, update(x, y) { if (Math.hypot(x - lx, y - ly) < 3) return; lx = x; ly = y; for (const f of F) f.update(x, y); } };
}
