// The close-up car: geometry from tools/cars (our own, no make), two instanced draws: everything solid, then glass and lenses.
// No picture textures: each vertex carries what it is made of and how much light reaches it; the shader does lacquer, rubber, cast alloy, dust and plates.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { patch } from './materials.js';
import { sunVector } from './sun.js';

const DIR = new URL('../assets/cars2/', import.meta.url).href;
async function parts(f) { const r = await fetch(DIR + f); if (!r.ok) throw new Error(f + ' ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = H.verts; await MeshoptDecoder.ready;
  const [P, N, ...ix] = H.parts.map(([o, l, c], i) => { const out = new Uint8Array(c * (i < 2 ? 8 : 4)); MeshoptDecoder.decodeGltfBuffer(out, c, i < 2 ? 8 : 4, new Uint8Array(b, 4 + n + o, l), i < 2 ? 'ATTRIBUTES' : 'TRIANGLES'); return i < 2 ? new Int16Array(out.buffer) : m > 65535 ? new Uint32Array(out.buffer) : Uint16Array.from(new Uint32Array(out.buffer)); });
  const pos = new Float32Array(m * 3), K = new Uint8Array(m * 4), B = new Uint8Array(P.buffer); for (let i = 0; i < m; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[i * 4 + k] / 10000; K[i * 4] = B[i * 8 + 6]; K[i * 4 + 1] = B[i * 8 + 7]; K[i * 4 + 2] = N[i * 4 + 3] & 3; K[i * 4 + 3] = N[i * 4 + 3] >> 2; N[i * 4 + 3] = 0; } return { H, ix, attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(N, 4, true), aMat: new THREE.BufferAttribute(K, 4) } }; }
// a car a dozen pixels long: 76 triangles fitted to what the 380 of the far version look like at that size (tools/cars/speck.mjs). They join its vertex list.
let specks = null;
function specked(G, s) {
  if (!s) return G; const A = G.attrs, m = A.position.count, n = s.k.length, p = new Float32Array((m + n) * 3), N = new Int16Array((m + n) * 4), K = new Uint8Array((m + n) * 4), ix = []; p.set(A.position.array); N.set(A.normal.array); K.set(A.aMat.array);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { p[(m + i) * 3 + k] = s.p[i * 3 + k] / 1000; N[(m + i) * 4 + k] = s.n[i * 3 + k] * 258; } K.set([s.k[i], s.l[i], 0, 255], (m + i) * 4); if (i % 4 === 0) ix.push(m + i, m + i + 1, m + i + 2, m + i, m + i + 2, m + i + 3); }
  return { ...G, speck: new Uint16Array(ix), attrs: { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(N, 4, true), aMat: new THREE.BufferAttribute(K, 4) } };
}
// The simple versions were cut to fewer triangles panel by panel, and between sill and floor hair-wide cracks are left: from 25 m daylight showed through them as a row of pale dots. A dark board stands behind each sill.
function backed(G) {
  const A = G.attrs, P = A.position.array, m = A.position.count, z1 = 0.62; let W = 0, y0 = 9, x0 = 0; const each = (fn) => { for (let i = 0; i < m; i++) if (Math.abs(P[i * 3 + 2]) < z1 && P[i * 3 + 1] < 0.6) fn(Math.abs(P[i * 3]), P[i * 3 + 1]); };
  each((x) => { W = Math.max(W, x); }); each((x, y) => { if (x > W - 0.12) y0 = Math.min(y0, y); }); each((x, y) => { if (y < y0 + 0.012) x0 = Math.max(x0, x); }); if (y0 > 0.6 || x0 < W - 0.2) return G;
  const p = new Float32Array((m + 8) * 3), N = new Int16Array((m + 8) * 4), K = new Uint8Array((m + 8) * 4), ix = []; p.set(P); N.set(A.normal.array); K.set(A.aMat.array);
  for (let s = 0; s < 2; s++) { const e = s ? -1 : 1, b = m + s * 4; [[0, -1], [0, 1], [1, 1], [1, -1]].forEach(([u, z], i) => { p.set([e * (x0 - 0.014 + u * 0.004), y0 + 0.002 + u * 0.09, z * 0.8], (b + i) * 3); N.set([e * 32767, 0, 0, 0], (b + i) * 4); K.set([24, 40, 0, 255], (b + i) * 4); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }
  const more = (I) => { const o = new I.constructor(I.length + ix.length); o.set(I); o.set(ix, I.length); return o; };
  return { ...G, ix: G.ix.map((I, l) => (l < 2 ? more(I) : I)), attrs: { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(N, 4, true), aMat: new THREE.BufferAttribute(K, 4) } };
}
// phones do without the close-up mesh
export async function loadNear(name, lite) {
  specks ??= fetch(DIR + 'specks.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [near, low0, ground, small] = await Promise.all([lite ? null : parts(name + '.bin'), parts(name + '_l.bin'), new THREE.TextureLoader().loadAsync(`${DIR}${name}_ground.png`), specks]), low = specked(backed(low0), small[name]); for (const G of [near, low]) if (G) { const T = G.attrs.aMat.array; G.all = G.ix; G.ix = G.ix.map((I) => (I.some((v) => T[v * 4 + 2] === 2) ? I.filter((v, i) => T[I[i - i % 3] * 4 + 2] !== 2) : I)); } // cables and struts belong to the open car
  return { name, fresh: true, H: low.H, size: low.H.size, near, low, ground };
}
// the simple versions have no inside: give the raised tailgate one
function lined(G, P, N, K) {
  const p = Array.from(P), n = Array.from(N), k = Array.from(K), ix = G.ix.map((I) => { const o = Array.from(I), id = new Map(), copy = (i) => { let j = id.get(i); if (j == null) { id.set(i, j = p.length / 3); p.push(P[i * 3] - N[i * 4] / 32767 * .03, P[i * 3 + 1] - N[i * 4 + 1] / 32767 * .03, P[i * 3 + 2] - N[i * 4 + 2] / 32767 * .03); n.push(-N[i * 4], -N[i * 4 + 1], -N[i * 4 + 2], 0); k.push(K[i * 4] === 20 ? 20 : 12, 190, 1, 0); } return j; };
    for (let t = 0; t < I.length; t += 3) if (K[I[t] * 4 + 2] === 1 && K[I[t] * 4] !== 11) o.push(copy(I[t]), copy(I[t + 2]), copy(I[t + 1])); return new I.constructor(o); });
  return { ...G, ix, attrs: { position: new THREE.BufferAttribute(new Float32Array(p), 3), normal: new THREE.BufferAttribute(new Int16Array(n), 4, true), aMat: new THREE.BufferAttribute(new Uint8Array(k), 4) } };
}
// the same car with its tailgate up: the vertices that belong to it turned about the hinge once, on load, and daylight let into the load space
export function openGate(car, angle = car.H.open) {
  const [y0, z0] = car.H.hinge, c = Math.cos(angle), s = Math.sin(angle), turn = (G) => { if (!G) return null; G = { ...G, ix: G.all || G.ix }; const A = G.attrs, P = A.position.array.slice(), N = A.normal.array.slice(), K = A.aMat.array.slice(); for (let i = 0; i < K.length / 4; i++) { const k = K[i * 4], z = P[i * 3 + 2]; if (angle > 0 && (k === 11 || k === 12 || k === 21 || k === 26) && z < -0.9 && P[i * 3 + 1] > 0.6) K[i * 4 + 1] = Math.max(K[i * 4 + 1], K[i * 4 + 2] ? 215 : k === 12 ? 200 * Math.min(1, (0.2 - z) / 1.8) : (k === 26 ? 190 : 165) * Math.min(1, (-0.75 - z) / 0.9)); if (K[i * 4 + 2] === 1) { const y = P[i * 3 + 1] - y0, z = P[i * 3 + 2] - z0, ny = N[i * 4 + 1], nz = N[i * 4 + 2]; P[i * 3 + 1] = y0 + y * c - z * s; P[i * 3 + 2] = z0 + y * s + z * c; N[i * 4 + 1] = ny * c - nz * s; N[i * 4 + 2] = ny * s + nz * c; } } if (G.ix === (car.low.all || car.low.ix) && angle > 0) return lined(G, P, N, K); return { ...G, attrs: { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), aMat: new THREE.BufferAttribute(K, 4) } }; };
  return { ...car, name: car.name + 'Open', near: turn(car.near), low: { ...turn(car.low), speck: null } }; // its raised gate shows for as long as the car does
}
let glyphs = null;
function plateFont() { // ten figures and twelve letters in one row
  if (glyphs) return glyphs; const c = document.createElement('canvas'); c.width = 22 * 32; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 64); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = 'bold 74px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';
  [...'0123456789ABDHJKLRTVWX'].forEach((q, i) => { g.save(); g.translate(i * 32 + 16, 59); g.scale(Math.min(1, 27 / g.measureText(q).width), 1); g.fillText(q, 0, 0); g.restore(); }); glyphs = new THREE.CanvasTexture(c); glyphs.anisotropy = 8; return glyphs;
}
// per material: base colour, roughness | metalness, lacquer, how much dust it keeps
const M = [ // paint, glass, plate, front plate, gap, cladding, gloss black, chrome, alloy, tyre, brake, cabin, headlining
  [[1, 1, 1], .42, 0, 1, .8], [[.02, .024, .022], .02, 0, 0, .35], [[.6, .6, .6], .4, 0, .5, .3], [[.6, .6, .6], .4, 0, .5, .3], [[.006, .006, .006], .8, 0, 0, .3], [[.026, .026, .027], .62, 0, 0, .55], [[.006, .006, .007], .3, 0, 1, .6], [[.62, .63, .65], .16, 1, 0, .4], [[.42, .43, .45], .3, .85, .6, .8], [[.017, .017, .018], .84, 0, 0, .16], [[.30, .29, .28], .38, 1, 0, .5], [[.036, .036, .038], .7, 0, 0, .1], [[.34, .33, .30], .95, 0, 0, 0],
  // lens, red lens, reflector, light guide, red inside, skid plate, mirror, privacy glass, seats, black edge of the screens, red light guide, underneath, leaves
  [[.5, .5, .5], .02, 0, 0, .3], [[.26, .004, .004], .03, 0, 0, .4], [[.55, .56, .58], .22, .9, 0, 0], [[.75, .75, .72], .3, 0, 0, 0], [[.36, .012, .010], .3, .2, 0, 0], [[.36, .365, .37], .34, .8, 0, 1], [[.75, .77, .8], .03, 1, 0, .2], [[.006, .007, .007], .02, 0, 0, .4], [[.045, .042, .040], .75, 0, 0, 0], [[.004, .004, .004], .05, 0, 0, .35], [[.75, .035, .025], .2, 0, 0, 0], [[.012, .012, .012], .9, 0, 0, 1], [[.3, .14, .03], .7, 0, 0, 0], [[.085, .083, .080], .95, 0, 0, .5]]; // carpet, bed liner
const f = (v) => v.toFixed(4), TAB = `const vec4 cnA[${M.length}] = vec4[](${M.map((m) => `vec4(${m[0].map(f)}, ${f(m[1])})`)}); const vec3 cnB[${M.length}] = vec3[](${M.map((m) => `vec3(${f(m[2])}, ${f(m[3])}, ${f(m[4])})`)});`;

const v2 = (l) => l.map((q) => new THREE.Vector2(...q));
// the small parts the simple versions leave to the shader, from the lines the car was cut along
const SEG = 28, drawn = (H) => ({ uSeg: { value: Array.from({ length: SEG }, (_, i) => new THREE.Vector4(...(H.seam[i] || [9, 9, 9, 9]))) }, uSegN: { value: new THREE.Vector2(H.seamN[0], H.seamN[0] + H.seamN[1]) }, uSegE: { value: Math.min(SEG, H.seam.length) }, uDrl: { value: v2(H.drl) }, uProj: { value: [0, 1, 2].map((i) => new THREE.Vector3(...(H.proj[i] || H.proj[0]))) }, uTail: { value: v2(H.tails.flat()) }, uZF: { value: new THREE.Vector2(...H.zF) }, uBar: { value: new THREE.Vector4(...H.bars) }, uGr: { value: new THREE.Vector2(...H.gr) }, uPane: { value: new THREE.Vector4(...H.pane) }, uCab: { value: new THREE.Vector4(...H.cab) }, uSeat: { value: H.seatY } });
function coat(mat, car, mode) { // near: solid parts; clear: panes and lenses; mid and far: everything in one, small parts drawn by the shader
  const clear = mode === 'clear', low = mode === 'mid' || mode === 'far', far = mode === 'far';
  const sun = new THREE.Vector3(...sunVector());
  return patch(mat, 'carNear' + mode, (sh) => {
    Object.assign(sh.uniforms, { uCarSun: { value: sun }, uAxle: { value: new THREE.Vector3(...car.H.axle, car.H.R) }, uFont: { value: plateFont() }, ...(low ? drawn(car.H) : {}), uSz: { value: new THREE.Vector4(car.H.size[0] / 2 - .03, car.H.size[2] / 2 - .08, car.H.track - .013, car.H.bed ? 1 : 0) }, uRev: { value: new THREE.Vector4(...car.H.rev) }, uPl: { value: new THREE.Vector4(...car.H.plate[0].slice(0, 1), car.H.plate[1][0], .1525, .076) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; attribute vec4 aLook; uniform vec3 uCarSun; flat varying int vMat; varying float vLit, vGap; varying vec3 vCP, vCN, vCV; flat varying vec3 vCSun; flat varying vec4 vLook; flat varying float vSeed;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        { mat4 im = modelMatrix * instanceMatrix; mat3 r3 = mat3(im); vMat = int(aMat.x + 0.5); vLit = aMat.y / 255.0; vGap = aMat.w * 0.004; vCP = position; vCN = normal; vLook = aLook; vCV = ((im * vec4(position, 1.0)).xyz - cameraPosition) * r3; vCSun = uCarSun * r3; vSeed = floor(fract(im[3].x * 0.3717 + im[3].z * 0.1731) * 4096.0);
          if (vMat == 3 && mod(vSeed, 5.0) > 1.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
          if (vMat == 25 && fract(vSeed * 0.137 + vLit * 7.3) > 1.1 * fract(vSeed * 0.317)) gl_Position = vec4(0.0, 0.0, -2.0, 1.0); }`);
    let F = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uAxle; uniform sampler2D uFont; uniform vec4 uPl, uSz, uRev; flat varying int vMat; varying float vLit, vGap; varying vec3 vCP, vCN, vCV; flat varying vec3 vCSun; flat varying vec4 vLook; flat varying float vSeed; float cnThin, cnShut = 0.0; ${TAB}
      float cnDirt, cnCoat, cnDist, cnFlake; vec3 cnB3;
      float cnH(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float cnN(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mix(cnH(i), cnH(i + vec3(1,0,0)), f.x), mix(cnH(i + vec3(0,1,0)), cnH(i + vec3(1,1,0)), f.x), f.y), mix(mix(cnH(i + vec3(0,0,1)), cnH(i + vec3(1,0,1)), f.x), mix(cnH(i + vec3(0,1,1)), cnH(i + 1.0), f.x), f.y), f.z); }
      vec3 cnPlate(vec2 u) { float e = min(min(u.x, 1.0 - u.x) * 2.0, min(u.y, 1.0 - u.y)), two = step(0.6, cnH(vec3(vSeed, 2.0, 1.0))); vec3 bg = mix(vec3(0.50, 0.53, 0.56), vec3(0.55, 0.52, 0.42), two), ink = mix(vec3(0.02, 0.035, 0.12), vec3(0.03, 0.05, 0.03), two); bg = mix(bg, ink, 0.85 * step(0.87, u.y)); vec2 q = vec2((u.x - 0.08) / 0.84 * 6.4, (u.y - 0.18) / 0.58); if (q.x > 3.2) q.x -= 0.4; else if (q.x > 3.0) q.x = -1.0;
        float a = 0.0; vec2 dx = dFdx(u) * vec2(7.6 / 22.0, 1.7), dy = dFdy(u) * vec2(7.6 / 22.0, 1.7); if (q.x > 0.0 && q.x < 6.0 && q.y > 0.0 && q.y < 1.0) { float i = floor(q.x), c = i < 3.0 ? (i < 1.0 ? 5.0 : 1.0) + floor(cnH(vec3(vSeed, i, 3.0)) * (i < 1.0 ? 4.99 : 8.99)) : i > 4.0 ? 10.0 + floor(cnH(vec3(vSeed, i, 3.0)) * 11.99) : 1.0 + floor(cnH(vec3(vSeed, i, 3.0)) * 8.99); a = textureGrad(uFont, vec2((c + 0.03 + 0.94 * (q.x - i)) / 22.0, q.y), dx, dy).r; }
        return mix(vec3(0.05), mix(bg, ink, a), smoothstep(0.015, 0.03, e)); }
      ${low ? `float cnBar(float d, float half1, float w) { return smoothstep(half1 + w, max(half1 - w, 0.0), d) * min(1.0, 2.0 * half1 / max(w, 1e-5)); } // a line that thins out instead of breaking up
uniform vec4 uSeg[28], uBar, uPane, uCab; uniform vec2 uSegN, uDrl[4], uTail[8], uZF, uGr; uniform vec3 uProj[3]; uniform int uSegE; uniform float uSeat;
      float cnLine(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-8), 0.0, 1.0)); }
      float cnSeam() { // shut lines of doors, bonnet and tailgate
        int k = abs(vCN.x) > 0.5 ? 0 : vCN.y > 0.4 && vCP.z > 0.5 ? 1 : vCN.z < -0.4 && vCP.z < -1.5 ? 2 : 3; if (k == 3) return 0.0; vec2 p = k == 0 ? vCP.zy : k == 1 ? vec2(abs(vCP.x), vCP.z) : vec2(abs(vCP.x), vCP.y); float d = 9.0; int i0 = k == 0 ? 0 : int(k == 1 ? uSegN.x : uSegN.y), i1 = k == 0 ? int(uSegN.x) : k == 1 ? int(uSegN.y) : uSegE;
        for (int i = i0; i < i1; i++) d = min(d, cnLine(p, uSeg[i].xy, uSeg[i].zw)); return cnBar(d, 0.0025, length(fwidth(vCP))); }
      // through the front panes: dark cabin, headrests, daylight in the front windows across
      vec3 cnCabin(vec3 p, vec3 d) { vec3 a = vec3(-0.70, uCab.x - 0.13, uCab.w), b = vec3(0.70, uCab.y, uPane.z + 0.30), t3 = (mix(a, b, step(0.0, d)) - p) / (sign(d) * max(abs(d), vec3(1e-4))); float t = max(0.0, min(t3.x, min(t3.y, t3.z))); vec3 q = p + d * t, c = vec3(0.006); if (t3.x <= min(t3.y, t3.z) && q.y > uCab.x && q.y < uCab.y - 0.08 && q.z < uPane.z - (q.y - uCab.x) * uPane.w) c = vec3(0.16, 0.19, 0.23) * (q.z > uPane.x ? 1.0 : 0.12);
        float s = (uCab.z - p.z) / d.z; if (s > 0.0 && s < t) { vec3 r = p + d * s; r.y -= uSeat; vec2 e = max(abs(vec2(abs(r.x) - 0.37, r.y - 1.02)) - vec2(0.15, 0.14), 0.0), k = max(abs(vec2(abs(r.x) - 0.37, r.y - 1.285)) - vec2(0.07, 0.03), 0.0); if (min(length(e) - 0.07, length(k) - 0.05) < 0.0) c = vec3(0.014, 0.013, 0.012); } return c; }` : ''}
      // does the sun, or the open sky, reach the ground at g beside this car
      float cnShade(vec2 g, float soft) { vec2 s = vCSun.xz / max(vCSun.y, 0.08); float d = 1.0; for (int i = 0; i < 4; i++) { float h = 0.35 + float(i) * 0.42; vec2 half2 = i < 2 ? uSz.xy : i == 2 ? vec2(0.80, 1.6) : vec2(0.62, 1.1); vec2 o = i < 2 ? vec2(0.0) : vec2(0.0, uSz.w > 0.5 ? 0.1 : -0.65); if (i == 2 && uSz.w > 0.5) half2 = uSz.xy; vec2 q = abs(g + s * h - o) - half2; d = min(d, smoothstep(-soft, soft, max(q.x, q.y))); } vec2 q = abs(g) - uSz.xy + 0.02; float amb = smoothstep(-0.5, 0.9, max(q.x, q.y)); return mix(0.30 + 0.25 * amb, 1.0, d) * mix(0.40, 1.0, amb); }`)
      .replace('#include <map_fragment>', `
        cnDist = length(vCV); vec4 A = cnA[vMat]; cnB3 = cnB[vMat]; vec3 cc = A.rgb; float ro = A.a, mt = cnB3.x; cnCoat = cnB3.y; cnFlake = 0.0; vec2 wh = vec2(vCP.y - uAxle.z, vCP.z - (vCP.z > 0.0 ? uAxle.x : uAxle.y)); float wr = length(wh) * 0.365 / uAxle.z, wa = atan(wh.y, wh.x); float soil = vLook.a >= 0.96 ? 0.25 : vLook.a;
        if (vMat == 0) { cc = vLook.rgb * vLook.rgb * 0.71; float hi = max(cc.r, max(cc.g, cc.b)); cnFlake = hi > 0.50 || fract(vSeed * 0.61) < 0.25 ? 0.0 : 1.0; mt = ${far ? 0.25 : 0.55} * cnFlake; if (cnFlake > 0.5) cc = cc * 1.1 + 0.003; ro = mix(0.5, 0.36, cnFlake); }
        else if (vMat == 2 || vMat == 3) { float s = vCP.z < 0.0 ? -1.0 : 1.0; cc = cnPlate(vec2(vCP.x * s, vCP.y - (s < 0.0 ? uPl.x : uPl.y)) / uPl.zw * 0.5 + 0.5); }
        else if (vMat == 9) { float tread = smoothstep(0.350, 0.356, wr), k = fract(wa * 26.0 / 6.2832 * 3.0 + abs(vCP.x) * 9.0 * sign(abs(vCP.x) - uSz.z)); float blk = smoothstep(0.0, 0.07, k) * smoothstep(0.27, 0.2, k); cc *= mix(1.0, 0.25, tread * (1.0 - smoothstep(0.02, 0.1, abs(k - 0.12))) * step(0.045, abs(abs(vCP.x) - uSz.z))); cc *= 1.0 + 0.35 * smoothstep(0.004, 0.0, abs(wr - 0.292)) + 0.25 * smoothstep(0.0025, 0.0, abs(wr - 0.332)); ro = mix(0.72, 0.9, tread); }
        else if (vMat == 25) { float h = fract(vLit * 13.7 + vSeed * 0.11); cc = mix(vec3(0.42, 0.20, 0.02), h > 0.5 ? vec3(0.32, 0.055, 0.015) : vec3(0.18, 0.095, 0.035), smoothstep(0.2, 0.7, h)); }
        else if (vMat == 17) { float x = abs(vCP.x); if (x > uRev.x && x < uRev.y && vCP.y > 0.6) cc = mix(cc, vec3(0.62), smoothstep(0.02, 0.016, abs(vCP.y - uRev.z))); cc *= mix(1.0, 0.3, smoothstep(0.006, 0.003, abs(x - uRev.w))); }
        ${low ? `else if (vMat == 6 && vCP.z < -1.8 && abs(vCP.x) < uPl.z && abs(vCP.y - uPl.x) < uPl.w) { cc = cnPlate(vec2(-vCP.x, vCP.y - uPl.x) / uPl.zw * 0.5 + 0.5); ro = 0.4; cnCoat = 0.0; }
        else if ((vMat == 6 || vMat == 7) && vCP.z > 1.6 && vCP.y > uGr.x && vCP.y < uGr.y) { float w = fwidth(vCP.y), v = fract((vCP.y - uBar.x) / uBar.y + 0.5), b = cnBar(abs(v - 0.5) * uBar.y, max(0.0035, uBar.w * 0.4), w); cc = mix(vec3(0.004), vec3(0.5), b); mt = b; ro = 0.3; cnCoat = 0.0; }
        else if (vMat == 13) { float w = fwidth(vCP.y) + 1e-5, x = abs(vCP.x), l = 9.0, p = 9.0; vec2 q = vec2(x + max(0.0, uZF.x - vCP.z) * 0.9, vCP.y); for (int i = 0; i < 3; i++) { l = min(l, cnLine(q, uDrl[i], uDrl[i + 1])); p = min(p, abs(length(vec2(x, vCP.y) - uProj[i].xy) - uProj[i].z)); } cc = mix(vec3(0.02, 0.021, 0.024), vec3(0.75), cnBar(l, 0.004, w)); cc = mix(cc, vec3(0.45), cnBar(p, 0.003, w) * step(uZF.x - 0.26, vCP.z)); ro = 0.08; }
        else if (vMat == 14) { float w = fwidth(vCP.y) + fwidth(vCP.x) * 0.5, l = 9.0; vec2 q = vec2(abs(vCP.x) + max(0.0, vCP.z + uZF.y) * 0.9, vCP.y); for (int i = 0; i < 7; i++) if (i != 3) l = min(l, cnLine(q, uTail[i], uTail[i + 1])); cc = mix(vec3(0.10, 0.004, 0.004), vec3(0.40, 0.02, 0.015), cnBar(l, 0.005, w)); }
        if (vMat == 0 || vMat == 5) cc *= 1.0 - 0.9 * cnSeam();` : ''}
        ${clear || low ? 'cnThin = 0.0;' : `{ // shut lines are 4.5 mm wide: once that is less than a pixel they are drawn a pixel wide on the panels beside them, and lighter for it
          float px = 0.707 * length(vec2(length(dFdx(vCP)), length(dFdy(vCP)))), wp = length(vec2(dFdx(vGap), dFdy(vGap))); cnThin = vMat == 4 && vGap > 1.0 ? 1.0 - min(1.0, 0.0045 / (1.3 * px)) : 0.0;
          if (vMat == 4) cc = mix(cc, vLook.rgb * vLook.rgb * 0.45, cnThin * 0.8), cnShut = cnThin;
          else if ((vMat == 0 || vMat == 5) && wp > 0.35 * px) { float e = max(0.0, 0.65 - 0.00225 / wp), l = (1.0 - smoothstep(e, e + 0.8, vGap / wp)) * min(1.0, 0.0045 / (1.3 * wp)) * smoothstep(0.3, 0.8, wp / 0.0045); cnShut = l; cc *= 1.0 - 0.92 * l; cnCoat *= 1.0 - l; ro = mix(ro, 0.8, l); mt *= 1.0 - l; } }`}
        if (vMat == 21) cc *= 0.85 + 0.3 * cnN(vCP * 60.0);
        // dust: thrown up along the sills and behind the wheels, settled on what lies flat; brake dust in the rims
        float n1 = cnN(vCP * vec3(2.0, 3.0, 2.5) + vSeed), n2 = cnN(vCP * 23.0 + vSeed), low = 1.0 - smoothstep(0.18, 0.78, vCP.y + (n1 - 0.5) * 0.30), spray = smoothstep(0.80, 0.42, wr) * step(wh.y, 0.1); float flat1 = smoothstep(0.55, 1.0, vCN.y);
        cnDirt = clamp(soil * ((low * low * 0.9 + spray * low * 0.6) * (0.55 + 0.7 * n2) + flat1 * 0.20 * (0.6 + 0.6 * n1) + 0.05) + low * 0.05, 0.0, 0.85) * cnB3.z;
        if (vMat == 8 || vMat == 10) cnDirt = clamp(cnDirt * 0.5 + soil * 0.5 * smoothstep(0.24, 0.05, wr), 0.0, 0.7);
        vec3 dust = vMat == 8 || vMat == 10 ? vec3(0.035, 0.028, 0.022) : vec3(0.19, 0.165, 0.13); diffuseColor.rgb = mix(cc, dust, cnDirt * 0.62);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(ro, 0.85, cnDirt * 0.8); ${low ? `${far ? 'if (vMat == 0 || vMat == 6) roughnessFactor = mix(0.16, 0.85, cnDirt * 0.8);' : ''} if (vMat < 2 || vMat == 6 || vMat == 7 || vMat == 8 || vMat == 19) roughnessFactor = max(roughnessFactor, 0.32 * smoothstep(18.0, 70.0, cnDist)); /* far off a curve is smaller than a pixel: a spread glint, not a lamp */` : ''} if (vMat == 1 || vMat == 20 || vMat == 22 || vMat == 13 || vMat == 14) roughnessFactor = max(ro + cnDirt * 0.10, 0.22 * smoothstep(18.0, 70.0, cnDist));`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt * (1.0 - cnDirt * 0.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 g = vec3(0.0); if (vMat == 5 || vMat == 11) { float k = 1.0 - smoothstep(2.0, 7.0, cnDist); if (k > 0.0) { vec3 p = vCP * 420.0; float c0 = cnN(p); g = (vec3(cnN(p + vec3(0.6, 0, 0)), cnN(p + vec3(0, 0.6, 0)), cnN(p + vec3(0, 0, 0.6))) - c0) * 0.35 * k; } }
          else if (vMat == 17 || vMat == 15) { float s = vMat == 15 ? 260.0 : 330.0; g = vec3(sin(vCP.x * s), vMat == 15 ? 0.0 : sin(vCP.y * s), sin(vCP.z * s)) * (vMat == 17 ? 0.22 : 0.10) * (1.0 - smoothstep(4.0, 14.0, cnDist)); }
          normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (vMat == 0) material.diffuseColor *= mix(1.0, 0.66, smoothstep(0.25, 0.8, dot(material.diffuseColor, vec3(0.2126, 0.7152, 0.0722)))); { float pale = vMat == 0 ? smoothstep(0.10, 0.34, dot(material.diffuseColor, vec3(0.2126, 0.7152, 0.0722))) : 0.0; material.specularColor = mix(material.specularColor, cnFlake > 0.5 ? cc * 1.05 : vec3(0.13), pale * (1.0 - cnDirt)); material.diffuseColor *= 1.0 - (cnFlake > 0.5 ? 0.42 : 0.12) * pale; material.roughness = mix(material.roughness, cnFlake > 0.5 ? 0.26 : 0.17, pale * (1.0 - cnDirt)); } /* silver is mostly mirror, white has a deep gloss: on pale paint one tells the shape by what it reflects */ // light crosses the lacquer twice and some stays under it: white paint in the sun is no lamp, and what it mirrors shows
        ${low ? 'if (vMat == 20 || vMat == 22 || vMat == 13 || vMat == 14) material.specularColor = vec3(0.07); float cnPane = float((vMat == 22 && vCP.z > 0.0) || (vMat == 20 && vCP.z > uPane.x && vCP.y > uPane.y - 0.003 && vCP.z < uPane.z - (vCP.y - uPane.y) * uPane.w)); if (cnPane > 0.5) totalEmissiveRadiance += cnCabin(vCP, normalize(vCV)) * (1.0 - cnDirt * 0.6);' + (far ? '' : ' material.clearcoat = cnCoat * (1.0 - cnDirt * 0.85); material.clearcoatRoughness = max(0.025 + cnDirt * 0.35, 0.28 * smoothstep(18.0, 70.0, cnDist));') : clear ? 'material.specularColor = vec3(vMat == 14 ? 0.05 : 0.075);' : 'material.clearcoat = cnCoat * (1.0 - cnDirt * 0.85); material.clearcoatRoughness = 0.025 + cnDirt * 0.35; if (vMat == 22) material.specularColor = vec3(0.07);'}
        ${clear || low ? '' : `if (cnFlake > 0.5) { float k = 1.0 - smoothstep(0.6, 3.5, cnDist); if (k > 0.0) { vec3 c = floor(vCP * 2600.0); vec3 fl = vec3(cnH(c), cnH(c + 7.0), cnH(c + 13.0)) - 0.5; float gl = pow(max(dot(normalize(vCN + fl * 0.9), normalize(vCSun - normalize(vCV))), 0.0), 60.0); material.diffuseColor *= 1.0 + 0.5 * k * gl; material.specularColor *= 1.0 + 1.0 * k * gl; } }`}`)
      // what the lacquer mirrors: the ground beside the car lies in the car's own shadow
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        { vec3 v = normalize(vCV), r = reflect(v, normalize(vCN)); float gs = 1.0; if (r.y < -0.01) { float t = vCP.y / -r.y; vec2 g = vCP.xz + r.xz * t; gs = mix(1.0, cnShade(g, 0.05 + t * 0.03), smoothstep(-0.01, -0.06, r.y) * (1.0 - smoothstep(6.0, 14.0, t))); }
          float grd = 0.92 * smoothstep(0.02, -0.12, r.y); radiance = mix(radiance, vec3(1.03, 1.0, 0.95) * dot(radiance, vec3(0.2126, 0.7152, 0.0722)), grd); /* they stand on asphalt, whatever colour the sky's lower half is */
          radiance *= mix(gs, 1.0, roughnessFactor);
          // the sky map ends at a bare horizon; a car park is ringed by trees, tents and other cars, and that dark, uneven edge is what makes a bonnet read as lacquer
          float az = atan(r.x, r.z) + vCP.x * 0.12, top = 0.27 + 0.09 * sin(az * 3.0 + 1.0) + 0.055 * sin(az * 7.0 + 2.3) + 0.03 * sin(az * 17.0) + 0.018 * sin(az * 41.0 + 0.7); vec3 wood = mix(vec3(1.0), vec3(0.27, 0.24, 0.17), (1.0 - smoothstep(top - 0.02, top + 0.035, r.y)) * smoothstep(-0.16, 0.0, r.y));
          radiance *= mix(wood, vec3(1.0), roughnessFactor);
          #ifdef USE_CLEARCOAT
          clearcoatRadiance = mix(clearcoatRadiance, vec3(1.03, 1.0, 0.95) * dot(clearcoatRadiance, vec3(0.2126, 0.7152, 0.0722)), grd) * gs; clearcoatRadiance *= wood;
          #endif
        }
        #endif`)
      .replace('#include <aomap_fragment>', `if ((vMat == 11 || vMat == 12 || vMat == 21 || vMat == 26) && !(vMat == 26 && uSz.w > 0.5)) reflectedLight.directDiffuse *= 0.25; /* the shadow map holds the far side of the shell only: inside there is mostly roof and tinted glass overhead */ { float a = mix(vLit, 0.9, cnThin), sp = clamp(pow(a + 0.35, 1.0 + 3.0 * (1.0 - a)) , 0.0, 1.0) * smoothstep(0.0, 0.22, a); if (vMat == 25) a = 1.0; reflectedLight.indirectDiffuse *= vMat == 0 ? a * 1.35 : a; /* light scattered under the lacquer: keeps the colour alive in the shade */ reflectedLight.indirectSpecular *= sp * (1.0 - cnShut); reflectedLight.directSpecular *= 1.0 - cnShut;
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= sp;
          #endif
        }`);
    if (low) F = F.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vMat == 14) totalEmissiveRadiance += step(0.96, vLook.a) * vec3(3.2, 0.07, 0.03);');
    if (clear) F = F.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `float cth = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); float al = vMat == 1 ? 0.34 : vMat == 20 ? (fract(vSeed * 0.273) < 0.82 ? 0.94 : 0.62) : vMat == 14 ? 0.36 : 0.05; al = mix(al, 1.0, 0.75 * pow(1.0 - cth, 5.0)); al = max(al, cnDirt * 0.5 * cnB3.z); if (vMat == 13) totalDiffuse *= 0.3;
        float brake = step(0.96, vLook.a); if (vMat == 14) totalEmissiveRadiance += brake * vec3(3.2, 0.07, 0.03); vec3 outgoingLight = totalDiffuse * al + totalSpecular + totalEmissiveRadiance; diffuseColor.a = al;`);
    sh.fragmentShader = F;
  });
}
// the levels of one kind for buildCars: [near, middle, far], each { m, look, size, n, twin? }, and the light left on the ground under it
export function carLevels(car, count, { cap = 10, coat: lacquer = true, shadowFar = true } = {}) {
  const geo = (G, ix, look) => { const g = new THREE.InstancedBufferGeometry(); for (const k in G.attrs) g.setAttribute(k, G.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setAttribute('aLook', look); return g; }, L = [], n = Math.max(1, count);
  const mk = (G, ix, mat, size, look, order = 0) => { const m = new THREE.InstancedMesh(geo(G, ix, look), mat, size); m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = true; m.renderOrder = order; m.userData.instances = {}; return m; }, looks = (size) => new THREE.InstancedBufferAttribute(new Uint8Array(size * 4), 4, true);
  if (car.near && lacquer) { const size = Math.min(cap, n), look = looks(size), [op, cl, shade] = car.near.ix, C = new THREE.BufferAttribute(shade, 1), m = mk(car.near, op, coat(new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .03 }), car, 'near'), size, look), t = mk(car.near, cl, coat(new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), car, 'clear'), size, look, 3);
    m.castShadow = true; Object.assign(m.userData.instances, { shadowIndex: C, farIndex: C, closed: C }); t.instanceMatrix = m.instanceMatrix; L.push({ m, look, size, n: 0, twin: t }); }
  const far = coat(new THREE.MeshStandardMaterial(), car, 'far'), mid = lacquer ? coat(new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .03 }), car, 'mid') : far, F = new THREE.BufferAttribute(car.low.ix[1], 1), Z = new THREE.BufferAttribute(car.low.ix[2], 1), S = car.low.speck ? new THREE.BufferAttribute(car.low.speck, 1) : F; for (let l = 0; l < 2; l++) { const look = looks(n), m = mk(car.low, car.low.ix[l], l ? far : mid, n, look); m.castShadow = l < 1 || shadowFar; Object.assign(m.userData.instances, l ? { shadowIndex: F, farIndex: S, mirrorIndex: S, mirrorPixels: 5 } : { shadowIndex: Z, farIndex: S, closed: Z, mirrorIndex: F }); const b = { m, look, size: n, n: 0 }; if (!L.length) L.push(b); L.push(b); }
  if (car.low.speck) { const look = looks(n), m = mk(car.low, car.low.speck, far, n, look); m.castShadow = shadowFar; m.userData.instances.mirrorPixels = 5; L.push({ m, look, size: n, n: 0 }); }
  const g = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 6.8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: car.ground } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = vec2(position.x / 3.4 + 0.5, 0.5 - position.z / 6.8); vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform sampler2D t; varying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n vec2 e = min(v, 1.0 - v); float k = 1.0 - texture2D(t, v).r; gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(0.30 * k + 0.62 * smoothstep(0.55, 0.97, k), 0.0, 0.92) * smoothstep(0.0, 0.06, min(e.x, e.y))); }' }), Math.min(300, n)); g.frustumCulled = false; g.renderOrder = 2; g.count = 0;
  return { L, ground: g, lift: new THREE.Matrix4().makeTranslation(0, .012, 0), gn: 0 };
}
