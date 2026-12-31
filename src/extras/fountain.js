// The Clarke Memorial Fountain on Fieldhouse Mall: four gates of two limestone posts and a lintel round a shallow pool of black granite, a jet in every gate and one over a granite ball.
// Pages looked at (nothing of them is copied or shipped): magazine.nd.edu/stories/a-clean-slate, clonehenge.com on Notre Dame, m.nd.edu history tour stop 14 (each gate to a quarter of the sky, a jet between its posts, one on the ball; the weight of a post).
// Assumed: every length below but the height over all (20 feet) and the outline of the pool (map); posts of 18 t come to 1.15 x 1.3 x 5 m. Ball, height of the middle jet, floodlights: by eye or guessed. The words stand on the outer faces of the lintels (tour text: the wars on three, the Latin on the fourth, on the front-facing sides); which gate looks which way, and the shape of the letters, are not in a source.
// A phone keeps the simple one in src/landmarks.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { limestone, patch } from '../materials.js';
import { waterSurface } from '../water.js';
import { granite } from './statues.js';
import { mulberry } from '../geo.js';
import { forms } from '../instances.js';

const POST = { w: 1.15, d: 1.3, top: 4.95, foot: -0.7 }, GAP = 1.05, OUT = 3.45, LINTEL = { l: 2.5, h: 0.76, d: 1.02, y: 4.86 }, RIM = 0.46, WET = -0.018, BOX = { w: 0.95, d: 0.66, h: 0.42 }, BALL = { r: 0.8, y: 0.5 }, G = 9.8;
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t, e = (a, b, c) => h3(i + a, j + b, k + c); return L(L(L(e(0, 0, 0), e(1, 0, 0), u), L(e(0, 1, 0), e(1, 1, 0), u), v), L(L(e(0, 0, 1), e(1, 0, 1), u), L(e(0, 1, 1), e(1, 1, 1), u), v), w); };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// how far a split face stands out: broad shells with sharp edges between them, then chips
const split = (a, b, s) => { const A = a + n3(a * 1.3, b * 1.3, s) * 0.5, shell = Math.abs(n3(A * 1.5, b * 0.8, s + 9) - 0.5) * 2, chip = n3(A * 5.2, b * 3.4, s + 21), fine = n3(a * 13, b * 10, s + 40); const ledge = n3(a * 0.9 + 5, b * 2.6, s + 60), cut = Math.floor(ledge * 5) / 5 + ss(0.75, 1, (ledge * 5) % 1) / 5; return (shell * 0.07 + cut * 0.13 + chip * 0.07 + fine * 0.035) - 0.14; };

// a block with split and sawn faces. rough: which of the faces +x -x +y -y +z -z are split; wet(x, y, z, face) 0..1. Attribute aSt: wet, sawn, a number of its own
function block(w, h, d, seed, rough, step, wet, panel = -1) {
  const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / step), Math.ceil(h / step), Math.ceil(d / step)), p = g.attributes.position, n = g.attributes.normal, st = new Float32Array(p.count * 3), H = [w / 2, h / 2, d / 2], e = 1e-4;
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], N = [n.getX(i), n.getY(i), n.getZ(i)], f = N.findIndex((v) => Math.abs(v) > 0.5), face = f * 2 + (N[f] < 0 ? 1 : 0), o = [0, 0, 0];
    for (let k = 0; k < 6; k++) { const a = k >> 1, sg = k % 2 ? -1 : 1; if (sg * q[a] < H[a] - e) continue; const u = q[(a + 1) % 3], v = q[(a + 2) % 3], U = a === 1 ? u : a === 0 ? v : u, V = a === 1 ? v : a === 0 ? u : v; // V runs upright on the four sides
      const near = Math.min(H[(a + 1) % 3] - Math.abs(u), H[(a + 2) % 3] - Math.abs(v)), bite = (1 - ss(0, 0.13, near)) * ss(0.5, 0.8, n3(U * 4 + 7, V * 3.1, seed + k)) * 0.05;
      o[a] += sg * (rough[k] ? split(U, V, seed + k * 17) : -bite * 0.7 - 0.004 * n3(U * 6, V * 6, seed) - (k === panel && near > 0.1 ? 0.028 : 0)); }
    p.setXYZ(i, q[0] + o[0], q[1] + o[1], q[2] + o[2]); st.set([wet ? wet(...q, face) : 0, rough[face] ? 0 : 1, h3(seed, 3, 1)], i * 3);
  }
  g.setAttribute('aSt', new THREE.BufferAttribute(st, 3)); g.setAttribute('aCut', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

// the words, cut into the stone: one row of the picture a gate. Plain letters drawn here
const WORDS = ['PRO PATRIA ET PACE', 'WORLD WAR II', 'KOREA', 'VIETNAM'];
function carving() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 78px Georgia, "Times New Roman", serif';
  WORDS.forEach((w, i) => { if ('letterSpacing' in x) x.letterSpacing = '8px'; const l = x.measureText(w).width, k = Math.min(1, 740 / l); x.save(); x.translate(512, i * 128 + 66); x.scale(k, Math.sqrt(k)); x.fillText(w, 0, 0); x.restore(); }); // clear of the split edges at both ends
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}

function stone() {
  const cut = carving();
  return patch(limestone(new THREE.MeshStandardMaterial({ color: 0x9a958b, roughness: 0.9 })), 'clarke', (sh) => { sh.uniforms.uCut = { value: cut };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSt; attribute vec3 aCut; varying vec3 vCut; varying vec3 vSt; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSt = aSt; vCut = aCut; vUp = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt; varying vec3 vCut; uniform sampler2D uCut; varying float vUp; float ckW = 0.0, ckB = 0.0, ckH = 0.0;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 q = mod(vLsP, 512.0); float dL = length(vLsP - cameraPosition), px = length(fwidth(vLsP)), nr = 1.0 - smoothstep(0.004, 0.014, px);
        float run = lsN(vec3(q.x * 5.0, q.y * 0.35 + vSt.z * 9.0, q.z * 5.0)), run2 = lsN(vec3(q.x * 14.0, q.y * 0.8, q.z * 14.0)), big = lsN(q * 0.7 + vSt.z * 20.0);
        diffuseColor.rgb *= mix(0.86, 1.08, vSt.z) * mix(vec3(0.94, 0.95, 0.97), vec3(1.05, 1.0, 0.92), big);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.90, 0.74, 0.56), smoothstep(0.5, 0.85, run) * 0.5 * (0.4 + 0.6 * vSt.y)); /* rust brown runs */
        diffuseColor.rgb *= 1.0 - 0.30 * smoothstep(0.55, 0.9, run2) * smoothstep(1.5, 5.0, vUp); /* soot from the top */
        float saw = sin(q.y * 196.0 + lsN(vec3(q.x * 3.0, q.y * 2.0, q.z * 3.0)) * 5.0) * smoothstep(0.35, 0.6, lsN(vec3(q.x * 30.0, q.y * 60.0, q.z * 30.0))); ckB = saw * vSt.y * nr;
        diffuseColor.rgb *= 1.0 + ckB * 0.13; ckH = (1.0 - vSt.y) * (lsN(q * vec3(8.0, 5.0, 8.0)) * 0.05 + lsN(q * vec3(21.0, 15.0, 21.0)) * 0.022 + nr * lsN(q * 55.0) * 0.007) + vSt.y * nr * (lsN(q * vec3(40.0, 90.0, 40.0)) * 0.0035 + lsN(q * 9.0) * 0.006); diffuseColor.rgb *= 1.0 - (1.0 - vSt.y) * 0.32 * smoothstep(0.5, 0.2, lsN(q * vec3(8.0, 5.0, 8.0)) * 0.6 + lsN(q * vec3(21.0, 15.0, 21.0)) * 0.4);
        if (vCut.z > 0.5) { float cu = texture2D(uCut, vCut.xy).r, ov = texture2D(uCut, vCut.xy + vec2(0.0, 0.0075)).r; diffuseColor.rgb *= 1.0 - cu * (0.44 + 0.22 * (1.0 - ov)); } /* the upper edge of a cut throws its shadow into it */
        ckW = smoothstep(0.42, 0.62, vSt.x + (run - 0.5) * 0.5 + (run2 - 0.5) * 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.40, 0.375, 0.32), ckW); roughnessFactor = mix(roughnessFactor, 0.16 + 0.2 * run2, ckW * 0.9); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * ckB * 0.16 * (1.0 - ckW * 0.6));\n { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(ckH) * r1 + dFdy(ckH) * r2); normal = normalize(abs(dt) * normal - gr * (0.9 - 0.65 * ckW)); }');
  });
}

// water in the air: every sprite flies its own arc for ever; quads that face the eye and are as long as the drop moves while the shutter is open
function spray(list, uT, sun) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal); g.instanceCount = list.length;
  const o = new Float32Array(list.length * 4), v = new Float32Array(list.length * 4), s = new Float32Array(list.length * 4); list.forEach((p, i) => { o.set([...p.o, p.ph], i * 4); v.set([...p.v, p.T], i * 4); s.set([p.w, p.a, p.soft, p.g ?? 1], i * 4); });
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(v, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfeaf2, emissiveIntensity: 0.45, roughness: 1, transparent: true, depthWrite: false }), 'clarkeSpray', (sh) => {
    sh.uniforms.uCk = uT; sh.uniforms.uSunN = { value: sun };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO, aV, aS; uniform float uCk; uniform vec3 uSunN; varying vec4 vSp; varying float vSd;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(uSunN * 0.9 + vec3(0.0, 0.45, 0.0));')
      .replace('#include <begin_vertex>', `float n0 = floor(uCk / aV.w + aO.w), t0 = fract(uCk / aV.w + aO.w), tt = t0 * aV.w; vec3 wob = (fract(sin(vec3(12.99, 78.23, 37.72) * (n0 + aO.w * 91.0 + aO.x)) * 43758.5) - 0.5) * 0.16;
        vec3 vel = aV.xyz + wob * vec3(1.0, 0.35, 1.0), c0 = aO.xyz + vel * tt; c0.y -= 4.9 * aS.w * tt * tt; vel.y -= 9.8 * aS.w * tt;
        vec3 toE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - c0; float dE = length(toE); toE /= max(dE, 0.001); float sp = length(vel); vec3 dir = vel / max(sp, 0.01), sd = cross(dir, toE); float sl = length(sd); sd = sl > 0.02 ? sd / sl : normalize(cross(vec3(0.0, 1.0, 0.0), toE)); vec3 up = cross(toE, sd);
        float w0 = aS.x * (aS.z > 0.5 ? 0.6 + 0.9 * t0 : 1.0), w1 = max(w0, dE * 0.0010), ln = max(w1, sp * sl * (aS.z > 0.5 ? 0.045 : 0.016) + w0);
        vSp = vec4(position.xy * 2.0, aS.y * w0 / w1 * smoothstep(0.0, 0.03, t0) * (1.0 - smoothstep(0.93, 1.0, t0)) * smoothstep(0.25, 0.8, dE), aS.z); vSd = aO.w * 57.0 + n0;
        vec3 transformed = c0 + sd * position.x * w1 + up * position.y * ln;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSp; varying float vSd; float ckH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ckN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ckH(i), ckH(i + vec2(1, 0)), f.x), mix(ckH(i + vec2(0, 1)), ckH(i + vec2(1, 1)), f.x), f.y); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float r = dot(vSp.xy, vSp.xy), a = 1.0 - smoothstep(0.15, 1.0, r); if (vSp.w > 0.5) a *= vSp.w > 1.5 ? 1.0 : smoothstep(0.25, 0.75, ckN(vSp.xy * vec2(3.0, 5.0) + vSd) * 0.5 + ckN(vSp.xy * vec2(7.0, 14.0) - vSd) * 0.5); diffuseColor.a = a * vSp.z; if (diffuseColor.a < 0.004) discard; }`);
  });
  const o3 = new THREE.Mesh(g, m); o3.frustumCulled = false; o3.receiveShadow = true; o3.renderOrder = 4; return o3;
}

// sheets that run down the ball and off the blocks, and the foam on the pool. uv: metres round, metres along the flow; aK: 0 sheet, 1 foam
function film(g, uT, foam, sources = []) {
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xeef3f4, roughness: foam ? 0.6 : 0.22, transparent: true, depthWrite: false, side: foam ? THREE.FrontSide : THREE.DoubleSide }), foam ? 'clarkeFoam' : 'clarkeFilm', (sh) => {
    sh.uniforms.uCk = uT; sh.uniforms.uSrc = { value: sources };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCk; varying float vThin;\n').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCk = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCk; uniform float uCk; uniform vec3 uSrc[' + Math.max(1, sources.length) + ']; float ckH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ckN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ckH(i), ckH(i + vec2(1, 0)), f.x), mix(ckH(i + vec2(0, 1)), ckH(i + vec2(1, 1)), f.x), f.y); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (foam ? `{ float A = 0.0; for (int i = 0; i < ${sources.length}; i++) { vec2 d = vCk - uSrc[i].xy; float l = length(d); if (l > 3.2) continue; vec2 u = d / max(l, 0.05); vec2 q = d - u * uCk * 0.0; float an = atan(d.y, d.x) * 3.0, w = l * 5.0 - uCk * 1.6;
          float n = ckN(vec2(an * 2.0, w)) * 0.45 + ckN(vCk * 9.0 - u * uCk * 0.9) * 0.35 + ckN(vCk * 26.0 - u * uCk * 1.6) * 0.2, k = 1.0 - smoothstep(uSrc[i].z * 0.5, uSrc[i].z * 2.1, l); A = max(A, smoothstep(0.72 - k * 0.6, 0.92 - k * 0.5, n) * k); }
          diffuseColor.a = A * 0.85; if (A < 0.01) discard; }`
        : `{ float f = vCk.y * 2.2 - uCk * (1.6 + vCk.y * 1.2), n = ckN(vec2(vCk.x * 26.0, f * 2.0)) * 0.5 + ckN(vec2(vCk.x * 70.0, f * 5.0)) * 0.3 + ckN(vec2(vCk.x * 9.0, f)) * 0.2; diffuseColor.a = 0.10 + 0.8 * smoothstep(0.42, 0.72, n); }`));
  });
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = foam ? 2 : 3; return o;
}

export async function build(ctx) {
  const { scene, data, TER, lite, sunDir, quality } = ctx, a = data.areas.find((q) => q.n === 'Clark Memorial Fountain'); if (lite || !a) return null;
  const R = a.o, mid = R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length], [0, 0]), long = [R[2][0] - R[1][0], R[2][1] - R[1][1]]; let t = Math.atan2(long[1], long[0]); while (t > Math.PI / 4) t -= Math.PI / 2; while (t < -Math.PI / 4) t += Math.PI / 2;
  const c = Math.cos(t), s = Math.sin(t), L = (p) => { const x = p[0] - mid[0], y = p[1] - mid[1]; return [x * c + y * s, -x * s + y * c]; }, P = (x, y) => [mid[0] + x * c - y * s, mid[1] + x * s + y * c]; // plan <-> own axes, x along the pool
  const loc = R.map(L), X0 = Math.min(...loc.map((p) => p[0])), X1 = Math.max(...loc.map((p) => p[0])), Y0 = Math.min(...loc.map((p) => p[1])), Y1 = Math.max(...loc.map((p) => p[1])), ring = (o) => [P(X0 - o, Y0 - o), P(X1 + o, Y0 - o), P(X1 + o, Y1 + o), P(X0 - o, Y1 + o)];
  let hi = -1e9; { const q = ring(0.7); for (let i = 0; i < 4; i++) for (let k = 0; k < 12; k++) { const e = q[(i + 1) % 4]; hi = Math.max(hi, TER.h(q[i][0] + (e[0] - q[i][0]) * k / 12, q[i][1] + (e[1] - q[i][1]) * k / 12)); } }
  const root = new THREE.Group(); root.name = 'clarke fountain'; root.position.set(mid[0], hi + RIM, -mid[1]); root.rotation.y = t; scene.add(root); // y = 0: top of the rim
  const uT = { value: 0 }, r = mulberry(1986), add = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };

  // ---- the four gates
  const gates = (step) => { const parts = [], H = POST.top - POST.foot, yc = (POST.top + POST.foot) / 2;
    for (let k = 0; k < 4; k++) { const M = new THREE.Matrix4().makeRotationY(k * Math.PI / 2);
      for (const e of [-1, 1]) { const wet = (x, y, z, f) => { const Y = y + yc, inner = f === (e > 0 ? 1 : 0), arch = inner ? ss(-0.25, 0.35, 4.35 * Math.sqrt(Math.max(0, 1 - (z / 0.66) ** 2)) - Y) : 0, back = f === 5 ? ss(1.9, 0.5, Y) * 0.75 : 0, foot = ss(0.55, 0.1, Y); return Math.max(arch, back, foot, f > 3 && x * -e > 0.35 ? ss(3.4, 1.6, Y) * 0.6 * ss(0.35, 0.57, x * -e) : 0); };
        const g = block(POST.w, H, POST.d, 11 + k * 7 + e * 2, [0, 0, 1, 0, 1, 1], step, wet); g.translate(e * (GAP + POST.w) / 2, yc, OUT); g.applyMatrix4(M); parts.push(g); }
      const l = block(LINTEL.l, LINTEL.h, LINTEL.d, 90 + k * 5, [1, 1, 0, 0, 0, 1], step, (x, y, z, f) => (f === 3 && Math.abs(x) < 0.6 ? 0.55 : 0), 4); { const p = l.attributes.position, n = l.attributes.normal, A = l.attributes.aCut; for (let i = 0; i < p.count; i++) if (p.getZ(i) > LINTEL.d / 2 - 0.12 && n.getZ(i) > 0.5) A.setXYZ(i, p.getX(i) / 2.16 + 0.5, 1 - (k + 0.5 - p.getY(i) / 0.54) / 4, Math.abs(p.getX(i)) < 1.09 && Math.abs(p.getY(i)) < 0.27 ? 1 : 0); }
      l.translate(0, LINTEL.y + LINTEL.h / 2, OUT + 0.04); l.applyMatrix4(M); parts.push(l); }
    return mergeGeometries(parts); };
  { // every split face is modelled only within some 90 m, and in the shadows only of the first cascade; beyond that the same blocks in coarse pieces
    const ball = new THREE.Sphere(), m = stone(), near = add(gates(quality === 'low' ? 0.14 : 0.065), m), far = add(gates(0.3), m); far.name = 'clarke gates far'; forms([near], [far], { x: mid[0], y: hi + RIM + 3, z: -mid[1] }, 6, [104, 0]);
    for (const [o, first] of [[near, true], [far, false]]) o.userData.choose = (cast, i) => (i === 0) === first && cast((o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld))); }

  // ---- the pool: polished black slabs on edge round it, a finger wide joint of shadow between them, water almost to the brim
  { const parts = [], wall = 0.34; const row = (x0, x1, y0, y1, along) => { const len = along ? x1 - x0 : y1 - y0, n = Math.round(len / 1.45), d = len / n; for (let i = 0; i < n; i++) { const g = new RoundedBoxGeometry(along ? d - 0.005 : x1 - x0, 1.5, along ? y1 - y0 : d - 0.005, 1, 0.007); g.translate(along ? x0 + d * (i + 0.5) : (x0 + x1) / 2, -0.75 - r() * 0.0015, -(along ? (y0 + y1) / 2 : y0 + d * (i + 0.5))); parts.push(g); } };
    row(X0 - wall, X1 + wall, Y0 - wall, Y0, true); row(X0 - wall, X1 + wall, Y1, Y1 + wall, true); row(X0 - wall, X0, Y0, Y1, false); row(X1, X1 + wall, Y0, Y1, false);
    for (let k = 0; k < 4; k++) { const g = new RoundedBoxGeometry(BOX.w, BOX.h + 0.5, BOX.d, 1, 0.012); g.translate(0, (BOX.h - 0.5) / 2, OUT); g.rotateY(k * Math.PI / 2); parts.push(g); }
    const ball = new THREE.SphereGeometry(BALL.r, 48, 32).toNonIndexed(); ball.translate(0, BALL.y, 0); for (const g of parts) for (const n of Object.keys(g.attributes)) if (!ball.attributes[n]) g.deleteAttribute(n); parts.push(ball);
    add(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), granite(0x191b1e, { rough: 0.14, grain: 0.55, polish: 1 }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + wall, Y1 - Y0 + wall), new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 1 })); back.rotation.x = -Math.PI / 2; back.position.set((X0 + X1) / 2, -0.12, -(Y0 + Y1) / 2); root.add(back); }
  const jets = [[0, OUT], [OUT, 0], [0, -OUT], [-OUT, 0]].map(([x, y]) => ({ x, y, top: BOX.h, h: 3.75, edge: 0.4 })); jets.push({ x: 0, y: 0, top: BALL.y + BALL.r, h: 2.7, edge: BALL.r * 0.9 });
  const shape = new THREE.ShapeGeometry(new THREE.Shape([[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]].map(([x, y]) => new THREE.Vector2(...P(x, y))))), level = hi + RIM + WET, W = waterSurface(shape, level, { sunDir }, { chop: 0.55, deep: 0x060a0b, bed: false, max: 0.94, near: [mid[0], mid[1], 90], hide: ctx.world?.mirrorHide || [], rings: jets.map((j) => P(j.x, j.y)) }); W.name = 'clarke pool'; scene.add(W);

  // ---- the water
  const list = [], hit = (vy, from, to) => (vy + Math.sqrt(vy * vy + 2 * G * (from - to))) / G;
  for (const j of jets) { const v0 = Math.sqrt(2 * G * j.h), near = (x, z) => Math.hypot(x, z) < j.edge;
    for (let i = 0; i < 2700; i++) { const core = i < 1500, an = r() * 6.283, sp = (core ? 0.17 : 0.34) * Math.sqrt(-Math.log(1 - r() * 0.985)), vy = v0 * (1 - (core ? 0.16 : 0.24) * r() ** 2), vx = Math.cos(an) * sp, vz = Math.sin(an) * sp, T0 = hit(vy, j.top, j.top), T = near(vx * T0, vz * T0) ? T0 : hit(vy, j.top, WET);
      list.push({ o: [j.x + (r() - 0.5) * 0.05, j.top, -j.y + (r() - 0.5) * 0.05], v: [vx, vy, vz], T, ph: r() * 20, w: core ? 0.028 + r() * r() * 0.075 : 0.007 + r() * r() * 0.014, a: core ? 0.42 : 0.95, soft: core ? 1 : 0 }); }
    for (let i = 0; i < 520; i++) { const an = r() * 6.283, far = r() < 0.45, d = far ? 0.35 + r() * 0.85 : r() * j.edge * 0.8, y = d < j.edge * 0.85 ? j.top : WET, vy = 0.7 + r() * 1.7, sp = 0.2 + r() * 0.8, b = an + (r() - 0.5) * 1.4; // what it throws up where it lands
      list.push({ o: [j.x + Math.cos(an) * d, y, -j.y + Math.sin(an) * d], v: [Math.cos(b) * sp, vy, Math.sin(b) * sp], T: hit(vy, y, y), ph: r() * 20, w: 0.005 + r() * 0.012, a: 0.8, soft: 0 }); }
    for (let i = 0; i < 26; i++) { const an = r() * 6.283, d = r() * 0.6; list.push({ o: [j.x + Math.cos(an) * d, WET + 0.1 + r() * 0.4, -j.y + Math.sin(an) * d], v: [Math.cos(an) * 0.25, 0.35, Math.sin(an) * 0.25], T: 1.4 + r(), ph: r() * 20, w: 0.45 + r() * 0.3, a: 0.045, soft: 2, g: 0 }); } }
  const air = spray(list, uT, sunDir.clone().normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -t)); root.add(air);
  { const parts = [], quads = (pts, uvs) => { const g = new THREE.BufferGeometry(), p = [], u = [], n = pts[0].length - 1; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) for (const [a2, b2] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(...pts[i + b2][k + a2]); u.push(...uvs[i + b2][k + a2]); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
    for (let k = 0; k < 4; k++) { // over the edge of a block and down in a short curve; the corners fall apart
      const hw = BOX.w / 2, hd = BOX.d / 2, per = [[hw, hd], [-hw, hd], [-hw, -hd], [hw, -hd], [hw, hd]], line = []; let u = 0; for (let i = 0; i < 4; i++) { const [p, q] = [per[i], per[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let e = 0; e < 6; e++) line.push([p[0] + (q[0] - p[0]) * e / 6, p[1] + (q[1] - p[1]) * e / 6, u + l * e / 6]); u += l; } line.push([...per[0], u]);
      const rows = [[0.25, BOX.h + 0.012, 0], [0.97, BOX.h + 0.012, 0.3], [1.06, BOX.h - 0.02, 0.36], [1.13, BOX.h - 0.14, 0.5], [1.18, 0.12, 0.7], [1.22, WET - 0.02, 0.9]], g = quads(rows.map(([f, y]) => line.map(([x, z]) => [x * f, y, z * f + OUT])), rows.map(([, , v]) => line.map((q) => [q[2], v]))); g.rotateY(k * Math.PI / 2); parts.push(g); }
    const rows = []; for (let i = 0; i <= 14; i++) rows.push(0.05 + i / 14 * 2.2); parts.push(quads(rows.map((q) => Array.from({ length: 41 }, (_, i) => { const an = i / 40 * 6.2832, R2 = BALL.r + 0.016; return [Math.sin(q) * Math.cos(an) * R2, BALL.y + Math.cos(q) * R2, -Math.sin(q) * Math.sin(an) * R2]; })), rows.map((q) => Array.from({ length: 41 }, (_, i) => [i / 40 * 5, q * BALL.r]))));
    root.add(film(mergeGeometries(parts), uT, false)); }
  { const g = new THREE.PlaneGeometry(X1 - X0, Y1 - Y0); g.translate((X0 + X1) / 2, (Y0 + Y1) / 2, 0); const p = g.attributes.position; g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i)]).flat(), 2)); g.rotateX(-Math.PI / 2); g.translate(0, WET + 0.008, 0); root.add(film(g, uT, true, jets.map((j) => new THREE.Vector3(j.x, j.y, j.edge + 0.7)))); }

  // ---- small floodlights in the grass, turned to the stones
  { const parts = [], black = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.5, metalness: 0.4 }); for (const [x, y] of [[X0 + 3, Y0 - 3.1], [X1 - 3, Y0 - 3.1], [X0 + 3, Y1 + 3.1], [X1 - 3, Y1 + 3.1], [X0 - 3, 0], [X1 + 3, 0]]) { const q = P(x, y), z = TER.h(q[0], q[1]) - hi - RIM, an = Math.atan2(-x, y), b = new RoundedBoxGeometry(0.36, 0.28, 0.2, 1, 0.02), st = new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8); b.rotateX(-0.5); b.translate(0, 0.33, 0); st.translate(0, 0.12, 0); for (const g of [b, st]) { g.rotateY(an); g.translate(x, z, -y); parts.push(g.index ? g.toNonIndexed() : g); } } add(mergeGeometries(parts), black); }
  ctx.colliders.push({ o: ring(0.36), low: true });
  // who sits on the rim (src/people.js): place, way they look, height of the seat
  const sit = ctx.fountain = []; for (const [x, y, nx, ny] of [[X0 + 5.2, Y0, 0, -1], [X0 + 5.95, Y0, 0, -1], [X1 - 3.1, Y0, 0, -1], [X1, 1.6, 1, 0], [X1, 0.8, 1, 0], [X1 - 5, Y1, 0, 1], [X1 - 5.8, Y1, 0, 1], [X0 + 3, Y1, 0, 1]]) { const p = P(x + nx * 0.2, y + ny * 0.2), q = P(x + nx * 1.2, y + ny * 1.2), g = P(x + nx * 0.6, y + ny * 0.6); sit.push({ x: p[0], y: p[1], h: Math.atan2(q[0] - p[0], -(q[1] - p[1])), z: hi + RIM - TER.h(g[0], g[1]) }); }
  return { stats: { drops: list.length }, update(dt, cam) { const far = cam ? Math.hypot(cam.x - mid[0], cam.z + mid[1]) : 0; uT.value = (uT.value + dt) % 3600; W.material.uniforms.time.value += dt; air.visible = far < 260; } };
}
