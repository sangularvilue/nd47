// Hand-modelled Notre Dame landmarks placed on the OSM footprints.
import * as THREE from 'three';
import { limestone } from './materials.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { centroid, obb, mulberry } from './geo.js';
import { inGQ } from './godquad.js';
import { buildLibraryExterior } from './libext.js';
import { buildGrotto } from './grotto.js';
import { robedFigure, coachFigure } from './figures.js';
import { TER, baseOf } from './terrain.js';
import { chainLink, barrierArm } from './extras/streetscape/compound.js';

const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 });
const stoneM = (c = 0xe6dcc6) => limestone(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
const find = (data, n) => data.buildings.find((b) => b.n === n);
const shadow = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const put = (parent, m) => { parent.add(m); return m; };
const at = (obj, x, y, h = 0) => { obj.position.set(x, h + TER.h(x, y), -y); return obj; };

export function buildLandmarks(data, T, scene, world) {
  const L = {};
  // ---------- Golden Dome (Main Building) ----------
  {
    // the building, Dome and statue themselves are the hand-built models in godquad.js
    const b = find(data, 'Main Building'), c = centroid(b.o); L.dome = { x: c[0], y: c[1], top: 62 };
  }
  // ---------- Basilica of the Sacred Heart ----------
  {
    const b = find(data, 'Basilica of the Sacred Heart'), o = obb(b.o), s = o.u[1] < 0 ? 1 : -1; // steeple at the south end of the long axis
    L.basilica = { x: o.c[0] + o.u[0] * s * (o.hu - 4), y: o.c[1] + o.u[1] * s * (o.hu - 4) };
  }

  // ---------- Hesburgh Library: tower, podium and the Word of Life mural ----------
  if (data.libDoor) { buildLibraryExterior(data, scene, T); const f = data.libDoor.face; L.mural = { x: f[0], y: f[1] }; }

  // ---------- Notre Dame Stadium bowl ----------
  {
    const b = find(data, 'Notre Dame Stadium'), c = centroid(b.hl[0] || b.o); L.stadium = { x: c[0], y: c[1] }; // built in extras/stadium.js
  }

  // ---------- Stepan Center geodesic dome ----------
  {
    const b = find(data, 'Stepan Center');
    if (b) {
      // a cap of a sphere, fitted to the lidar of 2017 (within 0.2 m): centre in plan, radius, depth of its centre below the floor. It is cut where it reaches the outline and stands on a low wall there.
      const c = [398.48, 404.98], R = 34.5, D = 19.6, FOOT = 2.8, src = new THREE.IcosahedronGeometry(R, 4).attributes.position, tri = [], rim = [], up = (i) => [src.getX(i), src.getY(i) - D, src.getZ(i)];
      for (let i = 0; i < src.count; i += 3) {
        const T = [up(i), up(i + 1), up(i + 2)], out = [], cut = [];
        for (let k = 0; k < 3; k++) { const p = T[k], q = T[(k + 1) % 3]; if (p[1] >= FOOT) out.push(p); if ((p[1] >= FOOT) !== (q[1] >= FOOT)) { const t = (FOOT - p[1]) / (q[1] - p[1]), m = [0, 1, 2].map((j) => p[j] + (q[j] - p[j]) * t); out.push(m); cut.push([m, p[1] >= FOOT]); } }
        for (let k = 1; k + 1 < out.length; k++) tri.push(out[0], out[k], out[k + 1]);
        if (cut.length === 2) { const [p, q] = cut[0][1] ? [cut[0][0], cut[1][0]] : [cut[1][0], cut[0][0]]; rim.push(p, q); }
      }
      const lines = new THREE.EdgesGeometry(new THREE.BufferGeometry().setFromPoints(tri.map((p) => new THREE.Vector3(...p))), 0.5), low = (p) => [p[0], -0.5, p[2]], wall = (p, q) => tri.push(p, low(p), low(q), p, low(q), q);
      for (let i = 0; i < rim.length; i += 2) wall(rim[i], rim[i + 1]);
      // the flat-roofed entrance building on the north side, 3.2 m
      const A = [[386.8, 428.7], [406.2, 429.8], [409, 435.5], [401.4, 438.9], [399, 439.9], [396.3, 439.7], [393.5, 439.2], [383.8, 434.1]].map(([x, y]) => [x - c[0], 3.2, c[1] - y]);
      for (let i = 0; i < A.length; i++) { wall(A[i], A[(i + 1) % A.length]); if (i > 1) tri.push(A[0], A[i - 1], A[i]); }
      const g = new THREE.BufferGeometry().setFromPoints(tri.map((p) => new THREE.Vector3(...p))); g.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.5, metalness: 0.2, flatShading: true });
      const dome = new THREE.Mesh(g, mat); at(dome, c[0], c[1], 0); dome.position.y = baseOf(b);
      const wire = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x8a8a86 }));
      at(wire, c[0], c[1], 0.02); wire.position.y = baseOf(b) + 0.02;
      scene.add(shadow(dome), wire);
    }
  }

  // ---------- Grotto of Our Lady of Lourdes ----------
  {
    const p = data.pois.find((q) => /Grotto/.test(q.n));
    // the lidar has the rock face at x = -98, 27 m long, looking due west over a level court
    if (p) L.grotto = buildGrotto([-98.4, 2.8], scene, world, -Math.PI / 2, T);
  }

  // ---------- Clarke Memorial Fountain ("Stonehenge") ----------
  {
    const a = data.areas.find((q) => q.n === 'Clark Memorial Fountain');
    if (a) {
      const c = centroid(a.o), g = new THREE.Group(), sm = stoneM(0xb5a88f);
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group();
        // coursed limestone piers and a jointed lintel
        const bl = (w, h, d, x, y, z) => { const m = put(arm, new THREE.Mesh(new RoundedBoxGeometry(w - 0.012, h - 0.012, d - 0.012, 1, 0.018), sm)); m.position.set(x, y, z); };
        for (const x of [-2.4, 2.4]) { for (let r = 0; r < 7; r++) { if (r % 2) { bl(0.7, 1, 1.4, x - 0.35, r + 0.5, 7); bl(0.7, 1, 1.4, x + 0.35, r + 0.5, 7); } else { bl(1.4, 1, 0.7, x, r + 0.5, 6.65); bl(1.4, 1, 0.7, x, r + 0.5, 7.35); } } bl(1.6, 0.22, 1.6, x, 7.05, 7); }
        for (const x of [-2.33, 0, 2.33]) bl(2.33, 1.25, 1.6, x, 7.78, 7); bl(7.25, 0.2, 1.8, 0, 8.5, 7);
        arm.rotation.y = (k * Math.PI) / 2 + Math.PI / 4; g.add(arm);
      }
      const sph = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.3, metalness: 0.1 }));
      sph.position.y = 2.4; g.add(sph);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 1.2, 16), sm); ped.position.y = 0.6; g.add(ped);
      // jets: arcs of water breaking into beads, from a ring round the sphere and from the foot of each pier
      const drops = [], r = mulberry(5), jet = (x, z, vx, vz, vy, n) => { const T2 = 2 * vy / 9.8; for (let i = 0; i < n; i++) { const t = T2 * i / n, k = 0.03 + 0.05 * (i / n) * r(); drops.push([x + vx * t + (r() - 0.5) * k * 2, vy * t - 4.9 * t * t, z + vz * t + (r() - 0.5) * k * 2, k]); } };
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; jet(Math.cos(a) * 4.2, Math.sin(a) * 4.2, -Math.cos(a) * 1.7, -Math.sin(a) * 1.7, 6.4, 90); }
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; for (const o of [-1.2, 0, 1.2]) jet(Math.sin(a) * 7 + Math.cos(a) * o, Math.cos(a) * 7 - Math.sin(a) * o, 0, 0, 7.6, 110); }
      const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xe8f1f4, roughness: 0.08, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }), drops.length), m4 = new THREE.Matrix4(); drops.forEach(([x, y, z, k], i) => im.setMatrixAt(i, m4.makeScale(k, k * 2.6, k).setPosition(x, y, z)));
      at(g, c[0], c[1], 0.1); shadow(g); g.add(im); scene.add(g);
    }
  }

  // ---------- statues on pedestals ----------
  {
    const bronze = limestone(new THREE.MeshStandardMaterial({ color: 0x4a3823, metalness: 0.82, roughness: 0.42, side: THREE.DoubleSide })), marble = limestone(new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.55, side: THREE.DoubleSide })), lime = stoneM(0xb9ae98), steel = new THREE.MeshStandardMaterial({ color: 0x8a5038, metalness: 0.5, roughness: 0.7, side: THREE.DoubleSide });
    data.pois.forEach((p, k) => {
      if (p.k !== 'art' || p.n === 'The Word of Life Mural' || inGQ(p.p[0], p.p[1])) return;
      const g = new THREE.Group(), coach = /Rockne|Holtz|Leahy/.test(p.n), plinth = (rows) => { let y = 0; for (const [w, h] of rows) { put(g, new THREE.Mesh(new THREE.BoxGeometry(w, h, w), lime)).position.y = y + h / 2; y += h; } return y; };
      if (p.p[1] < -950) { // sculpture park: plain abstract stand-ins, not likenesses of the named works
        const y = plinth([[1.9, 0.18]]), r = mulberry(k + 11), pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.cos(i * 1.5 + r() * 2) * (0.5 + r() * 0.6), y + 0.1 + i * 0.5, Math.sin(i * 1.5 + r() * 2) * (0.4 + r() * 0.4)));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.09 + r() * 0.08, 14), k % 2 ? steel : bronze));
      } else if (coach) { const y = plinth([[2.4, 0.16], [1.7, 0.7], [1.85, 0.1]]); put(g, coachFigure(bronze, { height: 2.3, cap: /Holtz/.test(p.n) })).position.y = y; }
      else if (Math.hypot(p.p[0] - 412.7, p.p[1] + 119.8) < 1) { // Fathers Hesburgh and Joyce, side by side on a low granite base, facing the pool
        put(g, new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 1.5), new THREE.MeshStandardMaterial({ color: 0x7d6d66, roughness: 0.5 }))).position.y = 0.16; const green = new THREE.MeshStandardMaterial({ color: 0x33403a, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }); for (const [x, h, t] of [[-0.55, 1.95, 0.25], [0.55, 1.9, -0.3]]) { const f = put(g, coachFigure(green, { height: h })); f.position.set(x, 0.32, 0); f.rotation.y = t; } }
      else if (/Holy Family/.test(p.n)) { const y = plinth([[2.6, 0.2], [2.1, 0.55]]); for (const [x, z, h, o] of [[-0.42, 0, 1.85, { veil: false }], [0.42, 0, 1.68, { arms: 'model' }], [0.02, 0.42, 1.05, { veil: false }]]) put(g, robedFigure(marble, { height: h, ...o })).position.set(x, y + 0.07, z); }
      else { const y = plinth([[2.2, 0.2], [1.5, 0.12], [1.15, 1.25], [1.35, 0.14]]); put(g, robedFigure(k % 2 ? marble : bronze, { height: 2.1, arms: k % 3 ? 'open' : 'raised', veil: k % 2 === 1 })).position.y = y + 0.08; }
      at(g, p.p[0], p.p[1], 0); shadow(g); scene.add(g);
    });
  }

  // ---------- water tower ----------
  {
    const p = data.pois.find((q) => q.k === 'water_tower');
    if (p) {
      const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xd7dadc, roughness: 0.5, metalness: 0.4 });
      put(g, new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 30, 16), m)).position.y = 15;
      const tank = new THREE.Mesh(new THREE.SphereGeometry(8, 32, 16), m); tank.scale.y = 0.7; tank.position.y = 34; g.add(tank);
      at(g, p.p[0], p.p[1]); shadow(g); scene.add(g);
    }
  }

  // ---------- Fictional: DOE compound around the Radiation Research Building ----------
  {
    const b = find(data, 'Radiation Research Building');
    if (b) L.doe = buildCompound(b, T, scene, world, data);
  }
  // Nieuwland (physics) — speech venue marker position
  const nw = find(data, 'Nieuwland Science Hall');
  if (nw) L.nieuwland = { x: nw.c[0], y: nw.c[1] };
  const dsc = find(data, 'Duncan Student Center');
  if (dsc) L.box = { x: dsc.c[0], y: dsc.c[1] };
  return L;
}

export function buildCompound(b, T, scene, world, data) {
  const o = obb(b.o), pad = 14, lite = T.lite;
  const P = (su, sv) => [o.c[0] + o.u[0] * su + o.v[0] * sv, o.c[1] + o.u[1] * su + o.v[1] * sv];
  const corners = [P(-o.hu - pad, -o.hv - pad), P(o.hu + pad, -o.hv - pad), P(o.hu + pad, o.hv + pad), P(-o.hu - pad, o.hv + pad)], [a, c] = corners, mix = (k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
  const m1 = mix(0.42), m2 = mix(0.58), runs = [[a, m1], [m2, c], [corners[1], corners[2]], [corners[2], corners[3]], [corners[3], corners[0]]]; // gap for the gatehouse on the first side
  scene.add(chainLink(runs, 3, { lite }), barrierArm(m1, m2, lite)); for (const [p, q] of runs) world.colliders.push(thinWall(p, q));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: T.sign('RESTRICTED', 'U.S. DEPT. OF ENERGY'), roughness: 0.5 }));
  { const n = [c[1] - a[1], -(c[0] - a[0])], l = Math.hypot(...n), x = m1[0] - n[0] / l * 0.2 - (m2[0] - m1[0]) * 0.8, y = m1[1] - n[1] / l * 0.2 - (m2[1] - m1[1]) * 0.8, h = TER.h(x, y) + 1.8; sign.position.set(x, h, -y); sign.lookAt(x + n[0], h, -y - n[1]); shadow(sign); scene.add(sign); }
  // what stands inside comes from the kits of the car parks: black SUVs, a canopy and a folding table (people.js adds them to its own)
  const free = (p, r) => !data.trees.some((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) < r), side = Math.atan2(o.u[1], o.u[0]), cars = [], box = (p, u, v) => ({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [p[0] + o.u[0] * u * i + o.v[0] * v * j, p[1] + o.u[1] * u * i + o.v[1] * v * j]), hl: [], n: '' });
  for (let k = 0, u = -o.hu + 4; k < 3 && u < o.hu; u += 0.5) { const p = P(u, -o.hv - pad * 0.52); if (!free(p, 2.7)) continue; cars.push([...p, Math.atan2(o.v[1], o.v[0]) + (k - 1) * 0.02, 0.5, 0.5, 'suv', '#0b0c0e']); world.colliders.push(box(p, 1.0, 2.3)); k++; u += 5.5; }
  let t = null; for (let d = 1.9; d < 12 && !t; d += 0.5) { const p = P((m1[0] - o.c[0]) * o.u[0] + (m1[1] - o.c[1]) * o.u[1] - d, -o.hv - pad + 2.1); if (free(p, 1.9)) t = p; }
  const desk = t && [t[0] - o.v[0] * 0.6, t[1] - o.v[1] * 0.6]; if (t) world.colliders.push(box(desk, 0.92, 0.38));
  return { x: o.c[0], y: o.c[1], corners, cars, tents: t ? [{ x: t[0], y: t[1], a: side, tint: '#1d1f24' }] : [], tables: t ? [{ x: desk[0], y: desk[1], a: side, tint: '#e6e3da', k: 0.3 }] : [] };
}

function thinWall(a, c) {
  const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * 0.15, ny = dx / l * 0.15;
  return { o: [[a[0] - nx, a[1] - ny], [c[0] - nx, c[1] - ny], [c[0] + nx, c[1] + ny], [a[0] + nx, a[1] + ny]], hl: [], n: '' };
}
