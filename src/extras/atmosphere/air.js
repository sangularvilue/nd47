// What hangs in the air: dust, pollen and gnats that light up against the sun, drifting gossamer, grill haze, kitchen steam and lake mist.
// Every effect is one instanced draw animated in the vertex shader. They sit on layer 2, so the lake mirrors skip them.
import * as THREE from 'three';
import { mulberry, inPoly, obb } from '../../geo.js';
import { TER } from '../../terrain.js';

export const AIR_LAYER = 2;
const PARS = `#include <common>
  #include <packing>
  #include <logdepthbuf_pars_vertex>
  uniform float uTime, uPx; uniform vec3 uSun; uniform vec2 uWind; uniform sampler2D uTerr, uShadow; uniform vec4 uTB; uniform mat4 uShadowM; uniform float uHasShadow;
  float ground(vec2 xz) { return texture2D(uTerr, (vec2(xz.x, -xz.y) - uTB.xy) / uTB.zw).r; }
  float hg(float mu, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5); }
  // 1 in sunlight: looks the point up in the first shadow cascade, so specks shine only inside real shafts of light
  float sunAt(vec3 p) { if (uHasShadow < 0.5) return 1.0; vec4 s = uShadowM * vec4(p, 1.0); s.xyz /= s.w; if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0; return step(s.z - 0.0002, unpackRGBAToDepth(texture2D(uShadow, s.xy))); }`;
const FRAG = `#include <common>
  #include <logdepthbuf_pars_fragment>
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }`;
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function airUniforms(ctx, clock, G) {
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const u = { uTime: clock, uPx: { value: 1 }, uSun: { value: ctx.sunDir.clone().normalize() }, uWind: G.wind, uTerr: G.terr, uTB: G.terrB, uShadow: { value: white }, uShadowM: { value: new THREE.Matrix4() }, uHasShadow: { value: 0 } };
  let light = null; const size = new THREE.Vector2();
  return { u, update() {
    ctx.renderer.getDrawingBufferSize(size); u.uPx.value = size.y;
    if (!light) ctx.scene.traverse((o) => { if (!light && o.isDirectionalLight && o.castShadow) light = o; });
    const t = light?.shadow?.map?.texture; u.uHasShadow.value = t ? 1 : 0; if (t) { u.uShadow.value = t; u.uShadowM.value = light.shadow.matrix; }
  } };
}
function sprites(ctx, U, name, attrs, vert, frag, { blending = THREE.NormalBlending, order = 7, geo = new THREE.PlaneGeometry(1, 1), extra = {} } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', geo.attributes.position); g.setAttribute('uv', geo.attributes.uv);
  let n = 0, dec = ''; for (const [k, a, s] of attrs) { g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); n = a.length / s; dec += `attribute ${s > 1 ? 'vec' + s : 'float'} ${k};`; } g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, uniforms: { ...U, ...extra }, vertexShader: PARS + dec + vert, fragmentShader: FRAG + frag }));
  m.frustumCulled = false; m.renderOrder = order; m.layers.set(AIR_LAYER); ctx.scene.add(m); return m;
}
const END = `gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
  }`;

// Dust and pollen in a box around the camera (kind < 0.8); gnats in loose dancing columns fixed to the ground (the rest).
export function buildMotes(ctx, U, count) {
  const rng = mulberry(71), a = new Float32Array(count * 4), k = new Float32Array(count * 2); for (let i = 0; i < count; i++) { a.set([rng(), rng(), rng(), rng()], i * 4); k.set([rng(), i / count], i * 2); }
  return sprites(ctx, U, 'motes', [['aS', a, 4], ['aK', k, 2]], `
    varying vec2 vU; varying vec3 vC; varying float vA, vSoft;
    void main() {
      float t = uTime; vec3 p; float mm, gnat = step(0.8, aK.x), gain = 1.0;
      if (gnat < 0.5) {
        vec3 B = vec3(15.0, 6.0, 15.0), c = cameraPosition - B * 0.5, v = vec3(uWind.x, 0.05, uWind.y) * (0.16 + 0.2 * aS.w);
        vec3 q = aS.xyz * B + v * t + vec3(sin(t * 0.31 + aS.x * 40.0), 0.6 * sin(t * 0.23 + aS.y * 50.0), cos(t * 0.27 + aS.z * 40.0)) * 0.45 + 0.06 * sin(t * vec3(1.7, 1.3, 1.9) + aS.wxy * 60.0);
        p = c + mod(q - c, B); vec3 e = abs(p - cameraPosition) / (B * 0.5); gain = 1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)));
        mm = aS.w > 0.94 ? 0.0075 : 0.0012 + 0.0022 * aS.w * aS.w;                         // a few drifting seed heads among the dust
      } else {
        float C = 9.0; vec2 cell = floor(cameraPosition.xz / C + 0.5) + floor(vec2(aS.x, aS.y) * 4.0) - 1.5; float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), h1 = fract(h * 91.7), h3 = fract(h * 531.3);
        vec2 o = (cell + vec2(h, h1) * 0.8) * C; gain = step(h3, 0.45);
        vec3 r = vec3(sin(t * (1.9 + aS.z * 2.3) + aS.w * 40.0) + 0.5 * sin(t * (5.1 + aS.w * 2.0) + aS.z * 60.0), sin(t * (2.6 + aS.w * 2.0) + aS.z * 90.0) + 0.6 * sin(t * 6.3 + aS.w * 70.0), cos(t * (2.2 + aS.w * 2.1) + aS.z * 30.0) + 0.5 * cos(t * (4.7 + aS.z * 2.0) + aS.w * 50.0));
        p = vec3(o.x, 0.0, o.y) + r * vec3(0.42, 0.55, 0.42); p.y += ground(o) + 1.9 + h1 * 1.4 + 0.25 * sin(t * 0.5 + h * 30.0); mm = 0.0035; gain *= 1.0 - smoothstep(12.0, 18.0, distance(p, cameraPosition));
      }
      vec3 dir = normalize(p - cameraPosition); float mu = dot(dir, uSun), ph = 0.03 + 1.25 * pow(max(mu, 0.0), 10.0) + 0.5 * pow(max(mu, 0.0), 60.0);
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); float z = max(0.05, -mvPosition.z), px = projectionMatrix[1][1] * uPx * 0.5 / z;
      float blur = 0.0045 * smoothstep(1.6, 0.35, z) * z, want = mm + blur, d = max(want, 1.5 / px);                       // specks near the lens go out of focus
      gain *= ph * min(1.0, (mm * mm * 2.4) / (d * d) + 0.02) * smoothstep(0.25, 0.6, z); vSoft = smoothstep(0.0, 0.004, blur);
      if (gain > 0.004) gain *= sunAt(p); vA = gain; vC = gnat > 0.5 ? vec3(1.0, 0.78, 0.45) : mix(vec3(1.0, 0.8, 0.52), vec3(1.0, 0.92, 0.78), aS.z); vU = uv * 2.0 - 1.0;
      mvPosition.xy += position.xy * d * 1.6 * step(0.004, gain); ${END}`, `
    varying vec2 vU; varying vec3 vC; varying float vA, vSoft;
    void main() {
      #include <logdepthbuf_fragment>
      float r = length(vU), d = mix(exp(-r * r * 3.5) * (1.0 - smoothstep(0.8, 1.0, r)), smoothstep(1.0, 0.82, r) * (0.55 + 0.45 * smoothstep(0.4, 0.95, r)), vSoft); gl_FragColor = vec4(vC * 9.0 * vA * d, 1.0);${TAIL}}`, { blending: THREE.AdditiveBlending, order: 9 });
}

// Gossamer: threads of spider silk sailing past, seen only where a stretch of thread catches the sun
export function buildSilk(ctx, U, count) {
  const rng = mulberry(17), a = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) a[i] = rng();
  return sprites(ctx, U, 'gossamer', [['aS', a, 4]], `
    varying float vA, vE, vL;
    vec3 thread(float u, vec3 o, float L, float t) { vec3 d = normalize(vec3(uWind.x + 0.8 * (aS.x - 0.5), 0.12 * sin(aS.y * 9.0 + t * 0.3), uWind.y + 0.8 * (aS.z - 0.5))); vec3 p = o + d * (u - 0.5) * L; p.y += sin(u * 5.0 + t * 0.9 + aS.x * 9.0) * 0.09 * L - (u - 0.5) * (u - 0.5) * 0.35 * L; p.x += sin(u * 7.0 - t * 1.1 + aS.y * 20.0) * 0.05 * L; p.z += cos(u * 4.0 + t * 0.8 + aS.w * 20.0) * 0.07 * L; return p; }
    void main() {
      float t = uTime, L = 0.35 + 1.0 * aS.w, u = position.y + 0.5; vec3 B = vec3(18.0, 5.0, 18.0), c = cameraPosition - B * 0.5 + vec3(0.0, 0.5, 0.0), q = aS.xyz * B + vec3(uWind.x, 0.06 * sin(t * 0.2 + aS.w * 20.0), uWind.y) * t * (0.35 + 0.25 * aS.w), o = c + mod(q - c, B);
      vec3 p = thread(u, o, L, t), p2 = thread(u + 0.02, o, L, t), T = normalize(p2 - p), V = normalize(p - cameraPosition); vec3 e = abs(o - cameraPosition) / (B * 0.5);
      float mu = max(dot(V, uSun), 0.0), glint = pow(max(0.0, 1.0 - abs(dot(normalize(uSun - V), T)) * 2.2), 5.0);
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); vec2 s = normalize((viewMatrix * vec4(T, 0.0)).xy + 1e-5); float z = max(0.1, -mvPosition.z), px = projectionMatrix[1][1] * uPx * 0.5 / z;
      vA = glint * (0.12 + 1.4 * pow(mu, 5.0)) * (1.0 - smoothstep(0.7, 1.0, max(e.x, e.z))) * smoothstep(0.6, 1.4, z) * min(1.0, 3.0 / z) * sunAt(p) * smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.85, u); vE = position.x * 2.0; vL = u * 9.0 + aS.x * 50.0 - t * 1.4;
      mvPosition.xy += vec2(-s.y, s.x) * position.x * 2.6 / px; ${END}`, `
    varying float vA, vE, vL;
    void main() {
      #include <logdepthbuf_fragment>
      float k = smoothstep(0.3, 0.85, vn(vec2(vL, 1.0))); gl_FragColor = vec4(vec3(1.0, 0.9, 0.74) * 1.5 * vA * k * exp(-vE * vE * 3.0), 1.0);${TAIL}}`, { blending: THREE.AdditiveBlending, order: 9, geo: new THREE.PlaneGeometry(1, 1, 1, 22) });
}

// Soft puffs for smoke and steam. aS: x, y, z, phase. aT: size, rise, drift, kind (0 grill plume, 1 lot haze, 2 steam)
export function buildPuffs(ctx, U, list) {
  if (!list.length) return null; const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); list.forEach((p, i) => { a.set(p.slice(0, 4), i * 4); b.set(p.slice(4, 8), i * 4); });
  return sprites(ctx, U, 'puffs', [['aS', a, 4], ['aT', b, 4]], `
    varying vec2 vU; varying vec4 vC; varying float vR;
    void main() {
      float n = fract(aS.w * 7.13 + aS.x * 0.37), haze = step(0.5, aT.w) * step(aT.w, 1.5), rate = haze > 0.5 ? 0.022 : aT.w > 1.5 ? 0.17 : 0.075, t = fract(uTime * rate + aS.w), gust = 0.8 + 0.35 * sin(uTime * 0.37 + aS.x * 0.05);
      vec3 p = aS.xyz; p.y += aT.y * t * (1.0 - 0.3 * t); float travel = haze > 0.5 ? t - 0.5 : t * t; p.xz += uWind * aT.z * travel * gust + vec2(sin(t * 5.0 + n * 6.0), cos(t * 4.0 + n * 9.0)) * 0.12 * aT.x * t; float s = aT.x * (haze > 0.5 ? 0.8 + 0.4 * t : 0.22 + 1.1 * sqrt(t));
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); float z = -mvPosition.z; vec3 V = normalize(p - cameraPosition); float mu = max(dot(V, uSun), 0.0);
      float A = haze > 0.5 ? 0.085 * smoothstep(0.0, 0.25, t) * smoothstep(1.0, 0.7, t) : aT.w > 1.5 ? 0.3 * smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.7) : 0.13 * smoothstep(0.0, 0.2, t) * pow(1.0 - t, 1.3);
      A *= smoothstep(s * 0.35, s * 1.1, z) * (1.0 - smoothstep(420.0, 650.0, z)); vec3 body = aT.w > 1.5 ? vec3(1.05, 1.06, 1.1) : vec3(0.5, 0.56, 0.68);
      vC = vec4(body + vec3(1.0, 0.68, 0.38) * (0.25 + 2.6 * pow(mu, 5.0)) * (0.35 + 0.65 * sunAt(p)), A); vU = uv; vR = n;
      float r = n * 6.28 + t * (n - 0.5) * 2.0; vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; if (haze > 0.5) q = position.xy * vec2(1.0, 0.42); mvPosition.xy += q * s * step(0.001, A); ${END}`, `
    varying vec2 vU; varying vec4 vC; varying float vR;
    void main() {
      #include <logdepthbuf_fragment>
      vec2 q = vU * 2.0 - 1.0; float d = max(0.0, 1.0 - length(q)), k = vn(vU * 3.0 + vR * 50.0) * 0.55 + vn(vU * 7.0 + vR * 90.0) * 0.3 + vn(vU * 15.0 + vR * 20.0) * 0.15; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.0, 0.75, d) * smoothstep(0.15, 0.85, k + d * 0.45));${TAIL}}`, { order: 8 });
}
// Where the smoke and steam start: every tailgate lot by the stadium, and lidar-surveyed roof units of the dining halls and LaFortune
export function puffSources(data, stadium, lite, mul = 1) {
  const rng = mulberry(33), out = [], lots = data.areas.filter((a) => a.t === 'parking').map((a) => ({ a, b: obb(a.o) })).filter((l) => l.b && l.b.A > 1500 && Math.hypot(l.b.c[0] - stadium[0], l.b.c[1] - stadium[1]) < 480);
  for (const { a, b } of lots) {
    const area = b.hu * b.hv * 4, nh = Math.min(16, Math.round(area / 1500 * mul)), np = lite ? 0 : Math.min(6, Math.round(area / 3500 * mul)); let tries = 0;
    const pick = () => { for (; tries < 4000;) { tries++; const u = (rng() * 2 - 1) * b.hu, v = (rng() * 2 - 1) * b.hv, p = [b.c[0] + b.u[0] * u + b.v[0] * v, b.c[1] + b.u[1] * u + b.v[1] * v]; if (inPoly(p, a.o, a.hl)) return p; } return null; };
    for (let i = 0; i < nh; i++) { const p = pick(); if (p) out.push([p[0], TER.h(p[0], p[1]) + 3.2 + rng() * 2.2, -p[1], rng(), 13 + rng() * 9, 1.4, 26, 1]); }
    for (let i = 0; i < np; i++) { const p = pick(), k0 = rng(); if (p) for (let k = 0; k < 7; k++) out.push([p[0], TER.h(p[0], p[1]) + 2.3, -p[1], k0 + k / 7, 3.4, 7.5, 9, 0]); } // the part of a plume above head height
  }
  for (const id of [76245835, 152170412, 16135449]) { const b = data.buildings.find((q) => q.id === id); if (!b?.m) continue; let k = 0;
    for (const m of b.m.filter((q) => q[2] * q[3] < 70 && q[5] > 5).sort((p, q) => q[5] - p[5])) { if (k++ >= 2) break; for (let j = 0; j < (lite ? 6 : 12); j++) out.push([m[0], (b.g - 223) + m[5] + m[7] + 0.1, -m[1], j / 12 * (lite ? 2 : 1) + k * 0.31, 2.2, 5.2, 5.5, 2]); } }
  return out;
}

// Mist lying on the water: low, wide veils that fade out at the surface, at the top, near the eye and when seen from above
export function buildMist(ctx, U, lakes, per) {
  const rng = mulberry(9), a = [], b = []; for (const w of lakes) { let k = 0, n = 0; while (k < per && n++ < per * 30) { const p = [w.bb[0] + rng() * (w.bb[2] - w.bb[0]), w.bb[1] + rng() * (w.bb[3] - w.bb[1])]; const d = w.shore(p[0], p[1]); if (d < 14) continue; k++; a.push(p[0], w.level, -p[1], rng()); b.push(Math.min(60, Math.max(18, d * 1.5)) * (0.7 + rng() * 0.5), 1.0 + rng() * 1.5); } }
  return sprites(ctx, U, 'mist', [['aS', new Float32Array(a), 4], ['aT', new Float32Array(b), 2]], `
    varying vec2 vU; varying vec4 vC; varying float vR;
    void main() {
      float n = aS.w; vec3 p = aS.xyz; p.xz += uWind * 5.0 * sin(uTime * 0.03 + n * 40.0); vec3 V = p - cameraPosition; float D = length(V.xz); vec2 r = vec2(V.z, -V.x) / max(D, 0.1); float mu = max(dot(normalize(V), uSun), 0.0), up = (cameraPosition.y - p.y) / max(D, 1.0);
      p.xz -= r * position.x * aT.x; p.y += (position.y + 0.5) * aT.y + 0.03; vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      float A = (0.1 + 0.06 * sin(uTime * 0.05 + n * 60.0)) * smoothstep(16.0, 45.0, D) * (1.0 - smoothstep(500.0, 900.0, D)) * (1.0 - smoothstep(0.1, 0.32, up)); vC = vec4(vec3(0.72, 0.78, 0.88) + vec3(1.0, 0.7, 0.42) * (0.18 + 1.9 * pow(mu, 6.0)), A); vU = uv; vR = n; ${END}`, `
    varying vec2 vU; varying vec4 vC; varying float vR; uniform float uTime;
    void main() {
      #include <logdepthbuf_fragment>
      float k = vn(vec2(vU.x * 6.0 + uTime * 0.03, vU.y * 1.6 - uTime * 0.02) + vR * 80.0) * 0.6 + vn(vec2(vU.x * 15.0 - uTime * 0.04, vU.y * 3.0) + vR * 40.0) * 0.4, top = 0.35 + 0.6 * vn(vec2(vU.x * 4.0 + uTime * 0.02, vR * 30.0)); gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.0, 0.3, vU.x) * smoothstep(1.0, 0.7, vU.x) * smoothstep(0.0, 0.12, vU.y) * smoothstep(top, top * 0.25, vU.y) * smoothstep(0.2, 0.75, k));${TAIL}}`, { order: 5 });
}
