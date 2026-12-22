// Ambient life: falling autumn leaves around the camera, foundation shrubs, lakeshore reeds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, windPatch, G } from './materials.js';
import { TER } from './terrain.js';
import { mulberry, GeoBuilder, W, inPoly } from './geo.js';

const campusLike = (x, y) => x > -690 && x < 1070 && y > -1010 && y < 1030;

// Leaves drift down inside a box that follows the camera; each leaf loops on its own phase.
export function buildFallingLeaves(scene, T, count = 900) {
  const quad = new THREE.PlaneGeometry(0.12, 0.12);
  const geo = new THREE.InstancedBufferGeometry().copy(quad);
  const off = new Float32Array(count * 4), col = new Float32Array(count * 3);
  const rng = mulberry(11), pal = ['#d0a52a', '#dd8a26', '#cc621e', '#b53d1d', '#912a1c', '#9a6a2e', '#6f9038'];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    off.set([rng(), rng(), rng(), rng()], i * 4);
    c.set(pal[(rng() * pal.length) | 0]); col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
  geo.instanceCount = count;
  const uCam = { value: new THREE.Vector3() };
  const mat = new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  patch(mat, 'fallingLeaves', (sh) => {
    sh.uniforms.uCam = uCam; sh.uniforms.uTime = G.time; sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aOff; attribute vec3 aCol; uniform vec3 uCam; uniform float uTime; uniform sampler2D uTerr; uniform vec4 uTB; varying vec3 vLeafCol;`)
      .replace('#include <begin_vertex>', `
        const float BOX = 46.0, H = 16.0;
        vec2 cb = uCam.xz - BOX * 0.5;
        vec2 xz = cb + mod(aOff.xy * BOX - cb, BOX);
        float t = uTime * (0.25 + aOff.z * 0.2) + aOff.w * 10.0;
        float fall = fract(t / 6.0);
        float g = texture2D(uTerr, (vec2(xz.x, -xz.y) - uTB.xy) / uTB.zw).r;
        xz += vec2(sin(t * 1.7 + aOff.x * 20.0), cos(t * 1.3 + aOff.y * 20.0)) * 0.9 + vec2(0.8, 0.3) * fall * 3.0;
        float y = g + H * (1.0 - fall);
        float a = t * 3.0, b = t * 2.3;
        mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cos(a), sin(a), 0.0, -sin(a), cos(a));
        mat3 ry = mat3(cos(b), 0.0, -sin(b), 0.0, 1.0, 0.0, sin(b), 0.0, cos(b));
        vec3 transformed = ry * rx * position + vec3(xz.x, y, xz.y);
        vLeafCol = aCol;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = vec3(0.0, 1.0, 0.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vLeafCol * 1.6;');
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.castShadow = false;
  scene.add(mesh);
  return { mesh, update(cam) { uCam.value.copy(cam); mesh.visible = cam.y - TER.h(cam.x, -cam.z) < 60; } };
}

// Low clipped shrubs in beds along the walls of campus buildings, and reeds along lake edges.
export function buildUndergrowth(data, scene, T, draped) {
  const rng = mulberry(404);
  const shrubs = [], reeds = [], bed = new GeoBuilder(); data.beds = [];
  const solid = data.buildings.filter((b) => b.bt !== 'roof' && b.a > 40).map((b) => { const X = b.o.map((q) => q[0]), Y = b.o.map((q) => q[1]); return { b, o: b.o, c: b.c, bb: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; }), walks = [];
  for (const r of data.roads) for (let i = 0; i + 1 < r.p.length; i++) { const [a, c] = [r.p[i], r.p[i + 1]], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2); for (let k = 0; k <= n; k++) walks.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n, r.w / 2]); }
  const grid = new Map(), key = (x, y) => Math.floor(x / 8) * 4096 + Math.floor(y / 8); for (const w of walks) { const k = key(w[0], w[1]); (grid.get(k) || grid.set(k, []).get(k)).push(w); }
  const onWalk = (x, y, m) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const w of grid.get(key(x + i * 8, y + j * 8)) || []) if (Math.hypot(w[0] - x, w[1] - y) < w[2] + m) return true; return false; };
  const paved = data.areas.filter((a) => ['plaza', 'paved', 'parking', 'court', 'fountain', 'water'].includes(a.t));
  for (const b of data.buildings) {
    if (b.part || b.gq || b.id === 16109833 || b.k !== 0 || b.bt === 'roof' || b.a < 250 || !campusLike(b.c[0], b.c[1]) || b.n === 'Notre Dame Stadium') continue;
    const near = solid.filter((o) => o.b !== b && Math.hypot(o.c[0] - b.c[0], o.c[1] - b.c[1]) < 160), pv = paved.filter((a) => a.o.some((q) => Math.hypot(q[0] - b.c[0], q[1] - b.c[1]) < 130)), doors = (data.doors || []).filter((d) => Math.hypot(d[0] - b.c[0], d[1] - b.c[1]) < 140);
    const ring = b.o, B = 1.9;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 5) continue;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, nb = near.filter((o) => o.bb[0] < mx + L / 2 + 3 && o.bb[2] > mx - L / 2 - 3 && o.bb[1] < my + L / 2 + 3 && o.bb[3] > my - L / 2 - 3);
      const u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n = [u[1], -u[0]], at = (s, d) => [a[0] + u[0] * s + n[0] * d, a[1] + u[1] * s + n[1] * d];
      const free = (s) => { const q = at(s, 1.1); return !onWalk(q[0], q[1], 1.1) && !doors.some((d) => Math.hypot(d[0] - q[0], d[1] - q[1]) < 3.4) && !nb.some((o) => inPoly(at(s, 1.8), o.o)) && !inPoly(q, ring) && !pv.some((o) => inPoly(q, o.o)); };
      let st = -1; const ST = 0.5;
      for (let s = 0.6; s <= L - 0.6 + ST; s += ST) {
        const ok = s <= L - 0.6 && free(s); if (ok && st < 0) st = s; if (ok || st < 0) continue;
        const e = s - ST, l = e - st; if (l > 2.4) {
          const q = [at(st, 0.02), at(st, B), at(e, B), at(e, 0.02)]; bed.quad(...q.map((p) => W(p, 0.05)), [0, 0], [0, B / 2], [l / 2, B / 2], [l / 2, 0], [1, 1, 1]); data.beds.push(q);
          // one species to a run, clipped, evenly set; a lower row in front of the long ones
          const kind = rng() < 0.45 ? 0 : rng() < 0.6 ? 1 : 2, sp = [1.05, 1.25, 0.95][kind];
          for (let t = 0.6; t < l - 0.4; t += sp * (0.95 + rng() * 0.1)) { if (rng() < 0.05) continue; const p = at(st + t, 0.85 + (rng() - 0.5) * 0.12); shrubs.push([p[0], p[1], [0.86, 1.02, 0.78][kind] * (0.9 + rng() * 0.2), kind]); }
        } st = -1;
      }
    }
  }
  for (const w of data.areas) {
    if (w.t !== 'water' || w.o.length) continue; // cattails and sedge: water.js
    for (let i = 0; i < w.o.length; i++) {
      const a = w.o[i], c = w.o[(i + 1) % w.o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      for (let s = 0; s < L; s += 2.2) if (rng() < 0.35) reeds.push([a[0] + (c[0] - a[0]) * s / L + (rng() - 0.5), a[1] + (c[1] - a[1]) * s / L + (rng() - 0.5), 0.8 + rng() * 0.6]);
    }
  }
  // clipped shrubs: a dark twiggy core under a skin of separate leaves; a coarser skin takes over with distance
  const shrubGeo = (leaves, size) => {
    const pos = [], nor = [], col = [], r2 = mulberry(9), v = new THREE.Vector3(), nn = new THREE.Vector3(), t = new THREE.Vector3(), b2 = new THREE.Vector3();
    const core = new THREE.IcosahedronGeometry(0.46, 2).scale(1, 0.86, 1).translate(0, 0.42, 0), cp = core.attributes.position; for (let i = 0; i < cp.count; i++) { pos.push(cp.getX(i), Math.max(0, cp.getY(i)), cp.getZ(i)); nor.push(0, 1, 0); col.push(0.1, 0.11, 0.08); }
    for (let i = 0; i < leaves; i++) {
      const y = 1 - 1.75 * ((i + 0.5) / leaves), a = i * 2.39996, q = Math.sqrt(1 - y * y), lump = 1 + 0.07 * Math.sin(a * 3 + y * 5) + 0.05 * Math.sin(y * 9 + a); nn.set(Math.cos(a) * q, y, Math.sin(a) * q);
      const d = (0.9 + r2() * 0.16) * lump; v.set(nn.x * 0.54 * d, 0.44 + nn.y * 0.45 * d, nn.z * 0.54 * d); if (v.y < 0.01) continue;
      t.set(r2() - 0.5, r2() - 0.5, r2() - 0.5).cross(nn).normalize(); b2.copy(nn).applyAxisAngle(t, 0.6 + r2() * 0.9).cross(t).normalize(); const w = size * 0.42, l = size * (0.8 + r2() * 0.5), k = (0.62 + 0.4 * (nn.y * 0.5 + 0.5)) * (0.75 + r2() * 0.45);
      const P0 = v.clone().addScaledVector(b2, -l / 2), P1 = v.clone().addScaledVector(t, w), P2 = v.clone().addScaledVector(b2, l / 2), P3 = v.clone().addScaledVector(t, -w);
      for (const p of [P0, P1, P2, P0, P2, P3]) { pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); col.push(k, k, k * 0.92); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  };
  const shrubM = windPatch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 }), 0.12, 'shrub');
  const nearG = shrubGeo(T.lite ? 260 : 900, T.lite ? 0.13 : 0.075), farG = shrubGeo(110, 0.21), tiles = new Map(), groups = [];
  for (const q of shrubs) { const k = Math.floor(q[0] / 28) + ',' + Math.floor(q[1] / 28); (tiles.get(k) || tiles.set(k, []).get(k)).push(q); }
  const HUE = ['#3f5f2c', '#4a5a30', '#6d2a22']; // boxwood, yew, burning bush in October
  { const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color();
    for (const list of tiles.values()) { const ims = [nearG, farG].map((g) => { const im = new THREE.InstancedMesh(g, shrubM, list.length); im.castShadow = im.receiveShadow = true; return im; });
      list.forEach(([x, y, sc, k], i) => { m4.compose(pv.set(x, TER.h(x, y) + 0.02, -y), q4.setFromAxisAngle(up, rng() * 6.28), sv.set(sc, sc * (0.92 + rng() * 0.14), sc)); cc.set(HUE[k]).offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.04); for (const im of ims) { im.setMatrixAt(i, m4); im.setColorAt(i, cc); } });
      for (const im of ims) { im.computeBoundingSphere(); scene.add(im); } groups.push({ ims, c: ims[0].boundingSphere.center, r: ims[0].boundingSphere.radius }); } }
  if (bed.count) { const g = draped(bed, 3), set = T.scan?.forest_leaves_02 ? T.scan.set('forest_leaves_02', 1, { color: 0x6b5140 }) : { color: 0x3a2a1e, roughness: 1 }; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(set)); m.receiveShadow = true; scene.add(m); }
  const update = (cam) => { for (const { ims, c, r } of groups) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - r, n = d < (T.lite ? 12 : 26); ims[0].visible = n; ims[1].visible = !n && d < 260; } };
  // reeds: crossed thin blades
  const rparts = [];
  for (let k = 0; k < 9; k++) { const p = new THREE.PlaneGeometry(0.05, 1.4); p.translate(0, 0.7, 0); p.rotateZ((rng() - 0.5) * 0.35); p.rotateY(rng() * Math.PI); p.translate((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5); rparts.push(p); }
  const reedG = mergeGeometries(rparts);
  const reedM = windPatch(new THREE.MeshStandardMaterial({ color: 0x8a8a4a, side: THREE.DoubleSide, roughness: 0.9 }), 1.5, 'reed');
  const place = (geo, mat, list, yOff, tint) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    list.forEach(([x, y, sc], i) => {
      im.setMatrixAt(i, m4.compose(p.set(x, TER.h(x, y) + yOff, -y), q.setFromAxisAngle(up, rng() * 6.28), s.set(sc, sc * (0.8 + rng() * 0.4), sc)));
      if (tint) im.setColorAt(i, col.setHSL(tint[0] + (rng() - 0.5) * 0.05, tint[1], tint[2] + (rng() - 0.5) * 0.1));
    });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
  };
  place(reedG, reedM, reeds, -0.3, [0.15, 0.35, 0.55]);
  return { update, beds: data.beds.length, shrubs: shrubs.length, reeds: reeds.length };
}
