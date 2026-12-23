// What gathers along a walk: turf hanging over the arris and leaves blown up against it. Only the ground within a few strides is dressed;
// the lot is laid out again, always the same way for the same place, when the eye has moved on a few metres. No allocation while walking.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { groundUniforms, LAWN_GLSL } from '../../ground.js';
import { TER } from '../../terrain.js';
import { Grid, rnd } from './plan.js';

const R = 24, STEP = 3;
export async function dress(ctx, P, slabTop, group) {
  const hi = ctx.quality === 'ultra', nT = hi ? 14000 : 6000, nL = hi ? 6500 : 3000, grid = new Grid(8), trees = new Grid(8), joints = new Grid(8);
  for (const e of P.edges) grid.add({ e, box: [Math.min(e.a[0], e.b[0]), Math.min(e.a[1], e.b[1]), Math.max(e.a[0], e.b[0]) + 1e-3, Math.max(e.a[1], e.b[1]) + 1e-3] });
  for (const [x, y, s] of ctx.data.trees) { const r = 5 + 4 * Math.min(1.5, s); trees.add({ x, y, r, box: [x - r, y - r, x + r, y + r] }); }
  for (const q of P.cells) joints.add({ q, box: q.box });
  const shade = (x, y) => { let v = 0; for (const t of trees.near([x, y, x, y])) v = Math.max(v, 1 - Math.hypot(t.x - x, t.y - y) / t.r); return v; };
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
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vTC;');
  });
  const atlas = await new THREE.TextureLoader().loadAsync(new URL('../../../assets/walks/leaves.webp', import.meta.url).href); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  const lm = patch(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, roughness: 0.78, side: THREE.DoubleSide }), 'walkLeaf', (sh) => {
    sh.uniforms.uEye = uEye;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head + 'uniform vec3 uEye; varying float vR;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (uv + vec2(mod(iB.y, 4.0), floor(iB.y / 4.0))) / 4.0; vR = iB.z;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turnY(normal, iA.w);').replace('#include <begin_vertex>', place('vec3(iB.x, iB.x * iB.w, iB.x)'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)) * mix(vec3(0.62, 0.48, 0.36), vec3(1.02, 0.86, 0.66), vR);');
  });
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; group.add(m); return m; }, G = inst(tg, nT), F = inst(lg, nL); mk(G, tm); mk(F, lm);
  const put = (g, i, x, y, z, yaw, a, b, c, d) => { const A = g.attributes.iA.array, B = g.attributes.iB.array, k = i * 4; A[k] = x; A[k + 1] = z; A[k + 2] = -y; A[k + 3] = yaw; B[k] = a; B[k + 1] = b; B[k + 2] = c; B[k + 3] = d; };
  let lx = 1e9, ly = 1e9;
  const layout = (X, Y) => {
    let t = 0, l = 0; const box = [X - R, Y - R, X + R, Y + R];
    for (const { e } of grid.near(box)) {
      const { a, b, n, cell } = e, L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (Math.hypot(mx - X, my - Y) > R) continue; const key = Math.round(mx * 50) * 73 + Math.round(my * 50) * 7919, sh = shade(mx, my), yaw = Math.atan2(n[1], n[0]) + Math.PI; // blades fall towards the slab
      for (let i = 0, m = Math.floor(L / 0.04); i < m; i++) { // overhang
        const h = rnd(key + i * 13), u = (i + h) / m, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, clump = rnd(Math.round(x * 1.7) * 31 + Math.round(y * 1.7) * 577); if (rnd(key + i * 13 + 1) > 0.22 + 1.0 * clump * (1 - 0.6 * sh) || t >= nT) continue;
        const o = 0.004 + 0.035 * rnd(key + i * 13 + 2); put(G, t++, x + n[0] * o, y + n[1] * o, TER.h(x, y) - 0.004, yaw + (h - 0.5) * 1.5, 0.6 + 0.75 * rnd(key + i * 13 + 3) * (0.5 + clump), rnd(key + i * 13 + 4), rnd(key + i * 13 + 5), 0);
      }
      const drift = rnd(Math.round(mx / 2.3) * 131 + Math.round(my / 2.3) * 977), want = L * (0.4 + 6 * sh * drift * drift); // leaves: windrows under the trees, strays elsewhere
      for (let i = 0; i < want + rnd(key + 77) - 1 && l < nL; i++) {
        const q = key + 900 + i * 11, u = rnd(q), v = rnd(q + 1), o = v < 0.35 ? 0.10 * v : -0.02 - 0.55 * (v - 0.35) ** 2.2 * 2.6, x = a[0] + (b[0] - a[0]) * u + n[0] * o, y = a[1] + (b[1] - a[1]) * u + n[1] * o, z = o > 0 ? TER.h(x, y) + 0.022 : slabTop(cell, x, y) + 0.002;
        put(F, l++, x, y, z + 0.006 * rnd(q + 2), rnd(q + 3) * 6.283, 0.055 + 0.055 * rnd(q + 4), Math.floor(rnd(q + 5) * 15.99), rnd(q + 6), 0.4 + 1.1 * rnd(q + 7));
      }
    }
    for (const { q } of joints.near(box)) { // and caught in the joints
      if (q.c.kind !== 0) continue; const sp = q.c.w / 2 < 1.1 ? 1.524 : 1.829; for (let j = Math.ceil(q.s / sp); j * sp < q.s + q.L; j++) { const f = (j * sp - q.s) / q.L, cx = q.a[0] + (q.b[0] - q.a[0]) * f, cy = q.a[1] + (q.b[1] - q.a[1]) * f; if (Math.hypot(cx - X, cy - Y) > R) continue; const k = q.c.id * 7919 + j * 101, sh = shade(cx, cy); for (let i = 0; i < 5; i++) { if (rnd(k + i * 7) > 0.10 + 0.55 * sh || l >= nL) continue; const t2 = (rnd(k + i * 7 + 1) - 0.5) * q.c.w * 0.9, o = (rnd(k + i * 7 + 2) - 0.5) * 0.06, x = cx - q.d[1] * t2 + q.d[0] * o, y = cy + q.d[0] * t2 + q.d[1] * o; put(F, l++, x, y, slabTop(q, x, y) + 0.003, rnd(k + i * 7 + 3) * 6.283, 0.05 + 0.05 * rnd(k + i * 7 + 4), Math.floor(rnd(k + i * 7 + 5) * 15.99), rnd(k + i * 7 + 6), 0.3 + 0.8 * rnd(k + i * 7 + 2)); } }
    }
    for (const [g, c] of [[G, t], [F, l]]) { g.instanceCount = c; for (const k of ['iA', 'iB']) { const at = g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, c * 4); at.needsUpdate = true; } }
  };
  return { mats: [tm, lm], update(cam) { uEye.value.copy(cam); const x = cam.x, y = -cam.z; if (Math.hypot(x - lx, y - ly) < STEP) return; lx = x; ly = y; if (cam.y - TER.h(x, y) > 25) { G.instanceCount = F.instanceCount = 0; return; } layout(x, y); } };
}
