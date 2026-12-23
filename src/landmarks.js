// Hand-modelled Notre Dame landmarks placed on the OSM footprints.
import * as THREE from 'three';
import { patch, limestone } from './materials.js';
import { bounceStone } from './masonry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GeoBuilder, W, area, centroid, obb, rayRing, capPoly, mulberry } from './geo.js';
import { addBand } from './world.js';
import { inGQ } from './godquad.js';
import { buildLibraryExterior } from './libext.js';
import { buildGrotto } from './grotto.js';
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

  // ---------- Hesburgh Library: tower, podium and the Word of Life mural ----------
  if (data.libDoor) { buildLibraryExterior(data, scene, T); const f = data.libDoor.face; L.mural = { x: f[0], y: f[1] }; }

  // ---------- Notre Dame Stadium bowl ----------
  {
    const b = find(data, 'Notre Dame Stadium');
    L.stadium = buildStadium(b, T, scene, data.bowl, world);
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
// room(x, y): how far the wall stands outside the measured rim of the bowl; behind it the stands begin
function arcade(arc, ro, P, top, { wall, stone, dark, base, room }) {
  const total = arc[arc.length - 1], bays = Math.round(total / 8), bw = total / bays, fh = top / 3, WALL = [1, 1, 1], S = [1, 1, 1], S2 = [0.82, 0.82, 0.82];
  let seg = 0;
  const at3 = (s, h, d = 0) => { s = Math.min(total - 1e-6, Math.max(0, s)); if (s < arc[seg]) seg = 0; while (arc[seg + 1] < s) seg++; const f = (s - arc[seg]) / (arc[seg + 1] - arc[seg]), i = seg, a = P(i, ro[i] - d, h), b = P(i + 1, ro[i + 1] - d, h); return [a[0] + (b[0] - a[0]) * f, h, a[2] + (b[2] - a[2]) * f]; };
  const q = (g, x0, y0, x1, y1, x2, y2, x3, y3, d, c) => g.quad(at3(x0, y0, d), at3(x1, y1, d), at3(x2, y2, d), at3(x3, y3, d), [x0 / 1.6, y0 / 1.6], [x1 / 1.6, y1 / 1.6], [x2 / 1.6, y2 / 1.6], [x3 / 1.6, y3 / 1.6], c);
  const jamb = (g, x0, y0, x1, y1, d0, d1, c) => g.quad(at3(x0, y0, d0), at3(x0, y0, d1), at3(x1, y1, d1), at3(x1, y1, d0), [0, y0 / 1.6], [(d1 - d0) / 1.6, y0 / 1.6], [(d1 - d0) / 1.6, y1 / 1.6], [0, y1 / 1.6], c);
  // the reveal of an opening sees less sky the deeper it goes: shade each corner by its depth
  const reveal = (g, x0, y0, x1, y1, d0, d1, c, deep = 0.34) => { const n = g.col.length; jamb(g, x0, y0, x1, y1, d0, d1, c); [0.86, deep, deep, 0.86, deep, 0.86].forEach((v, i) => { for (let e = 0; e < 3; e++) g.col[n + i * 3 + e] = c[e] * v; }); };
  const block = (x0, x1, y0, y1, out, c = S) => { q(stone, x0, y0, x1, y0, x1, y1, x0, y1, -out, c); jamb(stone, x0, y1, x1, y1, -out, 0, c); jamb(stone, x0, y0, x1, y0, -out, 0, S2); jamb(stone, x0, y0, x0, y1, -out, 0, c); jamb(stone, x1, y0, x1, y1, -out, 0, c); };
  const floor = (k) => { let h = 0.02; for (const d of [1, 4, 8]) for (const s of [0.1, 0.5, 0.9]) { const p = at3((k + s) * bw, 0, d); h = Math.max(h, TER.h(p[0], -p[2]) - base + 0.05); } return Math.min(1.2, h); }; // the ground runs a little above the datum in places
  const R = 1.75, SP = 3.7, N = 14;
  const free = Array.from({ length: bays }, (_, k) => Math.min(...[0, 0.25, 0.5, 0.75, 1].map((s) => { const p = at3((k + s) * bw, 0); return room(p[0], -p[2]); })));
  for (let k = 0; k < bays; k++) for (let f = 0; f < 3; f++) {
    const DP = free[k] >= 9.9 ? 9.5 : Math.max(0.45, free[k] - 1.0), TH = Math.min(1.1, DP), deep = DP - TH, GD = Math.min(0.55, TH - 0.15); // the concourse is as deep as the stands leave it
    const x0 = k * bw, xm = x0 + bw / 2, x1 = x0 + bw, y0 = f * fh, l = xm - R, r = xm + R, ys = y0 + SP, w0 = y0 + 6.35, w1 = y0 + 7.95, foot = f ? y0 + 1.05 : y0;
    q(wall, x0, y0, l, y0, l, y0 + fh, x0, y0 + fh, 0, WALL); q(wall, r, y0, x1, y0, x1, y0 + fh, r, y0 + fh, 0, WALL);
    if (f) { q(wall, l, y0, r, y0, r, foot, l, foot, 0, WALL); reveal(stone, l, foot, r, foot, 0, TH, S, 0.5); block(l - 0.25, r + 0.25, foot - 0.22, foot, 0.12); }
    reveal(wall, l, foot, l, ys, 0, TH, WALL); reveal(wall, r, foot, r, ys, 0, TH, WALL);
    for (let i = 0; i < N; i++) {
      const a0 = Math.PI * (1 - i / N), a1 = Math.PI * (1 - (i + 1) / N), A = [xm + Math.cos(a0) * R, ys + Math.sin(a0) * R], B = [xm + Math.cos(a1) * R, ys + Math.sin(a1) * R], O = 1 + 0.42 / R, key = i === N / 2 || i === N / 2 - 1;
      q(wall, ...A, ...B, B[0], w0, A[0], w0, 0, WALL); reveal(stone, ...A, ...B, -0.08, TH, S2, 0.24);
      const C = [xm + Math.cos(a1) * R * O, ys + Math.sin(a1) * R * O], D = [xm + Math.cos(a0) * R * O, ys + Math.sin(a0) * R * O], v = 0.9 + 0.1 * ((i * 7 + k * 3) % 5) / 4; if (!key) { q(stone, ...A, ...B, ...C, ...D, -0.08, [v, v, v]); jamb(stone, ...D, ...C, -0.08, 0, S); }
    }
    block(xm - 0.3, xm + 0.3, ys + R - 0.05, ys + R + 0.68, 0.18); block(l - 0.42, l + 0.02, ys - 0.28, ys, 0.12); block(r - 0.02, r + 0.42, ys - 0.28, ys, 0.12);
    // square opening over the arch
    const ww = 1.05; q(wall, l, w0, xm - ww, w0, xm - ww, w1, l, w1, 0, WALL); q(wall, xm + ww, w0, r, w0, r, w1, xm + ww, w1, 0, WALL); q(wall, l, w1, r, w1, r, y0 + fh, l, y0 + fh, 0, WALL);
    reveal(wall, xm - ww, w0, xm - ww, w1, 0, TH, WALL); reveal(wall, xm + ww, w0, xm + ww, w1, 0, TH, WALL); reveal(stone, xm - ww, w0, xm + ww, w0, 0, TH, S, 0.5); reveal(stone, xm - ww, w1, xm + ww, w1, 0, TH, S2, 0.24);
    block(xm - ww - 0.2, xm + ww + 0.2, w0 - 0.18, w0, 0.1); block(xm - ww - 0.2, xm + ww + 0.2, w1, w1 + 0.3, 0.07);
// the concourse behind: a real room 9.5 m deep with columns, beams, a sloping underside of the stands, stalls, doorways and lamps
    const CH = y0 + 8.35, lx = [TH, TH + deep * 0.274, TH + deep * 0.607, DP], sh = [0.62, 0.34, 0.20, 0.14], g3 = (v, c) => c.map((q) => q * v), fl = f ? y0 + 0.02 : y0 + floor(k), rr = ((k * 7919 + f * 104729) % 97) / 97;
    const lit = (x0, y0, d0, x1, y1, d1, x2, y2, d2, x3, y3, d3, v, c) => { const n = dark.col.length; dark.quad(at3(x0, y0, d0), at3(x1, y1, d1), at3(x2, y2, d2), at3(x3, y3, d3), [0, 0], [1, 0], [1, 1], [0, 1], c); [0, 1, 2, 0, 2, 3].forEach((q, i) => { for (let e = 0; e < 3; e++) dark.col[n + i * 3 + e] = c[e] * v[q]; }); };
    const CONC = [0.92, 0.88, 0.80], BLOCK = [0.86, 0.78, 0.62];
    if (deep < 2) for (let i = 0; i < 6; i++) { const a = l + (r - l) * i / 6, c = l + (r - l) * (i + 1) / 6; lit(a, f ? y0 : fl, DP, c, f ? y0 : fl, DP, c, CH, DP, a, CH, DP, [0.08, 0.08, 0.035, 0.035], BLOCK); } // hardly any room behind: darkness, and only behind the opening, so that it cannot cut a corner of the wall
    else {
    for (let i = 0; i < 3; i++) { const a = lx[i], b2 = lx[i + 1], va = sh[i], vb = sh[i + 1]; lit(x0, fl, a, x1, fl, a, x1, fl, b2, x0, fl, b2, [va * 1.25, va * 1.25, vb, vb], [0.74, 0.72, 0.68]); lit(x0, CH - i * 0.5, a, x1, CH - i * 0.5, a, x1, CH - i * 0.5 - 0.5, b2, x0, CH - i * 0.5 - 0.5, b2, [va * 0.62, va * 0.62, vb * 0.9, vb * 0.9], CONC); }
    lit(x0, fl, DP, x1, fl, DP, x1, CH - 1.5, DP, x0, CH - 1.5, DP, [0.26, 0.26, 0.12, 0.12], BLOCK); lit(x0, fl, DP - 0.02, x1, fl, DP - 0.02, x1, fl + 1.1, DP - 0.02, x0, fl + 1.1, DP - 0.02, [0.24, 0.24, 0.26, 0.26], [0.10, 0.16, 0.34]);
    lit(x0, y0, TH, l - 0.0, y0, TH, l, CH, TH, x0, CH, TH, [0.1, 0.1, 0.1, 0.1], BLOCK); lit(r, y0, TH, x1, y0, TH, x1, CH, TH, r, CH, TH, [0.1, 0.1, 0.1, 0.1], BLOCK);
    }
    const post = (x, d, w, y, y2, v, c) => { lit(x - w, y, d - w, x + w, y, d - w, x + w, y2, d - w, x - w, y2, d - w, [v, v, v * 0.6, v * 0.6], c); for (const s of [-w, w]) lit(x + s, y, d - w, x + s, y, d + w, x + s, y2, d + w, x + s, y2, d - w, [v, v * 0.6, v * 0.3, v * 0.6], c); };
    if (deep > 5) post(x0, 5.4, 0.34, fl, CH - 0.6, 0.42, CONC);                                                        // column on the bay line and its raker
    if (deep > 2) for (let i = 0; i < 3; i++) { const h = CH - i * 0.5 - 0.62; lit(x0 - 0.25, h, lx[i], x0 + 0.25, h, lx[i], x0 + 0.25, h - 0.5, lx[i + 1], x0 - 0.25, h - 0.5, lx[i + 1], [sh[i] * 0.4, sh[i] * 0.4, sh[i + 1] * 0.5, sh[i + 1] * 0.5], CONC); for (const s of [-0.25, 0.25]) lit(x0 + s, h, lx[i], x0 + s, h - 0.5, lx[i + 1], x0 + s, h + 0.12, lx[i + 1], x0 + s, h + 0.62, lx[i], [sh[i] * 0.7, sh[i + 1], sh[i + 1], sh[i] * 0.7], CONC); }
    if (deep < 5) { /* no room for a stall */ } else if (rr < 0.42) { // serving hatch: lit stall, counter, menu boards
      lit(xm - 2.1, fl + 1.12, DP - 0.04, xm + 2.1, fl + 1.12, DP - 0.04, xm + 2.1, fl + 2.7, DP - 0.04, xm - 2.1, fl + 2.7, DP - 0.04, [2.2, 2.0, 3.4, 3.6], [0.95, 0.70, 0.42]); lit(xm - 2.3, fl + 1.02, DP - 0.5, xm + 2.3, fl + 1.02, DP - 0.5, xm + 2.3, fl + 1.12, DP - 0.5, xm - 2.3, fl + 1.12, DP - 0.5, [0.5, 0.5, 0.6, 0.6], CONC); for (const e of [-1.4, 0, 1.4]) lit(xm + e - 0.6, fl + 2.8, DP - 0.12, xm + e + 0.6, fl + 2.8, DP - 0.12, xm + e + 0.6, fl + 3.4, DP - 0.12, xm + e - 0.6, fl + 3.4, DP - 0.12, [1.1, 0.9, 1.2, 1.4], e ? [0.75, 0.74, 0.68] : [0.8, 0.55, 0.12]);
      for (const e of [-1.5, -0.4, 0.9]) lit(xm + e - 0.24, fl + 1.12, DP - 0.06, xm + e + 0.24, fl + 1.12, DP - 0.06, xm + e + 0.17, fl + 1.95, DP - 0.06, xm + e - 0.17, fl + 1.95, DP - 0.06, [0.2, 0.2, 0.25, 0.25], [0.3, 0.25, 0.2]);
    } else if (rr < 0.72) { // way through to the seats: daylight at the far end
      lit(xm - 1.5, fl, DP - 0.04, xm + 1.5, fl, DP - 0.04, xm + 1.5, fl + 2.9, DP - 0.04, xm - 1.5, fl + 2.9, DP - 0.04, [0.10, 0.10, 0.05, 0.05], CONC); lit(xm - 0.95, fl + 0.5, DP - 0.06, xm + 0.95, fl + 0.5, DP - 0.06, xm + 0.95, fl + 2.5, DP - 0.06, xm - 0.95, fl + 2.5, DP - 0.06, [0.9, 0.9, 3.0, 3.0], [0.62, 0.72, 0.86]); lit(xm - 1.2, fl + 3.1, DP - 0.1, xm + 1.2, fl + 3.1, DP - 0.1, xm + 1.2, fl + 3.55, DP - 0.1, xm - 1.2, fl + 3.55, DP - 0.1, [0.5, 0.5, 0.5, 0.5], [0.05, 0.10, 0.26]);
    } else for (const e of [-1.1, 1.1]) { lit(xm + e - 0.5, fl, DP - 0.05, xm + e + 0.5, fl, DP - 0.05, xm + e + 0.5, fl + 2.2, DP - 0.05, xm + e - 0.5, fl + 2.2, DP - 0.05, [0.28, 0.28, 0.2, 0.2], [0.30, 0.26, 0.20]); }
    for (const d of [3.2, 7.2]) if (d < DP - 0.5) { const h = CH - (d < 5 ? 0.62 : 1.5) - 0.25; lit(xm - 0.75, h, d - 0.12, xm + 0.75, h, d - 0.12, xm + 0.75, h, d + 0.12, xm - 0.75, h, d + 0.12, [9, 9, 9, 9], [1.0, 0.86, 0.62]); } // strip lamps
    const ir = [0.06, 0.06, 0.065], h = f ? foot + 0.75 : y0 + 2.5; for (const y of f ? [foot + 0.12, h] : [y0 + 0.15, y0 + 1.3, h]) q(dark, l, y, r, y, r, y + 0.06, l, y + 0.06, GD, ir); for (let i = 1; i < 22; i++) { const x = l + (r - l) * i / 22; q(dark, x - 0.014, y0 + (f ? 1.1 : 0.05), x + 0.014, y0 + (f ? 1.1 : 0.05), x + 0.014, h, x - 0.014, h, GD, ir); }
    // pilaster strip between bays, belt courses
    if (!f) { block(x0, l, 0, 0.75, 0.16); block(r, x1, 0, 0.75, 0.16); }
    block(x0, x1, y0 + fh - 0.5, y0 + fh - 0.12, 0.14); block(x0, x1, y0 + fh - 0.12, y0 + fh, 0.26);
  }
}

function buildStadium(b, T, scene, bowl, world) {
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
  }
  // The mapped outline and the lidar disagree by up to 3 m at the two eastern corners, which stand open between the halls. The measurement wins: the wall goes just outside the rim.
  const rimGap = (x, y) => { if (!bowl) return 99; const dx = x - bowl.c[0], dy = y - bowl.c[1], n = bowl.rim.length, u = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * n, i = Math.floor(u); return Math.hypot(dx, dy) - (bowl.rim[i % n][0] + (bowl.rim[(i + 1) % n][0] - bowl.rim[i % n][0]) * (u - i)); };
  const moved = []; for (let i = 0; i <= N; i++) { const g = (i / N) * 360, open = (g > 34 && g < 60) || (g > 299 && g < 326); if (!open) continue; for (let q = 0; q < 3; q++) { const p = P(i, ro[i], 0), d = 1.6 - rimGap(p[0], -p[2]); if (d > 0) { ro[i] += d; if (moved[moved.length - 1] !== i) moved.push(i); } } }
  const at2 = (i) => { const p = P(i, ro[i], 0); return [p[0], -p[2]]; }, segs = []; for (const i of moved) for (const j of [i - 1, i + 1]) if (j > i || !moved.includes(j)) segs.push([at2(i), at2(j)]);
  if (segs.length) world.colliders.push({ segs });
  for (let i = 0; i < N; i++) wall.quad(P(i, ro[i], top), P(i, ro[i] - 0.4, top), P(i + 1, ro[i + 1] - 0.4, top), P(i + 1, ro[i + 1], top), [0, 0], [0, 0], [0, 0], [0, 0], [1, 1, 1]);
  arcade(arc, ro, P, top, { room: rimGap, wall, stone: arcStone, dark: arcDark, base: baseOf(b) });
  const mats = [
    [tread, new THREE.MeshStandardMaterial({ map: T.crowd, roughness: 0.9, side: THREE.DoubleSide })],
    [riser, new THREE.MeshStandardMaterial({ map: T.crowd, roughness: 0.9, side: THREE.DoubleSide })],
    [wall, T.bareBrick],
    [arcStone, bounceStone(limestone(new THREE.MeshStandardMaterial({ color: 0xd9ccb0, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })))],
    [arcDark, patch(new THREE.MeshStandardMaterial({ color: 0x8a8070, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 'concourse', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.27, 0.22, 0.155);'); })],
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
