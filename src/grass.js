// Turf around the camera: the tufts of extras/turf.js in nested fields, coarser outwards, each growing out of the ground where the next one
// thins, and the last fading into the ground shader, which takes colour, light and the lie of the land from the same functions. Clover,
// dandelions, plantain, seed heads and fallen leaves stand among them. All of it is placed in the vertex shader; nothing is allocated per frame.
// Each field is a square that wraps round as the camera moves. It is kept in 24 x 24 cells, and only cells that can be in the picture are handed to the GPU.
import * as THREE from 'three';
import { patch } from './materials.js';
import { mulberry } from './geo.js';
import { groundUniforms, LAWN_GLSL, TERR_GLSL, CURB } from './ground.js';
import { RULES } from './instances.js';
import { TURF, turfTuft, turfAccent, turfLit, TURF_BLADE_GLSL, TURF_FACE_GLSL } from './extras/turf.js';

const LEAF = '(0.12 + 0.88 * textureLod(uFall, guv, 0.0).r) * (0.35 + 0.65 * smoothstep(0.30, 0.65, n2.a * 0.5 + n3.b * 0.5))';
// kind: [field size m, plants per m2, share standing, given the sward s]
const ACCENTS = {
  ultra: { clover: [11, 26, 's.clo'], dandelion: [15, 0.7, 'smoothstep(0.35, 0.65, n2.g)'], plantain: [15, 0.45, 'smoothstep(0.1, 0.5, s.thin)'], seed: [9, 0.6, 'n3.r * (1.0 - s.thin)'] },
  high: { clover: [8, 24, 's.clo'], dandelion: [12, 0.6, 'smoothstep(0.35, 0.65, n2.g)'], seed: [9, 0.45, 'smoothstep(0.45, 0.65, n3.r) * (1.0 - s.thin)'] },
  lite: { leaves: [20, 0.8, LEAF] },
};
// where a plant stands and what the lawn is like there
const PLACE = (size, inner) => `
  vec2 cb = uC - ${size.toFixed(1)} * 0.5, wp = cb + mod(aOff.xy - cb, ${size.toFixed(1)}), e = abs(wp - uC) / ${(size / 2).toFixed(2)}; float fade = 1.0 - smoothstep(0.64, 0.97, max(e.x, e.y));
  ${inner ? `e = abs(wp - uC1) / ${(inner.size / 2).toFixed(2)}; fade *= smoothstep(0.64, 0.97, max(e.x, e.y));` : ''}
  WPADD
  vec2 pl = vec2(wp.x, -wp.y), guv = (pl - uGBd.xy) / uGBd.zw; vec4 A, B; gMaps0(guv, A, B) vec4 n1 = GN(pl / 173.0), n2 = GN(pl / 23.0), n3 = GN(pl / 4.1), n4 = GN(pl / 0.9);
  float sW = (0.5 - A.r) * 4.0, sR = (0.5 - A.g) * 4.0, sP = (0.5 - A.b) * 4.0, sS = (0.5 - A.a) * 16.0, cbk = smoothstep(0.15, 1.5, sW) * smoothstep(0.15, 1.5, sP), sH = min(min(sW, sP), sR - ${CURB.w.toFixed(2)} * step(0.05, cbk));
  Sward s = sward(pl, sW, sP, sH, sS, B, n1, n2, n3, n4); float dist = length(wp - uCam.xz), far = smoothstep(3.0, 16.0, dist);
  float y0 = terrH(pl) + ${CURB.h.toFixed(3)} * cbk * (1.0 - smoothstep(${CURB.w.toFixed(2)}, ${(CURB.w + CURB.back).toFixed(2)}, sR)) * step(0.0, sR);
  vTfL = vec4(swardSlope(pl), s.lay); vTfL.xy -= terrG * far; vTfL.yw *= -1.0;`;
const HEAD = `#include <common>
  #define TURF_VERTEX
  uniform vec2 uC, uC1; uniform vec3 uCam; uniform float uPx, uTime; varying vec3 vTfN, vTfS, vTfC; varying vec4 vTfL; varying vec2 vTfUv; varying float vTfT, vTfK; attribute vec3 aOff;
  ${LAWN_GLSL} ${TERR_GLSL}`;
function face(sh, leaf) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTfN, vTfS, vTfC; varying vec4 vTfL; varying vec2 vTfUv; varying float vTfT, vTfK; vec3 fN; float fTr; ${TURF_FACE_GLSL}`)
    .replace('#include <map_fragment>', `{ vec4 f = turfFace(vTfUv, vTfN, vTfS, 0.0, fN, fTr); ${leaf ? 'if (f.a < 0.35) discard;' : ''} float fr = smoothstep(3.0, 16.0, length(vViewPosition)); diffuseColor.rgb = vTfC * ${leaf ? 'f.rgb' : 'mix(f.rgb, vec3(1.0), fr * 0.92)'}; ${leaf ? '' : 'float ft = (vTfUv.y - 0.504) / 0.492; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.31, 0.29, 0.17), vTfK * 0.6 * (1.0 - fr) * smoothstep(0.90, 0.975, ft + 0.05 * sin(vTfUv.x * 640.0))); /* the bruised ends dry pale within a day */'} }`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(fN * (fN.y < 0.0 ? -1.0 : 1.0) + vec3(0.0, 1.0, 0.0)), 0.0)).xyz); tfN = fN; tfPen = 0.17; tfT = vTfT; tfTr = fTr; tfFar = turfFar(length(vViewPosition)); tfUp = normalize(vec3(vTfL.x, 1.0, vTfL.y)); tfLay = vTfL.zw;');
  turfLit(sh);
}

const CELLS = 24, PAD = 0.5; // a plant reaches less than PAD metres from its place
// The plants of a field in the order of their cells, and the choice of cells for a view.
class Cells {
  constructor(geo, size, o, inner) {
    const n = o.length / 3, at = new Uint16Array(n), start = this.start = new Uint32Array(CELLS * CELLS + 1); this.size = size; this.inner = inner; this.geo = geo; this.n = n;
    for (let i = 0; i < n; i++) { at[i] = Math.min(CELLS - 1, Math.floor(o[i * 3] / size * CELLS)) + CELLS * Math.min(CELLS - 1, Math.floor(o[i * 3 + 1] / size * CELLS)); start[at[i] + 1]++; }
    for (let c = 0; c < CELLS * CELLS; c++) start[c + 1] += start[c]; const next = start.slice(), all = this.all = new Float32Array(n * 3); for (let i = 0; i < n; i++) all.set(o.subarray(i * 3, i * 3 + 3), next[at[i]]++ * 3);
    this.a = new THREE.InstancedBufferAttribute(all.slice(), 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aOff', this.a); geo.instanceCount = n; this.sent = new Uint8Array(CELLS * CELLS).fill(1); this.want = new Uint8Array(CELLS * CELLS); this.has = n; this.x = []; this.z = [];
  }
  // where the columns (or rows) of cells lie in the world when the square begins at cb: a cell can be cut in two by the edge
  static spans(out, cb, size) { const h = size / CELLS; out.length = 0; for (let c = 0; c < CELLS; c++) { const a = c * h; for (let k = Math.floor((cb - a - h) / size); k <= Math.ceil((cb + size - a) / size); k++) { const lo = Math.max(cb, a + k * size), hi = Math.min(cb + size, a + h + k * size); if (hi > lo) out.push(c, lo - PAD, hi + PAD); } } }
  see(planes, uC, uC1, height) {
    const { size, x: X, z: Z, want, sent, start } = this, on = RULES.turf, out = size / 2 * 0.97, inn = this.inner ? this.inner / 2 * 0.64 : 0; want.fill(on ? 0 : 1); let missing = !on && this.has < this.n, count = on ? 0 : this.n;
    if (on) { Cells.spans(X, uC.x - size / 2, size); Cells.spans(Z, uC.y - size / 2, size);
      for (let j = 0; j < Z.length; j += 3) for (let i = 0; i < X.length; i += 3) {
        const c = Z[j] * CELLS + X[i]; if (want[c] || start[c + 1] === start[c]) continue; const x0 = X[i + 1], x1 = X[i + 2], z0 = Z[j + 1], z1 = Z[j + 2];
        if (x0 > uC.x + out || x1 < uC.x - out || z0 > uC.y + out || z1 < uC.y - out) continue; // where the field has faded out
        if (inn && x0 > uC1.x - inn && x1 < uC1.x + inn && z0 > uC1.y - inn && z1 < uC1.y + inn) continue; // where the finer field stands alone
        const y = height((x0 + x1) / 2, -(z0 + z1) / 2), e = 0.5 + (x1 - x0) * 0.4 /* a slope of one in two, and the plant */, y0 = y - e, y1 = y + e; let seen = true;
        for (let p = 0; p < 4 && seen; p++) { const q = planes[p], N = q.normal; seen = N.x * (N.x > 0 ? x1 : x0) + N.y * (N.y > 0 ? y1 : y0) + N.z * (N.z > 0 ? z1 : z0) + q.constant > 0; }
        if (seen) { want[c] = 1; count += start[c + 1] - start[c]; if (!sent[c]) missing = true; }
      } }
    if (!missing && this.has <= count * 1.2 + 50) return; // what is there covers it: no new upload for every step
    sent.set(want); const t = this.a.array; let k = 0; for (let c = 0; c < CELLS * CELLS; c++) if (sent[c]) { const s = this.all.subarray(start[c] * 3, start[c + 1] * 3); t.set(s, k * 3); k += s.length / 3; }
    this.has = this.geo.instanceCount = k; this.a.clearUpdateRanges(); if (k) { this.a.addUpdateRange(0, k * 3); this.a.needsUpdate = true; }
  }
}

// How thickly leaves lie, 2 m a texel: a drift under and downwind (east-south-east, as in ambient.js) of every broadleaf tree in the survey
function fallMap(maps) {
  const W = maps.W1 >> 1, H = maps.H1 >> 1, d = new Float32Array(W * H), px = new Uint8Array(W * H), wx = 0.936, wy = -0.351;
  for (const [x, y, s, con] of maps.trees || []) {
    if (con) continue; const r = 3.6 * Math.max(0.5, Math.min(1.6, s)), cx = (x + wx * r - maps.X0) / 2, cy = (y + wy * r - maps.Y0) / 2, R = Math.ceil(r * 2.2);
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, cx + R); i++) { const u = (i + 0.5 - cx) * 2, v = (j + 0.5 - cy) * 2, a = u * wx + v * wy, b = v * wx - u * wy; d[j * W + i] += 0.8 * Math.exp(-((a / (1.9 * r)) ** 2) - (b / (1.15 * r)) ** 2); }
  }
  for (let i = 0; i < px.length; i++) px[i] = 255 * (1 - Math.exp(-1.4 * d[i]));
  const t = new THREE.DataTexture(px, W, H, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export function buildGrass(scene, maps, q) {
  const group = new THREE.Group(), rng = mulberry(5), fields = [], uCam = { value: new THREE.Vector3() }, uPx = { value: 0.001 }, uFall = { value: fallMap(maps) }; let inner = null;
  const scatter = (geo, size, dens, inner = 0) => { // jittered grid: no clots, no holes
    const n = Math.max(1, Math.floor(size * size * dens)), o = new Float32Array(n * 3), m = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) { o[i * 3] = ((i % m) + rng()) / m * size; o[i * 3 + 1] = (Math.floor(i / m) + rng()) / m * size; o[i * 3 + 2] = rng(); } return new Cells(geo, size, o, inner);
  };
  const add = (geo, key, fn) => { const m = new THREE.Mesh(geo, patch(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), key, fn)); m.frustumCulled = false; m.receiveShadow = true; group.add(m); };
  for (const [lv, size, dens] of TURF.fields[q] || TURF.fields.high) {
    const { position, aB } = turfTuft(lv, rng), geo = new THREE.InstancedBufferGeometry(), uC = { value: new THREE.Vector2() }, inn = inner;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 4)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(position.length).fill(0.577), 3)); const cells = scatter(geo, size, dens, inn?.size);
    add(geo, 'turf' + lv + (inn ? 'i' + inn.size : '') + size, (sh) => {
      groundUniforms(sh); Object.assign(sh.uniforms, { uC, uCam, uPx, uC1: inn ? inn.uC : uC });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', HEAD + '\nattribute vec4 aB;' + TURF_BLADE_GLSL).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', PLACE(size, inn).replace('WPADD', `wp += aB.xy * ${TURF.levels[lv][2].toFixed(3)};`) + `
          float r1 = fract(aB.w * 7.13 + aOff.z * 3.7), r2 = fract(aB.w * 3.1 + aOff.z * 17.3), r3 = fract(aB.w * 11.7 + aOff.z * 5.9), r4 = fract(aB.w * 23.1 + aOff.z * 9.1), t = position.y;
          float on = smoothstep(r1 - 0.001, r1 + 0.12, s.live * fade * 1.12), hh = ${TURF.height.toFixed(3)} * s.hgt * (1.0 - 0.5 * smoothstep(10.0, 24.0, dist)), /* sinks into the ground shader rather than ending in a row of teeth */ strip = turfStrip(r4, clamp(0.035 + s.dry * 0.45 + s.mead * 0.4 + s.thin * 0.18, 0.0, 0.8)), dead = step(12.5, strip), fes = max(s.fes, step(4.5, strip) * step(strip, 8.5) * 0.4);
          float gust = sin(uTime * 1.9 + wp.x * 0.55 + wp.y * 0.31) * 0.5 + sin(uTime * 4.7 + wp.x * 1.9 - wp.y * 1.3 + r3 * 2.0) * 0.22;
          float a0 = mix(0.08, 0.62, r3) + dead * 0.5, bend = mix(0.15, 1.15, r1 * r1), cut = step(0.3, r2), rise = (sin(a0 + bend) - sin(a0)) / bend;
          // what the mower has cut ends at one height, however the blade leans; younger blades and low ones stay under the knife. In a meadow nothing is cut
          float len = mix(mix(0.62, 1.28, r2), cut > 0.5 ? mix(0.78, 0.92, fract(r2 * 9.7)) / max(rise, 0.70) : mix(0.45, 0.80, r2 / 0.3), 1.0 - s.mead); if (dead > 0.5) len = min(len, 0.72); /* the dead lie short in the thatch */ vTfK = cut * step(0.45, fract(r2 * 31.0)) * (1.0 - s.mead) * (1.0 - dead);
          vec3 o, bn, bs; vec2 buv; turfBlade(position.xy, hh * len * (1.0 + 0.25 * dead) * on, a0, bend + gust * 0.10, aB.z + aOff.z * 6.283,
            mix(0.0013, 0.0021, r3) * mix(1.0, 1.35, s.fes) * mix(1.0, 0.62, fes * (1.0 - s.fes)), cut, strip, normalize(uCam.xz - wp + 1e-4), dist * uPx * ${lv ? '0.75' : '0.55'}, ${lv ? '0.6' : '0.25'}, o, bn, bs, buv);
          o.xz += (vec2(s.lay.x, -s.lay.y) * 0.75 + vec2(0.9, 0.35) * gust * 0.12) * hh * on * t * t;
          vec3 transformed = vec3(wp.x, y0 - 0.003, wp.y) + o; if (on < 0.02) transformed = vec3(wp.x, -900.0, wp.y);
          vTfN = bn; vTfS = bs; vTfUv = buv; vTfT = o.y / max(hh, 0.02); vTfC = s.tint * mix(turfVary(r3, r1) * vec3(1.34, 1.20, 1.10), vec3(1.0), 0.75 * far) /* green blades alone are darker than the canopy mean, which has thatch in it */;`);
      face(sh, false);
    });
    fields.push(inner = { uC, size, fwd: size * 0.36, cells, uC1: inn?.uC });
  }
  for (const [kind, [size, dens, share]] of Object.entries(ACCENTS[q] || ACCENTS.high)) {
    const g = turfAccent(kind, rng), geo = new THREE.InstancedBufferGeometry(), uC = { value: new THREE.Vector2() }, own = kind === 'bloom' || kind === 'clock' || kind === 'leaves', lf = kind === 'leaves';
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.normal, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); const cells = scatter(geo, size, dens);
    add(geo, 'turf' + kind + q, (sh) => {
      groundUniforms(sh); Object.assign(sh.uniforms, { uC, uC1: uC, uCam, uPx, uFall });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', HEAD + '\nuniform vec3 uTfMean; uniform sampler2D uFall;')
        .replace('#include <begin_vertex>', PLACE(size, null).replace('WPADD', '') + `
          float h = aOff.z * 44.0, c = cos(h), sn = sin(h), on = step(fract(aOff.z * 57.0), (${share}) * fade * ${lf ? 'step(0.12, sH) * step(1.0, sS) * (1.0 - 0.7 * s.wood)' : 'smoothstep(0.05, 0.25, s.live) * step(0.09, sH) * step(0.05, sS) /* never out over the kerb */ * (1.0 - 0.8 * s.mead)'}); mat2 R = mat2(c, sn, -sn, c);
          vec3 transformed = position * (0.8 + 0.45 * fract(aOff.z * 13.0)); transformed.xz = R * transformed.xz; ${lf ? 'transformed.y = position.y - 0.05 + 0.040 * min(s.hgt, 1.3) * (1.0 - s.bare) + 0.006;' : ''} vec3 nn = normal; nn.xz = R * nn.xz; vTfT = ${lf ? '1.0' : `transformed.y / ${TURF.height.toFixed(3)} + 0.12`}; transformed += vec3(wp.x, y0, wp.y);
          if (on < 0.5) transformed = vec3(wp.x, -900.0, wp.y); vTfK = 0.0; vTfN = nn; vTfS = vec3(c, 0.0, sn); vTfUv = uv; vTfC = ${own ? 'uTfMean' : kind === 'seed' ? 'uTfMean * 0.6' : kind === 'clover' ? 'mix(uTfMean, s.tint, 0.6) * vec3(0.96, 0.88, 0.66)' : 'mix(uTfMean, s.tint, 0.6)'} * (0.75 + 0.5 * fract(aOff.z * 31.0));`);
      face(sh, true);
    });
    fields.push({ uC, size, fwd: size * 0.32, cells });
  }
  group.name = 'turf'; scene.add(group); const d = new THREE.Vector3(), frustum = new THREE.Frustum(), M = new THREE.Matrix4(), high = (x, y) => maps.h(x, y);
  return { mesh: group, update(camera) {
    const c = camera.position; uCam.value.copy(c); uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight; camera.getWorldDirection(d); const l = Math.hypot(d.x, d.z) || 1;
    for (const f of fields) f.uC.value.set(c.x + d.x / l * f.fwd, c.z + d.z / l * f.fwd); // the fields lie ahead of the eye, where the blades are seen
    group.visible = c.y - maps.h(c.x, -c.z) < 40; if (!group.visible) return;
    camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const f of fields) f.cells.see(frustum.planes, f.uC.value, f.uC1?.value, high);
  } };
}
