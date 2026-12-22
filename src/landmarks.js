// Hand-modelled Notre Dame landmarks placed on the OSM footprints.
import * as THREE from 'three';
import { patch, limestone } from './materials.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GeoBuilder, W, area, centroid, obb, rayRing, capPoly, mulberry } from './geo.js';
import { addBand } from './world.js';
import { inGQ } from './godquad.js';
import { robedFigure, coachFigure } from './figures.js';
import { TER, baseOf } from './terrain.js';

const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 });
const stoneM = (c = 0xe6dcc6) => limestone(new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
const brickM = (T) => new THREE.MeshStandardMaterial({ map: T.facade[0].map, roughnessMap: T.facade[0].mask, roughness: 1 });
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

  // ---------- Hesburgh Library tower + Word of Life mural ----------
  {
    const tower = data.buildings.find((b) => b.id === 1185999646);
    if (tower) {
      // south-facing edge with the longest length gets the mural
      let best = null;
      const r = tower.o;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], c = r[(i + 1) % r.length];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const n = [(c[1] - a[1]) / len, -(c[0] - a[0]) / len]; // outward normal for CCW
        const score = -n[1] * len;
        if (!best || score > best.score) best = { a, c, len, n, score };
      }
      if (data.libDoor) { const d = data.libDoor; best = { a: d.a, c: d.c, len: d.faceLen, n: d.out }; }
      const mw = Math.min(best.len * 0.72, 21), mh = 41;
      const mid = [(best.a[0] + best.c[0]) / 2 + best.n[0] * 0.15, (best.a[1] + best.c[1]) / 2 + best.n[1] * 0.15];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ map: T.mural, roughness: 0.7 }));
      m.position.set(mid[0], tower.h - mh / 2 - 2.5 + baseOf(tower), -mid[1]);
      m.rotation.y = Math.atan2(best.n[0], -best.n[1]) + Math.PI;
      m.rotation.y = Math.atan2(best.n[0], best.n[1] * -1);
      // PlaneGeometry faces +z; rotate so it faces the outward normal (world (nx, 0, -ny))
      m.lookAt(m.position.x + best.n[0], m.position.y, m.position.z - best.n[1]);
      m.receiveShadow = true; scene.add(m);
      // frame
      const fr = new THREE.Mesh(new THREE.BoxGeometry(mw + 1.2, mh + 1.2, 0.2), stoneM(0xb8ad9c));
      fr.position.copy(m.position); fr.quaternion.copy(m.quaternion); fr.translateZ(-0.12); scene.add(fr);
      L.mural = { x: mid[0], y: mid[1] };
    }
  }

  // ---------- Notre Dame Stadium bowl ----------
  {
    const b = find(data, 'Notre Dame Stadium');
    L.stadium = buildStadium(b, T, scene);
  }

  // ---------- Stepan Center geodesic dome ----------
  {
    const b = find(data, 'Stepan Center');
    if (b) {
      const c = centroid(b.o), r = Math.sqrt(b.a / Math.PI) * 0.98;
      const g = new THREE.IcosahedronGeometry(r, 3);
      const mat = new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.5, metalness: 0.2, flatShading: true });
      const dome = new THREE.Mesh(g, mat); dome.scale.y = 0.62; at(dome, c[0], c[1], 0); dome.position.y = baseOf(b);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x8a8a86 }));
      wire.scale.y = 0.62; at(wire, c[0], c[1], 0.02); wire.position.y = baseOf(b) + 0.02;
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
    if (b) L.doe = buildCompound(b, T, scene, world);
  }
  // Nieuwland (physics) — speech venue marker position
  const nw = find(data, 'Nieuwland Science Hall');
  if (nw) L.nieuwland = { x: nw.c[0], y: nw.c[1] };
  const dsc = find(data, 'Duncan Student Center');
  if (dsc) L.box = { x: dsc.c[0], y: dsc.c[1] };
  return L;
}

// Outer wall of the bowl as masonry: the same 8 m bays and three storeys as before, now with openings cut through a
// 1.1 m thick wall, limestone arch rings with keystones, sills, belt courses and a lit concourse wall behind.
function arcade(arc, ro, P, top, { wall, stone, dark }) {
  const total = arc[arc.length - 1], bays = Math.round(total / 8), bw = total / bays, fh = top / 3, WALL = [1, 1, 1], S = [1, 1, 1], S2 = [0.82, 0.82, 0.82];
  let seg = 0;
  const at3 = (s, h, d = 0) => { s = Math.min(total - 1e-6, Math.max(0, s)); if (s < arc[seg]) seg = 0; while (arc[seg + 1] < s) seg++; const f = (s - arc[seg]) / (arc[seg + 1] - arc[seg]), i = seg, a = P(i, ro[i] - d, h), b = P(i + 1, ro[i + 1] - d, h); return [a[0] + (b[0] - a[0]) * f, h, a[2] + (b[2] - a[2]) * f]; };
  const q = (g, x0, y0, x1, y1, x2, y2, x3, y3, d, c) => g.quad(at3(x0, y0, d), at3(x1, y1, d), at3(x2, y2, d), at3(x3, y3, d), [x0 / 1.6, y0 / 1.6], [x1 / 1.6, y1 / 1.6], [x2 / 1.6, y2 / 1.6], [x3 / 1.6, y3 / 1.6], c);
  const jamb = (g, x0, y0, x1, y1, d0, d1, c) => g.quad(at3(x0, y0, d0), at3(x0, y0, d1), at3(x1, y1, d1), at3(x1, y1, d0), [0, y0 / 1.6], [(d1 - d0) / 1.6, y0 / 1.6], [(d1 - d0) / 1.6, y1 / 1.6], [0, y1 / 1.6], c);
  const block = (x0, x1, y0, y1, out, c = S) => { q(stone, x0, y0, x1, y0, x1, y1, x0, y1, -out, c); jamb(stone, x0, y1, x1, y1, -out, 0, c); jamb(stone, x0, y0, x1, y0, -out, 0, S2); jamb(stone, x0, y0, x0, y1, -out, 0, c); jamb(stone, x1, y0, x1, y1, -out, 0, c); };
  const R = 1.75, SP = 3.7, N = 14, TH = 1.1;
  for (let k = 0; k < bays; k++) for (let f = 0; f < 3; f++) {
    const x0 = k * bw, xm = x0 + bw / 2, x1 = x0 + bw, y0 = f * fh, l = xm - R, r = xm + R, ys = y0 + SP, w0 = y0 + 6.35, w1 = y0 + 7.95, foot = f ? y0 + 1.05 : y0;
    q(wall, x0, y0, l, y0, l, y0 + fh, x0, y0 + fh, 0, WALL); q(wall, r, y0, x1, y0, x1, y0 + fh, r, y0 + fh, 0, WALL);
    if (f) { q(wall, l, y0, r, y0, r, foot, l, foot, 0, WALL); jamb(stone, l, foot, r, foot, 0, TH, S); block(l - 0.25, r + 0.25, foot - 0.22, foot, 0.12); }
    jamb(wall, l, foot, l, ys, 0, TH, WALL); jamb(wall, r, foot, r, ys, 0, TH, WALL);
    for (let i = 0; i < N; i++) {
      const a0 = Math.PI * (1 - i / N), a1 = Math.PI * (1 - (i + 1) / N), A = [xm + Math.cos(a0) * R, ys + Math.sin(a0) * R], B = [xm + Math.cos(a1) * R, ys + Math.sin(a1) * R], O = 1 + 0.42 / R, key = i === N / 2 || i === N / 2 - 1;
      q(wall, ...A, ...B, B[0], w0, A[0], w0, 0, WALL); jamb(stone, ...A, ...B, -0.08, TH, S2);
      const C = [xm + Math.cos(a1) * R * O, ys + Math.sin(a1) * R * O], D = [xm + Math.cos(a0) * R * O, ys + Math.sin(a0) * R * O], v = 0.9 + 0.1 * ((i * 7 + k * 3) % 5) / 4; if (!key) { q(stone, ...A, ...B, ...C, ...D, -0.08, [v, v, v]); jamb(stone, ...D, ...C, -0.08, 0, S); }
    }
    block(xm - 0.3, xm + 0.3, ys + R - 0.05, ys + R + 0.68, 0.18); block(l - 0.42, l + 0.02, ys - 0.28, ys, 0.12); block(r - 0.02, r + 0.42, ys - 0.28, ys, 0.12);
    // square opening over the arch
    const ww = 1.05; q(wall, l, w0, xm - ww, w0, xm - ww, w1, l, w1, 0, WALL); q(wall, xm + ww, w0, r, w0, r, w1, xm + ww, w1, 0, WALL); q(wall, l, w1, r, w1, r, y0 + fh, l, y0 + fh, 0, WALL);
    jamb(wall, xm - ww, w0, xm - ww, w1, 0, 0.6, WALL); jamb(wall, xm + ww, w0, xm + ww, w1, 0, 0.6, WALL); jamb(stone, xm - ww, w0, xm + ww, w0, 0, 0.6, S); jamb(stone, xm - ww, w1, xm + ww, w1, 0, 0.6, S2);
    block(xm - ww - 0.2, xm + ww + 0.2, w0 - 0.18, w0, 0.1); block(xm - ww - 0.2, xm + ww + 0.2, w1, w1 + 0.3, 0.07);
    q(dark, xm - ww, w0, xm + ww, w0, xm + ww, w1, xm - ww, w1, 0.6, [0.12, 0.13, 0.15]);
    // concourse seen through the arch: back wall, floor, soffit, and an iron rail or gate
    q(dark, x0, y0, x1, y0, x1, y0 + 8.4, x0, y0 + 8.4, 5.2, [0.75, 0.72, 0.66]); jamb(dark, x0, foot > y0 ? y0 + 0.02 : y0 + 0.02, x1, y0 + 0.02, TH, 5.2, [0.6, 0.6, 0.6]); jamb(dark, x0, y0 + 8.4, x1, y0 + 8.4, TH, 5.2, [0.35, 0.34, 0.32]);
    const ir = [0.06, 0.06, 0.065], h = f ? foot + 0.75 : y0 + 2.5; for (const y of f ? [foot + 0.12, h] : [y0 + 0.15, y0 + 1.3, h]) q(dark, l, y, r, y, r, y + 0.06, l, y + 0.06, 0.55, ir); for (let i = 1; i < 22; i++) { const x = l + (r - l) * i / 22; q(dark, x - 0.014, y0 + (f ? 1.1 : 0.05), x + 0.014, y0 + (f ? 1.1 : 0.05), x + 0.014, h, x - 0.014, h, 0.55, ir); }
    // pilaster strip between bays, belt courses
    if (!f) { block(x0, l, 0, 0.75, 0.16); block(r, x1, 0, 0.75, 0.16); }
    block(x0, x1, y0 + fh - 0.5, y0 + fh - 0.12, 0.14); block(x0, x1, y0 + fh - 0.12, y0 + fh, 0.26);
  }
}

function buildStadium(b, T, scene) {
  const outer = b.o, inner = b.hl[0];
  const c = centroid(inner || outer);
  const N = 180, rows = 44;
  const fieldY = 0.08, top = 27, innerY = 1.4;
  const tread = new GeoBuilder(), riser = new GeoBuilder(), wall = new GeoBuilder(), concourse = new GeoBuilder();
  const ri = [], ro = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    ri.push(inner ? rayRing(c, t, inner) : 60); ro.push(rayRing(c, t, outer));
  }
  const P = (i, r, h) => { const t = (i / N) * Math.PI * 2; return [c[0] + Math.cos(t) * r, h, -(c[1] + Math.sin(t) * r)]; };
  const arc = [0], arcStone = new GeoBuilder(), arcDark = new GeoBuilder();
  let run = 0; // distance along the outer wall, so bays keep their width around the curve
  const frac = 0.9; // stands occupy inner..90% of outer
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < rows; k++) {
      const f0 = k / rows, f1 = (k + 1) / rows;
      const r0a = ri[i] + (ro[i] * frac - ri[i]) * f0, r1a = ri[i] + (ro[i] * frac - ri[i]) * f1;
      const r0b = ri[i + 1] + (ro[i + 1] * frac - ri[i + 1]) * f0, r1b = ri[i + 1] + (ro[i + 1] * frac - ri[i + 1]) * f1;
      const h0 = innerY + (top - 3 - innerY) * f0, h1 = innerY + (top - 3 - innerY) * f1;
      // riser (vertical) then tread
      const u0 = (i / N) * 16, u1 = ((i + 1) / N) * 16, v0 = (k % 4) / 4, v1 = v0 + 0.25;
      riser.quad(P(i, r0a, h0), P(i + 1, r0b, h0), P(i + 1, r0b, h1), P(i, r0a, h1), [u0, v0], [u1, v0], [u1, v1], [u0, v1], [1, 1, 1]);
      tread.quad(P(i + 1, r0b, h1), P(i, r0a, h1), P(i, r1a, h1), P(i + 1, r1b, h1), [u1, (k % 4) / 4], [u0, (k % 4) / 4], [u0, (k % 4 + 1) / 4], [u1, (k % 4 + 1) / 4], [1, 1, 1]);
    }
    // concourse ring at top
    const ra = ro[i] * frac + (ri[i] - ri[i]), rb = ro[i + 1] * frac;
    concourse.quad(P(i + 1, rb, top - 3), P(i, ra, top - 3), P(i, ro[i] - 0.3, top - 3), P(i + 1, ro[i + 1] - 0.3, top - 3), [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]);
    // parapet
    concourse.quad(P(i, ra, top - 3), P(i + 1, rb, top - 3), P(i + 1, rb, top - 1.9), P(i, ra, top - 1.9), [0, 0], [1, 0], [1, 1], [0, 1], [0.8, 0.8, 0.8]);
    // field wall (lower bowl front)
    concourse.quad(P(i, ri[i], fieldY), P(i + 1, ri[i + 1], fieldY), P(i + 1, ri[i + 1], innerY), P(i, ri[i], innerY), [0, 0], [1, 0], [1, 1], [0, 1], [0.3, 0.35, 0.5]);
    // outer brick wall
    const seg = Math.hypot(Math.cos(((i + 1) / N) * 6.283) * ro[i + 1] - Math.cos((i / N) * 6.283) * ro[i], Math.sin(((i + 1) / N) * 6.283) * ro[i + 1] - Math.sin((i / N) * 6.283) * ro[i]);
    run += seg; arc.push(run);
    wall.quad(P(i, ro[i], top), P(i, ro[i] - 0.4, top), P(i + 1, ro[i + 1] - 0.4, top), P(i + 1, ro[i + 1], top), [0, 0], [0, 0], [0, 0], [0, 0], [1, 1, 1]);
  }
  arcade(arc, ro, P, top, { wall, stone: arcStone, dark: arcDark });
  const mats = [
    [tread, new THREE.MeshStandardMaterial({ map: T.crowd, roughness: 0.9, side: THREE.DoubleSide })],
    [riser, new THREE.MeshStandardMaterial({ map: T.crowd, roughness: 0.9, side: THREE.DoubleSide })],
    [wall, T.bareBrick],
    [arcStone, limestone(new THREE.MeshStandardMaterial({ color: 0xbfb093, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }))],
    [arcDark, patch(new THREE.MeshStandardMaterial({ color: 0x8a8070, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 'concourse', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.34, 0.25, 0.15);'); })],
    [concourse, new THREE.MeshStandardMaterial({ color: 0xbfb8a8, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })],
  ];
  const g = new THREE.Group();
  for (const [gb, m] of mats) { const mesh = new THREE.Mesh(gb.build(), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); }
  // field
  const fo = obb(inner || outer);
  const fg = new GeoBuilder();
  capPoly(fg, inner || outer, [], fieldY, 1, [1, 1, 1], true, (p) => {
    const du = (p.x - fo.c[0]) * fo.u[0] + (p.y - fo.c[1]) * fo.u[1], dv = (p.x - fo.c[0]) * fo.v[0] + (p.y - fo.c[1]) * fo.v[1];
    return [du / 140 + 0.5, dv / 70 + 0.5];
  });
  const field = new THREE.Mesh(fg.build(), new THREE.MeshStandardMaterial({ map: T.field, roughness: 0.9 }));
  field.receiveShadow = true; g.add(field);
  // south video board (added 2017) above the south stands
  const s = fo.u[1] < 0 ? 1 : -1;
  const boardR = rayRing(c, Math.atan2(fo.u[1] * s, fo.u[0] * s), outer) - 6;
  const bp = [c[0] + fo.u[0] * s * boardR, c[1] + fo.u[1] * s * boardR];
  const board = new THREE.Group();
  board.add(new THREE.Mesh(new THREE.BoxGeometry(30, 17, 1.5), new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.6 })));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(28, 15), new THREE.MeshStandardMaterial({ map: T.scoreboard, emissive: 0xffffff, emissiveMap: T.scoreboard, emissiveIntensity: 1.3 }));
  screen.position.z = 0.8; board.add(screen);
  for (const x of [-10, 10]) put(board, new THREE.Mesh(new THREE.BoxGeometry(1.2, 14, 1.2), stoneM(0x777777))).position.set(x, -15, -0.5);
  board.position.set(bp[0], top + 9, -bp[1]);
  board.lookAt(c[0], top + 9, -c[1]);
  g.add(board);
  // light rings / flag poles
  const poleM = new THREE.MeshStandardMaterial({ color: 0xdadada, metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2, r = rayRing(c, t, outer) - 1;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 6), poleM); pole.position.set(c[0] + Math.cos(t) * r, top + 3, -(c[1] + Math.sin(t) * r)); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x0c2340 : 0xc99700, side: THREE.DoubleSide }));
    flag.position.set(pole.position.x + 1.2, top + 5.2, pole.position.z); g.add(flag);
  }
  g.position.y = baseOf(b);
  scene.add(g);
  return { x: c[0], y: c[1], group: g };
}

function buildGrotto(p, scene, world, facing, T) {
  const g = new THREE.Group();
  const rng = mulberry(7);
  const rs = T.scan?.gray_rocks;
  const avg = rs?.avg, tone = new THREE.Color('#857e70');
  const rockM = new THREE.MeshStandardMaterial(rs ? { ...T.scan.set('gray_rocks', 0.9), vertexColors: true, color: avg ? tone.clone().multiply(new THREE.Color(1 / avg.r, 1 / avg.g, 1 / avg.b)) : 0x9a9690, metalness: 0 } : { vertexColors: true, roughness: 1, color: 0x857e70 });
  // top of the rock along the face, from the lidar (local x runs south), and the low wide mouth of the cave
  const PROF = [[-14, 1.6], [-12.2, 2.8], [-9.2, 3.2], [-6.2, 3.9], [-3.2, 4.6], [0, 5.3], [2.8, 7.0], [5.8, 7.2], [8.8, 6.2], [11.8, 4.2], [13.2, 2]], topAt = (x) => { for (let i = 1; i < PROF.length; i++) if (x <= PROF[i][0]) { const [a, b] = PROF[i - 1], [c, d] = PROF[i]; return b + (d - b) * Math.max(0, (x - a) / (c - a)); } return 2; };
  const HW = 3.6, HH = 3.7, arch = (x) => HH * Math.pow(Math.max(0, 1 - Math.abs(x / HW) ** 2.6), 1 / 2.2), rocks = [], NX = 3.6, NY = 4.7;
  const addRock = (x, y, z, r, dk = 1) => {
    const geo = new THREE.IcosahedronGeometry(1, dk < 1 || T.lite ? 1 : 2), p = geo.attributes.position, s1 = rng() * 40, planes = Array.from({ length: 7 }, () => { const v = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(); return [v, 0.68 + rng() * 0.24]; }), v = new THREE.Vector3(), U = geo.attributes.uv, col = [];
    const sx = r * (1 + rng() * 0.55), sy = r * (0.68 + rng() * 0.3), sz = r * (0.85 + rng() * 0.3), e = new THREE.Euler((rng() - 0.5) * 0.4, rng() * 6.28, (rng() - 0.5) * 0.5), val = (0.72 + rng() * 0.42) * dk, tint = rng() < 0.2 ? [0.86, 0.98, 0.72] : rng() < 0.3 ? [1.06, 0.98, 0.86] : [1, 0.99, 0.96];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); for (const [n, d] of planes) { const q = v.dot(n) - d; if (q > 0) v.addScaledVector(n, -q * 0.88); } // split faces with worn edges
      const k = 1 + 0.03 * Math.sin(v.x * 9 + s1) * Math.sin(v.y * 11 + s1) + 0.02 * Math.sin(v.z * 23 + s1); v.multiplyScalar(k).set(v.x * sx, v.y * sy, v.z * sz).applyEuler(e);
      p.setXYZ(i, v.x + x, v.y + y, v.z + z); const c = val * (0.8 + 0.2 * Math.min(1, Math.max(0, v.y / sy + 0.7))); col.push(c * tint[0], c * tint[1], c * tint[2]);
    }
    geo.computeVertexNormals(); const nn = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i)); az >= ax && az >= ay ? U.setXY(i, p.getX(i) + s1, p.getY(i)) : ay >= ax ? U.setXY(i, p.getX(i) + s1, p.getZ(i)) : U.setXY(i, p.getZ(i) + s1, p.getY(i)); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); rocks.push(geo.index ? geo.toNonIndexed() : geo);
  };
  for (let y = 0.15; y < 7.6; y += 0.5) for (let x = -14 + ((y * 2) % 2) * 0.35; x <= 13.2; x += 0.72) {
    const xx = x + (rng() - 0.5) * 0.3, yy = y + (rng() - 0.5) * 0.2; if (yy > topAt(xx)) continue;
    if (Math.abs(xx) < HW + 0.1 && yy < arch(xx) + 0.22) continue;
    if (((xx - NX) / 0.62) ** 2 + ((yy - NY - 0.95) / 1.15) ** 2 < 1) continue;                                        // Our Lady's niche
    addRock(xx, yy, -0.1 - (yy / 7) * 0.9 - Math.max(0, Math.abs(xx) - 9) * 0.22 + (rng() - 0.5) * 0.34, 0.4 + rng() * 0.2);
  }
  // voussoir-like boulders round the mouth
  for (let i = 0; i <= 20; i++) { const x = HW * Math.cos(Math.PI * i / 20) * 1.04; addRock(x, Math.max(0.2, arch(x * 0.99) + 0.2), 0.08, 0.34 + rng() * 0.08); }
  // cave: back wall, sides, smoke-darkened vault; and the turfed cap over it
  for (let y = 0.2; y < 4; y += 0.6) for (let x = -4; x <= 4; x += 0.8) addRock(x, y, -4 - rng() * 0.3, 0.6, 0.62);
  for (const s of [-1, 1]) for (let y = 0.2; y < 3.6; y += 0.6) for (let z = -3.8; z <= -0.5; z += 0.75) addRock(s * (HW + 0.45), y, z, 0.55, 0.68);
  for (let x = -3.6; x <= 3.6; x += 0.75) for (let z = -4; z <= -0.4; z += 0.8) addRock(x, arch(x * 0.94) + 0.55, z, 0.55, 0.5);
  for (let x = -13; x <= 12.4; x += 0.95) for (let z = Math.abs(x) < 6.6 ? -8.6 : -5.8; z <= -0.9; z += 0.95) addRock(x + rng() * 0.3, topAt(x) - 0.25 - 0.1 * rng(), z, 0.75, 0.85);
  // statue niche up and to the right
  const mary = robedFigure(new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.55 }), { height: 1.75, arms: 'model' });
  mary.position.set(NX, NY - 0.05, -0.55); g.add(mary);
for (let i = 0; i < 7; i++) addRock(NX + (i - 3) * 0.32, NY + 0.3 + (i % 3) * 0.7, -1.5, 0.6, 0.6); addRock(NX, NY - 0.42, -0.5, 0.52);
  const rock = new THREE.Mesh(mergeGeometries(rocks), rockM); g.add(rock);
  // candle racks: seven stepped iron shelves, each votive in its own glass with a flame standing in it
  const cup = new THREE.LatheGeometry([[0.0, 0], [0.032, 0], [0.043, 0.02], [0.046, 0.085], [0.042, 0.085], [0.038, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const flameG = new THREE.LatheGeometry([[0, 0], [0.008, 0.008], [0.01, 0.02], [0.005, 0.038], [0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const n = 420, inst = new THREE.InstancedMesh(cup, new THREE.MeshStandardMaterial({ roughness: 0.18, emissive: 0xff4a10, emissiveIntensity: 0.55, side: THREE.DoubleSide }), n), fl = new THREE.InstancedMesh(flameG, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) }), n);
  const m4 = new THREE.Matrix4(), cc = new THREE.Color(), iron = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, metalness: 0.7, roughness: 0.55 });
  for (let i = 0; i < n; i++) {
    const row = i % 7, col = (i / 7) | 0, x = -2.3 + ((col + 0.5) / (n / 7)) * 4.6, y = 0.42 + row * 0.16, z = -1.2 - row * 0.28;
    inst.setMatrixAt(i, m4.makeTranslation(x, y, z)); inst.setColorAt(i, cc.set(rng() < 0.62 ? 0xa3180f : rng() < 0.6 ? 0x1f3f8c : 0xd8b45a)); fl.setMatrixAt(i, rng() < 0.8 ? m4.makeScale(1, 0.8 + rng() * 0.5, 1).setPosition(x, y + 0.045, z) : m4.makeScale(0, 0, 0));
  }
  for (let r = 0; r < 7; r++) { put(g, new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.02, 0.16), iron)).position.set(0, 0.41 + r * 0.16, -1.2 - r * 0.28); put(g, new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.035, 0.012), iron)).position.set(0, 0.44 + r * 0.16, -1.12 - r * 0.28); }
  for (const x of [-2.32, 0, 2.32]) for (let r = 0; r < 7; r++) put(g, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.41 + r * 0.16, 0.03), iron)).position.set(x, (0.41 + r * 0.16) / 2, -1.2 - r * 0.28);
  // wrought-iron rail across the front with a gate gap
  for (const s of [-1, 1]) { for (const y of [0.18, 0.92]) put(g, new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.035, 0.035), iron)).position.set(s * 3.5, y, 1.7); const bars = []; for (let i = 0; i <= 40; i++) { const h = i % 10 ? 0.98 : 1.12, w = i % 10 ? 0.014 : 0.04; bars.push(new THREE.BoxGeometry(w, h, w).translate(s * (0.9 + i * 0.13), h / 2, 1.7)); if (!(i % 10)) bars.push(new THREE.BoxGeometry(0.06, 0.06, 0.06).rotateY(0.78).translate(s * (0.9 + i * 0.13), 1.15, 1.7)); } g.add(new THREE.Mesh(mergeGeometries(bars), iron)); }
  // flower pots at the foot of the rock
  { const pots = [], leaf = [], bl = []; for (const x of [-5.4, -4.5, -3.7, 3.7, 4.5, 5.4]) { const z = 0.75 + rng() * 0.3; pots.push(new THREE.CylinderGeometry(0.2, 0.14, 0.3, 14).translate(x, 0.15, z)); for (let k = 0; k < 46; k++) { const a = rng() * 6.28, r = 0.26 * Math.sqrt(rng()), y = 0.36 + 0.22 * (1 - r / 0.3) + rng() * 0.05; (k % 2 ? leaf : bl).push(new THREE.IcosahedronGeometry(k % 2 ? 0.05 : 0.036, 0).scale(1, 0.5, 1).rotateX(rng() - 0.5).translate(x + Math.cos(a) * r, y, z + Math.sin(a) * r)); } }
    g.add(new THREE.Mesh(mergeGeometries(pots), new THREE.MeshStandardMaterial({ color: 0x9a5236, roughness: 0.9 })), new THREE.Mesh(mergeGeometries(leaf), new THREE.MeshStandardMaterial({ color: 0x2f4a20, roughness: 0.9 })), new THREE.Mesh(mergeGeometries(bl), new THREE.MeshStandardMaterial({ color: 0xc9861a, roughness: 0.8 }))); }
  g.add(fl);
  g.add(inst);
  const glow = new THREE.PointLight(0xff8a3a, 14, 14, 1.8); glow.position.set(0, 1.9, -1.4); g.add(glow);
  // kneelers
  const woodM = new THREE.MeshStandardMaterial({ color: 0x5a3d26, roughness: 0.8 });
  for (let i = -2; i <= 2; i++) { const x = i * 2.6; for (const [w, h, d, y, z] of [[2.3, 0.05, 0.2, 0.86, 3.2], [2.3, 0.1, 0.24, 0.2, 2.72], [2.2, 0.09, 0.04, 0.72, 3.24], [2.2, 0.06, 0.05, 0.1, 3.2]]) put(g, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodM)).position.set(x, y, z); for (const s of [-1, 1]) { put(g, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.16), woodM)).position.set(x + s * 1.1, 0.43, 3.2); put(g, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.6), woodM)).position.set(x + s * 1.1, 0.1, 2.95); } }
  g.rotation.y = facing;
  g.position.set(p[0], TER.h(-104, p[1]), -p[1]);
  shadow(g); scene.add(g);
  { const th = facing, P = (x, z) => [p[0] + x * Math.cos(th) + z * Math.sin(th), p[1] - (-x * Math.sin(th) + z * Math.cos(th))];
    world.colliders.push({ o: [P(-13, 0.2), P(12.5, 0.2), P(12.5, -5), P(-13, -5)].reverse(), hl: [], n: 'Grotto' }); }
  return { x: p[0], y: p[1], candles: inst };
}

function buildCompound(b, T, scene, world) {
  const g = new THREE.Group();
  const o = obb(b.o);
  const pad = 14;
  const postM0 = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6 });
  const P = (su, sv) => [o.c[0] + o.u[0] * su + o.v[0] * sv, o.c[1] + o.u[1] * su + o.v[1] * sv];
  const corners = [P(-o.hu - pad, -o.hv - pad), P(o.hu + pad, -o.hv - pad), P(o.hu + pad, o.hv + pad), P(-o.hu - pad, o.hv + pad)];
  const fence = new GeoBuilder();
  const fm = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.7, roughness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const a = corners[i], c = corners[(i + 1) % 4];
    if (i === 0) { // gap for the gatehouse on the first side
      const m1 = [a[0] + (c[0] - a[0]) * 0.42, a[1] + (c[1] - a[1]) * 0.42], m2 = [a[0] + (c[0] - a[0]) * 0.58, a[1] + (c[1] - a[1]) * 0.58];
      fence.quad(W(a, 0), W(m1, 0), W(m1, 3), W(a, 3), [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]);
      fence.quad(W(m2, 0), W(c, 0), W(c, 3), W(m2, 3), [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]);
      world.colliders.push(thinWall(a, m1), thinWall(m2, c));
      // temporary security canopy + folding table + barrier arm
      const tent = new THREE.Group();
      const cm = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8, side: THREE.DoubleSide });
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.7, 4), cm); roof.rotation.y = Math.PI / 4; roof.position.y = 2.6; tent.add(roof);
      for (const [dx, dz] of [[1.4, 1.4], [1.4, -1.4], [-1.4, 1.4], [-1.4, -1.4]]) put(tent, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 4), postM0)).position.set(dx, 1.15, dz);
      put(tent, new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.7), new THREE.MeshStandardMaterial({ color: 0xe8e8e4 }))).position.y = 0.75;
      tent.position.set(m1[0], 0, -m1[1]); g.add(tent);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 1), new THREE.MeshStandardMaterial({ color: 0xcc2222 }));
      arm.scale.z = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]);
      arm.position.set((m1[0] + m2[0]) / 2, 1.1, -(m1[1] + m2[1]) / 2); arm.lookAt(m2[0], 1.1, -m2[1]); g.add(arm);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: T.sign('RESTRICTED', 'U.S. DEPT. OF ENERGY — AUTHORIZED ONLY'), roughness: 0.5 }));
      const n = [(c[1] - a[1]), -(c[0] - a[0])]; const nl = Math.hypot(...n);
      sign.position.set(m1[0] - n[0] / nl * 0.2 - (m2[0] - m1[0]) * 0.8, 1.8, -(m1[1] - n[1] / nl * 0.2 - (m2[1] - m1[1]) * 0.8));
      sign.lookAt(sign.position.x + n[0], 1.8, sign.position.z - n[1]); g.add(sign);
    } else {
      fence.quad(W(a, 0), W(c, 0), W(c, 3), W(a, 3), [0, 0], [1, 0], [1, 1], [0, 1], [1, 1, 1]);
      world.colliders.push(thinWall(a, c));
    }
  }
  g.add(new THREE.Mesh(fence.build(), fm));
  // fence posts
  const postM = new THREE.MeshStandardMaterial({ color: 0x5b6065, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = corners[i], c = corners[(i + 1) % 4], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    for (let s = 0; s <= len; s += 4) { const q = [a[0] + (c[0] - a[0]) * s / len, a[1] + (c[1] - a[1]) * s / len]; const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.3, 5), postM); post.position.set(q[0], 1.65, -q[1]); g.add(post); }
  }
  // black SUVs (temporary)
  const suvM = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.6, roughness: 0.25 });
  for (let k = 0; k < 3; k++) {
    const q = P(-o.hu + 4 + k * 6, -o.hv - pad * 0.55);
    const suv = new THREE.Group();
    put(suv, new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 5), suvM)).position.y = 0.8;
    put(suv, new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.8, 3.2), suvM)).position.set(0, 1.7, -0.3);
    suv.position.set(q[0], 0, -q[1]); suv.rotation.y = Math.atan2(o.v[0], o.v[1]); g.add(suv);
  }
  g.position.y = baseOf(b);
  shadow(g); scene.add(g);
  return { x: o.c[0], y: o.c[1], corners };
}
function thinWall(a, c) {
  const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * 0.15, ny = dx / l * 0.15;
  return { o: [[a[0] - nx, a[1] - ny], [c[0] - nx, c[1] - ny], [c[0] + nx, c[1] + ny], [a[0] + nx, a[1] + ny]], hl: [], n: '' };
}
