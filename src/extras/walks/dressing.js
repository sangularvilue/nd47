// What gathers along a walk: turf hanging over the arris and leaves blown up against it. Only the ground within a few strides is dressed;
// the lot is laid out again, always the same way for the same place, when the eye has moved on a few metres. No allocation while walking.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { groundUniforms, LAWN_GLSL } from '../../ground.js';
import { TER } from '../../terrain.js';
import { rnd } from './plan.js';
import { TILE, JOINT } from './store.js';

const R = 24, STEP = 3, KEYS = ['iA', 'iB'];
// places by 16 m square, flat: which of n boxes touch each square
function bins(n, box) {
  const G = 16, b = new Float64Array(4); let X = 1e9, Y = 1e9, X1 = -1e9, Y1 = -1e9; for (let i = 0; i < n; i++) { box(i, b); X = Math.min(X, b[0]); Y = Math.min(Y, b[1]); X1 = Math.max(X1, b[2]); Y1 = Math.max(Y1, b[3]); }
  const nx = Math.max(1, Math.floor((X1 - X) / G) + 1), ny = Math.max(1, Math.floor((Y1 - Y) / G) + 1), start = new Uint32Array(nx * ny + 1), each = (fn) => { for (let i = 0; i < n; i++) { box(i, b); for (let q = Math.floor((b[1] - Y) / G); q <= Math.floor((b[3] - Y) / G); q++) for (let p = Math.floor((b[0] - X) / G); p <= Math.floor((b[2] - X) / G); p++) fn(q * nx + p, i); } };
  each((k) => { start[k + 1]++; }); for (let k = 0; k < nx * ny; k++) start[k + 1] += start[k]; const at = start.slice(), list = new Uint32Array(start[nx * ny]); each((k, i) => { list[at[k]++] = i; });
  return { start, list, nx, ny, col: (x) => Math.floor((x - X) / G), row: (y) => Math.floor((y - Y) / G) };
}
export async function dress(ctx, S, group) {
  const lying = !ctx.lite && ctx.quality !== 'low';
  const hi = ctx.quality === 'ultra', nT = hi ? 14000 : 6000, nL = hi ? 6500 : 3000, C = 14, c = S.c, V = S.v;
  const T = new Float32Array(ctx.data.trees.length * 3); ctx.data.trees.forEach(([x, y, s], i) => { T[3 * i] = x; T[3 * i + 1] = y; T[3 * i + 2] = 5 + 4 * Math.min(1.5, s); });
  const trees = bins(T.length / 3, (i, b) => { const r = T[3 * i + 2]; b[0] = T[3 * i] - r; b[1] = T[3 * i + 1] - r; b[2] = T[3 * i] + r; b[3] = T[3 * i + 1] + r; });
  const cells = bins(c.length / C, (i, b) => { const o = i * C; b[0] = Math.min(c[o], c[o + 2]) - 2; b[1] = Math.min(c[o + 1], c[o + 3]) - 2; b[2] = Math.max(c[o], c[o + 2]) + 2; b[3] = Math.max(c[o + 1], c[o + 3]) + 2; }), stamp = new Uint32Array(c.length / C); let turn = 0;
  const shade = (x, y) => { const p = trees.col(x), q = trees.row(y); let v = 0; if (p < 0 || q < 0 || p >= trees.nx || q >= trees.ny) return 0; const k = q * trees.nx + p; for (let n = trees.start[k]; n < trees.start[k + 1]; n++) { const i = trees.list[n] * 3, dx = T[i] - x, dy = T[i + 1] - y; v = Math.max(v, 1 - Math.sqrt(dx * dx + dy * dy) / T[i + 2]); } return v; };
  const inst = (geo, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g; };
  // a small tussock: blades rooted together, falling to one side (local x)
  const bp = [], bn = [], bt = [], bi = []; for (let b = 0; b < 7; b++) { const x0 = (rnd(b + 1) - 0.5) * 0.03, z0 = (b / 6 - 0.5) * 0.085, h = 0.045 + 0.045 * rnd(b + 9), l = 0.3 + 1.0 * rnd(b + 17), w = 0.0019 + 0.0011 * rnd(b + 33), dz = (rnd(b + 25) - 0.5) * 0.9, o = bp.length / 3; for (let k = 0; k < 4; k++) { const t = k / 3, x = x0 + h * l * t * t * 0.9, y = h * t * (1 - 0.35 * l * t), z = z0 + h * dz * t * t; for (const s of [-1, 1]) { bp.push(x, y, z + s * w * (1 - t * 0.92)); bn.push(-0.45, 0.85, 0.1 * s); bt.push(t); } if (k < 3) bi.push(o + 2 * k, o + 2 * k + 1, o + 2 * k + 2, o + 2 * k + 2, o + 2 * k + 1, o + 2 * k + 3); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); tg.setAttribute('aT', new THREE.Float32BufferAttribute(bt, 1)); tg.setIndex(bi);
  // a dry leaf: curled up along its midrib and at the tip
  const lg = new THREE.PlaneGeometry(1, 1, 3, 3); lg.rotateX(-Math.PI / 2); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.02 + 0.55 * x * x + 0.30 * Math.max(0, -z) ** 1.5 + 0.10 * z * x); } lg.computeVertexNormals(); }
  const head = 'attribute vec4 iA, iB; varying float vFade; vec3 turnY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }\n';
  const uEye = { value: new THREE.Vector3() }, place = (scale) => `vec3 transformed = turnY(position * ${scale}, iA.w) ; { float ds = distance(iA.xyz, uEye); transformed *= 1.0 - smoothstep(${(R * 0.7).toFixed(1)}, ${(R - 1).toFixed(1)}, ds); } transformed += iA.xyz;`;
  const tm = patch(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 'walkTuft', (sh) => {
    groundUniforms(sh); sh.uniforms.uEye = uEye;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head + '#define TURF_VERTEX\n' + LAWN_GLSL + '\nuniform vec3 uEye; attribute float aT; varying vec3 vTC;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turnY(normal, iA.w);')
      .replace('#include <begin_vertex>', place('vec3(iB.x)') + ' { vec2 pl = vec2(iA.x, -iA.z); Sward sw = sward(pl, 0.05, 1.0, 0.05, 4.0, textureLod(uGB, (pl - uGBd.xy) / uGBd.zw, 0.0), GN(pl / 173.0), GN(pl / 23.0), GN(pl / 4.1), GN(pl / 0.9)); vTC = mix(sw.tint, STRAW * 0.9, step(0.80 - sw.dry * 0.4, iB.y)) * mix(0.40, 1.35, aT) * (0.8 + 0.4 * iB.z); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vTC;').replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); // lit from above on both faces: turned round, a blade's back was black
  });
  const atlas = await new THREE.TextureLoader().loadAsync(new URL('../../../assets/walks/leaves.webp', import.meta.url).href); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const lm = patch(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, roughness: 0.78, side: THREE.DoubleSide }), 'walkLeaf', (sh) => {
    sh.uniforms.uEye = uEye;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head + 'uniform vec3 uEye; varying float vR;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (uv + vec2(mod(iB.y, 4.0), floor(iB.y / 4.0))) / 4.0; vR = iB.z;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turnY(normal, iA.w);').replace('#include <begin_vertex>', place('vec3(iB.x, iB.x * iB.w, iB.x)'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)) * mix(vec3(0.56, 0.42, 0.34), vec3(0.98, 0.76, 0.62), vR);');
  });
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; group.add(m); return m; }, G = inst(tg, nT), F = inst(lg, nL); mk(G, tm); mk(F, lm);
  const put = (g, i, x, y, z, yaw, a, b, c, d) => { const A = g.attributes.iA.array, B = g.attributes.iB.array, k = i * 4; A[k] = x; A[k + 1] = z; A[k + 2] = -y; A[k + 3] = yaw; B[k] = a; B[k + 1] = b; B[k + 2] = c; B[k + 3] = d; };
  let t = 0, l = 0;
  const fringe = (i, X, Y) => { // one stretch of outline
    const a = S.at[i] * 2, cell = S.ref[i], ax = V[a], ay = V[a + 1], ex = V[a + 2] - ax, ey = V[a + 3] - ay, nx = V[a + 4], ny = V[a + 5], L = Math.sqrt(ex * ex + ey * ey), mx = ax + ex / 2, my = ay + ey / 2; if ((mx - X) ** 2 + (my - Y) ** 2 > R * R) return; const key = Math.round(mx * 50) * 73 + Math.round(my * 50) * 7919, sh = shade(mx, my), yaw = Math.atan2(ny, nx) + Math.PI; S.dist(mx + nx * 0.25, my + ny * 0.25); if (S.d[0] < 0.12 || S.d[1] < 0.05 || S.d[2] < 0.05 || S.rest(mx + nx * 0.12, my + ny * 0.12) != null) return; // another walk goes on there: no turf. Blades fall towards the slab
    for (let i = 0, m = Math.floor(L / 0.04); i < m; i++) { // overhang
      const h = rnd(key + i * 13), u = (i + h) / m, x = ax + ex * u, y = ay + ey * u, clump = rnd(Math.round(x * 1.7) * 31 + Math.round(y * 1.7) * 577); if (rnd(key + i * 13 + 1) > 0.22 + 1.0 * clump * (1 - 0.6 * sh) || t >= nT) continue;
      const o = 0.004 + 0.035 * rnd(key + i * 13 + 2); put(G, t++, x + nx * o, y + ny * o, TER.h(x, y) - 0.004, yaw + (h - 0.5) * 1.5, 0.6 + 0.75 * rnd(key + i * 13 + 3) * (0.5 + clump), rnd(key + i * 13 + 4), rnd(key + i * 13 + 5), 0);
    }
    const drift = rnd(Math.round(mx / 2.3) * 131 + Math.round(my / 2.3) * 977), want = L * (0.4 + 6 * sh * drift * drift); // leaves: windrows under the trees, strays elsewhere
    for (let i = 0; !lying && i < want + rnd(key + 77) - 1 && l < nL; i++) { // (where src/ambient.js lays single leaves, those gather here by themselves, in their trees' colours)
      const q = key + 900 + i * 11, u = rnd(q), v = rnd(q + 1), o = v < 0.35 ? 0.10 * v : -0.02 - 0.55 * (v - 0.35) ** 2.2 * 2.6, x = ax + ex * u + nx * o, y = ay + ey * u + ny * o, z = o > 0 ? TER.h(x, y) + 0.022 : S.top(cell, x, y) + 0.002;
      put(F, l++, x, y, z + 0.006 * rnd(q + 2), rnd(q + 3) * 6.283, 0.055 + 0.055 * rnd(q + 4), Math.floor(rnd(q + 5) * 15.99), rnd(q + 6), 0.4 + 1.1 * rnd(q + 7));
    }
  };
  const caught = (q, X, Y) => { // and caught in the joints
    if (S.id[2 * q + 1] !== 0) return; const o = q * C, s0 = c[o + 10], L = c[o + 11], hw = c[o + 12], dx = c[o + 4], dy = c[o + 5], sp = JOINT(hw), f = ((X - c[o]) * dx + (Y - c[o + 1]) * dy); for (let j = Math.max(Math.ceil(s0 / sp), Math.floor((s0 + f - R - 2) / sp)); j * sp < s0 + Math.min(L, f + R + 2); j++) { const f = (j * sp - s0) / L, cx = c[o] + (c[o + 2] - c[o]) * f, cy = c[o + 1] + (c[o + 3] - c[o + 1]) * f; if ((cx - X) ** 2 + (cy - Y) ** 2 > R * R) continue; const k = S.id[2 * q] * 7919 + j * 101, sh = shade(cx, cy); for (let i = 0; i < 5; i++) { if (rnd(k + i * 7) > 0.10 + 0.55 * sh || l >= nL) continue; const t2 = (rnd(k + i * 7 + 1) - 0.5) * hw * 1.8, u = (rnd(k + i * 7 + 2) - 0.5) * 0.06, x = cx - dy * t2 + dx * u, y = cy + dx * t2 + dy * u; put(F, l++, x, y, S.top(q, x, y) + 0.003, rnd(k + i * 7 + 3) * 6.283, 0.05 + 0.05 * rnd(k + i * 7 + 4), Math.floor(rnd(k + i * 7 + 5) * 15.99), rnd(k + i * 7 + 6), 0.3 + 0.8 * rnd(k + i * 7 + 2)); } }
  };
  // The new layout is written behind the scenes over a few frames, then shown at once.
  let lx = 1e9, ly = 1e9, X = 0, Y = 0, ti = 0, tj = 0, ti0 = 0, ti1 = 0, tj1 = 0, item = 0, stage = 0, ci = 0;
  const begin = (x, y) => { lx = X = x; ly = Y = y; t = l = 0; stage = 1; turn++; ti = ti0 = Math.max(0, Math.floor((x - R - 1 - S.X) / TILE)); ti1 = Math.min(S.nx - 1, Math.floor((x + R + 1 - S.X) / TILE)); tj = Math.max(0, Math.floor((y - R - 1 - S.Y) / TILE)); tj1 = Math.min(S.ny - 1, Math.floor((y + R + 1 - S.Y) / TILE)); item = -1; ci = 0; };
  const show = (g, n) => { g.instanceCount = n; for (const k of KEYS) { const at = g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; } };
  const run = (ms) => { const t0 = performance.now(); for (;;) {
    if (stage === 1) { if (tj > tj1 || ti0 > ti1) { stage = 2; continue; } const k = tj * S.nx + ti; if (item < 0) item = S.start[k]; for (const e = S.start[k + 1]; item < e;) { const i = item++; if (S.type[i] === 3) { fringe(i, X, Y); if (performance.now() - t0 > ms) return; } } item = -1; if (++ti > ti1) { ti = ti0; tj++; } }
    else if (stage === 2) { const p0 = Math.max(0, cells.col(X - R)), p1 = Math.min(cells.nx - 1, cells.col(X + R)), q0 = Math.max(0, cells.row(Y - R)), q1 = Math.min(cells.ny - 1, cells.row(Y + R)), w = p1 - p0 + 1; if (w < 1 || ci >= w * (q1 - q0 + 1)) { stage = 3; continue; } const k = (q0 + Math.floor(ci / w)) * cells.nx + p0 + ci % w; ci++; for (let n = cells.start[k]; n < cells.start[k + 1]; n++) { const q = cells.list[n]; if (stamp[q] === turn) continue; stamp[q] = turn; caught(q, X, Y); } if (performance.now() - t0 > ms) return; }
    else { show(G, t); show(F, l); stage = 0; return; }
  } };
  return { mats: [tm, lm], bytes: T.byteLength + trees.list.byteLength + trees.start.byteLength + cells.list.byteLength + cells.start.byteLength + stamp.byteLength,
    update(cam, ms = 0.8) { uEye.value.copy(cam); const x = cam.x, y = -cam.z, jump = Math.hypot(x - lx, y - ly); if (cam.y - TER.h(x, y) > 25) { G.instanceCount = F.instanceCount = 0; stage = 0; lx = 1e9; return; } if (jump > R) G.instanceCount = F.instanceCount = 0; if (stage ? jump > R : jump >= STEP) begin(x, y); if (stage) run(ms); } };
}
