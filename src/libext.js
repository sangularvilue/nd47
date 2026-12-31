// Hesburgh Library, outside: blank buff-limestone tower with the Word of Life mural, folded-plate crown, and a two-storey
// podium floating over a recessed granite-and-glass ground floor. Heights, setbacks and planters are lidar; the ground-floor
// line is from the Libraries' floor map; materials and joints are from photographs.
// Local frame: origin mid-face of the tower's south side at grade, +x east along the face, +y up, +z out (south).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry, outset } from './geo.js';
import { baseOf } from './terrain.js';
import { SURF } from './surface.js';
import { limestone, patch } from './materials.js';
import { GLASS_GLSL, glassUniforms } from './masonry.js';
import { roofPatch } from './extras/roofs/materials.js';
import { openUp } from './extras/doors/holes.js';

export const RECESS = 2.4;                                                            // the glass line stands this far behind the mural
const UP = [[-48.6, 26.9], [-12, 26.9], [-12, 0], [11, 0], [11, 26.9], [47.3, 26.9], [47.3, -68.7], [-48.6, -68.7]];
const LOW = [[-46, 22.9], [-16.5, 22.9], [-16.5, -RECESS], [15.5, -RECESS], [15.5, 22.9], [44.7, 22.9], [44.7, -68.6], [-46, -68.6]];
const SOFF = 4.2, TOPP = 10.95, MB = 10.25, MH = 40.4, MW = 20.8, SHO = 51.3, CR = 59.2;
const beds = [[-10.4, -3.3], [2.8, 10]].flatMap(([a, b]) => [[3, 8.3], [11.5, 17.1], [19.7, 25.7]].map(([c, d]) => [a, b, c, d]));
export const libFrame = (door) => { const o = door.face, d = door.dir, n = door.out; return { a: Math.atan2(d[1], d[0]), at: (x, z) => [o[0] + d[0] * x + n[0] * z, o[1] + d[1] * x + n[1] * z] }; };
export const groundRing = (door) => { const f = libFrame(door); return LOW.map(([x, z]) => f.at(x, z)); };
const COLS = (() => { const l = [], c = 0.9; for (let k = 0; k < 4; k++) { l.push([-12 - c, 26 - k * 6.8], [11 + c, 26 - k * 6.8]); } for (let k = 1; k < 6; k++) { if (k < 6) l.push([-12.9 - k * 6.9, 26], [11.9 + k * 6.9, 26]); } for (let k = 1; k < 14; k++) l.push([-47.8, 26 - k * 6.8], [46.5, 26 - k * 6.8]); return l; })();
export function extColliders(door) { const f = libFrame(door), sq = (x, z, w, d) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => f.at(x + i * w, z + j * d)); return [...COLS.map(([x, z]) => sq(x, z, 0.45, 0.45)), sq(0, -0.35, 0.48, 0.4), ...beds.map(([a, b, c, d]) => sq((a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2))].map((o) => ({ o, hl: [], n: 'Hesburgh Library' })); }
const PAVED = [[-12.6, 11.6, -2, 27.5], [-27, 26, 26.4, 34.2]];
export const forecourt = (door) => { const f = libFrame(door); return PAVED.map(([a, b, c, d]) => [f.at(a, d + 0.6), f.at(b, d + 0.6), f.at(b, c), f.at(a, c)]); };
export function libraryTrees(door) { const f = libFrame(door), rng = mulberry(1964), l = []; for (const [a, b, c, d] of beds) for (const x of [a + 1.7, b - 1.7]) for (const z of [c + 1.5, d - 1.5]) { const p = f.at(x, z); l.push([p[0], p[1], 0.36 + rng() * 0.07, 0, 'callery']); } return l; }

// signs as strokes in metres round the middle: crosses, monograms, fish, anchor, star, crown, sun, door, ear of wheat, staff, lamp, book, ship, cup, tree, spring
const EMBLEMS = (() => { const T2 = Math.PI * 2, arc = (x, y, r, a, b, n = 10, k = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * T2; return [x + Math.cos(t) * r, y + Math.sin(t) * r * k]; }), L = (...p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }, ray = (n, a, b, o = 0) => Array.from({ length: n }, (_, i) => { const t = (i + o) / n * T2; return [[Math.cos(t) * a, Math.sin(t) * a], [Math.cos(t) * b, Math.sin(t) * b]]; });
  return [[L(0, -0.45, 0, 0.45), L(-0.27, 0.16, 0.27, 0.16)], [L(0, -0.45, 0, 0.45), L(-0.26, -0.26, 0.26, 0.2), L(-0.26, 0.2, 0.26, -0.26), [...arc(0, 0.31, 0.14, 0.25, -0.25, 8)]], [L(-0.28, -0.4, 0, 0.42, 0.28, -0.4), L(-0.17, -0.08, 0.17, -0.08)], [[[-0.3, -0.38], [-0.12, -0.38], ...arc(0, 0.06, 0.3, 0.68, -0.18, 14), [0.12, -0.38], [0.3, -0.38]]],
    [Array.from({ length: 15 }, (_, i) => [-0.42 + i * 0.056, 0.17 * Math.sin(Math.PI * i / 12.2)]), Array.from({ length: 15 }, (_, i) => [-0.42 + i * 0.056, -0.17 * Math.sin(Math.PI * i / 12.2)]), arc(-0.26, 0.03, 0.02, 0, 1, 6)], [L(0, -0.4, 0, 0.3), L(-0.17, 0.2, 0.17, 0.2), arc(0, 0.37, 0.07, 0, 1, 8), arc(0, -0.1, 0.31, 0.5, 1, 10), L(-0.38, -0.02, -0.31, -0.1, -0.22, -0.04), L(0.38, -0.02, 0.31, -0.1, 0.22, -0.04)], [L(0, 0.42, 0.36, -0.2, -0.36, -0.2, 0, 0.42), L(0, -0.42, 0.36, 0.2, -0.36, 0.2, 0, -0.42)], [L(-0.36, -0.24, -0.4, 0.26, -0.18, 0.02, 0, 0.34, 0.18, 0.02, 0.4, 0.26, 0.36, -0.24, -0.36, -0.24), L(-0.35, -0.14, 0.35, -0.14)],
    [arc(0, 0, 0.18, 0, 1, 14), ...ray(12, 0.24, 0.42)], [L(-0.26, -0.42, -0.26, 0.12), [...arc(0, 0.12, 0.26, 0.5, 0, 10)], L(0.26, 0.12, 0.26, -0.42), L(-0.34, -0.42, 0.34, -0.42), L(0, -0.42, 0, 0.38)], [L(0, -0.45, 0, 0.2), ...[0, 1, 2, 3].flatMap((i) => [L(0, i * 0.11 - 0.12, 0.12, i * 0.11, 0.02, i * 0.11 + 0.02), L(0, i * 0.11 - 0.12, -0.12, i * 0.11, -0.02, i * 0.11 + 0.02)]), L(0, 0.2, 0, 0.42)], [[[0, -0.45], [0, 0.2], ...arc(0.13, 0.22, 0.13, 0.5, -0.12, 10)]],
    [L(-0.3, -0.1, 0.34, 0.02), arc(0, -0.08, 0.3, 0.5, 1, 9), [...arc(-0.24, 0.12, 0.09, 0.7, 0.05, 6), [-0.2, 0.36]], L(-0.12, -0.4, 0.12, -0.4)], [L(0, -0.24, -0.4, -0.16, -0.4, 0.28, 0, 0.2, 0.4, 0.28, 0.4, -0.16, 0, -0.24, 0, 0.2)], [[...arc(0, -0.06, 0.38, 0.52, 0.98, 10), [-0.38, -0.06]], L(0, -0.06, 0, 0.42), L(-0.2, 0.22, 0.2, 0.22), L(0, 0.38, 0.28, 0.02, 0, 0.02)], [arc(0, 0.22, 0.22, 0.5, 1, 10), L(-0.24, 0.22, 0.24, 0.22), L(0, 0, 0, -0.34), L(-0.18, -0.36, 0.18, -0.36), arc(0, 0.34, 0.08, 0, 1, 8)],
    [L(0, -0.44, 0, 0.36), L(0, -0.1, 0.28, 0.14), L(0, -0.1, -0.28, 0.14), L(0, 0.08, 0.2, 0.32), L(0, 0.08, -0.2, 0.32), L(-0.2, -0.44, 0.2, -0.44)], [0.2, 0, -0.2].map((y) => Array.from({ length: 17 }, (_, i) => [-0.4 + i * 0.05, y + 0.05 * Math.sin(i * 0.785)])), [arc(0, 0, 0.36, 0, 1, 18), L(0, -0.36, 0, 0.36), L(-0.36, 0, 0.36, 0)], [L(0, -0.2, 0, 0.2), L(-0.2, 0, 0.2, 0), L(-0.4, -0.4, 0.4, -0.4, 0.4, 0.4, -0.4, 0.4, -0.4, -0.4)]]; })();
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
function normalFrom(src, k) { // height (grey canvas) -> tangent normals
  const W = src.width, H = src.height, s = src.getContext('2d').getImageData(0, 0, W, H).data, [c, g] = cv(W, H), o = g.createImageData(W, H), at = (x, y) => s[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(nx, ny, 1), i = (y * W + x) * 4; o.data[i] = (nx / l * 0.5 + 0.5) * 255; o.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; o.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[i + 3] = 255; }
  g.putImageData(o, 0, 0); return ctex(c, false);
}
function slabs(N) { // sawn Mankato stone: 1.2 x 0.8 m slabs, bedding running either way, honey to buff; tile 9.6 x 9.6 m
  const rng = mulberry(47), [c, g] = cv(N, N), [h, k] = cv(N, N), pw = N / 8, ph = N / 12; k.fillStyle = '#c8c8c8'; k.fillRect(0, 0, N, N);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) {
    const x = i * pw, y = j * ph, L = 64 + (rng() - 0.5) * 8, hu = 35 + rng() * 5, sa = 30 + rng() * 10, vert = rng() < 0.45; g.fillStyle = `hsl(${hu},${sa}%,${L}%)`; g.fillRect(x, y, pw, ph); g.save(); g.beginPath(); g.rect(x, y, pw, ph); g.clip();
    for (let q = 0; q < 26; q++) { g.fillStyle = `hsla(${hu - 5 + rng() * 8},${sa + 6}%,${rng() < 0.6 ? 38 : 76}%,${0.04 + rng() * 0.12})`; const w = (0.5 + rng() * 5) * N / 1024; if (vert) g.fillRect(x + rng() * pw, y, w, ph); else g.fillRect(x, y + rng() * ph, pw, w); } g.restore();
    g.fillStyle = 'rgba(92,68,40,0.6)'; g.fillRect(x, y, pw, Math.max(1, N / 900)); g.fillRect(x, y, Math.max(1, N / 900), ph); k.fillStyle = '#404040'; k.fillRect(x, y, pw, Math.max(1, N / 700)); k.fillRect(x, y, Math.max(1, N / 700), ph);
  }
  return { map: ctex(c), normalMap: normalFrom(h, 0.9) };
}
function ashlar(N) { // split-face roman-proportioned stone, long and thin; tile 4 x 4 m
  const rng = mulberry(63), [c, g] = cv(N, N), [h, k] = cv(N, N), rows = 44, rh = N / rows, P = [[205, 182, 141], [193, 166, 122], [214, 196, 160], [178, 149, 107], [156, 127, 90], [199, 178, 146], [186, 160, 124]]; g.fillStyle = '#8d7a5c'; g.fillRect(0, 0, N, N); k.fillStyle = '#303030'; k.fillRect(0, 0, N, N);
  for (let r = 0; r < rows; r++) { let x = -rng() * N * 0.08; const m = N / 700; while (x < N) { const w = N * (0.045 + rng() * 0.1), p = P[(rng() * rng() * P.length) | 0], j = 0.88 + rng() * 0.22, e = 150 + rng() * 90; for (const o of [0, -N]) { if (x + o + w < 0) continue; g.fillStyle = `rgb(${p.map((q) => (q * j) | 0)})`; g.fillRect(x + o + m, r * rh + m, w - 2 * m, rh - 2 * m); k.fillStyle = `rgb(${e | 0},${e | 0},${e | 0})`; k.fillRect(x + o + m, r * rh + m, w - 2 * m, rh - 2 * m); for (let q = 0; q < 5; q++) { const a = x + o + rng() * w, b = r * rh + rng() * rh; g.fillStyle = `rgba(${rng() < 0.5 ? '70,50,30' : '240,225,195'},0.13)`; g.fillRect(a, b, rng() * w * 0.4, rh * 0.3); k.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},0.22)`; k.fillRect(a, b, rng() * w * 0.5, rh * 0.35); } } x += w; } }
  return { map: ctex(c), normalMap: normalFrom(h, 1.6) };
}
function flamed(N, base) { // granite with a flamed face: angular grains of feldspar, quartz and mica a few millimetres across, each standing at its own height
  const rng = mulberry(5), [c, g] = cv(N, N), [h, k] = cv(N, N), P = [['#a08b80', 0.30], ['#b7a79c', 0.22], ['#8b7a72', 0.22], ['#6d625d', 0.13], ['#3b3431', 0.13]]; g.fillStyle = base; g.fillRect(0, 0, N, N); k.fillStyle = '#808080'; k.fillRect(0, 0, N, N);
  for (let i = 0; i < N * N / 7; i++) { let v = rng(), q = P[0][0], b = 0; for (const [t, w] of P) { q = t; if ((v -= w) <= 0) break; b++; } const x = rng() * N, y = rng() * N, r = (0.7 + rng() * rng() * 2.3) * N / 512, a = rng() * 6.28, z = (b === 4 ? 70 : 105 + rng() * 110) | 0; g.fillStyle = q; k.fillStyle = `rgb(${z},${z},${z})`;
    for (const ox of x < r * 1.5 ? [0, N] : x > N - r * 1.5 ? [0, -N] : [0]) for (const oy of y < r * 1.5 ? [0, N] : y > N - r * 1.5 ? [0, -N] : [0]) for (const e of [g, k]) { e.beginPath(); for (let j = 0; j < 5; j++) { const t = a + j * 1.257; e.lineTo(x + ox + Math.cos(t) * r * (j & 1 ? 1.3 : 0.8), y + oy + Math.sin(t) * r); } e.fill(); } }
  return { map: ctex(c), normalMap: normalFrom(h, 0.55) };
}
function pavers(N) { // clay pavers, 30 cm, sanded joints; every one sits a hair higher or lower than the next
  const rng = mulberry(9), [c, g] = cv(N, N), [h, k] = cv(N, N), n = 16, w = N / n, m = Math.max(1, N / 700); g.fillStyle = '#5d5146'; g.fillRect(0, 0, N, N); k.fillStyle = '#505050'; k.fillRect(0, 0, N, N);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * w, y = j * w, e = 165 + rng() * 40 | 0; g.fillStyle = `hsl(${24 + rng() * 6},${11 + rng() * 5}%,${49 + rng() * 8}%)`; g.fillRect(x, y, w - m, w - m); k.fillStyle = `rgb(${e},${e},${e})`; k.fillRect(x, y, w - m, w - m);
    for (let q = 0; q < 34; q++) { const a = x + rng() * (w - m - 2), b = y + rng() * (w - m - 2), l = rng() < 0.5; g.fillStyle = l ? 'rgba(235,222,205,0.10)' : 'rgba(50,38,28,0.12)'; k.fillStyle = l ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'; const z = 1 + rng() * 2.5; g.fillRect(a, b, z, z); k.fillRect(a, b, z, z); } }
  return { map: ctex(c), normalMap: normalFrom(h, 1.1) };
}
// Sixty years of weather, read from 5 m to 200 m. top: height of the coping above grade, run: how far its streaks reach; cells: stones to the tile of the map, each re-toned so the tile never shows; grey: how much of the map's yellow goes
const LB_VARY = 'varying vec3 vLbP, vLbN;', LB_NOISE = `
  float lbH(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float lbN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(lbH(i), lbH(i + vec2(1.0, 0.0)), f.x), mix(lbH(i + vec2(0.0, 1.0)), lbH(i + 1.0), f.x), f.y); }
  float lbF(vec2 p, float w) { return w > 0.8 ? 0.5 : mix(lbN(p), 0.5, smoothstep(0.3, 0.8, w)); }`;
const lbVert = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LB_VARY).replace('#include <fog_vertex>', '#include <fog_vertex>\n vLbP = (modelMatrix * vec4(transformed, 1.0)).xyz; vLbN = normalize(mat3(modelMatrix) * objectNormal);'); };
// wlAO: by this name src/gi.js knows a wall and lights its shade as it does the brick of the halls (without it the granite lay a stop and a half too dark)
function weathered(mat, key, y0, { top = 0, run = 2, cells = null, grey = 0, damp = 1, amount = 1 } = {}) {
  return patch(mat, 'libage' + key, (sh) => {
    lbVert(sh); sh.uniforms.uLbY = { value: new THREE.Vector2(y0, y0 + top) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nconst float wlAO = 1.0; uniform vec2 uLbY; ' + LB_VARY + LB_NOISE).replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 n = normalize(vLbN), c = diffuseColor.rgb; float up = smoothstep(0.5, 0.9, n.y), gy = vLbP.y - uLbY.x; vec2 h = normalize(vec2(-n.z, n.x) + 1e-5), w = up > 0.5 ? vLbP.xz : vec2(dot(vLbP.xz, h), vLbP.y); float q = max(length(dFdx(w)), length(dFdy(w)));
        c = mix(c, vec3(dot(c, vec3(0.30, 0.55, 0.15))) * vec3(1.06, 1.0, 0.88), ${grey.toFixed(2)});
        ${cells ? `vec2 id = floor(vMapUv * vec2(${cells[0].toFixed(1)}, ${cells[1].toFixed(1)}) + 0.001); float t1 = lbH(mod(id, 997.0) + 3.0), t2 = lbH(mod(id, 997.0) + 41.0); c *= mix(vec3(0.84, 0.81, 0.77), vec3(1.10, 1.09, 1.07), t1) * mix(vec3(1.03, 0.99, 0.92), vec3(0.97, 1.0, 1.05), t2);
        { vec2 e = t2 > 0.5 ? w.yx : w; float s1 = lbF(e * vec2(1.3, 21.0) + t1 * 90.0, q * 21.0), s2 = lbF(e * vec2(4.0, 67.0) + t2 * 90.0, q * 67.0), v = smoothstep(0.60, 0.74, lbF(e * vec2(0.8, 6.0) + t1 * 40.0, q * 6.0)); c *= 1.0 + 0.34 * (s1 - 0.5) + 0.30 * (s2 - 0.5); c = mix(c, c * vec3(0.80, 0.70, 0.56), 0.55 * v); } // sawn across its bed: fine layers, here and there a rusty one` : ''}
        float b1 = lbN(w * vec2(0.11, 0.15) + 5.0), b2 = lbN(w * vec2(0.47, 0.62) + 19.0), b3 = lbF(w * vec2(1.7, 2.3), q * 2.3), big = b1 * 0.45 + b2 * 0.35 + b3 * 0.20; c *= 1.0 + ${(0.46 * amount).toFixed(3)} * (big - 0.5);
        c *= mix(vec3(1.0), mix(vec3(1.04, 0.985, 0.91), vec3(0.96, 1.0, 1.04), smoothstep(0.35, 0.65, b2)), ${Math.min(1, amount).toFixed(2)});
        if (up < 0.5) { ${top ? `float d = max(uLbY.y - vLbP.y, 0.0), st = lbF(vec2(w.x * 1.3, d * 0.06), q * 1.3) * 0.45 + lbF(vec2(w.x * 4.7, d * 0.13), q * 4.7) * 0.33 + lbF(vec2(w.x * 15.0, d * 0.4), q * 15.0) * 0.22, len = ${run.toFixed(1)} * (0.25 + 1.5 * lbN(vec2(w.x * 0.8, 7.0)));
          c *= mix(vec3(1.0), vec3(0.53, 0.51, 0.49), ${Math.min(1.25, amount).toFixed(2)} * smoothstep(0.45, 0.72, st) * exp(-d / len)); c *= 1.0 - 0.30 * exp(-d * 2.2) * (0.4 + 0.6 * st); c = mix(c, c * 1.22 + 0.02, 0.5 * smoothstep(0.60, 0.80, 1.0 - st) * smoothstep(0.45, 0.7, b2));` : ''}
          float dm = ${damp.toFixed(2)} * (1.0 - smoothstep(0.06, 0.35 + 1.1 * b2, gy)); c *= mix(vec3(1.0), vec3(0.60, 0.57, 0.52), dm); }   // rain splashed up from the paving
        else { float s1 = lbF(w * 0.9 + 60.0, q * 0.9) * 0.6 + lbF(w * 3.1, q * 3.1) * 0.4, spot = smoothstep(0.80, 0.88, lbF(w * 5.3 + 9.0, q * 5.3)) * (1.0 - smoothstep(0.01, 0.05, q)); c *= 1.0 - 0.30 * smoothstep(0.50, 0.75, s1); c *= 1.0 - 0.35 * spot; }   // leaf stains, gum, water marks
        diffuseColor.rgb = c; }`);
  });
}
// Big sheets of tinted glass with the reading rooms behind them: ceiling with rows of lights, shelves and columns at the back, seen in true perspective
function hallGlass(mat, y0) {
  return patch(mat, 'libglass', (sh) => {
    glassUniforms(sh); lbVert(sh); sh.uniforms.uLbY = { value: y0 };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLbY; ' + LB_VARY + GLASS_GLSL).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 v = normalize(vLbP - cameraPosition), n = normalize(vLbN); if (dot(v, n) > 0.0) n = -n; vec3 T = normalize(vec3(n.z, 0.0, -n.x)); float x = dot(vLbP, T), y = vLbP.y - uLbY;
        float f0 = y < 4.35 ? 0.0 : y < 10.9 ? 4.7 : 10.9 + 3.55 * floor((y - 10.9) / 3.55), f1 = y < 4.35 ? 4.1 : y < 10.9 ? 10.0 : f0 + 3.2, D = 11.0;
        vec3 r = vec3(dot(v, T), v.y, max(dot(v, -n), 0.02)); float tb = D / r.z, tv = r.y > 0.0 ? (f1 - y) / max(r.y, 1e-4) : (y - f0) / max(-r.y, 1e-4), t = max(min(tb, tv), 0.0); vec3 p = vec3(x + r.x * t, y + r.y * t, r.z * t); float px = max(fwidth(x), 1e-3) * (1.0 + t * 0.3), sec = mH(vec2(floor(p.x / 7.2), f0)), on = 0.45 + 0.55 * step(0.25, sec), fall = exp(-p.z * 0.13); vec3 c;
        if (tb < tv) { float hh = (p.y - f0) / (f1 - f0), col = 1.0 - smoothstep(0.35, 0.35 + px * 2.0, abs(mod(p.x, 7.2) - 3.6)), sh1 = step(hh, 0.55) * step(0.35, mH(vec2(floor(p.x / 3.6), f0 + 3.0))), bk = mix(mH(vec2(floor(p.x * 14.0), floor(hh * 13.0))), 0.5, smoothstep(0.03, 0.12, px)); c = mix(vec3(0.42, 0.37, 0.29), mix(vec3(0.10, 0.07, 0.05), vec3(0.34, 0.22, 0.15), bk), sh1); c = mix(c, vec3(0.50, 0.47, 0.41), col); c *= 0.30 * on; }
        else if (r.y > 0.0) { vec2 g = abs(fract(vec2(p.x / 2.4, p.z / 1.8)) - 0.5); float l = (1.0 - smoothstep(0.24, 0.26 + px * 0.5, g.x)) * (1.0 - smoothstep(0.06, 0.08 + px * 0.5, g.y)); c = vec3(0.13, 0.125, 0.115) * on + vec3(1.0, 0.93, 0.80) * l * 1.5 * step(0.25, sec) * (0.5 + 0.5 * fall); }
        else { c = vec3(0.15, 0.13, 0.11) * (0.25 * on + 0.75 * exp(-p.z * 0.6)); float tab = step(0.55, mH(floor(vec2(p.x / 2.6, p.z / 2.4)) + f0)) * step(abs(fract(p.x / 2.6) - 0.5), 0.30) * step(abs(fract(p.z / 2.4) - 0.5), 0.22); c = mix(c, vec3(0.16, 0.10, 0.06) * on, tab); }
        vec2 w = vec2(x, y), pn = floor(w * vec2(0.617, 0.37) + 0.01); float d1 = mH(pn + 2.0); n = paneNormal(vLbP, n, (vec2(mH(pn), mH(pn + 5.3)) - 0.5) * 3.0, 0.35); vec4 gl = glassLook(v, n);
        float dust = 0.012 * (1.0 - smoothstep(0.0, 0.7, y)); totalEmissiveRadiance += c * vec3(0.72, 0.70, 0.64) * (0.7 + 0.5 * d1) * (1.0 - gl.a) + gl.rgb * gl.a * (0.8 + 0.3 * d1) + dust; }`);
  });
}
// the underside of the podium: plaster in panels of 1.7 m with a shadow gap, water stains towards the edge
const soffitSkin = (mat) => patch(mat, 'libsoffit', (sh) => { lbVert(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nconst float wlAO = 1.0; ' + LB_VARY + LB_NOISE).replace('#include <map_fragment>', `{ vec2 w = vLbP.xz, g = abs(fract(w / 1.7) - 0.5) * 1.7; float px = max(fwidth(w.x), fwidth(w.y)), e = 0.85 - max(g.x, g.y); diffuseColor.rgb *= (0.86 + 0.28 * lbN(w * 0.7)) * (0.95 + 0.10 * lbH(floor(w / 1.7))) * (1.0 - 0.6 * (1.0 - smoothstep(0.008, 0.008 + px, e)) * min(1.0, 0.016 / px)); }`).replace('#include <opaque_fragment>', 'outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.59, 0.11))), outgoingLight, 0.35); /* the baked light off the paving is yellower than the stone looks */\n#include <opaque_fragment>'); });


export function buildLibraryExterior(data, scene, T) {
  const door = data.libDoor, tower = data.buildings.find((b) => b.id === 1185999646), base = data.buildings.find((b) => b.id === 16109833), F = libFrame(door), lite = T.lite;
  const root = new THREE.Group(); root.position.set(door.face[0], baseOf(base), -door.face[1]); root.rotation.y = F.a; scene.add(root);
  const S = slabs(lite ? 512 : 1024), A = ashlar(lite ? 512 : 1024), std = (o) => new THREE.MeshStandardMaterial(o);
  const pinkG = flamed(lite ? 256 : 512, '#8d7d75');
  const Y0 = baseOf(base), W_ = (m, key, o) => weathered(m, key, Y0, o);
  const M = {
    slab: W_(limestone(std({ ...S, roughness: 0.84, color: 0xd9d4ca, normalScale: new THREE.Vector2(1.5, 1.5) })), 'slab', { top: SHO - 0.55, run: 14, cells: [8, 12], grey: 0.68, amount: 1.6, damp: 0 }), rib: W_(limestone(std({ color: 0xb8a98c, roughness: 0.82 })), 'rib', { top: CR - 0.4, run: 5, grey: 0.25, damp: 0 }),
    brick: W_(std({ ...A, roughness: 0.95, color: 0xd6cdbd, normalScale: new THREE.Vector2(1.7, 1.7) }), 'ash', { top: TOPP - 0.3, run: 4.2, grey: 0.48, amount: 1.15, damp: 0 }), cap: W_(limestone(std({ color: 0xb8ad98, roughness: 0.84 })), 'cap', { grey: 0.3, damp: 0, amount: 0.8 }),
    dark: std({ color: 0x1c1a18, roughness: 0.42, metalness: 0.55 }), soffit: soffitSkin(std({ color: 0xb8bfd0, roughness: 0.92 })), gran: W_(std({ ...pinkG, roughness: 0.66 }), 'gran', { damp: 0.8, amount: 0.7 }), wallG: W_(std({ ...pinkG, color: 0xd2cbc6, roughness: 0.5 }), 'wallg', { damp: 0.6, amount: 0.7 }), steel: std({ color: 0x9a9c9c, roughness: 0.32, metalness: 0.9 }), gild: std({ color: 0xd8a040, roughness: 0.42, metalness: 0.45 }),
    glass: hallGlass(std({ color: 0x04050a, roughness: 0.05 }), Y0), roof: roofPatch(std({ color: 0xffffff, roughness: 1 }), 'flat', { tone: [2, 0.55, F.a, 0.31] }), pave: W_(std({ ...pavers(lite ? 512 : 1024), roughness: 0.93 }), 'pave', { amount: 0.8 }), soil: std({ color: 0x3a2f25, roughness: 1 }),
  }, G = Object.fromEntries([...Object.keys(M), 'eased'].map((k) => [k, []])); M.eased = M.gran; for (const k of ['brick', 'roof', 'cap', 'glass', 'wallG']) M[k].shadowSide = THREE.DoubleSide; // single sheets: without it the podium throws no shadow on the walls under it
  // box with uvs in metres / tile
  const TILE = { slab: 9.6, brick: 4, gran: 0.9, eased: 0.9, wallG: 0.9, pave: 4.8 };
  const far = []; // plain boxes that stand in for the eased stone from 110 m
  const uvM = (g, t) => { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); u[i * 2] = (ay > 0.7 ? p.getX(i) : ax > az ? -p.getZ(i) * Math.sign(n.getX(i)) : p.getX(i) * Math.sign(n.getZ(i) || 1)) / t; u[i * 2 + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / t; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; };
  const add = (k, g) => { g = g.index ? g.toNonIndexed() : g; G[k].push(uvM(g, TILE[k] || 2)); };
  const box = (k, x0, x1, y0, y1, z0, z1) => add(k, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const arris = (k, x0, x1, y0, y1, z0, z1, r = 0.018) => { far.push(uvM(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed(), TILE[k])); add(k, new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); }; // cut stone with its edges eased
  const face = (k, a, b, y0, y1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.003) return; add(k, new THREE.PlaneGeometry(L, y1 - y0).rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0])).translate((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2)); };

  // ---------- tower ----------
  const bay = 14.9, yb = MB;
  box('slab', -bay, bay, yb, SHO - 0.55, -41, -0.35);                                                  // centre slab, front to back
  box('slab', -21.4, 21.4, yb, SHO - 0.55, -36, -5.2);                                                 // shoulders, set back
  for (const s of [-1, 1]) { const a = s < 0 ? -bay : MW / 2 + 0.16, b = s < 0 ? -MW / 2 - 0.16 : bay; box('slab', a, b, yb, SHO - 0.55, -0.4, 0.3); } // piers either side of the mural
  box('dark', -MW / 2 - 0.16, MW / 2 + 0.16, yb - 0.05, SHO - 0.5, -0.36, -0.12);                         // black reveal behind it
  box('dark', -bay - 0.06, bay + 0.06, SHO - 0.55, SHO, -41.05, 0.38); box('dark', -21.5, 21.5, SHO - 0.62, SHO - 0.08, -36.06, -5.12);
  for (let x = -bay; x < bay; x += 0.42) box('dark', x, x + 0.07, SHO - 0.55, SHO + 0.02, 0.36, 0.44);       // ribbed fascia
  for (const s of [-1, 1]) { const x = s * bay; box('glass', Math.min(x, x + s * 0.03), Math.max(x, x + s * 0.03), TOPP, SHO - 0.6, -5.15, -3.75); for (let y = TOPP + 1.2; y < SHO - 1; y += 3.55) box('dark', Math.min(x, x + s * 0.07), Math.max(x, x + s * 0.07), y, y + 0.9, -5.15, -3.75); }
  // crown: folded stone plates over a dark core
  box('dark', -14.5, 14.5, SHO - 0.7, CR - 0.4, -34.6, -6.1);
  const rib = (x, z, ry) => { const sh = new THREE.Shape([[-0.6, 0], [0.6, 0], [0.5, 0.12], [0.34, 0.66], [-0.34, 0.66], [-0.5, 0.12]].map((q) => new THREE.Vector2(...q))); add('rib', new THREE.ExtrudeGeometry(sh, { depth: CR - SHO - 0.2, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(1, 1, -1).rotateY(ry).translate(x, SHO - 0.1, z)); };
  { // mirrored extrusions need their winding put back
    const n = 23, p = 29.4 / n; for (let i = 0; i < n; i++) { const x = -14.7 + (i + 0.5) * p; rib(x, -6.12, 0); rib(x, -34.6, Math.PI); } const m = 22, q = 28.5 / m; for (let i = 0; i < m; i++) { const z = -34.6 + (i + 0.5) * q; rib(14.5, z, Math.PI / 2); rib(-14.5, z, -Math.PI / 2); }
    for (const g of G.rib) { const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (const r of [a, b]) for (let k = 0; k < 3; k++) { const t = r[i + 3 + k]; r[i + 3 + k] = r[i + 6 + k]; r[i + 6 + k] = t; } g.computeVertexNormals(); }
  }
  box('cap', -15.1, 15.1, CR - 0.4, CR, -35.2, -5.45);

  // ---------- the mural ----------
  if (T.wordOfLife?.map) {
    // About 4,000 traced stones. Each one takes its own piece (offset and turn) of a granite sheet, its own polish, and sits a hair out of true.
    const { map, stones, gold, granite } = T.wordOfLife, mat = patch(std({ map, roughness: 0.3, metalness: 0, envMapIntensity: 0.6 }), 'mural', (sh) => {
      Object.assign(sh.uniforms, { tStone: (mat.userData.tStone ||= { value: stones }), tGold: { value: gold }, tGran: { value: granite } });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tStone, tGold, tGran; float muPolish, muGold, muHash, muW; vec2 muEdge;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 p = vMapUv * vec2(${MW.toFixed(2)}, ${MH.toFixed(2)}), px = dFdx(p), py = dFdy(p); muW = max(length(px), length(py));
          vec3 st = texture2D(tStone, vMapUv).rgb * 255.0; muHash = st.r / 255.0; float grain = st.g / 255.0, sp = floor(st.b / 64.0); muPolish = (st.b - sp * 64.0) / 100.0; muGold = texture2D(tGold, vMapUv).r;
          // where the next stone begins: one step of the stone map to each side; the arris of a stone turns away from its face there
          muEdge = vec2(0.0); float joint = 0.0, close = 1.0 - smoothstep(0.03, 0.10, muW); if (close > 0.0) { vec2 e = 1.0 / vec2(textureSize(tStone, 0)); vec4 q = vec4(textureLod(tStone, vMapUv + vec2(e.x, 0.0), 0.0).r, textureLod(tStone, vMapUv - vec2(e.x, 0.0), 0.0).r, textureLod(tStone, vMapUv + vec2(0.0, e.y), 0.0).r, textureLod(tStone, vMapUv - vec2(0.0, e.y), 0.0).r); q = step(vec4(0.002), abs(q - muHash)) * close; muEdge = vec2(q.x - q.y, q.z - q.w); joint = min(1.0, dot(q, vec4(0.5))); }
          // seen from afar the drawing has to carry: every tone is set off against what surrounds it
          { vec3 lw = vec3(0.3, 0.59, 0.11); float far = smoothstep(0.02, 0.12, muW), away = smoothstep(75.0, 135.0, length(vViewPosition)), a0 = dot(diffuseColor.rgb, lw), b0 = dot(texture2D(map, vMapUv, 3.2).rgb, lw), b1 = dot(texture2D(map, vMapUv, 5.0).rgb, lw); diffuseColor.rgb *= pow(clamp((a0 + 0.01) / (mix(b0, b1, 0.4) + 0.01), 0.35, 1.7), mix(mix(0.45, 0.62, far), 0.40, away)); }
          float a = muHash * 6.2832 * 7.0, c = cos(a), s = sin(a); mat2 r = mat2(c, s, -s, c) / (sp > 0.5 && sp < 1.5 ? 2.6 : 1.5); vec3 g = textureGrad(tGran, r * p + fract(vec2(muHash * 37.0, muHash * 91.0)), r * px, r * py).rgb;
          float v = sp < 0.5 ? g.r : sp < 1.5 ? g.g : g.b, k = (0.35 + 1.05 * grain) * (1.0 - muGold);
          float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = max(vec3(0.0), diffuseColor.rgb * (1.0 + (v - 0.5) * 1.5 * k) + (v - 0.5) * 0.05 * k); // feldspar and mica also show in the dark stones
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.99, 0.95), clamp((v - 0.5) * 2.0, -1.0, 1.0) * k * step(l, 0.6));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.6, 0.17) * clamp(0.5 + 0.8 * l + (g.r - 0.5) * 0.6, 0.0, 1.0), muGold);
          float away = smoothstep(75.0, 135.0, length(vViewPosition)); diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(mix(1.38, 1.12, away))) * mix(0.92, 0.71, away); diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, mix(0.86, 1.08, away))); /* from across the lawn: softer, and the tans and ochres of the granites kept */ float t1 = fract(muHash * 71.3) - 0.5, t2 = fract(muHash * 29.7) - 0.5, own = 1.0 - smoothstep(0.03, 0.14, muW);
          diffuseColor.rgb *= (1.0 + 0.30 * t1 * own) * (1.0 + 0.10 * t2 * own * vec3(1.0, 0.0, -1.2)) * (1.0 - 0.45 * joint); } // the traced picture is lighter and flatter than the stones in the photographs`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(0.30 + 0.75 * muPolish, 0.5, smoothstep(0.05, 0.2, muW)), 0.28, muGold);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = muGold * 0.75;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vec3(fract(muHash * 57.3) - 0.5, fract(muHash * 133.7) - 0.5, 0.0) * 0.030 * (1.0 - smoothstep(0.08, 0.3, muW)) + vec3(muEdge, 0.0) * 0.30);')
        // honed stone in the open: a thin film of dust breaks the mirror of the sky and the sun that lay over the whole wall; only the well polished stones flash
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float sheen = mix(0.10, 0.45, smoothstep(0.35, 0.05, muPolish)); sheen = mix(sheen, 1.0, muGold); reflectedLight.directSpecular *= sheen; reflectedLight.indirectSpecular *= sheen; }');
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), mat); m.position.set(0, MB + MH / 2, -0.06); m.receiveShadow = true; m.name = 'word-of-life'; root.add(m);
  }

  // ---------- podium: upper storey ----------
  const n = UP.length, SL = 0.46, S0 = 6.0, S1 = 9.2;
  for (let i = 0; i < n; i++) {
    const a = UP[i], b = UP[(i + 1) % n]; if (i === 2) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], inn = [d[1], -d[0]], P = (s, e = 0) => [a[0] + d[0] * s + inn[0] * e, a[1] + d[1] * s + inn[1] * e];
    const blank = i === 0 || i === 4, slits = []; if (!blank) for (let s = 3.2; s < L - 2; s += 3.4) slits.push(s);
    let s0 = 0; for (const s of slits) { face('brick', P(s0), P(s - SL / 2), SOFF, TOPP - 0.3); face('brick', P(s - SL / 2), P(s + SL / 2), SOFF, S0); face('brick', P(s - SL / 2), P(s + SL / 2), S1, TOPP - 0.3); face('brick', P(s - SL / 2), P(s - SL / 2, 0.32), S0, S1); face('brick', P(s + SL / 2, 0.32), P(s + SL / 2), S0, S1); face('glass', P(s - SL / 2, 0.32), P(s + SL / 2, 0.32), S0, S1); s0 = s + SL / 2; }
    face('brick', P(s0), P(L), SOFF, TOPP - 0.3);
    for (let s = 9.2; s < L - 4; s += 9.2) face('dark', P(s - 0.012, -0.012), P(s + 0.012, -0.012), SOFF + 0.3, TOPP - 0.3);           // movement joints
    const solid = (k, s, t, e0, e1, y0, y1) => { const p = P(s, e0), q = P(t, e1); box(k, Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[1], q[1]), Math.max(p[1], q[1])); };
    const co = (j) => { const p = UP[(j - 1 + n) % n], q = UP[j], r = UP[(j + 1) % n]; return Math.sign((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])); }, e = (j) => (co(j) < 0 ? 0.09 : -0.42), ea = i === 3 ? 0.09 : e(i), eb = i === 1 ? 0.09 : e((i + 1) % n);   // mitred by butting: out at the outer corners, back at the inner ones
    solid('cap', -ea, L + eb, -0.09, 0.42, TOPP - 0.26, TOPP); solid('cap', -ea + 0.03, L + eb - 0.03, -0.05, 0.02, TOPP - 0.34, TOPP - 0.26); face('brick', P(L, 0.40), P(0, 0.40), TOPP - 0.46, TOPP - 0.26);   // coping with a drip, back of the parapet
    solid('cap', 0, L, -0.045, 0.02, SOFF, SOFF + 0.22);
    for (const s of slits) { solid('cap', s - SL / 2 - 0.10, s + SL / 2 + 0.10, -0.055, 0.30, S0 - 0.13, S0); for (const g of [-1, 1]) solid('dark', s + g * (SL / 2 - 0.02) - 0.02, s + g * (SL / 2 - 0.02) + 0.02, 0.26, 0.34, S0, S1); solid('dark', s - SL / 2, s + SL / 2, 0.26, 0.34, (S0 + S1) / 2 - 0.02, (S0 + S1) / 2 + 0.02); }
  }
  const shape = (r) => new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, -z)));
  { const s = shape(UP.map(([x, z], i) => (i === 2 || i === 3 ? [x, -2] : [x, z]))); add('roof', new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, TOPP - 0.45, 0)); const inner = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).scale(1, 1, -1); void inner;
    const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).toNonIndexed(), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); add('soffit', g.translate(0, SOFF + 0.01, 0)); }
  box('roof', -20, 20, TOPP - 0.5, 12.6, -47, -36);

  // ---------- ground floor: dark granite, tall glass, granite piers ----------
  const inn = (x, y) => (x - door.face[0]) * door.dir[0] + (y - door.face[1]) * door.dir[1], NORTH = [inn(421.6, -20.46) + 4.2, inn(416.2, -20.74) - 4.2]; // the two surveyed doors on the north side (OpenStreetMap) stand in a glazed stretch like that of the south court: a guess, no picture shows this side
  if (!lite) for (const s of [-1, 1]) for (const k of [2, 3]) { // hinged doors either side of the sliding ones: narrow frames, kick rail, push bar (kind and number assumed)
    const x = s * (k + 0.5) * 1.62 , z = -RECESS + 0.03; if (Math.abs(x) < 3.3) continue; box('dark', x - 0.79, x + 0.79, 2.34, 2.44, z - 0.05, z + 0.07); for (const h of [-1, 1]) { const c = x + h * 0.385, o = c + h * 0.34, i = c - h * 0.335; for (const q of [o, i]) box('dark', q - 0.03, q + 0.03, 0.02, 2.34, z - 0.02, z + 0.055); box('dark', c - 0.37, c + 0.37, 0.02, 0.27, z - 0.02, z + 0.05); box('dark', c - 0.37, c + 0.37, 2.25, 2.34, z - 0.02, z + 0.05); box('steel', c - 0.30, c + 0.30, 1.0, 1.035, z + 0.095, z + 0.12); for (const q of [-0.27, 0.27]) box('steel', c + q - 0.012, c + q + 0.012, 1.005, 1.03, z + 0.05, z + 0.1); box('steel', i - 0.016, i + 0.016, 1.12, 1.52, z + 0.10, z + 0.125); } }
  // twenty plain symbols of Christ are engraved in the granite round the ground floor and gilded (same pages): old common signs, drawn here from scratch; which ones, their size and places are assumed
  const COURSES = [1.42, 2.82], emblem = (k, p, d) => { const lines = EMBLEMS[k % EMBLEMS.length], w = 0.02; for (const l of lines) for (let j = 0; j + 1 < l.length; j++) { const [x0, y0] = l[j], [x1, y1] = l[j + 1], q = Math.hypot(x1 - x0, y1 - y0); if (q < 1e-4) continue; const nx = -(y1 - y0) / q * w, ny = (x1 - x0) / q * w, ex = (x1 - x0) / q * w * 0.5, ey = (y1 - y0) / q * w * 0.5, V = (x, y) => [p[0] + d[0] * x, 2.12 + y, p[1] + d[1] * x], A = V(x0 - ex - nx, y0 - ey - ny), B = V(x1 + ex - nx, y1 + ey - ny), C = V(x1 + ex + nx, y1 + ey + ny), D = V(x0 - ex + nx, y0 - ey + ny), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.computeVertexNormals(); add('gild', g); } };
  const W2 = 2.6, HD = door.height + 0.2;
  for (let i = 0; i < LOW.length; i++) {
    const a = LOW[i], b = LOW[(i + 1) % LOW.length], entr = i === 2, glazed = entr || i === 1 || i === 3, top = entr ? MB : SOFF + 0.05, L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], P = (s, e = 0) => [a[0] + d[0] * s - d[1] * e, a[1] + d[1] * s + d[0] * e];
    const k = glazed ? 'glass' : 'wallG';
    if (i === 6) { const [p, q] = NORTH.map((x) => a[0] - x); face(k, P(0), P(p), 0, top); face('glass', P(p), P(q), 0, top); face(k, P(q), P(L), 0, top); for (let s = p, n = Math.round((q - p) / 1.62), j = 0; j <= n; j++, s = p + (q - p) * j / n) { const e = P(s, 0.02); box('dark', e[0] - 0.045, e[0] + 0.045, 0, top, e[1] - 0.07, e[1] + 0.07); } box('dark', a[0] - q, a[0] - p, 2.7, 2.84, a[1] - 0.07, a[1] + 0.04); }
    else if (entr) { const c = -a[0]; face(k, P(0), P(c - W2 - 0.1), 0, top); face(k, P(c + W2 + 0.1), P(L), 0, top); face(k, P(c - W2 - 0.1), P(c + W2 + 0.1), HD, top); } else face(k, a, b, 0, top);
    const step = glazed ? 1.62 : 1.6; for (let s = entr ? (-a[0]) % step : step; s < L; s += step) { if (i === 6 && a[0] - s < NORTH[0] && a[0] - s > NORTH[1]) continue; if (entr && Math.abs(s + a[0]) < W2) { const q = P(s, 0.03); box('dark', q[0] - 0.04, q[0] + 0.04, HD, top, q[1] - 0.05, q[1] + 0.05); continue; } if (!glazed) { face('dark', P(s - 0.0035, 0.0032), P(s + 0.0035, 0.0032), 0, top); continue; } const q = P(s, 0.02), w = 0.045; box('dark', q[0] - (Math.abs(d[0]) > 0.5 ? w : 0.07), q[0] + (Math.abs(d[0]) > 0.5 ? w : 0.07), 0, top, q[1] - (Math.abs(d[0]) > 0.5 ? 0.07 : w), q[1] + (Math.abs(d[0]) > 0.5 ? 0.07 : w)); }
    if (!glazed) { // the first floor and its columns are clad in the same tweed granite (history pages of the university): slabs in three courses, the joints assumed
      const cut = i === 6 ? [[0, a[0] - NORTH[0]], [a[0] - NORTH[1], L]] : [[0, L]]; for (const y of COURSES) for (const [p, q] of cut) { const A = P(p, 0.003), B = P(q, 0.003); face('dark', A, B, y - 0.0035, y + 0.0035); }
      if (i !== 6) for (let k = 0, s = 1.6 * (i === 0 || i === 4 ? 2.5 : 8.5); s < L - 1.5; s += 1.6 * (i === 0 || i === 4 ? 4 : 9)) { if (k < 6) emblem((i === 0 ? 0 : i === 4 ? 4 : i === 5 ? 8 : 14) + k++, P(s, 0.004), d); } }
    if (glazed) for (const y of entr ? [HD, 5.1] : [2.7]) { if (Math.abs(d[0]) > 0.5) box('dark', Math.min(a[0], b[0]), Math.max(a[0], b[0]), y, y + 0.14, a[1] - 0.04, a[1] + 0.07); else box('dark', a[0] - 0.07, a[0] + 0.07, y, y + 0.14, Math.min(a[1], b[1]), Math.max(a[1], b[1])); }
  }
  box('dark', -15, 15, MB - 1.75, MB - 0.02, -RECESS, 0.26); for (let x = -14.9; x < 14.9; x += 0.42) box('dark', x, x + 0.07, MB - 1.7, MB - 0.1, 0.25, 0.34); // black ribbed fascia under the mural
  arris('eased', -0.48, 0.48, -0.05, MB - 1.7, -0.75, 0.05); for (const x of [-7.2, 7.2]) arris('eased', x - 0.3, x + 0.3, -0.05, MB - 1.7, -0.6, 0);
  for (const s of [-1, 1]) { const x = s < 0 ? -12 : 11; box('gran', Math.min(x, x - s * 0.02) - 0.01, Math.max(x, x - s * 0.02) + 0.01, SOFF, MB - 1.7, -RECESS, 0); }
  for (const [x, z] of COLS) { arris('eased', x - 0.45, x + 0.45, -0.05, SOFF + 0.02, z - 0.45, z + 0.45); if (!lite) for (const y of COURSES) box('dark', x - 0.4505, x + 0.4505, y - 0.003, y + 0.003, z - 0.4505, z + 0.4505); }
  { const g = new THREE.PlaneGeometry(29.8, RECESS + 0.2).rotateX(Math.PI / 2).translate(0, MB - 1.76, -RECESS / 2 + 0.1); add('soffit', g); } // plaster under the mural like that of the wings: a guess, but no black hole
  { // kerb of the pool: granite blocks with eased edges on a bed of mortar (src/world.js draws the bed)
    const pool = data.areas.find((q) => q.n === 'Hesburgh Library Reflecting Pool'), top0 = pool?.kerbTop; if (top0 != null) { const r = pool.o, o2 = outset(r, 0.62), top = top0 - Y0, lv = (pool.level ?? 0) - Y0, loc = ([x, y]) => [(x - door.face[0]) * door.dir[0] + (y - door.face[1]) * door.dir[1], (x - door.face[0]) * door.out[0] + (y - door.face[1]) * door.out[1]], mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, I = [loc(r[i]), loc(r[j])], O = [loc(o2[i]), loc(o2[j])], L = Math.hypot(I[1][0] - I[0][0], I[1][1] - I[0][1]), n = Math.round(L / 1.55), e = 0.003 / L;
        const SEC = [[1, top - 0.55], [1, top - 0.02], [0.965, top], [0.035, top], [0, top - 0.02], [0, lv - 0.25]], pt = (t, [f, y]) => { const a = mix(I[0], I[1], t), b = mix(O[0], O[1], t), c = mix(a, b, f); return [c[0], y, c[1]]; }, pos = [], cw = (O[0][0] - I[0][0]) * (I[1][1] - I[0][1]) - (O[0][1] - I[0][1]) * (I[1][0] - I[0][0]) < 0;
        for (let b = 0; b < n; b++) { const t0 = b / n + (b ? e : 0), t1 = (b + 1) / n - (b < n - 1 ? e : 0); for (let s = 0; s + 1 < SEC.length; s++) { const A = pt(t0, SEC[s]), B = pt(t1, SEC[s]), C = pt(t1, SEC[s + 1]), D = pt(t0, SEC[s + 1]); pos.push(...(cw ? [A, B, C, A, C, D] : [A, C, B, A, D, C]).flat()); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add('gran', g); } } }

  // ---------- forecourt: brick paving, six raised beds (positions from lidar) ----------
  add('pave', new THREE.ShapeGeometry(shape([[-48.4, 26.8], [-27, 26.8], [-27, 34.2], [26, 34.2], [26, 26.8], [47.1, 26.8], [47.1, -68], [-48.4, -68]])).rotateX(-Math.PI / 2).translate(0, 0.07, 0));
  for (const x of [-11.6, -2.4, 2.0, 10.6]) box('gran', x - 0.22, x + 0.22, 0, 0.08, 0, 34.2); for (const z of [1.6, 9.9, 18.4, 27, 33.9]) box('gran', -11.8, 10.8, 0, 0.082, z - 0.22, z + 0.22);
  const low = root.userData.lowHedges = [];                                                // clipped hedges round each bed: grown by extras/planting.js
  for (const [a, b, c, d] of beds) {
    for (const [x0, x1, z0, z1] of [[a, b, c, c + 0.3], [a, b, d - 0.3, d], [a, a + 0.3, c + 0.3, d - 0.3], [b - 0.3, b, c + 0.3, d - 0.3]]) { // slabs about 1.8 m long on a mortar bed, joints left open 6 mm
      const wide = x1 - x0 > z1 - z0, L = wide ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.8)), e = 0.003; for (let i = 0; i < n; i++) { const p = L * i / n + (i ? e : 0), q = L * (i + 1) / n - (i < n - 1 ? e : 0); if (wide) arris('eased', x0 + p, x0 + q, -0.05, 0.55, z0, z1, 0.022); else arris('eased', x0, x1, -0.05, 0.55, z0 + p, z0 + q, 0.022); }
      box('soil', x0 + 0.03, x1 - 0.03, 0, 0.515, z0 + 0.03, z1 - 0.03); }
    box('soil', a + 0.3, b - 0.3, 0.1, 0.48, c + 0.3, d - 0.3);
    low.push([a + 0.4, b - 0.4, c + 0.4, c + 0.95], [a + 0.4, b - 0.4, d - 0.95, d - 0.4], [a + 0.4, a + 0.95, c + 0.95, d - 0.95], [b - 0.95, b - 0.4, c + 0.95, d - 0.95]);
  }
  root.updateMatrixWorld(true); // the doors that open are cut out of all of it
  for (const k in G) if (G[k].length) { const m = new THREE.Mesh(openUp(mergeGeometries(G[k].map((g) => { for (const q of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(q)) g.deleteAttribute(q); return g; })), base.id, root.matrixWorld), M[k]); if (k === 'pave') SURF.mesh(m); m.castShadow = !['pave', 'soil', 'soffit'].includes(k); m.receiveShadow = true; m.name = 'libext-' + k; if (k === 'eased') { const l = new THREE.LOD(), f = new THREE.Mesh(mergeGeometries(far), M.gran); f.castShadow = f.receiveShadow = true; l.addLevel(m, 0); l.addLevel(f, 110); root.add(l); } else root.add(m); }

  // lettering on the west wing, top right
  { const [c, g] = cv(2048, 256); g.fillStyle = '#2a221b'; g.font = '600 104px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.letterSpacing = '6px'; const NAME = 'REV. THEODORE M. HESBURGH, C.S.C.', wide = g.measureText(NAME).width; if (wide > 2020) g.font = `600 ${Math.floor(104 * 2010 / wide)}px "Helvetica Neue", Arial, sans-serif`; g.fillText(NAME, 2036, 70); g.fillText('LIBRARY', 2036, 190); const t = ctex(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 1.7), std({ map: t, transparent: true, roughness: 0.5, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(-12 - 0.9 - 6.8, 9.35, 26.93); root.add(m); }
  void tower; return root;
}
