// Single leaves lying close to the eye: which cell of a grid fixed to the ground holds one, and of which tree, follows from the crowns around, so a yellow maple lies in a yellow
// carpet that thins out past its edge and mixes with its neighbour's. Worked out here once for each patch of ground, together with what the leaf rests on (blades, slab, step);
// the GPU is only given leaves that are there, and bends, turns and colours them.
import * as THREE from 'three';
import { patch } from './materials.js';
import { TER } from './terrain.js';
import { SURF } from './surface.js';
import { groundUniforms, GROUND, LAWN_GLSL, TERR_GLSL, CURB } from './ground.js';
import { TURF } from './extras/turf.js';
import { INDOORS } from './grotto/plan.js';
import { LENS } from './instances.js';

// The sixteen photographed leaves of assets/walks/leaves.webp, four to a row from the top: seven maples, four oaks, three beeches, a red compound one, a round one. Each cell's mean colour is
// divided out, so a leaf keeps its veins and spots and takes the colour of the tree it fell from.
const LEAF_MEAN = `vec3[16](vec3(0.452,0.326,0.051),vec3(0.486,0.410,0.043),vec3(0.478,0.400,0.017),vec3(0.532,0.448,0.028),vec3(0.481,0.470,0.075),vec3(0.479,0.400,0.035),vec3(0.404,0.257,0.036),vec3(0.439,0.212,0.086),vec3(0.439,0.242,0.111),vec3(0.451,0.210,0.069),vec3(0.419,0.234,0.105),vec3(0.253,0.116,0.076),vec3(0.319,0.158,0.095),vec3(0.264,0.122,0.075),vec3(0.437,0.170,0.152),vec3(0.302,0.157,0.093))`;
const SG = 0.17, SIDE = 16, N = 12, WX = 0.936, WZ = 0.351; // smallest cell [m], cells to a side of a patch, numbers a leaf, the wind (world x, z: east-south-east)
const KIND = (t) => (t.cell < 2 || t.cell === 7 ? 0 : t.cell < 4 ? 1 : 2); // maple, oak, or an oval leaf
const tone = (t, h) => { const m = Math.min(1, 0.15 + 1.05 * h); return [0, 1, 2].map((k) => t.c2[k] + (t.c[k] - t.c2[k]) * m); }; // from the inside of the crown, not yet so far on, or from the outside
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j, k) => { let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const a = hash(i, j, 7), b = hash(i + 1, j, 7), c = hash(i, j + 1, 7), d = hash(i + 1, j + 1, 7); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const FINE = 3.6; // metres from the eye to which a leaf is bent in 4 x 4 pieces, beyond it in 2 x 2
const FAR = [2, 2, 2, 8], ways = (x, z) => (GROUND.maps ? GROUND.maps.at(x, -z) : FAR);
// how leaves gather: the same rule as DRIFT in src/ambient.js
function drift(x, z, d) {
  const a = ways(x + WX * 0.45, z + WZ * 0.45), b = ways(x - WX * 0.5, z - WZ * 0.5), hard = Math.min(d[0], d[1], d[2]), off = Math.min(b[0], b[1], b[2]);
  if (hard <= 0) return 0.045 + ss(d[1] < 0 ? -0.4 : -0.26, -0.03, hard) * (d[1] < 0 ? 1.5 : 0.65);
  const band = 1 - ss(0.05, 0.7, hard); return 1 + 0.35 * band + band * (3.2 * ss(0.02, 0.35, d[2] - a[2]) + 1.4 * (1 - ss(-0.15, 0.1, off))) + 0.9 * (1 - ss(0.1, 0.5, d[2]));
}

export class Lying {
  constructor(map, cells, leafLit, common) {
    this.R = cells / 2 * SG; this.patches = new Map(); this.x = 1e9; this.z = 1e9; this.state = ''; this.grid = null; const group = this.group = new THREE.Group();
    const cap = [cells * cells * 3, cells * cells * 3]; this.a = cap.map((n) => new THREE.InstancedInterleavedBuffer(new Float32Array(n * N), N).setUsage(THREE.DynamicDrawUsage));
    const sheet = (seg, buf) => { const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, seg, seg); g.index = pl.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pl.attributes[k]); ['aG', 'aP', 'aC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0; return g; };
    const LIE = `
      #define TURF_VERTEX
      ${LAWN_GLSL} ${TERR_GLSL}
      attribute vec4 aG, aP, aC; varying vec3 vLC; varying vec4 vLk; vec3 lyP, lyN3, lyQ; vec2 lyUv; float lyTurf; // aG: x, z, cell size, layer; aP: height of what it lies on above the soil, 1 hard or 2 a level step, kind, blown here from afar; aC: the tree's colour
      vec4 lyH(vec2 p) { return fract(sin(vec4(dot(p, vec2(12.9898, 78.233)), dot(p, vec2(39.346, 11.135)), dot(p, vec2(73.156, 52.235)), dot(p, vec2(26.651, 91.727)))) * 43758.5453); }
      void lie(float flat_) { // flat_: 1 for the shadow under a leaf
        vec2 xz = aG.xy, id = floor(mod(xz * 61.7, 2048.0)); vec4 h = lyH(id), k = lyH(id + 17.0), m = lyH(id + 43.0), b = lyH(id + 71.0); vec3 c = aC.rgb; float kind = aP.z, alone = aP.w;
        float r = distance(xz, cameraPosition.xz) / ${this.R.toFixed(2)}, old = step(0.70, k.y), cellNo = m.y > 0.90 ? 7.0 + floor(k.w * 8.99) /* one in ten blew over from another tree */ : kind < 0.5 ? floor(k.w * 6.99) : kind < 1.5 ? 7.0 + floor(k.w * 3.99) : k.w < 0.8 ? 11.0 + floor(k.w / 0.8 * 2.99) : 15.0, thing = step(2.5, kind), lump = step(3.5, kind); if (thing > 0.5) cellNo = 13.0 + kind;
        float s = (kind < 0.5 ? 0.092 : kind < 1.5 ? 0.115 : kind < 2.5 ? 0.072 : kind < 3.5 ? 0.17 : kind < 4.5 ? 0.027 : 0.021) * (lump > 0.5 ? mix(0.85, 1.3, h.w) : mix(0.6, 1.6, h.w * sqrt(h.w))) * (aG.z < 1.5 ? 1.0 : (1.0 + 0.16 * aG.z * (1.0 - alone)) * smoothstep(0.375, 0.5, r / aG.z)) * (1.0 - smoothstep(0.75, 1.0, r / aG.z));
        // where it lies: on the tips of the blades, on the slab, on a step
        vec2 pl = vec2(xz.x, -xz.y), guv = (pl - uGBd.xy) / uGBd.zw; vec4 A, B; gMaps0(guv, A, B) vec4 n1 = GN(pl / 173.0), n2 = GN(pl / 23.0), n3 = GN(pl / 4.1), n4 = GN(pl / 0.9); vec3 wy = (0.5 - A.rgb) * 4.0; float sS = (0.5 - A.a) * 16.0, cbk = smoothstep(0.15, 1.5, wy.x) * smoothstep(0.15, 1.5, wy.z), sH = min(min(wy.x, wy.z), wy.y - ${CURB.w.toFixed(2)} * step(0.05, cbk));
        Sward sw = sward(pl, wy.x, wy.z, sH, sS, B, n1, n2, n3, n4); float turf = smoothstep(0.0, 0.05, sH) * (1.0 - sw.bare) * (1.0 - 0.8 * sw.wood) * step(aP.y, 0.5), deep = ${TURF.height.toFixed(3)} * min(sw.hgt, 1.5) * (1.0 - 0.5 * smoothstep(10.0, 24.0, r * ${this.R.toFixed(2)})) * turf, slab = 1.0 - turf; lyTurf = turf;
        // Curled: rolled about the midrib, tip and stalk lifted, lobes wavering; old ones most. One in three lies on its face. On paving every second one lies flat with one edge up, some are trodden flat, some broken.
        float level = slab * step(b.y, 0.55), sunk = slab * step(0.0, poolW(B.r) + (n3.g - 0.5) * 0.009) /* in a puddle */, trod = max(max(slab * step(b.x, 0.20), sunk), turf * step(b.x, 0.75 * smoothstep(0.19, 0.34, B.a) * smoothstep(0.62, 0.45, B.a))) /* also where people stand on the grass */, broke = step(b.x, 0.20 + 0.20 * slab) * (1.0 - trod) * step(0.03, b.x), curl = (mix(0.35, 1.0, m.x) + 0.9 * old) * mix(1.0, 0.65, slab) * (1.0 - 0.88 * max(level, trod)), face_ = m.y < 0.33 ? -1.0 : 1.0; vec2 p = position.xy; float ph = m.z * 6.283;
        float z = curl * (0.75 * p.x * p.x + m.w * 0.8 * p.y * p.y + 0.07 * (1.0 + sin(p.x * 9.0 + ph) * sin(p.y * 7.0 + ph * 2.0))); vec2 dz = curl * vec2(1.5 * p.x + 0.63 * cos(p.x * 9.0 + ph) * sin(p.y * 7.0 + ph * 2.0), m.w * 1.6 * p.y + 0.49 * sin(p.x * 9.0 + ph) * cos(p.y * 7.0 + ph * 2.0));
        if (thing > 0.5) { level = trod = broke = 0.0; face_ = 1.0; z = lump * max(0.0, 0.38 - 1.5 * dot(p, p)); dz = lump * -2.6 * p; deep *= mix(0.9, 0.35, lump); }
        vec2 up = vec2(cos(ph), sin(ph)); float e = max(0.0, dot(p, up) + 0.08), rise = level * (1.0 - trod) * mix(0.5, 1.5, m.x); z += rise * e * e; dz += 2.0 * rise * e * up;
        z *= 1.0 - flat_; dz *= 1.0 - flat_; float t = (k.y - 0.5) * mix(0.12, 0.75, turf) * (1.0 - max(level, trod)), u = (k.z - 0.5) * mix(0.12, 0.75, turf) * (1.0 - max(level, trod)), a = k.x * 6.283, ca = cos(a), sa = sin(a); vec3 q = vec3(p.x * s, z * s, p.y * s * face_), nn = normalize(vec3(-dz.x, 1.0, -dz.y * face_)); q.y += (q.x * u + q.z * t) * mix(1.0, turf, flat_); nn = normalize(nn - vec3(u, 0.0, t));
        float y0 = terrH(pl) + (aP.y > 0.5 ? aP.x : ${CURB.h.toFixed(3)} * cbk * (1.0 - smoothstep(${CURB.w.toFixed(2)}, ${(CURB.w + CURB.back).toFixed(2)}, wy.y)) * step(0.0, wy.y)) + mix(0.004 + 0.4 * s * (abs(t) + abs(u)) * (1.0 - flat_), 0.012, turf) + deep * mix(0.45, 0.85, k.y) + 0.007 * aG.w * mix(0.4, 1.0, turf);
        mat2 R = mat2(ca, sa, -sa, ca); q.xz = R * q.xz; nn.xz = R * nn.xz; vec2 gr = terrG * step(aP.y, 1.5); q.y += dot(gr, vec2(q.x, -q.z)); nn = normalize(nn - vec3(gr.x, 0.0, -gr.y)); lyQ = q; lyP = vec3(xz.x, y0, xz.y) + q; lyN3 = nn;
        // turned leaves: the tree's own colour, some yellower, a third brown, the pale underside up on those that lie on their face; little blue in any of them, or skylight makes them purple in the shade
        vec3 col = mix(c, vec3(max(c.r, c.g) * 0.98, c.g * 0.78, c.b * 0.6), step(0.55, k.z)) * mix(0.62, 1.18, m.w); col = vec3(max(col.r, col.g * 1.04), col.g, col.b); col = mix(col, mix(vec3(0.23, 0.135, 0.036), vec3(0.34, 0.230, 0.075), m.z), 0.85 * old); float lum = dot(col, vec3(0.3, 0.6, 0.1)); col *= max(1.0, 0.10 / max(lum, 0.01)); lum = max(lum, 0.10);
        vLC = face_ < 0.0 ? mix(col, lum * vec3(1.26, 1.02, 0.42), 0.45) : col; vLC.g = max(vLC.g, vLC.r * 0.24); vLC.b = min(vLC.b, vLC.g * 0.42); vLC *= mix(vec3(1.0), vec3(0.62, 0.60, 0.62), trod) * (1.0 - 0.45 * sunk);
        lyUv = (vec2(mod(cellNo, 4.0), 3.0 - floor(cellNo * 0.25)) + uv * 0.98 + 0.01) * 0.25; vLk = vec4(cellNo + 0.5, uv - 0.5, broke > 0.5 ? 0.1 + b.z : -1.0 - b.z);
      }`;
    // what is no leaf: a twig with one fork, an acorn in its cup, a pebble. p: place on the card, -0.5 .. 0.5
    const THING = `float thing(vec2 p, float k, float a, float px, out vec3 c) {
      if (k < 17.0) { float y = 0.07 * sin(p.x * 6.0 + a * 40.0) + 0.02 * sin(p.x * 19.0 + a * 9.0), f = p.x - (a - 0.5) * 0.3, s = a > 0.5 ? 1.0 : -1.0, w = max(0.020 - 0.018 * p.x, 0.55 * px), d = abs(p.y - y) - w; if (f > 0.0) d = min(d, abs(p.y - y - s * 0.75 * f) - 0.7 * w + 0.03 * smoothstep(0.24, 0.30, f)); c = vec3(0.105, 0.080, 0.058) * (0.7 + 0.6 * fract(a * 7.0)) * (0.85 + 0.3 * sin(p.x * 90.0 + a * 50.0) * step(px, 0.02)); return step(abs(p.x), 0.48) * step(d, 0.0); }
      if (k < 18.0) { float cup = step(p.x, -0.10); c = mix(mix(vec3(0.235, 0.135, 0.050), vec3(0.17, 0.155, 0.060), step(0.75, a)), vec3(0.130, 0.098, 0.062) * (0.8 + 0.4 * sin(p.x * 60.0) * sin(p.y * 60.0)), cup); return step(length(p / vec2(0.46, cup > 0.5 ? 0.35 : 0.29)), 1.0); }
      c = mix(vec3(0.165, 0.155, 0.140), vec3(0.330, 0.300, 0.250), fract(a * 5.0)) * (0.9 + 0.2 * sin(p.x * 23.0 + a * 9.0)); return step(length(p) - 0.36 - 0.05 * sin(3.0 * atan(p.y, p.x) + a * 6.0), 0.0); }`;
    // the part of a broken leaf that is gone
    const TORN = 'if (vLk.w > 0.0) { float a = vLk.w * 40.0; vec2 d = vec2(cos(a), sin(a)); float s = dot(vLk.yz, vec2(-d.y, d.x)); if (dot(vLk.yz, d) + 0.045 * sin(s * 23.0 + a) + 0.025 * sin(s * 57.0) > 0.24 - 0.3 * fract(a * 1.7)) discard; }';
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88 });
    patch(m, 'lying', (sh) => {
      groundUniforms(sh); common(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LIE)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n lie(0.0); vMapUv = lyUv;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = lyN3;').replace('#include <begin_vertex>', 'vec3 transformed = lyP;');
      leafLit(sh, TORN + ' if (vLk.x > 16.0) { vec3 c; diffuseColor.a = thing(vLk.yz, vLk.x, fract(-vLk.w), length(fwidth(vLk.yz)), c); diffuseColor.rgb = c; } else { diffuseColor.rgb *= vLC * clamp(lt.rgb / LM[int(vLk.x)], 0.25, 2.2) * vec3(0.80, 0.80, 0.68); diffuseColor.a *= lt.a; }', `${THING} varying vec3 vLC; varying vec4 vLk; const vec3 LM[16] = ${LEAF_MEAN};`, 0.2);
      sh.fragmentShader = sh.fragmentShader.replace('gLeafN = normal;', '{ vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); if (dot(normal, upV) < 0.0) normal = -normal; normal = normalize(normal + upV * 0.4); nonPerturbedNormal = normal; } gLeafN = normal;'); // a leaf seen from below gets its light from the grass round it: never black
    });
    // the dark a leaf leaves under it: its own outline, blurred, right where it touches; on grass a little lower, between the blades
    const sm = new THREE.MeshBasicMaterial({ map, color: 0x000000, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    patch(sm, 'lyingShade', (sh) => { groundUniforms(sh); common(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear, vSoft;\n' + LIE).replace('#include <uv_vertex>', '#include <uv_vertex>\n lie(1.0); vMapUv = lyUv; vSoft = mix(2.6, 3.2, lyTurf);').replace('#include <begin_vertex>', 'vec3 transformed = lyP + vec3(lyQ.x, 0.0, lyQ.z) * mix(0.04, 0.08, lyTurf) - vec3(0.0, mix(0.002, 0.006, lyTurf), 0.0); vNear = 1.0 - smoothstep(4.0, 7.0, distance(transformed, cameraPosition));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear, vSoft; varying vec4 vLk;').replace('#include <map_fragment>', TORN + ' diffuseColor.a = 0.66 * vNear * (vLk.x > 17.0 ? smoothstep(0.5, 0.2, length(vLk.yz)) : vLk.x > 16.0 ? 0.6 * smoothstep(0.06, 0.0, abs(vLk.z - 0.07 * sin(vLk.y * 6.0 + fract(-vLk.w) * 40.0))) : smoothstep(0.05, 0.9, texture2D(map, vMapUv, vSoft).a)); if (diffuseColor.a < 0.01) discard;'); });
    this.meshes = [[sheet(4, this.a[0]), m, 0], [sheet(2, this.a[1]), m, 0], [sheet(1, this.a[0]), sm, 3], [sheet(1, this.a[1]), sm, 3]].map(([g, mat, order]) => { const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.receiveShadow = mat === m; o.renderOrder = order; o.userData.sight = { mirror: false }; group.add(o); return o; });
  }
  // the joints between the slabs of the walks, in squares of 2 m
  seams() { if (this.sg || !GROUND.seams) return; this.sg = new Map(); for (const { a, b } of GROUND.seams) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue; const s = [a[0], -a[1], (b[0] - a[0]) / L, -(b[1] - a[1]) / L, L], seen = new Set();
    for (let t = 0; t <= L + 0.99; t += 0.5) { const u = Math.min(t, L), k = Math.floor((s[0] + s[2] * u) / 2) * 65536 + Math.floor((s[1] + s[3] * u) / 2); if (seen.has(k)) continue; seen.add(k); if (!this.sg.has(k)) this.sg.set(k, []); this.sg.get(k).push(s); } } }
  joint(x, z) { // nearest point on a joint within 0.2 m, and the direction across it
    let m = 0.2, o = null; for (const [ax, az, ux, uz, L] of this.sg?.get(Math.floor(x / 2) * 65536 + Math.floor(z / 2)) || []) { const t = (x - ax) * ux + (z - az) * uz, e = Math.abs((z - az) * ux - (x - ax) * uz); if (t > 0 && t < L && e < m) { m = e; o = [ax + ux * t, az + uz * t, -uz, ux]; } } return o; }
  // where the player looks, over the ground: direction, and how far to either side the picture reaches at its lower edge (a view downwards takes in more)
  view() {
    const c = LENS.camera; if (!c?.isPerspectiveCamera) return [0, 9]; const e = c.matrixWorld.elements, up = Math.tan(c.fov * 0.00873) / (c.zoom || 1), flat = Math.hypot(e[8], e[10]), low = flat - up * Math.max(0, e[9]);
    return low < 0.15 || Math.abs(e[1]) > 0.1 ? [0, 9] : [Math.atan2(-e[10], -e[8]), Math.atan(up * c.aspect / low)]; }
  // the leaves of one patch of 16 x 16 cells
  patch(Z, pi, pj) {
    this.seams(); const S = SG * Z, W = S * SIDE, x0 = pi * W, z0 = pj * W, out = [], T = [], more = Z === 1 ? 1 : 2, [ax, ay, bx, by] = INDOORS;
    for (let i = Math.floor((x0 - 50) / 32); i <= Math.floor((x0 + W + 50) / 32); i++) for (let j = Math.floor((z0 - 50) / 32); j <= Math.floor((z0 + W + 50) / 32); j++) for (const t of this.grid.get(i * 65536 + j) || []) { const R = t.cr * 1.4; if (Math.hypot(t.x - x0 - W / 2, t.z - z0 - W / 2) < R + 33 + W * 0.71) T.push([t.x, t.z, R, t.v.shell ? 1.5 : 1, t]); }
    if (T.length) for (let l = 0; l < (Z === 1 ? 3 : 2); l++) for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
      const ci = pi * SIDE + i, cj = pj * SIDE + j, key = Z * 8 + l; let x = (ci + hash(ci, cj, key)) * S, z = (cj + hash(ci, cj, key + 100)) * S; const pick = hash(ci, cj, key + 200); if (x > ax && x < bx && -z > ay && -z < by) continue;
      const clot = noise(x * 0.7, z * 0.7) * 0.55 + noise(x * 2.1 + 5, z * 2.1 + 5) * 0.45, thick = 0.12 + 1.9 * ss(0.25, 0.8, clot), fray = Math.max(1, 0.55 + 0.95 * noise(x * 0.33 + 9, z * 0.33 + 9)), gust = ss(0.35, 0.85, noise(x * 0.23 + 4, z * 0.23 + 4)) * (0.15 + 1.7 * ss(0.35, 0.8, clot)) * 0.42 * Math.min(Z * Z, 8) * (1 - 0.6 * l), any = l ? 0 : 0.022 * Math.min(Z * Z, 8) * (0.2 + 1.6 * ss(0.4, 0.8, clot)) / T.length; // any: a few blown in from anywhere, wherever trees stand within reach
      let crown = 0, foot = 0, stray = 0, heap = 0; const each = T.map(([tx, tz, R, w]) => { const ex = x - tx, ez = z - tz, dx = ex - 0.13 * R, dz = ez - 0.05 * R, al = Math.max(0, Math.min(18, dx * WX + dz * WZ)), sd = Math.hypot(dx - WX * al, dz - WZ * al), e = [w * more * (1 - ss(0.15, 1, Math.hypot(dx, dz) / R * fray)) * thick * (0.8 + 1.5 * Math.exp(-(ex * ex + ez * ez) / (R * R) * 9)) * (l ? 0.7 : 1), w * more * 1.3 * Math.exp(-(ex * ex + ez * ez) * 0.3) * (0.3 + clot), w * gust * (1 - ss(R * 0.5, 18 + R, sd)) + any, w * more * 0.75 * (0.25 + clot) * (1 - ss(R, 16 + R, sd))]; crown += e[0]; foot += e[1]; stray += e[2]; heap += e[3]; return e; });
      const J = this.joint(x, z); if (pick >= crown * 5.6 + foot + stray * 3 + heap) continue; // not even in the thickest drift
      const d = ways(x, z), caught = J && Math.min(d[0], d[1], d[2]) < -0.02, blown = drift(x, z, d) * (caught ? 3.4 : 1), pile = ss(1.9, 4.2, blown), still = blown > 0.5 ? 1 : 0, gone = Math.min(blown, 3); let sum = 0, t = null;
      for (let q = 0; q < T.length; q++) { const e = each[q]; sum += e[0] * blown + e[1] * still + e[2] * gone + e[3] * pile; if (pick < sum) { t = T[q][4]; break; } } if (!t) continue;
      if (caught && hash(ci, cj, key + 300) < 0.8) { const s = (hash(ci, cj, key + 400) - 0.5) * 0.09; x = J[0] + J[2] * s; z = J[1] + J[3] * s; } // the groove holds what blows along the slabs
      const g = TER.h(x, -z), lift = SURF.at(x, -z) - g, kerb = d[1] > 0 && d[1] < CURB.w + CURB.back && Math.min(d[0], d[2]) > 0.05, hard = lift > 0.06 && !kerb ? 2 : Math.min(d[0], d[1], d[2]) < 0 || (lift > 0.004 && !kerb) ? 1 : 0; if (lift > 2.5) continue; // roofs and decks
      // among the leaves, in groups: twigs under a crown, acorns under an oak, pebbles thrown out along an edge. They take a leaf's place, so nothing is added
      let kind = KIND(t); if (Z === 1) { const r = hash(ci, cj, key + 600), R = Math.hypot(x - t.x, z - t.z) / t.cr, edge = Math.min(d[0], d[1], d[2]); if (edge > 0.01 && edge < 0.25 && r < 0.4 * ss(0.56, 0.72, noise(x * 0.8 + 17, z * 0.8 + 3))) kind = 5; else if (kind === 1 && R < 1.05 && r < 0.45 * ss(0.5, 0.75, noise(x * 1.3 + 41, z * 1.3 + 9))) kind = 4; else if (R < 1.15 && r > 1 - 0.22 * ss(0.5, 0.75, noise(x * 0.9 + 23, z * 0.9 + 61))) kind = 3; }
      out.push(x, z, Z, l, Math.max(0, lift), hard, kind, stray * gone > 0.6 * (crown * blown + foot * still + heap * pile + stray * gone) ? 1 : 0, ...tone(t, hash(ci, cj, key + 500)), 0);
    }
    return new Float32Array(out);
  }
  update(cam, trees, on) {
    this.group.visible = on; if (!on) return; const state = SURF.count + (SURF.steps ? 'e' : '') + (GROUND.maps ? 'm' : '') + (GROUND.seams ? 'j' : '');
    if (state !== this.state) { this.state = state; this.patches.clear(); this.x = 1e9; } const see = this.view(); if (Math.hypot(cam.x - this.x, cam.z - this.z) < 0.4 && (this.wide === 9 || Math.abs(Math.atan2(Math.sin(see[0] - this.yaw), Math.cos(see[0] - this.yaw))) + see[1] < this.wide)) return; this.x = cam.x; this.z = cam.z;
    // only what lies before the eye, and 20 degrees more to either side for the next turn of the head
    const yaw = this.yaw = see[0], wide = this.wide = see[1] + 0.35 < 2.2 ? see[1] + 0.35 : 9, lx = Math.cos(yaw), lz = Math.sin(yaw), least = Math.cos(Math.min(3.14, wide));
    if (!this.grid) { this.grid = new Map(); for (const t of trees) { if (t.con || t.h <= 4) continue; const k = Math.floor(t.x / 32) * 65536 + Math.floor(t.z / 32); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(t); } }
    const n = [0, 0]; let soft = 0; if (this.patches.size > 900) this.patches.clear();
    for (const Z of [1, 2, 4]) { if (Z === 2) soft = n[1]; /* the shade under leaves is only for the smallest cells, which come first */ const W = SG * Z * SIDE, r1 = this.R * Z + 0.4, r0 = Z === 1 ? 0 : this.R * Z * 0.375 - 0.4, b = Z === 1 ? 0 : 1, A = this.a[b].array, cap = A.length / N;
      for (let i = Math.floor((cam.x - r1) / W); i <= Math.floor((cam.x + r1) / W); i++) for (let j = Math.floor((cam.z - r1) / W); j <= Math.floor((cam.z + r1) / W); j++) {
        const key = (i * 65536 + j) * 8 + Z; let p = this.patches.get(key); if (!p) this.patches.set(key, p = this.patch(Z, i, j));
        for (let o = 0; o < p.length && n[b] < cap; o += N) { const d = Math.hypot(p[o] - cam.x, p[o + 1] - cam.z); if (d < r1 && d > r0 && (d < 1.5 || (p[o] - cam.x) * lx + (p[o + 1] - cam.z) * lz > d * least)) { const k = Z === 1 && d > FINE ? 1 : b, B = this.a[k].array; if (n[k] >= cap) continue; for (let q = 0; q < N; q++) B[n[k] * N + q] = p[o + q]; n[k]++; } }
      } }
    this.a.forEach((a, i) => { a.clearUpdateRanges(); if (n[i]) { a.addUpdateRange(0, n[i] * N); a.needsUpdate = true; } }); this.count = n;
    this.meshes.forEach((o, i) => { const k = i === 3 ? soft : n[i % 2]; o.geometry.instanceCount = k; o.visible = k > 0; });
  }
}
